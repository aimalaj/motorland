/**
 * UK SHOWROOM MANAGEMENT SYSTEM - MASTER APPLICATION LOGIC
 * Clean, minimal & mobile-first showroom controller with light/dark theme.
 */

class ShowroomApp {
    constructor() {
        this.currentCarId = null;
        this.currentCarSummary = null;
        this.init();
    }

    async init() {
        // Apply theme (Light / Dark)
        const theme = window.ShowroomConfig.getTheme();
        document.documentElement.setAttribute('data-theme', theme);
        this.updateThemeIcon(theme);

        // Setup default dates
        const todayStr = new Date().toISOString().split('T')[0];
        const addDateInput = document.getElementById('add-purchase-date');
        const expDateInput = document.getElementById('exp-date');
        if (addDateInput) addDateInput.value = todayStr;
        if (expDateInput) expDateInput.value = todayStr;

        // Check authentication before loading any showroom data
        const isAuthenticated = await this.checkAuth();
        if (!isAuthenticated) return;

        // Sync role from profiles & display user role in navbar
        await window.ShowroomSupabase.syncUserRole();
        this.updateUserRoleBadge();

        // Load data and render
        await this.refreshDashboard();

        // Setup Escape key listener
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    async checkAuth() {
        const user = await window.ShowroomSupabase.getUser();
        if (!user) {
            window.location.href = 'login.html';
            return false;
        }
        return true;
    }

    updateUserRoleBadge() {
        const roleEl = document.getElementById('nav-user-role');
        const badgeEl = document.getElementById('nav-user-badge');
        const role = window.ShowroomSupabase.getUserRole();
        if (roleEl) {
            roleEl.textContent = role.toUpperCase();
            if (badgeEl) {
                if (role === 'admin') {
                    badgeEl.style.borderColor = 'var(--color-danger)';
                    badgeEl.style.color = 'var(--color-danger)';
                } else if (role === 'manager') {
                    badgeEl.style.borderColor = 'var(--color-warning)';
                    badgeEl.style.color = 'var(--color-warning)';
                } else {
                    badgeEl.style.borderColor = 'var(--border-color)';
                    badgeEl.style.color = 'var(--text-secondary)';
                }
            }
        }
        const deleteCarBtn = document.getElementById('btn-delete-car');
        if (deleteCarBtn) {
            deleteCarBtn.style.display = window.ShowroomSupabase.canDelete() ? '' : 'none';
        }
    }

    // THEME SWITCHER
    handleToggleTheme() {
        const nextTheme = window.ShowroomConfig.toggleTheme();
        this.updateThemeIcon(nextTheme);
        this.showToast(`Switched to ${nextTheme} theme`);
    }

    updateThemeIcon(theme) {
        const iconEl = document.getElementById('theme-icon');
        if (iconEl) {
            if (theme === 'dark') {
                iconEl.className = 'fa-solid fa-sun';
            } else {
                iconEl.className = 'fa-solid fa-moon';
            }
        }
    }

    async refreshDashboard() {
        try {
            await window.ShowroomCars.loadCars();
            this.renderInventory();
            await this.updateKpis();
        } catch (err) {
            console.error('Error refreshing dashboard:', err);
            this.showToast('Error loading showroom data: ' + err.message, 'error');
        }
    }

    async updateKpis() {
        try {
            const kpis = await window.ShowroomSupabase.callRpc('rpc_get_inventory_kpis');
            if (kpis) {
                const stockCountEl = document.getElementById('kpi-stock-count');
                const investedEl = document.getElementById('kpi-total-invested');
                const expensesEl = document.getElementById('kpi-total-expenses');
                const profitEl = document.getElementById('kpi-projected-profit');

                if (stockCountEl) stockCountEl.textContent = kpis.total_active_cars || '0';
                if (investedEl) investedEl.textContent = window.ShowroomCars.formatCurrency(kpis.total_capital_invested);
                if (expensesEl) expensesEl.textContent = window.ShowroomCars.formatCurrency(kpis.total_expenses_spent);
                if (profitEl) profitEl.textContent = window.ShowroomCars.formatCurrency(kpis.projected_gross_profit);
            }
        } catch (err) {
            console.warn('Could not fetch KPIs via RPC:', err);
        }
    }

    renderInventory() {
        const filteredCars = window.ShowroomCars.getFilteredAndSortedCars();
        const listEl = document.getElementById('cars-list');
        const emptyEl = document.getElementById('empty-state');

        if (filteredCars.length === 0) {
            if (listEl) listEl.style.display = 'none';
            if (emptyEl) emptyEl.style.display = 'block';
            return;
        }

        if (emptyEl) emptyEl.style.display = 'none';
        if (listEl) {
            listEl.style.display = 'flex';
            listEl.innerHTML = filteredCars.map(c => window.ShowroomCars.renderCarCard(c)).join('');
        }
    }

    // SEARCH & FILTERS
    handleSearch(query) {
        window.ShowroomCars.searchQuery = query;
        this.renderInventory();
    }

    setFilter(filterName) {
        window.ShowroomCars.currentFilter = filterName;
        document.querySelectorAll('.filter-tab').forEach(tab => {
            if (tab.getAttribute('data-filter') === filterName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });
        this.renderInventory();
    }

    // ADD VEHICLE
    toggleAwaitingRegistration(isAwaiting) {
        const regInput = document.getElementById('add-reg');
        if (!regInput) return;
        regInput.disabled = !!isAwaiting;
        if (isAwaiting) {
            regInput.value = '';
            regInput.placeholder = 'AWAITING';
        } else {
            regInput.placeholder = 'e.g. EN57 ZJE';
        }
    }

    openAddCarModal() {
        const form = document.getElementById('form-add-car');
        if (form) form.reset();
        const awaitingBox = document.getElementById('add-reg-awaiting');
        if (awaitingBox) awaitingBox.checked = false;
        this.toggleAwaitingRegistration(false);
        const dateInput = document.getElementById('add-purchase-date');
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
        this.openModal('modal-add-car');
    }

    async handleAddCarSubmit(event) {
        event.preventDefault();
        const submitBtn = document.getElementById('btn-submit-car');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }

        try {
            const isAwaiting = !!document.getElementById('add-reg-awaiting')?.checked;
            const rawReg = (document.getElementById('add-reg').value || '').trim().toUpperCase();
            // Keep DB UNIQUE constraint happy (VARCHAR(12)) while displaying as "AWAITING"
            const registrationNumber = (isAwaiting || !rawReg)
                ? `AWAIT-${Date.now().toString(36).slice(-6).toUpperCase()}`
                : rawReg;

            const formData = {
                buyer_investor_code: document.getElementById('add-inv').value,
                registration_number: registrationNumber,
                make: document.getElementById('add-make').value,
                model: document.getElementById('add-model').value,
                engine_size: document.getElementById('add-engine-size').value,
                transmission: document.getElementById('add-transmission').value,
                fuel_type: document.getElementById('add-fuel').value,
                previous_owners: document.getElementById('add-owners').value,
                year: document.getElementById('add-year').value,
                mileage: document.getElementById('add-mileage').value,
                mot_expiry: document.getElementById('add-mot').value,
                service_history: document.getElementById('add-service').value,
                color: document.getElementById('add-color').value,
                status: document.getElementById('add-status').value,
                purchase_price: document.getElementById('add-purchase-price').value,
                purchase_date: document.getElementById('add-purchase-date').value,
                target_sale_price: document.getElementById('add-target-price').value || null,
                seller_name: document.getElementById('add-seller-name').value,
                seller_phone: document.getElementById('add-seller-phone').value,
                seller_location: document.getElementById('add-seller-loc').value,
                notes: document.getElementById('add-notes').value
            };

            await window.ShowroomCars.addCar(formData);
            this.closeModal('modal-add-car');
            const displayPlate = window.ShowroomCars.formatUkPlate(formData.registration_number);
            this.showToast(`Vehicle ${displayPlate} saved!`, 'success');
            await this.refreshDashboard();
        } catch (err) {
            console.error('Failed to add car:', err);
            this.showToast('Error: ' + (err.message || err), 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Save Vehicle';
            }
        }
    }

    // CAR DETAIL & EXPENSES
    async openCarDetailModal(carId) {
        this.currentCarId = carId;
        this.openModal('modal-car-detail');

        const expForm = document.getElementById('form-add-expense');
        if (expForm) expForm.reset();
        const expDate = document.getElementById('exp-date');
        if (expDate) expDate.value = new Date().toISOString().split('T')[0];

        await this.loadCarDetailData(carId);
    }

    async loadCarDetailData(carId) {
        try {
            const summary = await window.ShowroomExpenses.getCarSummary(carId);
            if (!summary || !summary.car) {
                this.showToast('Vehicle details not found', 'error');
                this.closeModal('modal-car-detail');
                return;
            }

            this.currentCarSummary = summary;
            const car = summary.car;
            const expenses = summary.expenses || [];

            // Render authentic UK license plate card
            const plateCont = document.getElementById('detail-plate-container');
            if (plateCont) {
                plateCont.innerHTML = window.ShowroomCars.renderPlateCard(car.registration_number);
            }

            document.getElementById('detail-make-model').textContent = `${car.make} ${car.model}`;
            document.getElementById('detail-sub-meta').textContent = 
                `${car.year} • ${window.ShowroomCars.formatMileage(car.mileage)} • ${car.color}`;

            const statusSelect = document.getElementById('detail-status-select');
            if (statusSelect) statusSelect.value = car.status;

            const targetInput = document.getElementById('detail-target-price-input');
            if (targetInput) targetInput.value = car.target_sale_price || '';

            // Financial breakdown (Excel: BOUGHT, WORK, COST, ADVERT)
            const bought = Number(car.bought_amount || car.purchase_price || 0);
            const totalExp = Number(car.total_expenses || 0);
            const totalCost = Number(car.total_cost || car.total_investment || (bought + totalExp));

            document.getElementById('detail-fin-purchase').textContent = window.ShowroomCars.formatCurrency(bought);
            document.getElementById('detail-fin-expenses').textContent = window.ShowroomCars.formatCurrency(totalExp);
            document.getElementById('detail-fin-invested').textContent = window.ShowroomCars.formatCurrency(totalCost);

            const marginEl = document.getElementById('detail-fin-margin');
            if (car.target_sale_price) {
                const projProfit = Number(car.target_sale_price) - totalCost;
                const projMarginPct = car.target_sale_price > 0 ? ((projProfit / Number(car.target_sale_price)) * 100).toFixed(1) : 0;
                const isProfitable = projProfit >= 0;
                marginEl.style.color = isProfitable ? 'var(--color-success)' : 'var(--color-danger)';
                marginEl.textContent = `${isProfitable ? '+' : ''}${window.ShowroomCars.formatCurrency(projProfit)} (${projMarginPct}%)`;
            } else {
                marginEl.style.color = 'var(--text-muted)';
                marginEl.textContent = 'Set asking price';
            }

            // Specs (Exact match for Excel columns)
            if (document.getElementById('detail-inv')) document.getElementById('detail-inv').textContent = car.buyer_investor_code || 'AB';
            if (document.getElementById('detail-date-in')) {
                const rawDate = car.date_in || car.purchase_date;
                document.getElementById('detail-date-in').textContent = rawDate ? new Date(rawDate).toLocaleDateString('en-GB') : '—';
            }
            if (document.getElementById('detail-engine')) document.getElementById('detail-engine').textContent = car.engine_size || '2.0L';
            if (document.getElementById('detail-trans')) document.getElementById('detail-trans').textContent = car.transmission || 'Manual';
            if (document.getElementById('detail-fuel')) document.getElementById('detail-fuel').textContent = car.fuel_type || 'Petrol';
            if (document.getElementById('detail-owners')) document.getElementById('detail-owners').textContent = `${car.previous_owners ?? 2} Owners`;
            if (document.getElementById('detail-mot')) document.getElementById('detail-mot').textContent = car.mot_expiry || 'Current';
            if (document.getElementById('detail-history')) document.getElementById('detail-history').textContent = car.service_history || 'FULL SERVICE HISTORY';

            // Seller info
            if (document.getElementById('detail-vin')) document.getElementById('detail-vin').textContent = car.vin || 'N/A';
            if (document.getElementById('detail-seller')) document.getElementById('detail-seller').textContent = car.seller_name || 'Local Seller';
            if (document.getElementById('detail-seller-phone')) document.getElementById('detail-seller-phone').textContent = car.seller_phone || 'N/A';
            if (document.getElementById('detail-seller-location')) document.getElementById('detail-seller-location').textContent = car.seller_location || 'UK';

            // Sale & Payment breakdown (Excel columns: Sold, Cash, West B, Card, Finance, P/X, Profit, Loss, Date Out)
            const soldInput = document.getElementById('detail-sold-price');
            const dateOutInput = document.getElementById('detail-date-out');
            const cashInput = document.getElementById('detail-pay-cash');
            const bankInput = document.getElementById('detail-pay-bank');
            const cardInput = document.getElementById('detail-pay-card');
            const finInput = document.getElementById('detail-pay-finance');
            const pxInput = document.getElementById('detail-pay-px');
            const saleBadge = document.getElementById('detail-sale-status-badge');
            const profitLossEl = document.getElementById('detail-actual-profit-loss');

            if (soldInput) soldInput.value = car.sold_price || '';
            if (dateOutInput) {
                const dateOut = car.date_out || car.sold_date;
                dateOutInput.value = dateOut ? dateOut.split('T')[0] : '';
            }
            if (cashInput) cashInput.value = car.payment_cash || '';
            if (bankInput) bankInput.value = car.payment_bank_transfer || '';
            if (cardInput) cardInput.value = car.payment_card || '';
            if (finInput) finInput.value = car.payment_finance || '';
            if (pxInput) pxInput.value = car.payment_part_exchange || '';

            if (saleBadge) {
                if (car.status === 'sold') {
                    saleBadge.className = 'status-pill status-sold';
                    saleBadge.textContent = 'SOLD';
                } else {
                    saleBadge.className = 'status-pill status-in_preparation';
                    saleBadge.textContent = 'IN STOCK';
                }
            }

            if (profitLossEl) {
                if (car.sold_price && Number(car.sold_price) > 0) {
                    const actualDiff = Number(car.sold_price) - totalCost;
                    if (actualDiff >= 0) {
                        profitLossEl.style.color = 'var(--color-success)';
                        profitLossEl.textContent = `+${window.ShowroomCars.formatCurrency(actualDiff)} (PROFIT)`;
                    } else {
                        profitLossEl.style.color = 'var(--color-danger)';
                        profitLossEl.textContent = `-${window.ShowroomCars.formatCurrency(Math.abs(actualDiff))} (LOSS)`;
                    }
                } else {
                    profitLossEl.style.color = 'var(--text-muted)';
                    profitLossEl.textContent = '—';
                }
            }

            // Expenses list
            const ledgerCont = document.getElementById('detail-expenses-list');
            if (ledgerCont) {
                ledgerCont.innerHTML = window.ShowroomExpenses.renderExpenseList(expenses);
            }

        } catch (err) {
            console.error('Failed to load car detail:', err);
            this.showToast('Error: ' + err.message, 'error');
        }
    }

    async handleSaveSaleDetails() {
        if (!this.currentCarId) return;
        try {
            const soldPriceVal = document.getElementById('detail-sold-price').value;
            const dateOutVal = document.getElementById('detail-date-out').value;
            const cashVal = document.getElementById('detail-pay-cash').value;
            const bankVal = document.getElementById('detail-pay-bank').value;
            const cardVal = document.getElementById('detail-pay-card').value;
            const finVal = document.getElementById('detail-pay-finance').value;
            const pxVal = document.getElementById('detail-pay-px').value;

            const updatePayload = {
                p_sold_price: soldPriceVal ? Number(soldPriceVal) : null,
                p_sold_date: dateOutVal ? dateOutVal : null,
                p_payment_cash: cashVal ? Number(cashVal) : 0,
                p_payment_bank_transfer: bankVal ? Number(bankVal) : 0,
                p_payment_card: cardVal ? Number(cardVal) : 0,
                p_payment_finance: finVal ? Number(finVal) : 0,
                p_payment_part_exchange: pxVal ? Number(pxVal) : 0
            };

            // If sold price is entered, auto-set status to 'sold'
            if (soldPriceVal && Number(soldPriceVal) > 0) {
                updatePayload.p_status = 'sold';
                document.getElementById('detail-status-select').value = 'sold';
            }

            await window.ShowroomCars.updateCar(this.currentCarId, updatePayload);
            await this.loadCarDetailData(this.currentCarId);
            await this.refreshDashboard();
            this.showToast('Sale & payment breakdown saved', 'success');
        } catch (err) {
            console.error('Failed to save sale details:', err);
            this.showToast('Error updating sale: ' + err.message, 'error');
        }
    }

    async handleAddExpenseSubmit(event) {
        event.preventDefault();
        if (!this.currentCarId) return;

        try {
            const expData = {
                category: document.getElementById('exp-cat').value,
                amount: document.getElementById('exp-amount').value,
                expense_date: document.getElementById('exp-date').value,
                description: document.getElementById('exp-desc').value,
                vendor_garage: document.getElementById('exp-vendor').value
            };

            await window.ShowroomExpenses.addExpense(this.currentCarId, expData);
            this.showToast(`Added expense of £${Number(expData.amount).toFixed(2)}!`, 'success');

            document.getElementById('exp-amount').value = '';
            document.getElementById('exp-desc').value = '';
            document.getElementById('exp-vendor').value = '';

            await this.loadCarDetailData(this.currentCarId);
            await this.refreshDashboard();
        } catch (err) {
            console.error('Failed to add expense:', err);
            this.showToast('Error recording expense: ' + err.message, 'error');
        }
    }

    async handleDeleteExpense(expenseId, event) {
        if (event) event.stopPropagation();
        if (!confirm('Remove this expense item?')) return;

        try {
            await window.ShowroomExpenses.deleteExpense(expenseId);
            this.showToast('Expense removed', 'success');
            await this.loadCarDetailData(this.currentCarId);
            await this.refreshDashboard();
        } catch (err) {
            console.error('Failed to delete expense:', err);
            this.showToast('Error: ' + err.message, 'error');
        }
    }

    async handleDetailStatusChange(newStatus) {
        if (!this.currentCarId) return;
        try {
            await window.ShowroomCars.updateCar(this.currentCarId, { p_status: newStatus });
            const saleBadge = document.getElementById('detail-sale-status-badge');
            if (saleBadge) {
                if (newStatus === 'sold') {
                    saleBadge.className = 'status-pill status-sold';
                    saleBadge.textContent = 'SOLD';
                } else {
                    saleBadge.className = 'status-pill status-in_preparation';
                    saleBadge.textContent = 'IN STOCK';
                }
            }
            this.showToast(`Status updated to ${window.ShowroomCars.getStatusLabel(newStatus)}`, 'success');
            await this.refreshDashboard();
        } catch (err) {
            console.error('Failed to update status:', err);
            this.showToast('Error updating status: ' + err.message, 'error');
        }
    }

    async handleTargetPriceUpdate(newPrice) {
        if (!this.currentCarId) return;
        try {
            const priceVal = newPrice ? Number(newPrice) : null;
            await window.ShowroomCars.updateCar(this.currentCarId, { p_target_sale_price: priceVal });
            await this.loadCarDetailData(this.currentCarId);
            await this.refreshDashboard();
            this.showToast('Target price updated', 'success');
        } catch (err) {
            console.error('Failed to update target price:', err);
            this.showToast('Error updating target price: ' + err.message, 'error');
        }
    }

    async handleDeleteCurrentCar() {
        if (!this.currentCarId) return;
        const car = this.currentCarSummary ? this.currentCarSummary.car : null;
        const reg = car ? car.registration_number : 'this car';

        if (!confirm(`Delete ${reg} and all associated expenses?`)) return;

        try {
            await window.ShowroomCars.deleteCar(this.currentCarId);
            this.closeModal('modal-car-detail');
            this.showToast(`Vehicle ${reg} deleted`, 'success');
            await this.refreshDashboard();
        } catch (err) {
            console.error('Failed to delete car:', err);
            this.showToast('Error: ' + err.message, 'error');
        }
    }

    // SETTINGS MODAL
    openSettingsModal() {
        const urlInput = document.getElementById('settings-url');
        const anonInput = document.getElementById('settings-anon');

        if (urlInput) urlInput.value = window.ShowroomConfig.getUrl();
        if (anonInput) anonInput.value = window.ShowroomConfig.getAnonKey();

        this.openModal('modal-supabase-settings');
    }

    async handleSaveSupabaseConfig(event) {
        event.preventDefault();
        const url = document.getElementById('settings-url').value;
        const anonKey = document.getElementById('settings-anon').value;

        window.ShowroomConfig.saveConfig(url, anonKey);
        window.ShowroomSupabase.init();

        this.closeModal('modal-supabase-settings');
        this.showToast('Connection settings saved!', 'success');
        await this.refreshDashboard();
    }

    async handleSignOut() {
        await window.ShowroomSupabase.signOut();
        window.location.href = 'login.html';
    }

    // MODAL & TOAST
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('open');
            document.body.style.overflow = 'hidden';
        }
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('open');
            document.body.style.overflow = '';
        }
    }

    closeAllModals() {
        document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
        document.body.style.overflow = '';
    }

    showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icon = type === 'success' ? '<i class="fa-solid fa-check"></i>' : '<i class="fa-solid fa-triangle-exclamation"></i>';
        toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-10px)';
            setTimeout(() => toast.remove(), 250);
        }, 3000);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.ShowroomApp = new ShowroomApp();
});
