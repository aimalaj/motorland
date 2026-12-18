/**
 * Showroom Desktop App - Cloud Stock Sync Service
 *
 * Strictly authenticated: requires staff login before reading stock or
 * updating sold status. Customer billing, personal details, and invoices
 * remain strictly on the local PC.
 */

if (typeof WebSocket === 'undefined') {
    global.WebSocket = class WebSocket {};
}

const { createClient } = require('@supabase/supabase-js');

class SupabaseService {
    constructor(supabaseUrl, supabaseAnonKey) {
        this.supabaseUrl = (supabaseUrl || '').trim().replace(/\/+$/, '');
        this.supabaseAnonKey = (supabaseAnonKey || '').trim();
        this.client = null;
        this.currentUser = null;
        this.localCache = [];
        this.init();
    }

    init() {
        if (this.supabaseUrl && this.supabaseAnonKey) {
            try {
                this.client = createClient(this.supabaseUrl, this.supabaseAnonKey, {
                    auth: {
                        persistSession: false,
                        autoRefreshToken: true
                    }
                });
            } catch (err) {
                console.error('Failed to initialize connection:', err);
                this.client = null;
            }
        }
    }

    updateConfig(newUrl, newKey) {
        this.supabaseUrl = (newUrl || '').trim().replace(/\/+$/, '');
        this.supabaseAnonKey = (newKey || '').trim();
        this.currentUser = null;
        this.localCache = [];
        this.init();
    }

    async signIn(usernameOrEmail, password) {
        const identifier = (usernameOrEmail || '').trim();
        if (!identifier || !password) {
            throw new Error('Please enter both username or email and password.');
        }
        if (!this.client || !this.supabaseUrl || !this.supabaseAnonKey) {
            throw new Error('Connection settings are not configured.');
        }

        const authEndpoint = `${this.supabaseUrl}/functions/v1/auth-login`;
        try {
            const response = await fetch(authEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.supabaseAnonKey,
                    'Authorization': `Bearer ${this.supabaseAnonKey}`
                },
                body: JSON.stringify({
                    username: identifier,
                    email: identifier.includes('@') ? identifier : undefined,
                    password
                })
            });

            if (response.ok) {
                const data = await response.json();
                if (data.access_token && data.refresh_token) {
                    const { error: sessionErr } = await this.client.auth.setSession({
                        access_token: data.access_token,
                        refresh_token: data.refresh_token
                    });
                    if (sessionErr) throw sessionErr;

                    this.currentUser = {
                        id: data.user?.id,
                        email: data.user?.email,
                        username: data.user?.username || identifier,
                        role: data.user?.role || 'staff',
                        full_name: data.user?.full_name || ''
                    };
                    return { success: true, user: this.currentUser };
                }
            } else {
                const errData = await response.json().catch(() => ({}));
                if (response.status === 401 || errData.error) {
                    const authErr = new Error(errData.error || 'Invalid username or password.');
                    authErr.isAuthError = response.status === 401;
                    throw authErr;
                }
            }
        } catch (err) {
            if (err.isAuthError || /invalid.*credentials/i.test(err.message)) {
                throw new Error('Invalid username or password.');
            }
        }

        // Direct fallback if email login was provided and auth service endpoint was unreachable
        const resolvedEmail = identifier.includes('@')
            ? identifier
            : `${identifier.toLowerCase()}@motorland.com`;

        const { data: authData, error: authError } = await this.client.auth.signInWithPassword({
            email: resolvedEmail,
            password
        });
        if (authError || !authData?.user) {
            throw new Error('Invalid username or password.');
        }

        let role = 'staff';
        let username = identifier;
        try {
            const { data: profile } = await this.client
                .from('profiles')
                .select('username, role, full_name')
                .eq('id', authData.user.id)
                .maybeSingle();
            if (profile) {
                role = profile.role || 'staff';
                username = profile.username || username;
            }
        } catch (e) {}

        this.currentUser = {
            id: authData.user.id,
            email: authData.user.email,
            username,
            role
        };
        return { success: true, user: this.currentUser };
    }

    async signOut() {
        if (this.client) {
            await this.client.auth.signOut().catch(() => {});
        }
        this.currentUser = null;
        this.localCache = [];
        return { success: true };
    }

    getCurrentUser() {
        return this.currentUser;
    }

    async testConnection() {
        if (!this.client) {
            return { success: false, message: 'Connection settings are not configured.' };
        }
        if (!this.currentUser) {
            return { success: false, message: 'Please log in first to test the connection.' };
        }
        try {
            const { count, error } = await this.client
                .from('cars')
                .select('*', { count: 'exact', head: true });

            if (error) {
                return { success: false, message: error.message };
            }
            return { success: true, count, message: 'Connected successfully to showroom stock service.' };
        } catch (err) {
            return { success: false, message: err.message };
        }
    }

    /**
     * Fetch active cars for deal closure (requires authenticated user)
     */
    async getInventory() {
        if (!this.client || !this.currentUser) {
            throw new Error('Please log in to view live showroom stock.');
        }

        let { data, error } = await this.client
            .from('v_cars_financial_summary')
            .select('*')
            .order('created_at', { ascending: false });

        if (error || !data) {
            const fallbackRes = await this.client
                .from('cars')
                .select('*')
                .order('created_at', { ascending: false });

            if (fallbackRes.error) {
                throw fallbackRes.error;
            }
            data = fallbackRes.data || [];
        }

        this.localCache = data || [];
        return this.localCache;
    }

    /**
     * Mark car as sold online (only updates status and sold_date; no billing data sent)
     */
    async markCarAsSold(carId, status = 'sold') {
        if (!this.client || !this.currentUser) {
            throw new Error('Please log in to update online stock status.');
        }

        const now = new Date().toISOString();
        const cachedIdx = this.localCache.findIndex(c => c.id === carId);
        if (cachedIdx >= 0) {
            this.localCache[cachedIdx].status = status;
            this.localCache[cachedIdx].sold_date = now;
        }

        const { data, error } = await this.client.rpc('rpc_update_car', {
            p_id: carId,
            p_status: status,
            p_sold_date: now
        });

        if (error) {
            const directRes = await this.client
                .from('cars')
                .update({
                    status,
                    sold_date: now,
                    updated_at: now
                })
                .eq('id', carId)
                .select();

            if (directRes.error) {
                throw directRes.error;
            }
            return { success: true, car: directRes.data?.[0] };
        }

        return { success: true, car: Array.isArray(data) ? data[0] : data };
    }

    /**
     * Fetch refurbishment expenses across stock (requires authenticated user)
     */
    async getExpenses() {
        if (!this.client || !this.currentUser) {
            return [];
        }
        try {
            const { data, error } = await this.client
                .from('car_expenses')
                .select('*')
                .order('expense_date', { ascending: false });

            if (error) {
                console.warn('Error loading expenses:', error.message);
                return [];
            }
            return data || [];
        } catch (err) {
            console.warn('Network error loading expenses:', err.message);
            return [];
        }
    }
}

module.exports = SupabaseService;
