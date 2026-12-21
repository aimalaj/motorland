/**
 * UK SHOWROOM MANAGEMENT SYSTEM - VEHICLE CONTROLLER
 * Full alignment with client's Excel sheet:
 * Sold | INV | Date In | Registration | Make | Model | Engine | Transmission |
 * Year | Fuel | Owner | Mileage | MOT | Service History | BOUGHT | Cost |
 * Advert | Sold | Cash | West B | Card | Finance | P/X | Loss | Profit | Date Out | Comments
 */

class VehicleController {
    constructor() {
        this.cars = [];
        this.currentFilter = 'all';
        this.searchQuery = '';
        this.sortBy = 'newest';
    }

    async loadCars() {
        try {
            if (window.ShowroomSupabase.isLive()) {
                const { data, error } = await window.ShowroomSupabase.client
                    .from('v_cars_financial_summary')
                    .select('*')
                    .order('created_at', { ascending: false });

                if (error) {
                    console.warn('Could not query v_cars_financial_summary (using local data):', error.message);
                    this.loadLocalCarsFallback();
                } else {
                    this.cars = data || [];
                }
            } else {
                this.loadLocalCarsFallback();
            }
            return this.cars;
        } catch (err) {
            console.error('Failed to load vehicles:', err);
            this.loadLocalCarsFallback();
            return this.cars;
        }
    }

    loadLocalCarsFallback() {
        const rawCars = window.ShowroomSupabase.getLocalCars();
        const rawExpenses = window.ShowroomSupabase.getLocalExpenses();

        this.cars = rawCars.map(car => {
            const carExps = rawExpenses.filter(e => e.car_id === car.id);
            const totalExpenses = carExps.reduce((s, e) => s + Number(e.amount || 0), 0);
            const totalCost = Number(car.purchase_price || 0) + totalExpenses;
            const projectedProfit = car.target_sale_price ? (Number(car.target_sale_price) - totalCost) : null;
            const projectedMarginPct = (car.target_sale_price && car.target_sale_price > 0)
                ? Number((((Number(car.target_sale_price) - totalCost) / Number(car.target_sale_price)) * 100).toFixed(1))
                : null;

            return {
                ...car,
                bought_amount: car.purchase_price,
                total_cost: totalCost,
                total_expenses: totalExpenses,
                expense_count: carExps.length,
                total_investment: totalCost,
                breakeven_price: totalCost,
                advert_price: car.target_sale_price,
                projected_profit: projectedProfit,
                projected_margin_pct: projectedMarginPct
            };
        });
    }

    async addCar(formData) {
        try {
            const params = {
                p_registration_number: formData.registration_number,
                p_make: formData.make,
                p_model: formData.model,
                p_year: Number(formData.year),
                p_mileage: Number(formData.mileage || 0),
                p_color: formData.color || 'Silver',
                p_purchase_price: Number(formData.purchase_price || 0),
                p_engine_size: formData.engine_size || '2.0L',
                p_transmission: formData.transmission || 'Manual',
                p_fuel_type: formData.fuel_type || 'Petrol',
                p_previous_owners: (formData.previous_owners !== '' && formData.previous_owners !== null && formData.previous_owners !== undefined)
                    ? Number(formData.previous_owners)
                    : 2,
                p_mot_expiry: formData.mot_expiry || '',
                p_service_history: formData.service_history || 'FULL SERVICE HISTORY',
                p_buyer_investor_code: formData.buyer_investor_code || 'AB',
                p_purchase_date: formData.purchase_date || new Date().toISOString().split('T')[0],
                p_target_sale_price: formData.target_sale_price ? Number(formData.target_sale_price) : null,
                p_status: formData.status || 'in_preparation',
                p_seller_name: formData.seller_name || '',
                p_seller_phone: formData.seller_phone || '',
                p_seller_location: formData.seller_location || '',
                p_notes: formData.notes || ''
            };

            const result = await window.ShowroomSupabase.callRpc('rpc_add_car', params);
            await this.loadCars();
            return result;
        } catch (err) {
            console.error('Failed to add car:', err);
            throw err;
        }
    }

    async updateCar(carId, updateData) {
        try {
            const params = {
                p_id: carId,
                ...updateData
            };
            const result = await window.ShowroomSupabase.callRpc('rpc_update_car', params);
            await this.loadCars();
            return result;
        } catch (err) {
            console.error('Failed to update car:', err);
            throw err;
        }
    }

    async deleteCar(carId) {
        try {
            await window.ShowroomSupabase.callRpc('rpc_delete_car', { p_car_id: carId });
            await this.loadCars();
            return true;
        } catch (err) {
            console.error('Failed to delete car:', err);
            throw err;
        }
    }

    getFilteredAndSortedCars() {
        return this.cars.filter(car => {
            if (this.currentFilter !== 'all' && car.status !== this.currentFilter) {
                return false;
            }

            if (this.searchQuery) {
                const q = this.searchQuery.toLowerCase().trim();
                const plate = (car.registration_number || '').toLowerCase();
                const make = (car.make || '').toLowerCase();
                const model = (car.model || '').toLowerCase();
                const inv = (car.buyer_investor_code || '').toLowerCase();
                const fuel = (car.fuel_type || '').toLowerCase();
                const trans = (car.transmission || '').toLowerCase();

                if (!plate.includes(q) && !make.includes(q) && !model.includes(q) && !inv.includes(q) && !fuel.includes(q) && !trans.includes(q)) {
                    return false;
                }
            }

            return true;
        }).sort((a, b) => {
            if (this.sortBy === 'newest') {
                return new Date(b.created_at || b.date_in || 0) - new Date(a.created_at || a.date_in || 0);
            } else if (this.sortBy === 'price_high') {
                return Number(b.purchase_price || b.bought_amount || 0) - Number(a.purchase_price || a.bought_amount || 0);
            } else if (this.sortBy === 'price_low') {
                return Number(a.purchase_price || a.bought_amount || 0) - Number(b.purchase_price || b.bought_amount || 0);
            } else if (this.sortBy === 'mileage_low') {
                return Number(a.mileage || 0) - Number(b.mileage || 0);
            }
            return 0;
        });
    }

    formatUkPlate(plate) {
        if (!plate) return 'AWAITING';
        const upper = String(plate).toUpperCase().trim();
        if (!upper || upper.startsWith('AWAIT') || upper === 'PENDING') {
            return 'AWAITING';
        }
        const clean = upper.replace(/[^A-Z0-9]/g, '');
        if (clean.length === 7) {
            return `${clean.substring(0, 4)} ${clean.substring(4)}`;
        }
        return upper;
    }

    formatCurrency(amount) {
        if (amount === null || amount === undefined || isNaN(amount)) return '£0.00';
        return '£' + Number(amount).toLocaleString('en-GB', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    formatMileage(miles) {
        if (!miles && miles !== 0) return '0 mi';
        if (miles >= 1000) {
            return Math.round(miles / 1000) + 'K';
        }
        return Number(miles).toLocaleString('en-GB') + ' mi';
    }

    getStatusLabel(status) {
        const labels = {
            'in_stock': 'In Stock',
            'in_preparation': 'In Prep',
            'ready_for_sale': 'Ready',
            'reserved': 'Reserved',
            'sold': 'Sold'
        };
        return labels[status] || status;
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    renderPlateCard(plateText) {
        const formatted = this.escapeHtml(this.formatUkPlate(plateText));
        return `
            <div class="uk-plate-card">
                <div class="screw-left"></div>
                <div class="uk-plate-flag-strip">
                    <span class="flag-symbol">🇬🇧</span>
                    <span class="flag-code">UK</span>
                </div>
                <div class="uk-plate-number">${formatted}</div>
                <div class="uk-plate-footer-tag">MOTORLAND MOTORS LTD • BSAU 145e</div>
            </div>
        `;
    }

    renderCarCard(car) {
        const boughtPrice = this.formatCurrency(car.bought_amount || car.purchase_price);
        const totalExpenses = this.formatCurrency(car.total_expenses);
        const totalCost = this.formatCurrency(car.total_cost || car.total_investment);
        const advertPrice = (car.advert_price || car.target_sale_price) ? this.formatCurrency(car.advert_price || car.target_sale_price) : 'Not Set';
        
        let marginBadge = '';
        if (car.status === 'sold') {
            const isProfit = Number(car.profit || 0) >= 0;
            const diff = car.profit || car.loss || 0;
            marginBadge = `
                <span style="font-size: 11px; font-weight: 700; color: ${isProfit ? 'var(--color-success)' : 'var(--color-danger)'};">
                    ${isProfit ? 'PROFIT: +' : 'LOSS: -'}${this.formatCurrency(diff)}
                </span>
            `;
        } else if (car.projected_profit !== null && car.projected_profit !== undefined) {
            const isProfit = car.projected_profit >= 0;
            marginBadge = `
                <span style="font-size: 11px; font-weight: 700; color: ${isProfit ? 'var(--color-success)' : 'var(--color-danger)'};">
                    ${isProfit ? '+' : ''}${this.formatCurrency(car.projected_profit)} (${car.projected_margin_pct}%)
                </span>
            `;
        } else {
            marginBadge = `<span style="font-size: 11px; color: var(--text-muted);">Advert: ${advertPrice}</span>`;
        }

        const safeId = this.escapeHtml(car.id);
        const makeModel = `${this.escapeHtml(car.make)} ${this.escapeHtml(car.model)}`;
        const invCode = this.escapeHtml(car.buyer_investor_code || 'AB');
        const engine = this.escapeHtml(car.engine_size || '2.0L');
        const trans = this.escapeHtml(car.transmission || 'Manual');
        const fuel = this.escapeHtml(car.fuel_type || 'Petrol');
        const mot = car.mot_expiry ? `MOT: ${this.escapeHtml(car.mot_expiry)}` : '';
        const statusClass = this.escapeHtml(car.status);

        return `
            <div class="car-card" onclick="window.ShowroomApp.openCarDetailModal('${safeId}')" data-car-id="${safeId}">
                <!-- UK LICENSE PLATE -->
                ${this.renderPlateCard(car.registration_number)}

                <!-- CAR INFO -->
                <div class="car-card-top">
                    <div>
                        <h3 class="car-card-title">${makeModel}</h3>
                        <div class="car-card-sub">
                            <span style="font-weight: 700; color: var(--color-primary); background: var(--color-primary-light); padding: 1px 6px; border-radius: 4px; font-size: 11px;">INV: ${invCode}</span>
                            <span>•</span>
                            <span>${this.escapeHtml(car.year)}</span>
                            <span>•</span>
                            <span>${this.formatMileage(car.mileage)}</span>
                            <span>•</span>
                            <span>${engine} ${trans}</span>
                            <span>•</span>
                            <span>${fuel}</span>
                        </div>
                    </div>
                    <span class="status-pill status-${statusClass}">
                        ${this.escapeHtml(this.getStatusLabel(car.status))}
                    </span>
                </div>

                <!-- 3-COL FINANCIAL SUMMARY (Bought, Work, Total Cost) -->
                <div class="car-card-fin">
                    <div class="car-card-fin-col">
                        <span class="car-fin-label">BOUGHT</span>
                        <span class="car-fin-val">${boughtPrice}</span>
                    </div>
                    <div class="car-card-fin-col">
                        <span class="car-fin-label">WORK (${car.expense_count || 0})</span>
                        <span class="car-fin-val" style="color: #ec4899;">${totalExpenses}</span>
                    </div>
                    <div class="car-card-fin-col">
                        <span class="car-fin-label">COST</span>
                        <span class="car-fin-val highlight-invested">${totalCost}</span>
                    </div>
                </div>

                <!-- FOOTER -->
                <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; color: var(--text-muted);">
                    <span>
                        <i class="fa-solid fa-calendar-check"></i> ${mot || 'MOT Current'}
                    </span>
                    <div>
                        ${marginBadge}
                    </div>
                </div>
            </div>
        `;
    }
}

window.ShowroomCars = new VehicleController();
