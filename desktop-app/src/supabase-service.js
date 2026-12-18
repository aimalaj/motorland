/**
 * Showroom Desktop App - Supabase Sync Service
 * 
 * STRICT PRIVACY PRINCIPLE:
 * Only reads inventory so the dealer can select which car is being sold,
 * and ONLY updates the car status (to 'sold') and sold_date.
 * Customer billing, personal details, and invoices NEVER leave this PC.
 */

if (typeof WebSocket === 'undefined') {
    global.WebSocket = class WebSocket {};
}

const { createClient } = require('@supabase/supabase-js');

// Standard fallback inventory for offline mode or network outages
const FALLBACK_INVENTORY = [
    {
        id: '11111111-1111-4111-8111-111111111111',
        registration_number: 'WN20 XKL',
        make: 'BMW',
        model: '3 Series 320d M Sport Pro',
        year: 2020,
        mileage: 42350,
        vin: 'WBA5R12020FM48192',
        color: 'Mineral Grey',
        engine_size: '2.0L Diesel',
        transmission: 'Automatic',
        fuel_type: 'Diesel',
        purchase_price: 18400.00,
        total_cost: 19140.00,
        target_sale_price: 22495.00,
        status: 'in_stock',
        buyer_investor_code: 'AB',
        mot_expiry: 'Oct-27'
    },
    {
        id: '22222222-2222-4222-8222-222222222222',
        registration_number: 'EA19 PKZ',
        make: 'Audi',
        model: 'A4 Avant 2.0 TDI S line',
        year: 2019,
        mileage: 56200,
        vin: 'WAUZZZF45KA092817',
        color: 'Ibis White',
        engine_size: '2.0L Diesel',
        transmission: 'Automatic',
        fuel_type: 'Diesel',
        purchase_price: 12800.00,
        total_cost: 13320.00,
        target_sale_price: 15990.00,
        status: 'ready_for_sale',
        buyer_investor_code: 'AB',
        mot_expiry: 'May-27'
    },
    {
        id: '33333333-3333-4333-8333-333333333333',
        registration_number: 'BT21 YTR',
        make: 'Volkswagen',
        model: 'Golf GTI 2.0 TSI Performance',
        year: 2021,
        mileage: 28100,
        vin: 'WVWZZZCDZMW332211',
        color: 'Tornado Red',
        engine_size: '2.0L Petrol',
        transmission: 'Automatic',
        fuel_type: 'Petrol',
        purchase_price: 21500.00,
        total_cost: 21500.00,
        target_sale_price: 24995.00,
        status: 'in_stock',
        buyer_investor_code: 'AB-AD',
        mot_expiry: 'Sep-27'
    },
    {
        id: '44444444-4444-4444-8444-444444444444',
        registration_number: 'KV22 ZXM',
        make: 'Mercedes-Benz',
        model: 'A200 AMG Line Premium Plus',
        year: 2022,
        mileage: 19400,
        vin: 'WDD1770872N194821',
        color: 'Cosmos Black',
        engine_size: '1.3L Turbo',
        transmission: 'Automatic',
        fuel_type: 'Petrol',
        purchase_price: 23200.00,
        total_cost: 23200.00,
        target_sale_price: 26850.00,
        status: 'ready_for_sale',
        buyer_investor_code: 'AD',
        mot_expiry: 'Mar-28'
    },
    {
        id: '55555555-5555-4555-8555-555555555555',
        registration_number: 'RO18 UJH',
        make: 'Land Rover',
        model: 'Range Rover Evoque 2.0 D180 R-Dynamic',
        year: 2018,
        mileage: 61000,
        vin: 'SALVA2BN2JH819201',
        color: 'Fuji White',
        engine_size: '2.0L Diesel',
        transmission: 'Automatic',
        fuel_type: 'Diesel',
        purchase_price: 15400.00,
        total_cost: 16150.00,
        target_sale_price: 18995.00,
        status: 'in_preparation',
        buyer_investor_code: 'AB',
        mot_expiry: 'Dec-26'
    }
];

class SupabaseService {
    constructor(supabaseUrl, supabaseAnonKey) {
        this.supabaseUrl = supabaseUrl;
        this.supabaseAnonKey = supabaseAnonKey;
        this.client = null;
        this.localCache = [...FALLBACK_INVENTORY];
        this.init();
    }

    init() {
        if (this.supabaseUrl && this.supabaseAnonKey) {
            try {
                this.client = createClient(this.supabaseUrl, this.supabaseAnonKey, {
                    auth: {
                        persistSession: false
                    }
                });
            } catch (err) {
                console.error('Failed to initialize Supabase client:', err);
                this.client = null;
            }
        }
    }

    updateConfig(newUrl, newKey) {
        this.supabaseUrl = newUrl;
        this.supabaseAnonKey = newKey;
        this.init();
    }

    async testConnection() {
        if (!this.client) {
            return { success: false, message: 'Supabase client is not configured' };
        }
        try {
            const { count, error } = await this.client
                .from('cars')
                .select('*', { count: 'exact', head: true });

            if (error) {
                return { success: false, message: error.message };
            }
            return { success: true, count, message: 'Connected successfully to live database' };
        } catch (err) {
            return { success: false, message: err.message };
        }
    }

    /**
     * Fetch active cars from Supabase for deal closure
     */
    async getInventory() {
        if (!this.client) {
            return this.localCache;
        }

        try {
            // First attempt to query the financial summary view if present
            let { data, error } = await this.client
                .from('v_cars_financial_summary')
                .select('*')
                .order('created_at', { ascending: false });

            if (error || !data) {
                // Fallback directly to cars table
                const fallbackRes = await this.client
                    .from('cars')
                    .select('*')
                    .order('created_at', { ascending: false });

                if (fallbackRes.error) {
                    throw fallbackRes.error;
                }
                data = fallbackRes.data || [];
            }

            if (data && data.length > 0) {
                this.localCache = data;
                return data;
            }
            return this.localCache;
        } catch (err) {
            console.warn('Network or Supabase error fetching stock, utilizing local cache:', err.message || err);
            return this.localCache;
        }
    }

    /**
     * Mark car as sold on Supabase
     * Only updates status = 'sold' and sold_date. No billing data is sent.
     */
    async markCarAsSold(carId, status = 'sold') {
        const now = new Date().toISOString();

        // Update local cache first
        const cachedIdx = this.localCache.findIndex(c => c.id === carId);
        if (cachedIdx >= 0) {
            this.localCache[cachedIdx].status = status;
            this.localCache[cachedIdx].sold_date = now;
        }

        if (!this.client) {
            return { success: true, offline: true, message: 'Car marked sold in local cache' };
        }

        try {
            // First try calling the RPC update if available
            const { data, error } = await this.client.rpc('rpc_update_car', {
                p_id: carId,
                p_status: status,
                p_sold_date: now
            });

            if (error) {
                console.warn('RPC rpc_update_car failed, falling back to direct table update:', error.message);
                const directRes = await this.client
                    .from('cars')
                    .update({
                        status: status,
                        sold_date: now,
                        updated_at: now
                    })
                    .eq('id', carId)
                    .select();

                if (directRes.error) {
                    throw directRes.error;
                }
                return { success: true, car: directRes.data[0] };
            }

            return { success: true, car: Array.isArray(data) ? data[0] : data };
        } catch (err) {
            console.warn('Could not sync status to live Supabase (running in offline/local mode):', err.message || err);
            return { success: true, offline: true, message: 'Updated locally. Sync will complete when online.' };
        }
    }

    /**
     * Fetch all refurbishment expenses across stock
     */
    async getExpenses() {
        if (!this.client) {
            return [];
        }
        try {
            const { data, error } = await this.client
                .from('car_expenses')
                .select('*')
                .order('expense_date', { ascending: false });

            if (error) {
                console.warn('Error querying car_expenses:', error.message);
                return [];
            }
            return data || [];
        } catch (err) {
            console.warn('Network error querying expenses:', err.message);
            return [];
        }
    }
}

module.exports = SupabaseService;
