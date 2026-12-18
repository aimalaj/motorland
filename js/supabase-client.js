/**
 * UK SHOWROOM MANAGEMENT SYSTEM - SUPABASE CLIENT WRAPPER
 * Integrates Remote Supabase Client, Edge Function Auth (`auth-login`),
 * JWT Session management, and Role-Based Access Control (RBAC).
 */

class ShowroomSupabaseClient {
    constructor() {
        this.client = null;
        this.mode = 'offline';
        this.currentUserRole = 'staff';
        this.init();
    }

    init() {
        const isConfigured = window.ShowroomConfig && window.ShowroomConfig.isConfigured();
        const hasSdk = typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function';

        if (isConfigured && hasSdk) {
            try {
                this.client = window.supabase.createClient(
                    window.ShowroomConfig.getUrl(),
                    window.ShowroomConfig.getAnonKey(),
                    {
                        auth: {
                            persistSession: true,
                            autoRefreshToken: true,
                            detectSessionInUrl: true
                        }
                    }
                );
                this.mode = 'live';
                console.log('✅ Connected to Remote Supabase Cloud:', window.ShowroomConfig.getUrl());
            } catch (err) {
                console.error('Failed to initialize live Supabase client:', err);
                this.mode = 'offline';
            }
        } else {
            this.mode = 'offline';
            this.initLocalDemoData();
        }
    }

    isLive() {
        return this.mode === 'live' && this.client !== null;
    }

    // =========================================================================
    // EDGE FUNCTION AUTHENTICATION: auth-login
    // Accepts username & password, validates, returns JWT token & sets session
    // =========================================================================
    async signInWithEdgeFunction(usernameOrEmail, password) {
        const identifier = (usernameOrEmail || '').trim();
        if (!identifier || !password) {
            throw new Error('Please enter both username/email and password.');
        }

        if (this.isLive()) {
            const url = window.ShowroomConfig.getUrl();
            const anonKey = window.ShowroomConfig.getAnonKey();
            const edgeFunctionUrl = `${url}/functions/v1/auth-login`;

            try {
                console.log('🔄 Authenticating via Supabase Edge Function: auth-login');
                const response = await fetch(edgeFunctionUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': anonKey,
                        'Authorization': `Bearer ${anonKey}`
                    },
                    body: JSON.stringify({
                        username: identifier,
                        email: identifier.includes('@') ? identifier : undefined,
                        password: password
                    })
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data.access_token && data.refresh_token) {
                        // Set the active session in the Supabase Client
                        // All future requests will automatically carry this Bearer token!
                        const { data: sessionData, error: sessionErr } = await this.client.auth.setSession({
                            access_token: data.access_token,
                            refresh_token: data.refresh_token
                        });

                        if (sessionErr) throw sessionErr;

                        this.currentUserRole = data.user?.role || 'staff';
                        localStorage.setItem('showroom_user_role', this.currentUserRole);
                        console.log(`✅ Logged in via Edge Function! Role: ${this.currentUserRole}`);
                        return data;
                    }
                } else {
                    const errData = await response.json().catch(() => ({}));
                    // If function returned 401 or specific error message, throw it immediately
                    if (response.status === 401 || errData.error) {
                        const authErr = new Error(errData.error || 'Invalid credentials');
                        authErr.isAuthError = response.status === 401;
                        throw authErr;
                    }
                }
            } catch (edgeErr) {
                if (edgeErr.isAuthError || /invalid.*credentials/i.test(edgeErr.message)) {
                    throw edgeErr;
                }
                console.warn('Edge function unreachable, attempting direct client fallback:', edgeErr.message);
            }

            // Direct Auth fallback if Edge function is not yet deployed on remote project
            let resolvedEmail = identifier;
            if (!identifier.includes('@')) {
                resolvedEmail = `${identifier}@motorlandmotors.co.uk`;
            }

            const { data: authData, error: authError } = await this.client.auth.signInWithPassword({
                email: resolvedEmail,
                password: password
            });

            if (authError) throw authError;

            // Check user profile for role
            try {
                const { data: profile } = await this.client
                    .from('profiles')
                    .select('role')
                    .eq('id', authData.user.id)
                    .maybeSingle();

                this.currentUserRole = profile?.role || 'staff';
                localStorage.setItem('showroom_user_role', this.currentUserRole);
            } catch (e) {
                this.currentUserRole = 'staff';
            }

            return authData;
        } else {
            // Local preview mode
            const mockUser = {
                id: 'usr-local-demo-1',
                email: identifier.includes('@') ? identifier : `${identifier}@motorlandmotors.co.uk`,
                role: identifier.toLowerCase().includes('admin') ? 'admin' : 'manager'
            };
            this.currentUserRole = mockUser.role;
            localStorage.setItem('showroom_user_role', this.currentUserRole);
            localStorage.setItem('showroom_local_session', JSON.stringify({ user: mockUser }));
            return { user: mockUser };
        }
    }

    async signOut() {
        if (this.isLive()) {
            await this.client.auth.signOut().catch(() => {});
        }
        localStorage.removeItem('showroom_local_session');
        localStorage.removeItem('showroom_user_role');
        this.currentUserRole = 'staff';
    }

    async getSession() {
        if (this.isLive()) {
            const { data, error } = await this.client.auth.getSession();
            if (error) return null;
            return data.session;
        } else {
            const local = localStorage.getItem('showroom_local_session');
            return local ? JSON.parse(local) : null;
        }
    }

    async getUser() {
        const session = await this.getSession();
        return session ? session.user : null;
    }

    async syncUserRole() {
        if (!this.isLive()) return this.getUserRole();
        const user = await this.getUser();
        if (!user) return 'staff';
        try {
            const { data: profile } = await this.client
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .maybeSingle();
            if (profile?.role) {
                this.currentUserRole = profile.role;
                localStorage.setItem('showroom_user_role', profile.role);
                return profile.role;
            }
        } catch (e) {
            console.warn('Could not sync user role:', e);
        }
        return this.getUserRole();
    }

    getUserRole() {
        return localStorage.getItem('showroom_user_role') || this.currentUserRole || 'staff';
    }

    canDelete() {
        const role = this.getUserRole();
        return role === 'admin' || role === 'manager';
    }

    // =========================================================================
    // SUPABASE RPC CALLS (With Bearer Token Automatically Attached)
    // =========================================================================
    async callRpc(functionName, params = {}) {
        if (this.isLive()) {
            const { data, error } = await this.client.rpc(functionName, params);
            if (error) throw error;
            return data;
        } else {
            return this.executeLocalRpc(functionName, params);
        }
    }

    // =========================================================================
    // LOCAL FALLBACK DATA (For offline preview before remote tables created)
    // =========================================================================
    initLocalDemoData() {
        if (!localStorage.getItem('showroom_local_cars')) {
            const demoCars = [
                {
                    id: '11111111-1111-4111-8111-111111111111',
                    registration_number: 'WP19 XDF',
                    make: 'BMW',
                    model: '3 Series 320d M Sport',
                    year: 2019,
                    mileage: 46200,
                    vin: 'WBA7K32080K123456',
                    engine_number: 'N47D20C98124',
                    color: 'Portimao Blue',
                    wheels_condition: '19" Orbit Grey M Alloys - 6mm Tread',
                    condition_rating: 'Good',
                    purchase_date: '2026-09-10',
                    purchase_price: 14200.00,
                    seller_name: 'David Jenkins',
                    seller_phone: '07700 900123',
                    seller_location: 'Reading, Berkshire',
                    status: 'in_preparation',
                    target_sale_price: 17495.00,
                    notes: 'Purchased from private owner in Reading. Excellent service history.',
                    created_at: new Date(Date.now() - 12 * 86400000).toISOString()
                },
                {
                    id: '22222222-2222-4222-8222-222222222222',
                    registration_number: 'LO68 NJK',
                    make: 'Audi',
                    model: 'A4 Avant 2.0 TDI S Line',
                    year: 2018,
                    mileage: 58400,
                    vin: 'WAUZZZF43JA889911',
                    engine_number: 'DETA110293',
                    color: 'Daytona Grey',
                    wheels_condition: '18" 5-Spoke S-Line Alloys - Good',
                    condition_rating: 'Very Good',
                    purchase_date: '2026-09-04',
                    purchase_price: 12800.00,
                    seller_name: 'Sarah Collins',
                    seller_phone: '07890 123456',
                    seller_location: 'Guildford, Surrey',
                    status: 'ready_for_sale',
                    target_sale_price: 15990.00,
                    notes: 'Bought directly from family owner. Cambelt replaced last year.',
                    created_at: new Date(Date.now() - 18 * 86400000).toISOString()
                },
                {
                    id: '33333333-3333-4333-8333-333333333333',
                    registration_number: 'BT21 YTR',
                    make: 'Volkswagen',
                    model: 'Golf GTI 2.0 TSI Performance',
                    year: 2021,
                    mileage: 28100,
                    vin: 'WVWZZZCDZMW332211',
                    engine_number: 'DNPA554321',
                    color: 'Tornado Red',
                    wheels_condition: '19" Adelaide Alloys',
                    condition_rating: 'Excellent',
                    purchase_date: '2026-09-16',
                    purchase_price: 21500.00,
                    seller_name: 'Mark Robertson',
                    seller_phone: '07711 223344',
                    seller_location: 'Milton Keynes',
                    status: 'in_stock',
                    target_sale_price: 24995.00,
                    notes: 'Pristine condition Golf 8 GTI with panoramic sunroof.',
                    created_at: new Date(Date.now() - 6 * 86400000).toISOString()
                }
            ];
            localStorage.setItem('showroom_local_cars', JSON.stringify(demoCars));
        }

        if (!localStorage.getItem('showroom_local_expenses')) {
            const demoExpenses = [
                {
                    id: 'exp-1',
                    car_id: '11111111-1111-4111-8111-111111111111',
                    category: 'bodywork',
                    amount: 280.00,
                    expense_date: '2026-09-12',
                    description: 'Rear bumper scuff smart repair & machine polish',
                    vendor_garage: 'Apex Smart Repairs',
                    receipt_ref: 'APX-4421'
                },
                {
                    id: 'exp-2',
                    car_id: '11111111-1111-4111-8111-111111111111',
                    category: 'tyres',
                    amount: 240.00,
                    expense_date: '2026-09-14',
                    description: '2x Bridgestone Potenza front tyres fitted & balanced',
                    vendor_garage: 'Kwik Fit Reading',
                    receipt_ref: 'KF-88910'
                },
                {
                    id: 'exp-3',
                    car_id: '11111111-1111-4111-8111-111111111111',
                    category: 'valeting',
                    amount: 95.00,
                    expense_date: '2026-09-17',
                    description: 'Stage 2 full interior/exterior valet',
                    vendor_garage: 'Shine Auto Valet',
                    receipt_ref: 'SAV-312'
                }
            ];
            localStorage.setItem('showroom_local_expenses', JSON.stringify(demoExpenses));
        }
    }

    getLocalCars() {
        return JSON.parse(localStorage.getItem('showroom_local_cars') || '[]');
    }

    saveLocalCars(cars) {
        localStorage.setItem('showroom_local_cars', JSON.stringify(cars));
    }

    getLocalExpenses() {
        return JSON.parse(localStorage.getItem('showroom_local_expenses') || '[]');
    }

    saveLocalExpenses(expenses) {
        localStorage.setItem('showroom_local_expenses', JSON.stringify(expenses));
    }

    executeLocalRpc(functionName, params) {
        const cars = this.getLocalCars();
        const expenses = this.getLocalExpenses();

        if (functionName === 'rpc_get_inventory_kpis') {
            const activeCars = cars.filter(c => c.status !== 'sold');
            let totalInvested = 0;
            let totalExpenses = 0;
            let totalTarget = 0;
            let projectedProfit = 0;
            const statusCounts = {};

            cars.forEach(c => {
                statusCounts[c.status] = (statusCounts[c.status] || 0) + 1;
            });

            activeCars.forEach(c => {
                const carExps = expenses.filter(e => e.car_id === c.id);
                const expsSum = carExps.reduce((s, e) => s + Number(e.amount || 0), 0);
                const investment = Number(c.purchase_price || 0) + expsSum;
                totalExpenses += expsSum;
                totalInvested += investment;
                if (c.target_sale_price) {
                    totalTarget += Number(c.target_sale_price);
                    projectedProfit += (Number(c.target_sale_price) - investment);
                }
            });

            return {
                total_active_cars: activeCars.length,
                total_capital_invested: totalInvested,
                total_expenses_spent: totalExpenses,
                total_target_value: totalTarget,
                projected_gross_profit: projectedProfit,
                status_breakdown: statusCounts
            };
        }

        if (functionName === 'rpc_add_car') {
            const cleanPlate = (params.p_registration_number || '').trim().toUpperCase();
            const newCar = {
                id: 'car-' + Date.now(),
                registration_number: cleanPlate,
                make: (params.p_make || '').trim(),
                model: (params.p_model || '').trim(),
                year: Number(params.p_year),
                mileage: Number(params.p_mileage || 0),
                vin: (params.p_vin || '').trim(),
                engine_number: (params.p_engine_number || '').trim(),
                color: (params.p_color || '').trim(),
                wheels_condition: (params.p_wheels_condition || 'Standard Alloys').trim(),
                condition_rating: params.p_condition_rating || 'Good',
                purchase_date: params.p_purchase_date || new Date().toISOString().split('T')[0],
                purchase_price: Number(params.p_purchase_price || 0),
                seller_name: (params.p_seller_name || '').trim(),
                seller_phone: (params.p_seller_phone || '').trim(),
                seller_location: (params.p_seller_location || '').trim(),
                status: params.p_status || 'in_preparation',
                target_sale_price: params.p_target_sale_price ? Number(params.p_target_sale_price) : null,
                notes: (params.p_notes || '').trim(),
                created_at: new Date().toISOString()
            };
            cars.unshift(newCar);
            this.saveLocalCars(cars);
            return [newCar];
        }

        if (functionName === 'rpc_update_car') {
            const idx = cars.findIndex(c => c.id === params.p_id);
            if (idx === -1) throw new Error('Car not found');
            const car = cars[idx];
            if (params.p_status) car.status = params.p_status;
            if (params.p_target_sale_price !== undefined) car.target_sale_price = params.p_target_sale_price ? Number(params.p_target_sale_price) : null;
            car.updated_at = new Date().toISOString();
            cars[idx] = car;
            this.saveLocalCars(cars);
            return [car];
        }

        if (functionName === 'rpc_delete_car') {
            const filteredCars = cars.filter(c => c.id !== params.p_car_id);
            const filteredExpenses = expenses.filter(e => e.car_id !== params.p_car_id);
            this.saveLocalCars(filteredCars);
            this.saveLocalExpenses(filteredExpenses);
            return true;
        }

        if (functionName === 'rpc_add_car_expense') {
            const newExp = {
                id: 'exp-' + Date.now(),
                car_id: params.p_car_id,
                category: params.p_category,
                amount: Number(params.p_amount || 0),
                description: (params.p_description || '').trim(),
                expense_date: params.p_expense_date || new Date().toISOString().split('T')[0],
                vendor_garage: (params.p_vendor_garage || '').trim(),
                receipt_ref: (params.p_receipt_ref || '').trim()
            };
            expenses.unshift(newExp);
            this.saveLocalExpenses(expenses);
            return [newExp];
        }

        if (functionName === 'rpc_delete_car_expense') {
            const filteredExpenses = expenses.filter(e => e.id !== params.p_expense_id);
            this.saveLocalExpenses(filteredExpenses);
            return true;
        }

        if (functionName === 'rpc_get_car_summary') {
            const car = cars.find(c => c.id === params.p_car_id);
            if (!car) return null;

            const carExps = expenses.filter(e => e.car_id === car.id);
            const totalExpenses = carExps.reduce((s, e) => s + Number(e.amount || 0), 0);
            const totalInvestment = Number(car.purchase_price || 0) + totalExpenses;

            const enrichedCar = {
                ...car,
                total_expenses: totalExpenses,
                expense_count: carExps.length,
                total_investment: totalInvestment,
                breakeven_price: totalInvestment,
                projected_profit: car.target_sale_price ? (Number(car.target_sale_price) - totalInvestment) : null,
                projected_margin_pct: (car.target_sale_price && car.target_sale_price > 0)
                    ? Number((((Number(car.target_sale_price) - totalInvestment) / Number(car.target_sale_price)) * 100).toFixed(1))
                    : null
            };

            return {
                car: enrichedCar,
                expenses: carExps
            };
        }

        return null;
    }
}

window.ShowroomSupabase = new ShowroomSupabaseClient();
