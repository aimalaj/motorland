/**
 * Showroom Desktop App - Main Frontend Application Controller
 * Handles UI interactions, Supabase stock fetching, local billing & invoicing.
 */

// Enforce desktop environment or authenticated web preview (no unauthenticated free/demo access)
if (!window.desktopApi) {
    let previewUser = null;
    const previewConfig = {
        url: 'https://kzjzcphuzpgrbssgwcgj.supabase.co',
        key: 'sb_publishable_rpj64kGViN_96zQVweVWJg_cNpIGaAO'
    };
    window.desktopApi = {
        isElectron: false,
        platform: 'web',
        auth: {
            login: async (username, password) => {
                const res = await fetch(`${previewConfig.url}/functions/v1/auth-login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': previewConfig.key,
                        'Authorization': `Bearer ${previewConfig.key}`
                    },
                    body: JSON.stringify({
                        username: (username || '').trim(),
                        email: (username || '').includes('@') ? username.trim() : undefined,
                        password
                    })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.access_token) {
                    throw new Error(data.error || 'Invalid username or password.');
                }
                previewUser = data.user || { username };
                return { success: true, user: previewUser };
            },
            logout: async () => { previewUser = null; return { success: true }; },
            getUser: async () => previewUser
        },
        db: {
            getDeals: async () => JSON.parse(localStorage.getItem('showroom_local_deals') || '[]'),
            getDeal: async (id) => {
                const deals = JSON.parse(localStorage.getItem('showroom_local_deals') || '[]');
                return deals.find(d => d.id === id) || null;
            },
            saveDeal: async (deal) => {
                const deals = JSON.parse(localStorage.getItem('showroom_local_deals') || '[]');
                const id = deal.id || `deal_${Date.now()}`;
                const invoiceNumber = deal.invoiceNumber || `INV-${new Date().getFullYear()}-${String(deals.length + 1).padStart(4, '0')}`;
                const newDeal = { ...deal, id, invoiceNumber, createdAt: new Date().toISOString() };
                deals.unshift(newDeal);
                localStorage.setItem('showroom_local_deals', JSON.stringify(deals));
                return newDeal;
            },
            deleteDeal: async (id) => {
                let deals = JSON.parse(localStorage.getItem('showroom_local_deals') || '[]');
                deals = deals.filter(d => d.id !== id);
                localStorage.setItem('showroom_local_deals', JSON.stringify(deals));
                return true;
            },
            getInvoices: async () => {
                const deals = JSON.parse(localStorage.getItem('showroom_local_deals') || '[]');
                return deals.map(d => ({
                    invoiceNumber: d.invoiceNumber,
                    date: d.dealDate || d.createdAt,
                    customerName: d.customerName,
                    carReg: d.carReg,
                    carMakeModel: `${d.carMake || ''} ${d.carModel || ''}`.trim(),
                    salePrice: d.salePrice,
                    totalPaid: d.totalPaid,
                    balanceDue: d.balanceRemaining,
                    status: 'Issued'
                }));
            },
            getNextInvoiceNumber: async () => {
                const deals = JSON.parse(localStorage.getItem('showroom_local_deals') || '[]');
                return `INV-${new Date().getFullYear()}-${String(deals.length + 1).padStart(4, '0')}`;
            },
            getSettings: async () => {
                return JSON.parse(localStorage.getItem('showroom_settings') || JSON.stringify({
                    companyName: 'MotorLand Motors LTD',
                    addressLine1: '30 Lynn Road',
                    city: 'Ilford',
                    postcode: 'IG2 7DS',
                    phone: '07860281584',
                    email: 'sales@motorlandmotors.co.uk',
                    website: 'www.motorlandmotors.co.uk',
                    vatNumber: '',
                    companyRegNumber: '',
                    invoicePrefix: 'INV',
                    supabaseUrl: previewConfig.url,
                    supabaseAnonKey: previewConfig.key
                }));
            },
            saveSettings: async (s) => {
                localStorage.setItem('showroom_settings', JSON.stringify(s));
                return s;
            },
            getStoragePaths: async () => ({
                dataDir: 'Local PC Storage',
                invoicesDir: 'Downloads / Invoices'
            }),
            exportBackup: async () => ({
                deals: JSON.parse(localStorage.getItem('showroom_local_deals') || '[]')
            })
        },
        supabase: {
            testConnection: async () => ({ success: false, message: 'Available in desktop application.' }),
            getInventory: async () => [],
            getExpenses: async () => [],
            markSold: async (id, status) => ({ success: true, status })
        },
        exporter: {
            exportStock: async ({ format }) => {
                alert(`Exporting stock to ${format.toUpperCase()} is supported natively in the Desktop App.`);
                return { success: false, message: 'Desktop application required' };
            },
            openFile: async () => {},
            showInFolder: async () => {}
        },
        system: {
            openStorageFolder: async () => alert('Folder access is available in the desktop application.'),
            openInvoicesFolder: async () => alert('Folder access is available in the desktop application.'),
            chooseInvoicesFolder: async () => { alert('Folder selection is available in the desktop application.'); return { success: false, canceled: true }; },
            openPath: async () => alert('File access is available in the desktop application.')
        },
        invoice: {
            exportPdf: async () => ({ success: true }),
            printDirect: async () => window.print()
        },
        docs: {
            savePdf: async ({ htmlContent, filename }) => {
                const blob = new Blob([htmlContent], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename || 'document.html';
                a.click();
                URL.revokeObjectURL(url);
                return { success: true, fileName: filename, filePath: 'Downloads' };
            },
            print: async ({ htmlContent }) => {
                const w = window.open('', '_blank');
                if (w) {
                    w.document.write(htmlContent);
                    w.document.close();
                    w.focus();
                    w.print();
                }
                return { success: true };
            },
            openDownloads: async () => {
                alert('Downloads folder access is available in the desktop application.');
                return true;
            },
            getCarDocuments: async () => ({ success: true, documents: [] }),
            readFileData: async () => ({ success: false, message: 'Desktop application required' }),
            recordDocument: async () => ({ success: true })
        }
    };
}

class ShowroomDesktopApp {
    constructor() {
        this.stock = [];
        this.deals = [];
        this.invoices = [];
        this.settings = {};
        this.currentFilter = 'available';
        this.selectedCar = null;
        this.currentInvoiceHtml = '';
        this.lastFinalizedDeal = null;

        // Document Templates & Contracts Studio State
        this.currentDocTemplateId = 'sales-invoice';
        this.docCar = null;
        this.docCustomer = {};
        this.docConditions = {};
        this.currentDocHtml = '';

        document.addEventListener('DOMContentLoaded', () => this.init());
    }

    async init() {
        // Load initial date into form
        const dateInput = document.getElementById('invoice-date');
        if (dateInput) {
            dateInput.value = new Date().toISOString().split('T')[0];
        }

        await this.loadSettings();

        const user = window.desktopApi?.auth ? await window.desktopApi.auth.getUser() : null;
        if (!user) {
            this.showLoginScreen();
            return;
        }

        this.hideLoginScreen(user);
        await this.loadAuthenticatedWorkspace();
    }

    async loadAuthenticatedWorkspace() {
        await this.refreshStock();
        await this.loadInvoicesLedger();
        await this.prepareNextInvoiceNumber();
    }

    showLoginScreen() {
        const screen = document.getElementById('desktop-login-screen');
        if (screen) screen.style.display = 'flex';
        const form = document.getElementById('desktop-login-form');
        if (form) form.reset();
        const errBox = document.getElementById('desktop-login-error');
        if (errBox) errBox.style.display = 'none';
    }

    hideLoginScreen(user) {
        const screen = document.getElementById('desktop-login-screen');
        if (screen) screen.style.display = 'none';
        const userLabel = document.getElementById('desktop-active-user');
        if (userLabel && user) {
            userLabel.innerText = `Signed in: ${(user.username || user.email || 'Staff').toUpperCase()}`;
        }
    }

    async handleDesktopLogin(event) {
        event.preventDefault();
        const username = document.getElementById('desktop-login-username')?.value || '';
        const password = document.getElementById('desktop-login-password')?.value || '';
        const btn = document.getElementById('desktop-login-btn');
        const errBox = document.getElementById('desktop-login-error');

        if (errBox) errBox.style.display = 'none';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Logging in...</span>';
        }

        try {
            const res = await window.desktopApi.auth.login(username, password);
            this.hideLoginScreen(res.user);
            await this.loadAuthenticatedWorkspace();
        } catch (err) {
            if (errBox) {
                errBox.innerText = err.message || 'Invalid username or password.';
                errBox.style.display = 'block';
            }
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> <span>Login</span>';
            }
        }
    }

    async handleDesktopLogout() {
        if (window.desktopApi?.auth) {
            await window.desktopApi.auth.logout();
        }
        this.stock = [];
        this.selectedCar = null;
        this.renderStockGrid();
        this.showLoginScreen();
    }

    // --- NAVIGATION ---
    switchView(viewId) {
        document.querySelectorAll('.view-panel').forEach(panel => panel.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));

        const targetPanel = document.getElementById(viewId);
        const targetNav = document.querySelector(`.nav-item[data-view="${viewId}"]`);

        if (targetPanel) targetPanel.classList.add('active');
        if (targetNav) targetNav.classList.add('active');

        const titles = {
            'view-stock': 'Stock',
            'view-billing': 'Close Deal & Billing Studio',
            'view-invoices': 'Local Invoices & Sales Ledger',
            'view-settings': 'Dealership Profile & Storage Settings'
        };
        const titleEl = document.getElementById('page-title');
        if (titleEl) titleEl.innerText = titles[viewId] || 'Showroom Desktop Studio';

        if (viewId === 'view-invoices') {
            this.loadInvoicesLedger();
        } else if (viewId === 'view-settings') {
            this.populateSettingsForm();
        } else if (viewId === 'view-billing') {
            this.prepareNextInvoiceNumber();
        }
    }

    // --- STOCK MANAGEMENT (SUPABASE) ---
    async refreshStock() {
        const refreshIcon = document.getElementById('refresh-icon');
        if (refreshIcon) refreshIcon.classList.add('fa-spin');

        try {
            const inventory = await window.desktopApi.supabase.getInventory();
            this.stock = inventory || [];
            this.renderStockGrid();
            this.populateCarSelectDropdown();
            this.updateStockStats();
            this.showToast('Stock list updated', 'success');
        } catch (err) {
            console.error('Failed to load stock:', err);
            this.showToast('Could not load stock: ' + err.message, 'error');
        } finally {
            if (refreshIcon) refreshIcon.classList.remove('fa-spin');
        }
    }

    updateStockStats() {
        const available = this.stock.filter(c => c.status !== 'sold');
        const sold = this.stock.filter(c => c.status === 'sold');
        const inPrep = this.stock.filter(c => c.status === 'in_preparation');

        const totalValue = available.reduce((sum, c) => sum + (parseFloat(c.target_sale_price || c.purchase_price) || 0), 0);

        document.getElementById('stat-avail-count').innerText = available.length;
        document.getElementById('stat-stock-value').innerText = BillingEngine.formatCurrency(totalValue);
        document.getElementById('stat-prep-count').innerText = inPrep.length;
        document.getElementById('stat-sold-count').innerText = sold.length;

        document.getElementById('stock-count-badge').innerText = available.length;
    }

    setStockFilter(filter) {
        this.currentFilter = filter;
        document.querySelectorAll('.filter-tabs .filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
        });
        this.renderStockGrid();
    }

    filterStock() {
        this.renderStockGrid();
    }

    getFilteredStock() {
        const query = (document.getElementById('stock-search')?.value || '').toLowerCase().trim();

        return this.stock.filter(car => {
            // Status tab filter
            if (this.currentFilter === 'available') {
                if (car.status === 'sold') return false;
            } else if (this.currentFilter !== 'all') {
                if (car.status !== this.currentFilter) return false;
            }

            // Search query filter
            if (query) {
                const reg = (car.registration_number || '').toLowerCase();
                const make = (car.make || '').toLowerCase();
                const model = (car.model || '').toLowerCase();
                const year = String(car.year || '');
                if (!reg.includes(query) && !make.includes(query) && !model.includes(query) && !year.includes(query)) {
                    return false;
                }
            }

            return true;
        });
    }

    toggleStockExportMenu() {
        const menu = document.getElementById('stock-export-menu');
        if (menu) {
            menu.style.display = (menu.style.display === 'none' || !menu.style.display) ? 'block' : 'none';
        }
    }

    closeStockExportMenu() {
        const menu = document.getElementById('stock-export-menu');
        if (menu) menu.style.display = 'none';
    }

    async exportStock(format = 'xlsx') {
        this.closeStockExportMenu();
        const fmtName = format === 'xlsx' ? 'Microsoft Excel (.xlsx)' : 'CSV (.csv)';
        this.showToast(`Exporting stock to ${fmtName} with car specs, expenses, sellers & buyers...`, 'info');

        try {
            // Ensure stock is available
            let cars = this.stock;
            if (!cars || cars.length === 0) {
                cars = await window.desktopApi.supabase.getInventory();
                this.stock = cars || [];
            }

            const result = await window.desktopApi.exporter.exportStock({
                format,
                filter: this.currentFilter || 'all',
                customCars: cars
            });

            if (result && result.success) {
                this.showToast(`Successfully exported ${result.carCount} vehicles to ${result.fileName}!`, 'success');
                this.showExportSuccessModal(result);
            } else {
                throw new Error(result?.message || 'Export failed');
            }
        } catch (err) {
            console.error('Failed to export stock:', err);
            this.showToast('Export failed: ' + err.message, 'error');
        }
    }

    showExportSuccessModal(result) {
        const modal = document.getElementById('modal-export-success');
        if (!modal) return;

        const filenameEl = document.getElementById('export-modal-filename');
        const summaryEl = document.getElementById('export-modal-summary');
        const pathEl = document.getElementById('export-modal-path');
        const openFileBtn = document.getElementById('export-btn-open-file');
        const openFolderBtn = document.getElementById('export-btn-open-folder');

        if (filenameEl) filenameEl.innerText = result.fileName;
        if (summaryEl) summaryEl.innerText = `${result.carCount} vehicles • ${result.expenseCount} itemized expenses • ${result.soldCount} buyer records`;
        if (pathEl) pathEl.innerText = result.filePath;

        if (openFileBtn) {
            openFileBtn.onclick = async () => {
                await window.desktopApi.exporter.openFile(result.filePath);
            };
        }
        if (openFolderBtn) {
            openFolderBtn.onclick = async () => {
                await window.desktopApi.exporter.showInFolder(result.filePath);
            };
        }

        modal.classList.add('active');
    }

    closeExportSuccessModal() {
        const modal = document.getElementById('modal-export-success');
        if (modal) modal.classList.remove('active');
    }

    renderPlateHtml(plate) {
        const formatted = BillingEngine.formatUkPlate(plate);
        return `
            <div class="uk-plate-badge">
                <div class="uk-plate-flag">🇬🇧<span>UK</span></div>
                <div class="uk-plate-text">${formatted}</div>
            </div>
        `;
    }

    renderStockGrid() {
        const grid = document.getElementById('cars-grid');
        if (!grid) return;

        const filtered = this.getFilteredStock();
        if (filtered.length === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 48px; background: var(--bg-surface); border-radius: var(--radius-lg); border: 1px dashed var(--border-color); color: var(--text-muted);">
                    <i class="fa-solid fa-car" style="font-size: 36px; margin-bottom: 12px; color: var(--text-muted);"></i>
                    <p style="font-size: 15px; font-weight: 600;">No vehicles match your filter</p>
                    <p style="font-size: 13px;">Check other filter tabs or search queries.</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = filtered.map(car => {
            const targetPrice = car.target_sale_price ? BillingEngine.formatCurrency(car.target_sale_price) : 'Not Set';
            const boughtPrice = BillingEngine.formatCurrency(car.purchase_price || car.bought_amount || 0);
            const totalCost = car.total_cost ? BillingEngine.formatCurrency(car.total_cost) : boughtPrice;
            const isSold = car.status === 'sold';

            const statusClass = car.status || 'in_stock';
            const statusLabel = {
                'in_stock': 'In Stock',
                'ready_for_sale': 'Ready For Sale',
                'in_preparation': 'In Prep',
                'reserved': 'Reserved',
                'sold': 'Sold'
            }[car.status] || car.status;

            return `
                <div class="vehicle-card" data-car-id="${car.id}">
                    <div class="vehicle-card-top">
                        ${this.renderPlateHtml(car.registration_number)}
                        <span class="status-badge ${statusClass}">
                            <i class="fa-solid ${isSold ? 'fa-check' : 'fa-circle-dot'}" style="font-size: 8px;"></i>
                            ${statusLabel}
                        </span>
                    </div>

                    <div>
                        <div class="vehicle-title">${car.make} ${car.model}</div>
                        <div class="vehicle-meta-tags">
                            <span class="meta-pill"><i class="fa-solid fa-calendar"></i> ${car.year}</span>
                            <span class="meta-pill"><i class="fa-solid fa-gauge"></i> ${Number(car.mileage || 0).toLocaleString()} mi</span>
                            <span class="meta-pill"><i class="fa-solid fa-gas-pump"></i> ${car.fuel_type || 'Petrol'}</span>
                            <span class="meta-pill"><i class="fa-solid fa-gear"></i> ${car.transmission || 'Manual'}</span>
                        </div>
                    </div>

                    <div class="vehicle-finances">
                        <div class="fin-col">
                            <span class="fin-label">Bought</span>
                            <span class="fin-value">${boughtPrice}</span>
                        </div>
                        <div class="fin-col">
                            <span class="fin-label">Total Cost</span>
                            <span class="fin-value">${totalCost}</span>
                        </div>
                        <div class="fin-col">
                            <span class="fin-label">Advert Price</span>
                            <span class="fin-value highlight">${targetPrice}</span>
                        </div>
                    </div>

                    <div class="vehicle-card-footer">
                        <span style="font-size: 11.5px; color: var(--text-muted);">
                            <i class="fa-solid fa-id-card"></i> INV: ${car.buyer_investor_code || 'AB'}
                        </span>
                        <div style="display: flex; gap: 6px;">
                            <button class="btn btn-secondary btn-sm" onclick="App.openDocGenerator('${car.id}')" title="Generate Invoices, PDI or Handover Docs">
                                <i class="fa-solid fa-file-signature"></i> Create Docs
                            </button>
                            ${!isSold ? `
                                <button class="btn btn-primary btn-sm" onclick="App.startBillingForCar('${car.id}')">
                                    <i class="fa-solid fa-file-invoice-dollar"></i> Bill Vehicle
                                </button>
                            ` : `
                                <button class="btn btn-secondary btn-sm" onclick="App.openSoldCarDocs('${car.id}', '${car.registration_number}', '')" title="Review Created & Printed Documents on Local PC" style="background: rgba(2, 132, 199, 0.15); border-color: rgba(2, 132, 199, 0.4); color: #38bdf8; font-weight: 600;">
                                    <i class="fa-solid fa-folder-open"></i> Review Docs
                                </button>
                            `}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    populateCarSelectDropdown() {
        const select = document.getElementById('deal-car-select');
        if (!select) return;

        const currentVal = select.value;
        select.innerHTML = '<option value="">-- Choose vehicle from stock --</option>';

        this.stock.forEach(car => {
            const plate = BillingEngine.formatUkPlate(car.registration_number);
            const isSold = car.status === 'sold';
            const option = document.createElement('option');
            option.value = car.id;
            option.textContent = `${plate} - ${car.year} ${car.make} ${car.model} ${isSold ? '(SOLD)' : ''}`;
            select.appendChild(option);
        });

        if (currentVal) {
            select.value = currentVal;
        }
    }

    // --- BILLING / DEAL CLOSING ---
    startNewDeal() {
        this.selectedCar = null;
        const form = document.getElementById('deal-form');
        if (form) form.reset();

        document.getElementById('selected-car-badge').innerText = 'None Selected';
        document.getElementById('selected-car-preview').style.display = 'none';

        const dateInput = document.getElementById('invoice-date');
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

        this.switchView('view-billing');
        this.prepareNextInvoiceNumber();
        this.recalculate();
    }

    startBillingForCar(carId) {
        this.switchView('view-billing');
        const select = document.getElementById('deal-car-select');
        if (select) {
            select.value = carId;
            this.onCarSelected(carId);
        }
    }

    onCarSelected(carId) {
        const car = this.stock.find(c => c.id === carId);
        this.selectedCar = car || null;

        const previewBox = document.getElementById('selected-car-preview');
        const badge = document.getElementById('selected-car-badge');

        if (!car) {
            if (previewBox) previewBox.style.display = 'none';
            if (badge) badge.innerText = 'None Selected';
            return;
        }

        if (badge) {
            badge.innerText = car.registration_number ? BillingEngine.formatUkPlate(car.registration_number) : 'Selected';
        }

        if (previewBox) {
            previewBox.style.display = 'block';
            document.getElementById('preview-plate-box').innerHTML = this.renderPlateHtml(car.registration_number);
            document.getElementById('preview-car-title').innerText = `${car.year} ${car.make} ${car.model}`;
            document.getElementById('preview-car-meta').innerHTML = `
                <span><i class="fa-solid fa-gauge"></i> ${Number(car.mileage || 0).toLocaleString()} mi</span>
                <span><i class="fa-solid fa-palette"></i> ${car.color || 'Silver'}</span>
                <span><i class="fa-solid fa-bolt"></i> ${car.engine_size || '2.0L'}</span>
                <span><i class="fa-solid fa-gas-pump"></i> ${car.fuel_type || 'Petrol'}</span>
                <span><i class="fa-solid fa-calendar-check"></i> MOT: ${car.mot_expiry || 'Valid'}</span>
            `;
        }

        // Auto-fill price if target price exists and price input is empty or 0
        const priceInput = document.getElementById('price-vehicle');
        if (priceInput && (!priceInput.value || parseFloat(priceInput.value) === 0)) {
            priceInput.value = car.target_sale_price || car.purchase_price || '';
        }

        this.recalculate();
    }

    async prepareNextInvoiceNumber() {
        try {
            const nextNum = await window.desktopApi.db.getNextInvoiceNumber();
            const previewInput = document.getElementById('invoice-preview-num');
            if (previewInput) {
                previewInput.value = nextNum;
            }
        } catch (e) {
            console.warn('Could not fetch next invoice number:', e);
        }
    }

    recalculate() {
        const vehiclePrice = document.getElementById('price-vehicle')?.value || 0;
        const warrantyPrice = document.getElementById('price-warranty')?.value || 0;
        const adminFee = 0; // Fixed £250 admin fee is already included in Vehicle Sale Price
        const pxAllowance = document.getElementById('px-allowance')?.value || 0;
        const depositPaid = document.getElementById('pay-deposit')?.value || 0;

        const paymentCash = document.getElementById('pay-cash')?.value || 0;
        const paymentBank = document.getElementById('pay-bank')?.value || 0;
        const paymentCard = document.getElementById('pay-card')?.value || 0;
        const paymentFinance = document.getElementById('pay-finance')?.value || 0;

        const calc = BillingEngine.calculateDeal({
            vehiclePrice,
            warrantyPrice,
            adminFee,
            otherAddons: 0,
            partExchangeValue: pxAllowance,
            depositPaid,
            paymentCash,
            paymentBank,
            paymentCard,
            paymentFinance
        });

        // Update settlement summary card
        document.getElementById('summary-vehicle-price').innerText = BillingEngine.formatCurrency(calc.vehiclePrice);
        document.getElementById('summary-addons').innerText = BillingEngine.formatCurrency(calc.warrantyPrice + calc.adminFee);
        document.getElementById('summary-subtotal').innerText = BillingEngine.formatCurrency(calc.subtotal);
        document.getElementById('summary-px').innerText = `-${BillingEngine.formatCurrency(calc.partExchangeValue)}`;
        document.getElementById('summary-net-payable').innerText = BillingEngine.formatCurrency(calc.netTotalPayable);
        document.getElementById('summary-deposit').innerText = `-${BillingEngine.formatCurrency(calc.depositPaid)}`;
        document.getElementById('summary-direct-paid').innerText = BillingEngine.formatCurrency(calc.directPayments);
        document.getElementById('summary-balance').innerText = BillingEngine.formatCurrency(calc.balanceRemaining);

        // Update reconciliation badge
        const badge = document.getElementById('reconciliation-badge');
        if (badge) {
            badge.className = `reconciliation-badge ${calc.settlementStatus}`;
            if (calc.settlementStatus === 'settled') {
                badge.innerHTML = `<i class="fa-solid fa-check-circle"></i> Fully Settled & Reconciled`;
            } else if (calc.settlementStatus === 'unsettled') {
                badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Balance Due: ${BillingEngine.formatCurrency(calc.balanceRemaining)}`;
            } else {
                badge.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Overpaid by: ${BillingEngine.formatCurrency(Math.abs(calc.balanceRemaining))}`;
            }
        }

        return calc;
    }

    collectDealData() {
        const carId = document.getElementById('deal-car-select')?.value;
        const car = this.stock.find(c => c.id === carId) || this.selectedCar || {};

        const invoiceNumber = document.getElementById('invoice-preview-num')?.value;
        const dealDate = document.getElementById('invoice-date')?.value || new Date().toISOString().split('T')[0];

        const customerName = document.getElementById('cust-name')?.value.trim();
        const customerPhone = document.getElementById('cust-phone')?.value.trim();
        const customerEmail = document.getElementById('cust-email')?.value.trim();
        const customerAddress = document.getElementById('cust-address')?.value.trim();
        const customerPostcode = document.getElementById('cust-postcode')?.value.trim().toUpperCase();
        const customerIdNumber = document.getElementById('cust-id-num')?.value.trim();

        const pxReg = (document.getElementById('px-reg')?.value || '').trim().toUpperCase();
        const pxModel = document.getElementById('px-model')?.value.trim();
        const financeCompany = document.getElementById('finance-company')?.value.trim();
        const warrantyTerms = document.getElementById('warranty-terms')?.value.trim();

        const calc = this.recalculate();

        return {
            carId: car.id || null,
            carReg: car.registration_number || '',
            carMake: car.make || '',
            carModel: car.model || '',
            carYear: car.year || '',
            carColor: car.color || 'Silver',
            carEngine: car.engine_size || '',
            carTransmission: car.transmission || '',
            carFuel: car.fuel_type || '',
            carMileage: car.mileage || 0,
            carVin: car.vin || '',
            carMot: car.mot_expiry || '',

            invoiceNumber,
            dealDate,

            customerName,
            customerPhone,
            customerEmail,
            customerAddress,
            customerPostcode,
            customerIdNumber,

            vehiclePrice: calc.vehiclePrice,
            warrantyPrice: calc.warrantyPrice,
            adminFee: calc.adminFee,
            otherAddons: 0,
            subtotal: calc.subtotal,

            partExchangeReg: pxReg,
            partExchangeMakeModel: pxModel,
            partExchangeValue: calc.partExchangeValue,

            netTotalPayable: calc.netTotalPayable,
            depositPaid: calc.depositPaid,

            paymentCash: calc.paymentCash,
            paymentBank: calc.paymentBank,
            paymentCard: calc.paymentCard,
            paymentFinance: calc.paymentFinance,
            financeCompany,

            directPayments: calc.directPayments,
            totalPaid: calc.totalPaid,
            balanceRemaining: calc.balanceRemaining,
            settlementStatus: calc.settlementStatus,

            warrantyTerms
        };
    }

    async handleFinalizeDeal(e) {
        if (e) e.preventDefault();

        const dealData = this.collectDealData();
        if (!dealData.customerName || !dealData.customerPhone) {
            this.showToast('Please enter customer name and phone number', 'error');
            return;
        }

        if (!dealData.vehiclePrice || dealData.vehiclePrice <= 0) {
            this.showToast('Please enter a valid agreed vehicle sale price', 'error');
            return;
        }

        const syncStatusChoice = document.getElementById('supabase-sync-status')?.value || 'sold';

        try {
            // 1. SAVE LOCALLY (Zero cloud leakage)
            const savedDeal = await window.desktopApi.db.saveDeal(dealData);
            this.lastFinalizedDeal = savedDeal;

            // 2. GENERATE & SAVE PDF TO LOCAL PC DISK
            this.currentInvoiceHtml = BillingEngine.generateInvoiceHtml(savedDeal, this.settings);
            const pdfFilename = `${savedDeal.invoiceNumber}_${savedDeal.carReg || 'SALE'}.pdf`.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
            const pdfRes = await window.desktopApi.invoice.exportPdf({
                htmlContent: this.currentInvoiceHtml,
                invoiceNumber: savedDeal.invoiceNumber,
                filename: pdfFilename,
                carId: savedDeal.carId,
                carReg: savedDeal.carReg,
                dealId: savedDeal.id
            });
            if (pdfRes && pdfRes.success === false) {
                throw new Error(pdfRes.message || 'Could not save invoice PDF');
            }

            // 3. UPDATE ONLINE STOCK STATUS ONLY
            if (dealData.carId) {
                try {
                    await window.desktopApi.supabase.markSold(dealData.carId, syncStatusChoice);
                    this.showToast(`Vehicle status updated to '${syncStatusChoice}'`, 'info');
                } catch (supabaseErr) {
                    console.error('Online status update error:', supabaseErr);
                    this.showToast('Saved on this PC, but online status update failed: ' + supabaseErr.message, 'error');
                }
            }

            // 4. SHOW SUCCESS MODAL & RELOAD
            document.getElementById('success-invoice-num').innerText = savedDeal.invoiceNumber;
            document.getElementById('success-car-desc').innerText = `${savedDeal.carYear || ''} ${savedDeal.carMake || ''} ${savedDeal.carModel || ''} (${BillingEngine.formatUkPlate(savedDeal.carReg)})`;
            document.getElementById('success-status-text').innerText = syncStatusChoice;

            document.getElementById('modal-deal-success').classList.add('active');

            // Refresh stock and ledger in the background
            await this.refreshStock();
            await this.loadInvoicesLedger();

        } catch (err) {
            console.error('Failed to finalize deal:', err);
            this.showToast('Error saving deal: ' + err.message, 'error');
        }
    }

    async handleSaveOfflineDeal() {
        const dealData = this.collectDealData();
        if (!dealData.customerName) {
            this.showToast('Please enter customer name', 'error');
            return;
        }

        try {
            const savedDeal = await window.desktopApi.db.saveDeal(dealData);
            this.lastFinalizedDeal = savedDeal;
            this.currentInvoiceHtml = BillingEngine.generateInvoiceHtml(savedDeal, this.settings);

            const pdfFilename = `${savedDeal.invoiceNumber}_${savedDeal.carReg || 'OFFLINE'}.pdf`.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
            const pdfRes = await window.desktopApi.invoice.exportPdf({
                htmlContent: this.currentInvoiceHtml,
                invoiceNumber: savedDeal.invoiceNumber,
                filename: pdfFilename,
                carId: savedDeal.carId,
                carReg: savedDeal.carReg,
                dealId: savedDeal.id
            });
            if (pdfRes && pdfRes.success === false) {
                throw new Error(pdfRes.message || 'Could not save invoice PDF');
            }

            this.showToast('Deal and invoice saved on this PC', 'success');
            await this.loadInvoicesLedger();
            this.viewInvoice(savedDeal.invoiceNumber);
        } catch (err) {
            this.showToast('Failed to save deal: ' + err.message, 'error');
        }
    }

    // --- INVOICES LEDGER ---
    async loadInvoicesLedger() {
        try {
            this.deals = await window.desktopApi.db.getDeals();
            this.renderInvoicesTable();
            this.updateLedgerStats();
            document.getElementById('invoice-count-badge').innerText = this.deals.length;
        } catch (err) {
            console.error('Failed to load local deals:', err);
        }
    }

    updateLedgerStats() {
        const totalRevenue = this.deals.reduce((sum, d) => sum + (parseFloat(d.netTotalPayable || d.salePrice) || 0), 0);
        const cashTotal = this.deals.reduce((sum, d) => sum + (parseFloat(d.paymentCash) || 0), 0);
        const bankTotal = this.deals.reduce((sum, d) => sum + (parseFloat(d.paymentBank) || 0), 0);

        document.getElementById('ledger-total-revenue').innerText = BillingEngine.formatCurrency(totalRevenue);
        document.getElementById('ledger-total-invoices').innerText = this.deals.length;
        document.getElementById('ledger-cash-collected').innerText = BillingEngine.formatCurrency(cashTotal);
        document.getElementById('ledger-bank-collected').innerText = BillingEngine.formatCurrency(bankTotal);
    }

    filterInvoices() {
        this.renderInvoicesTable();
    }

    renderInvoicesTable() {
        const tbody = document.getElementById('invoices-table-body');
        if (!tbody) return;

        const query = (document.getElementById('invoice-search')?.value || '').toLowerCase().trim();

        const filtered = this.deals.filter(deal => {
            if (!query) return true;
            const invNum = (deal.invoiceNumber || '').toLowerCase();
            const cust = (deal.customerName || '').toLowerCase();
            const reg = (deal.carReg || '').toLowerCase();
            const make = (deal.carMake || '').toLowerCase();
            return invNum.includes(query) || cust.includes(query) || reg.includes(query) || make.includes(query);
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 36px; color: var(--text-muted);">
                        <i class="fa-solid fa-receipt" style="font-size: 28px; margin-bottom: 8px; display: block;"></i>
                        No local invoices recorded yet. Deals finalized on this PC will appear here.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(deal => {
            const dateStr = deal.dealDate ? new Date(deal.dealDate).toLocaleDateString('en-GB') : '-';
            const price = BillingEngine.formatCurrency(deal.netTotalPayable || deal.salePrice || 0);
            const paid = BillingEngine.formatCurrency(deal.totalPaid || 0);
            const balance = deal.balanceRemaining ? BillingEngine.formatCurrency(deal.balanceRemaining) : '£0.00';
            const plate = BillingEngine.formatUkPlate(deal.carReg);

            const isSettled = !deal.balanceRemaining || Math.abs(deal.balanceRemaining) < 0.01;

            return `
                <tr>
                    <td style="font-family: var(--font-mono); font-weight: 700; color: var(--color-primary);">${deal.invoiceNumber}</td>
                    <td>${dateStr}</td>
                    <td><strong>${deal.customerName || 'Private Buyer'}</strong></td>
                    <td>
                        <span style="background: var(--color-plate-yellow); color: #000; font-weight: 900; padding: 2px 6px; border-radius: 4px; font-size: 11px;">
                            ${plate || 'NO REG'}
                        </span>
                        <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">${deal.carMake || ''} ${deal.carModel || ''}</div>
                    </td>
                    <td style="font-weight: 700;">${price}</td>
                    <td style="color: var(--color-success); font-weight: 600;">${paid}</td>
                    <td style="${isSettled ? 'color: var(--text-muted);' : 'color: var(--color-danger); font-weight: 700;'}">${balance}</td>
                    <td>
                        <span class="status-badge ${isSettled ? 'ready_for_sale' : 'in_preparation'}">
                            ${isSettled ? 'Settled' : 'Balance Due'}
                        </span>
                    </td>
                    <td style="text-align: right; white-space: nowrap;">
                        <button class="btn btn-secondary btn-sm" onclick="App.openSoldCarDocs('${deal.carId || ''}', '${deal.carReg || ''}', '${deal.invoiceNumber || ''}')" title="Review All Sold Car Documents Created & Saved on PC" style="background: rgba(2, 132, 199, 0.15); border-color: rgba(2, 132, 199, 0.4); color: #38bdf8; font-weight: 600;">
                            <i class="fa-solid fa-folder-open"></i>
                            <span>Docs</span>
                        </button>
                        <button class="btn btn-secondary btn-sm" onclick="App.viewInvoice('${deal.invoiceNumber}')" title="View & Print Invoice">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                        <button class="btn btn-secondary btn-sm" onclick="App.printInvoiceByNumber('${deal.invoiceNumber}')" title="Print Directly">
                            <i class="fa-solid fa-print"></i>
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="App.deleteDealPrompt('${deal.id}')" title="Delete from local ledger">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // --- INVOICE PREVIEW & ACTIONS ---
    viewInvoice(invoiceNumber) {
        const deal = this.deals.find(d => d.invoiceNumber === invoiceNumber) || this.lastFinalizedDeal;
        if (!deal) return;

        this.lastFinalizedDeal = deal;
        this.currentInvoiceHtml = BillingEngine.generateInvoiceHtml(deal, this.settings);

        document.getElementById('preview-modal-title').innerText = `Sales Invoice: ${deal.invoiceNumber}`;
        const iframe = document.getElementById('invoice-preview-frame');
        if (iframe) {
            iframe.srcdoc = this.currentInvoiceHtml;
        }

        document.getElementById('modal-invoice-preview').classList.add('active');
    }

    closeInvoiceModal() {
        document.getElementById('modal-invoice-preview').classList.remove('active');
    }

    async printCurrentInvoice() {
        if (!this.currentInvoiceHtml) return;
        const res = await window.desktopApi.invoice.printDirect({
            htmlContent: this.currentInvoiceHtml,
            docTitle: this.lastFinalizedDeal ? `Invoice ${this.lastFinalizedDeal.invoiceNumber}` : 'Sales Invoice'
        });
        if (res && res.success === false) {
            this.showToast('Print failed: ' + res.message, 'error');
        }
    }

    async exportCurrentInvoicePdf() {
        if (!this.lastFinalizedDeal || !this.currentInvoiceHtml) return;
        const res = await window.desktopApi.invoice.exportPdf({
            htmlContent: this.currentInvoiceHtml,
            invoiceNumber: this.lastFinalizedDeal.invoiceNumber,
            carId: this.lastFinalizedDeal.carId,
            carReg: this.lastFinalizedDeal.carReg,
            dealId: this.lastFinalizedDeal.id
        });

        if (res && res.success) {
            this.showToast(`Invoice PDF saved: ${res.fileName}`, 'success');
        } else {
            this.showToast('PDF Export failed: ' + (res?.message || 'Unknown error'), 'error');
        }
    }

    async printInvoiceByNumber(invoiceNumber) {
        const deal = this.deals.find(d => d.invoiceNumber === invoiceNumber);
        if (!deal) return;
        const html = BillingEngine.generateInvoiceHtml(deal, this.settings);
        const res = await window.desktopApi.invoice.printDirect({
            htmlContent: html,
            docTitle: `Invoice ${invoiceNumber}`
        });
        if (res && res.success === false) {
            this.showToast('Print failed: ' + res.message, 'error');
        }
    }

    async deleteDealPrompt(dealId) {
        if (!confirm('Are you sure you want to delete this invoice record from this local PC? (This cannot be undone)')) {
            return;
        }
        await window.desktopApi.db.deleteDeal(dealId);
        this.showToast('Deal record deleted from local PC', 'info');
        await this.loadInvoicesLedger();
    }

    // --- SUCCESS MODAL ACTIONS ---
    closeSuccessModal() {
        document.getElementById('modal-deal-success').classList.remove('active');
        this.switchView('view-stock');
    }

    viewFromSuccessModal() {
        document.getElementById('modal-deal-success').classList.remove('active');
        if (this.lastFinalizedDeal) {
            this.viewInvoice(this.lastFinalizedDeal.invoiceNumber);
        }
    }

    printFromSuccessModal() {
        if (this.currentInvoiceHtml) {
            this.printCurrentInvoice();
        }
    }

    // --- SETTINGS & SYSTEM HANDLERS ---
    async loadSettings() {
        try {
            this.settings = await window.desktopApi.db.getSettings();
            const paths = await window.desktopApi.db.getStoragePaths();
            this.storagePaths = paths;
        } catch (e) {
            console.error('Failed to load settings:', e);
        }
    }

    populateSettingsForm() {
        if (!this.settings) return;
        document.getElementById('set-company-name').value = this.settings.companyName || '';
        document.getElementById('set-tagline').value = this.settings.companyTagline || '';
        document.getElementById('set-comp-reg').value = this.settings.companyRegNumber || '';
        document.getElementById('set-vat-no').value = this.settings.vatNumber || '';
        document.getElementById('set-address1').value = this.settings.addressLine1 || '';
        document.getElementById('set-address2').value = this.settings.addressLine2 || '';
        document.getElementById('set-city').value = this.settings.city || '';
        document.getElementById('set-postcode').value = this.settings.postcode || '';
        document.getElementById('set-phone').value = this.settings.phone || '';
        document.getElementById('set-email').value = this.settings.email || '';
        document.getElementById('set-supabase-url').value = this.settings.supabaseUrl || '';
        document.getElementById('set-supabase-key').value = this.settings.supabaseAnonKey || '';

        if (this.storagePaths) {
            document.getElementById('set-data-path').value = this.storagePaths.dataDir || '';
            document.getElementById('set-invoices-path').value = this.storagePaths.invoicesDir || '';
        }
    }

    async saveSettings() {
        const updated = {
            companyName: document.getElementById('set-company-name')?.value.trim(),
            companyTagline: document.getElementById('set-tagline')?.value.trim(),
            companyRegNumber: document.getElementById('set-comp-reg')?.value.trim(),
            vatNumber: document.getElementById('set-vat-no')?.value.trim(),
            addressLine1: document.getElementById('set-address1')?.value.trim(),
            addressLine2: document.getElementById('set-address2')?.value.trim(),
            city: document.getElementById('set-city')?.value.trim(),
            postcode: document.getElementById('set-postcode')?.value.trim(),
            phone: document.getElementById('set-phone')?.value.trim(),
            email: document.getElementById('set-email')?.value.trim(),
            supabaseUrl: document.getElementById('set-supabase-url')?.value.trim(),
            supabaseAnonKey: document.getElementById('set-supabase-key')?.value.trim()
        };

        try {
            this.settings = await window.desktopApi.db.saveSettings(updated);
            this.showToast('Dealership settings saved successfully', 'success');
        } catch (e) {
            this.showToast('Failed to save settings: ' + e.message, 'error');
        }
    }

    async testSupabaseConnection() {
        try {
            const res = await window.desktopApi.supabase.testConnection();
            if (res.success) {
                this.showToast('Connected to showroom stock service!', 'success');
            } else {
                this.showToast('Connection failed: ' + res.message, 'error');
            }
        } catch (e) {
            this.showToast('Connection test error: ' + e.message, 'error');
        }
    }

    openDataFolder() {
        window.desktopApi.system.openStorageFolder();
    }

    openInvoicesFolder() {
        window.desktopApi.system.openInvoicesFolder();
    }

    async chooseInvoicesFolder() {
        try {
            const res = await window.desktopApi.system.chooseInvoicesFolder();
            if (res && res.success && res.folderPath) {
                if (!this.storagePaths) this.storagePaths = {};
                this.storagePaths.invoicesDir = res.folderPath;
                this.settings.customInvoicesDir = res.folderPath;
                const input = document.getElementById('set-invoices-path');
                if (input) input.value = res.folderPath;
                this.showToast('PDF invoice save folder updated', 'success');
            }
        } catch (err) {
            this.showToast('Could not change folder: ' + err.message, 'error');
        }
    }

    async exportFullBackup() {
        try {
            const backup = await window.desktopApi.db.exportBackup();
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", `Showroom_Billing_Backup_${new Date().toISOString().split('T')[0]}.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            this.showToast('Full backup downloaded successfully', 'success');
        } catch (e) {
            this.showToast('Failed to export backup: ' + e.message, 'error');
        }
    }

    toggleTheme() {
        const root = document.documentElement;
        const currentTheme = root.getAttribute('data-theme') || 'dark';
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', nextTheme);

        const icon = document.getElementById('theme-icon');
        if (icon) {
            icon.className = nextTheme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
        }
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            'success': 'fa-circle-check',
            'error': 'fa-circle-exclamation',
            'info': 'fa-circle-info'
        };

        toast.innerHTML = `
            <i class="fa-solid ${icons[type] || 'fa-bell'}"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            setTimeout(() => toast.remove(), 250);
        }, 3500);
    }

    // =========================================================================
    // DOCUMENT TEMPLATES & CONTRACTS STUDIO METHODS
    // =========================================================================

    openDocGenerator(carId = null, templateId = null) {
        // Resolve car from param, selection, or first in stock
        let targetCar = null;
        if (carId) {
            targetCar = this.stock.find(c => c.id === carId);
        } else if (this.selectedCar) {
            targetCar = this.selectedCar;
        } else if (this.stock.length > 0) {
            targetCar = this.stock[0];
        }

        this.docCar = targetCar || null;

        // Set active template
        if (templateId) {
            this.currentDocTemplateId = templateId;
        } else if (!this.currentDocTemplateId) {
            this.currentDocTemplateId = 'sales-invoice';
        }

        const template = DocTemplates.getTemplateById(this.currentDocTemplateId);
        this.docConditions = { ...template.defaultConditions };

        // Pull customer data from billing form if present, else keep existing
        const custNameInput = document.getElementById('cust-name');
        if (custNameInput && custNameInput.value) {
            this.docCustomer = {
                name: document.getElementById('cust-name')?.value || '',
                phone: document.getElementById('cust-phone')?.value || '',
                email: document.getElementById('cust-email')?.value || '',
                idNum: document.getElementById('cust-id-num')?.value || '',
                address: document.getElementById('cust-address')?.value || '',
                postcode: document.getElementById('cust-postcode')?.value || '',
                price: document.getElementById('price-vehicle')?.value || '',
                deposit: document.getElementById('pay-deposit')?.value || ''
            };
        } else if (!this.docCustomer.name) {
            this.docCustomer = {
                name: '',
                phone: '',
                email: '',
                idNum: '',
                address: '',
                postcode: '',
                price: this.docCar ? (this.docCar.target_sale_price || this.docCar.purchase_price || '') : '',
                deposit: 250
            };
        }

        // Sync inputs in quick drawer
        const qName = document.getElementById('doc-quick-name');
        const qPhone = document.getElementById('doc-quick-phone');
        const qPostcode = document.getElementById('doc-quick-postcode');
        const qAddress = document.getElementById('doc-quick-address');
        const qPrice = document.getElementById('doc-quick-price');
        const qDeposit = document.getElementById('doc-quick-deposit');

        if (qName) qName.value = this.docCustomer.name || '';
        if (qPhone) qPhone.value = this.docCustomer.phone || '';
        if (qPostcode) qPostcode.value = this.docCustomer.postcode || '';
        if (qAddress) qAddress.value = this.docCustomer.address || '';
        if (qPrice) qPrice.value = this.docCustomer.price || (this.docCar?.target_sale_price || this.docCar?.purchase_price || '');
        if (qDeposit) qDeposit.value = this.docCustomer.deposit || 250;

        this.populateDocCarDropdown();
        this.renderDocTemplateList();
        this.renderDocConditions();
        this.refreshDocPreview();

        const modal = document.getElementById('modal-doc-generator');
        if (modal) {
            modal.classList.add('active');
        }
    }

    openDocGeneratorFromBilling(templateId = null) {
        const carSelect = document.getElementById('deal-car-select');
        const carId = carSelect?.value || this.selectedCar?.id;

        // Sync directly from current billing form
        this.docCustomer = {
            name: document.getElementById('cust-name')?.value || '',
            phone: document.getElementById('cust-phone')?.value || '',
            email: document.getElementById('cust-email')?.value || '',
            idNum: document.getElementById('cust-id-num')?.value || '',
            address: document.getElementById('cust-address')?.value || '',
            postcode: document.getElementById('cust-postcode')?.value || '',
            price: document.getElementById('price-vehicle')?.value || '',
            deposit: document.getElementById('pay-deposit')?.value || '250',
            partExchangeValue: document.getElementById('px-allowance')?.value || '0',
            pxReg: document.getElementById('px-reg')?.value || '',
            pxModel: document.getElementById('px-model')?.value || '',
            paymentCash: document.getElementById('pay-cash')?.value || 0,
            paymentBank: document.getElementById('pay-bank')?.value || 0,
            paymentCard: document.getElementById('pay-card')?.value || 0,
            paymentFinance: document.getElementById('pay-finance')?.value || 0,
            warrantyTerms: document.getElementById('warranty-terms')?.value || ''
        };

        this.openDocGenerator(carId, templateId);
    }

    closeDocModal() {
        const modal = document.getElementById('modal-doc-generator');
        if (modal) {
            modal.classList.remove('active');
        }
    }

    populateDocCarDropdown() {
        const select = document.getElementById('doc-car-select');
        const badge = document.getElementById('doc-modal-car-badge');
        if (!select) return;

        select.innerHTML = '<option value="">-- Choose vehicle from stock --</option>';
        this.stock.forEach(car => {
            const plate = BillingEngine.formatUkPlate(car.registration_number);
            const isSold = car.status === 'sold';
            const opt = document.createElement('option');
            opt.value = car.id;
            opt.textContent = `${plate} - ${car.year} ${car.make} ${car.model} ${isSold ? '(SOLD)' : ''}`;
            select.appendChild(opt);
        });

        if (this.docCar && this.docCar.id) {
            select.value = this.docCar.id;
            if (badge) {
                badge.innerText = BillingEngine.formatUkPlate(this.docCar.registration_number);
                badge.style.display = 'inline-block';
            }
        } else {
            select.value = '';
            if (badge) {
                badge.innerText = 'No Car Selected';
            }
        }
    }

    onDocCarChanged(carId) {
        const car = this.stock.find(c => c.id === carId);
        this.docCar = car || null;

        const badge = document.getElementById('doc-modal-car-badge');
        if (badge) {
            badge.innerText = car ? BillingEngine.formatUkPlate(car.registration_number) : 'No Car Selected';
        }

        const qPrice = document.getElementById('doc-quick-price');
        if (qPrice && (!qPrice.value || parseFloat(qPrice.value) === 0)) {
            qPrice.value = car?.target_sale_price || car?.purchase_price || '';
            this.docCustomer.price = qPrice.value;
        }

        this.refreshDocPreview();
    }

    renderDocTemplateList() {
        const container = document.getElementById('doc-template-list');
        if (!container) return;

        container.innerHTML = DocTemplates.templates.map(t => {
            const isActive = t.id === this.currentDocTemplateId;
            return `
                <div class="doc-template-card ${isActive ? 'active' : ''}" onclick="App.selectDocTemplate('${t.id}')">
                    <div class="doc-template-icon">
                        <i class="fa-solid ${t.icon}"></i>
                    </div>
                    <div class="doc-template-info">
                        <div class="doc-template-name">${t.title}</div>
                        <div class="doc-template-badge">${t.badge}</div>
                    </div>
                    ${isActive ? '<i class="fa-solid fa-chevron-right" style="color: var(--color-primary); font-size: 11px;"></i>' : ''}
                </div>
            `;
        }).join('');
    }

    selectDocTemplate(templateId) {
        this.currentDocTemplateId = templateId;
        const template = DocTemplates.getTemplateById(templateId);
        this.docConditions = { ...template.defaultConditions };

        this.renderDocTemplateList();
        this.renderDocConditions();
        this.refreshDocPreview();
    }

    renderDocConditions() {
        const container = document.getElementById('doc-conditions-group');
        if (!container) return;

        const tmplId = this.currentDocTemplateId;
        const cond = this.docConditions;

        let html = '';

        if (tmplId === 'sales-invoice' || tmplId === 'import-distance-invoice' || tmplId === 'import-sales-invoice' || tmplId === 'distance-sales-invoice') {
            const isDistance = cond.isDistance !== undefined ? cond.isDistance : (cond.distanceNotice !== false);
            const isImport = cond.isImport !== undefined ? cond.isImport : (cond.importMileage !== false);

            const isPresetImportDistance = isDistance && isImport;
            const isPresetImportSales = !isDistance && isImport;
            const isPresetDistanceSales = isDistance && !isImport;
            const isPresetUkShowroom = !isDistance && !isImport;

            html = `
                <!-- QUICK SALE TYPE PRESETS -->
                <div class="doc-presets-container">
                    <div class="doc-presets-title">
                        <span><i class="fa-solid fa-sliders"></i> Sale Configuration Presets</span>
                        <span style="font-size: 9.5px; color: var(--text-muted);">Quick 1-Click</span>
                    </div>
                    <div class="doc-presets-grid">
                        <button type="button" class="doc-preset-btn ${isPresetImportDistance ? 'active' : ''}" onclick="App.applyDocPreset('import-distance')" title="Japanese / Overseas import sold via distance (14-day cancellation + import mileage note)">
                            <i class="fa-solid fa-plane-arrival" style="color: #3b82f6;"></i>
                            <span>Import Distance</span>
                        </button>
                        <button type="button" class="doc-preset-btn ${isPresetImportSales ? 'active' : ''}" onclick="App.applyDocPreset('import-sales')" title="Import vehicle sold in showroom (import mileage disclaimer, no distance note)">
                            <i class="fa-solid fa-store" style="color: #10b981;"></i>
                            <span>Import Showroom</span>
                        </button>
                        <button type="button" class="doc-preset-btn ${isPresetDistanceSales ? 'active' : ''}" onclick="App.applyDocPreset('distance-sales')" title="UK domestic vehicle sold via distance (14-day cancellation, warranted mileage)">
                            <i class="fa-solid fa-truck" style="color: #f59e0b;"></i>
                            <span>UK Distance</span>
                        </button>
                        <button type="button" class="doc-preset-btn ${isPresetUkShowroom ? 'active' : ''}" onclick="App.applyDocPreset('showroom-standard')" title="UK domestic vehicle sold in showroom (standard dealership terms)">
                            <i class="fa-solid fa-car" style="color: #8b5cf6;"></i>
                            <span>UK Showroom</span>
                        </button>
                    </div>
                </div>

                <!-- INDIVIDUAL DYNAMIC VARIATION CHECKBOXES -->
                <label class="doc-checkbox-row">
                    <input type="checkbox" ${isDistance ? 'checked' : ''} onchange="App.onConditionToggle('isDistance', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Distance Sale (14-Day Cancellation Notice)</strong>
                        <span class="doc-checkbox-desc">Adds "*Distance sell Note: The customer has 14 days after delivery of the goods to cancel the order." above Declaration on Page 2</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${isImport ? 'checked' : ''} onchange="App.onConditionToggle('isImport', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Import Vehicle (Unconfirmed Mileage Disclaimer)</strong>
                        <span class="doc-checkbox-desc">Appends "NOTE: Unconfirmed and not warranted mileage because of import" on Page 1</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.carPlay ? 'checked' : ''} onchange="App.onConditionToggle('carPlay', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>£200 CarPlay / Multimedia Screen Upgrade</strong>
                        <span class="doc-checkbox-desc">Adds "• £200 = Car play screen (fitted)" clause on Page 1</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.adminFee !== false ? 'checked' : ''} onchange="App.onConditionToggle('adminFee', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Include £250 Admin Fee</strong>
                        <span class="doc-checkbox-desc">Adds "• Admin Charges £250, included in total car price (Not refundable)" on Page 1</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.warranty6M !== false ? 'checked' : ''} onchange="App.onConditionToggle('warranty6M', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>6-Month Warranty Clause</strong>
                        <span class="doc-checkbox-desc">Engine & gearbox coverage with customer garage return responsibility on Page 1</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.includePartExchange !== false ? 'checked' : ''} onchange="App.onConditionToggle('includePartExchange', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Part-Exchange Trade-In Section</strong>
                        <span class="doc-checkbox-desc">Renders part-exchange trade-in details or N/A on Page 1</span>
                    </div>
                </label>

                <div class="form-group" style="margin-top: 8px; margin-bottom: 0;">
                    <label style="font-size: 11px; color: var(--text-secondary); display: block; margin-bottom: 3px;">Invoice Comments (shown with Admin Fee &amp; Warranty)</label>
                    <textarea class="doc-quick-input" rows="3" placeholder="Add any invoice notes or comments..." oninput="App.onConditionTextChange('invoiceComment', this.value)">${(cond.invoiceComment || '').replace(/</g, '&lt;')}</textarea>
                </div>
            `;
        } else if (tmplId === 'trade-invoice') {
            html = `
                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.tradeClearanceNotice !== false ? 'checked' : ''} onchange="App.onConditionToggle('tradeClearanceNotice', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Trade Clearance & No Warranty Banner</strong>
                        <span class="doc-checkbox-desc">Highlights discounted rates, P/X clearance, and strict no-return banner</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.sparesRepairNotice !== false ? 'checked' : ''} onchange="App.onConditionToggle('sparesRepairNotice', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Spares & Repair Faults Responsibility</strong>
                        <span class="doc-checkbox-desc">Known/unknown faults are trade customer responsibility</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.adminFee !== false ? 'checked' : ''} onchange="App.onConditionToggle('adminFee', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Include £250 Admin Fee</strong>
                        <span class="doc-checkbox-desc">Standard motor trade admin charge</span>
                    </div>
                </label>
            `;
        } else if (tmplId === 'pdi-pads') {
            html = `
                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.allSatisfactory !== false ? 'checked' : ''} onchange="App.onConditionToggle('allSatisfactory', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Pre-Fill All 20 Systems Satisfactory (✓)</strong>
                        <span class="doc-checkbox-desc">Instantly checks all inspection items as passed workshop standards</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.includeDiagram !== false ? 'checked' : ''} onchange="App.onConditionToggle('includeDiagram', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Include Vehicle Inspection Outline Diagram</strong>
                        <span class="doc-checkbox-desc">Top-down vector car diagram for bodywork / glass marks</span>
                    </div>
                </label>

                <div class="form-group" style="margin-top: 8px; margin-bottom: 0;">
                    <label style="font-size: 11px; color: var(--text-secondary); display: block; margin-bottom: 3px;">Comments / Recommendations (up to 4 lines)</label>
                    <textarea class="doc-quick-input" rows="4" placeholder="Enter PDI comments or recommendations..." oninput="App.onConditionTextChange('pdiComments', this.value)">${(cond.pdiComments !== undefined ? cond.pdiComments : 'Full PDI workshop safety check completed. Fluid levels inspected & road test verified.\nTyres and braking systems meet required safety standards.').replace(/</g, '&lt;')}</textarea>
                </div>
            `;
        } else if (tmplId === 'customer-certificate') {
            html = `
                <div style="font-size: 11px; font-weight: 600; margin-bottom: 4px; color: var(--text-secondary);">Delivery Handover Answers:</div>
                <div style="display: flex; flex-direction: column; gap: 6px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface); padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border-color);">
                        <span style="font-size: 11.5px;">Received Keys & Locking Nut:</span>
                        <div style="display: flex; gap: 6px;">
                            <label style="font-size: 11px;"><input type="radio" name="certKeys" ${cond.receivedKeys !== 'NO' ? 'checked' : ''} onchange="App.onConditionToggle('receivedKeys', 'YES')"> YES</label>
                            <label style="font-size: 11px;"><input type="radio" name="certKeys" ${cond.receivedKeys === 'NO' ? 'checked' : ''} onchange="App.onConditionToggle('receivedKeys', 'NO')"> NO</label>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface); padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border-color);">
                        <span style="font-size: 11.5px;">PDI Content Acknowledged:</span>
                        <div style="display: flex; gap: 6px;">
                            <label style="font-size: 11px;"><input type="radio" name="certPdi" ${cond.pdiAware !== 'NO' ? 'checked' : ''} onchange="App.onConditionToggle('pdiAware', 'YES')"> YES</label>
                            <label style="font-size: 11px;"><input type="radio" name="certPdi" ${cond.pdiAware === 'NO' ? 'checked' : ''} onchange="App.onConditionToggle('pdiAware', 'NO')"> NO</label>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface); padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border-color);">
                        <span style="font-size: 11.5px;">Controls Explained:</span>
                        <div style="display: flex; gap: 6px;">
                            <label style="font-size: 11px;"><input type="radio" name="certControls" ${cond.controlsExplained !== 'NO' ? 'checked' : ''} onchange="App.onConditionToggle('controlsExplained', 'YES')"> YES</label>
                            <label style="font-size: 11px;"><input type="radio" name="certControls" ${cond.controlsExplained === 'NO' ? 'checked' : ''} onchange="App.onConditionToggle('controlsExplained', 'NO')"> NO</label>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface); padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border-color);">
                        <span style="font-size: 11.5px;">If No, Shown on Similar Vehicle:</span>
                        <div style="display: flex; gap: 6px;">
                            <label style="font-size: 11px;"><input type="radio" name="certShownSimilar" ${cond.shownSimilar === 'YES' ? 'checked' : ''} onchange="App.onConditionToggle('shownSimilar', 'YES')"> YES</label>
                            <label style="font-size: 11px;"><input type="radio" name="certShownSimilar" ${cond.shownSimilar !== 'YES' ? 'checked' : ''} onchange="App.onConditionToggle('shownSimilar', 'NO')"> NO</label>
                        </div>
                    </div>
                </div>

                <label class="doc-checkbox-row" style="margin-top: 6px;">
                    <input type="checkbox" ${cond.mileageDisclaimer !== false ? 'checked' : ''} onchange="App.onConditionToggle('mileageDisclaimer', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>CRA 2015 £1/Mile Deduction Terms</strong>
                        <span class="doc-checkbox-desc">Applies statutory deduction per completed mile upon return</span>
                    </div>
                </label>

                <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface); padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border-color); margin-top: 6px;">
                    <span style="font-size: 11.5px;">GDPR Marketing:</span>
                    <div style="display: flex; gap: 6px;">
                        <label style="font-size: 11px;"><input type="radio" name="certGdpr" ${cond.gdprConsent !== 'NO_CONSENT' ? 'checked' : ''} onchange="App.onConditionToggle('gdprConsent', 'CONSENT')"> Consent</label>
                        <label style="font-size: 11px;"><input type="radio" name="certGdpr" ${cond.gdprConsent === 'NO_CONSENT' ? 'checked' : ''} onchange="App.onConditionToggle('gdprConsent', 'NO_CONSENT')"> No Consent</label>
                    </div>
                </div>
            `;
        } else if (tmplId === 'customer-certificate-non-runners') {
            html = `
                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.unroadworthyWaiver !== false ? 'checked' : ''} onchange="App.onConditionToggle('unroadworthyWaiver', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Unroadworthy & Scrap Declaration</strong>
                        <span class="doc-checkbox-desc">Confirms vehicle cannot be used on roads until repaired & valid MOT obtained</span>
                    </div>
                </label>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.over18 !== false ? 'checked' : ''} onchange="App.onConditionToggle('over18', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Over 18 Age Affirmation</strong>
                        <span class="doc-checkbox-desc">Customer acknowledges legal capacity to purchase</span>
                    </div>
                </label>
            `;
        } else if (tmplId === 'non-refundable-deposit') {
            html = `
                <div class="form-group" style="margin-bottom: 8px;">
                    <label style="font-size: 11px; color: var(--text-secondary); display: block; margin-bottom: 2px;">Holding Window (Days)</label>
                    <input type="number" class="doc-quick-input" value="${cond.holdingDays || 10}" min="1" max="30" onchange="App.onConditionToggle('holdingDays', parseInt(this.value) || 10)">
                </div>

                <label class="doc-checkbox-row">
                    <input type="checkbox" ${cond.adminFeeLiability !== false ? 'checked' : ''} onchange="App.onConditionToggle('adminFeeLiability', this.checked)">
                    <div class="doc-checkbox-label">
                        <strong>Vehicle Prep & Storage Expense Liability</strong>
                        <span class="doc-checkbox-desc">Customer remains liable for incurred expenses if withdrawing</span>
                    </div>
                </label>
            `;
        }

        container.innerHTML = html;
    }

    onConditionToggle(key, value) {
        this.docConditions[key] = value;
        // Synchronize dual keys for distance and import
        if (key === 'isDistance') {
            this.docConditions.distanceNotice = value;
        } else if (key === 'distanceNotice') {
            this.docConditions.isDistance = value;
        } else if (key === 'isImport') {
            this.docConditions.importMileage = value;
        } else if (key === 'importMileage') {
            this.docConditions.isImport = value;
        }
        this.renderDocConditions();
        this.refreshDocPreview();
    }

    onConditionTextChange(key, value) {
        // Update preview without re-rendering sidebar so textarea keeps cursor focus
        this.docConditions[key] = value;
        this.refreshDocPreview();
    }

    applyDocPreset(presetKey) {
        if (presetKey === 'import-distance') {
            this.docConditions.isDistance = true;
            this.docConditions.distanceNotice = true;
            this.docConditions.isImport = true;
            this.docConditions.importMileage = true;
        } else if (presetKey === 'import-sales') {
            this.docConditions.isDistance = false;
            this.docConditions.distanceNotice = false;
            this.docConditions.isImport = true;
            this.docConditions.importMileage = true;
        } else if (presetKey === 'distance-sales') {
            this.docConditions.isDistance = true;
            this.docConditions.distanceNotice = true;
            this.docConditions.isImport = false;
            this.docConditions.importMileage = false;
        } else if (presetKey === 'showroom-standard') {
            this.docConditions.isDistance = false;
            this.docConditions.distanceNotice = false;
            this.docConditions.isImport = false;
            this.docConditions.importMileage = false;
        }
        this.renderDocConditions();
        this.refreshDocPreview();
    }

    resetDocConditions() {
        const tmpl = DocTemplates.getTemplateById(this.currentDocTemplateId);
        this.docConditions = { ...tmpl.defaultConditions };
        this.renderDocConditions();
        this.refreshDocPreview();
    }

    onDocQuickDataChange() {
        this.docCustomer = {
            name: document.getElementById('doc-quick-name')?.value || '',
            phone: document.getElementById('doc-quick-phone')?.value || '',
            postcode: document.getElementById('doc-quick-postcode')?.value || '',
            address: document.getElementById('doc-quick-address')?.value || '',
            price: document.getElementById('doc-quick-price')?.value || '',
            deposit: document.getElementById('doc-quick-deposit')?.value || '250',
            pxReg: (document.getElementById('doc-quick-px-reg')?.value || '').trim().toUpperCase(),
            pxModel: (document.getElementById('doc-quick-px-model')?.value || '').trim(),
            partExchangeValue: parseFloat(document.getElementById('doc-quick-px-value')?.value || 0) || 0
        };

        this.refreshDocPreview();
    }

    refreshDocPreview() {
        const frame = document.getElementById('doc-preview-frame');
        const countBadge = document.getElementById('doc-page-count-badge');
        const titleEl = document.getElementById('doc-modal-title');

        const template = DocTemplates.getTemplateById(this.currentDocTemplateId);

        if (titleEl) {
            titleEl.innerText = template.title;
        }
        if (countBadge) {
            countBadge.innerText = template.badge;
        }

        // Deal financial payload
        const dealData = {
            salePrice: this.docCustomer.price || this.docCar?.target_sale_price || this.docCar?.purchase_price || 0,
            depositPaid: this.docCustomer.deposit || 250,
            amountPaid: this.docCustomer.deposit || 250,
            paymentMethod: 'Bank Transfer / Card',
            partExchangeValue: this.docCustomer.partExchangeValue || 0,
            pxReg: this.docCustomer.pxReg || '',
            pxModel: this.docCustomer.pxModel || ''
        };

        const html = DocTemplates.generateDocumentHtml(
            this.currentDocTemplateId,
            this.docCar || {},
            this.docCustomer || {},
            dealData,
            this.settings || {},
            this.docConditions || {}
        );

        this.currentDocHtml = html;

        if (frame) {
            frame.srcdoc = html;
        }
    }

    async saveCurrentDocToDownloads() {
        if (!this.currentDocHtml) {
            this.showToast('Please open or refresh a document first', 'error');
            return;
        }

        const template = DocTemplates.getTemplateById(this.currentDocTemplateId);
        const reg = (this.docCar?.registration_number || 'VEHICLE').replace(/[^a-zA-Z0-9]/g, '');
        const cleanTitle = template.title.replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `${reg}_${cleanTitle}_${Date.now()}.pdf`;

        this.showToast(`Generating ${template.title} PDF for Downloads...`, 'info');

        try {
            const res = await window.desktopApi.docs.savePdf({
                htmlContent: this.currentDocHtml,
                filename: filename,
                carId: this.docCar?.id || null,
                carReg: this.docCar?.registration_number || '',
                docType: this.currentDocTemplateId,
                docTitle: template.title
            });

            if (res && res.success) {
                this.showToast(`Saved PDF: ${res.fileName}`, 'success');
            } else {
                throw new Error(res?.message || 'Export failed');
            }
        } catch (err) {
            console.error('Failed to save document PDF:', err);
            this.showToast('Failed to save PDF: ' + err.message, 'error');
        }
    }

    async printCurrentDoc() {
        if (!this.currentDocHtml) {
            this.showToast('Please open or refresh a document first', 'error');
            return;
        }

        const template = DocTemplates.getTemplateById(this.currentDocTemplateId);

        try {
            const res = await window.desktopApi.docs.print({
                htmlContent: this.currentDocHtml,
                docTitle: `${template.title} - ${this.docCar?.registration_number || 'Print'}`,
                carId: this.docCar?.id || null,
                carReg: this.docCar?.registration_number || '',
                docType: this.currentDocTemplateId
            });
            if (res && res.success === false) {
                throw new Error(res.message || 'Print failed');
            }
            this.showToast(`Print window opened for A4 paper`, 'info');
        } catch (err) {
            console.error('Failed to print document:', err);
            this.showToast('Print failed: ' + err.message, 'error');
        }
    }

    async openDownloadsFolder() {
        try {
            await window.desktopApi.docs.openDownloads();
            this.showToast('Opened Downloads folder', 'success');
        } catch (err) {
            this.showToast('Could not open Downloads folder: ' + err.message, 'error');
        }
    }

    // --- SOLD CAR DOCUMENTS REVIEW & DIRECT PC PREVIEW ---
    async openSoldCarDocs(carId, carReg = '', invoiceNumber = '') {
        const modal = document.getElementById('modal-sold-car-docs');
        if (!modal) return;

        // Try to find car details from stock or deals
        const car = this.stock.find(c => c.id === carId || c.registration_number === carReg) || {};
        const deal = this.deals.find(d => (carId && d.carId === carId) || (carReg && d.carReg === carReg) || (invoiceNumber && d.invoiceNumber === invoiceNumber)) || {};

        this.currentSoldCarReview = { car, deal, carId, carReg: carReg || car.registration_number || '', invoiceNumber: invoiceNumber || deal.invoiceNumber || '' };
        this.currentPreviewDocPath = null;

        // Header info
        const titleEl = document.getElementById('sold-docs-car-title');
        const plateEl = document.getElementById('sold-docs-plate-box');
        const buyerEl = document.getElementById('sold-docs-buyer-desc');

        if (titleEl) {
            const make = car.make || deal.carMake || 'Vehicle';
            const model = car.model || deal.carModel || '';
            const year = car.year || deal.carYear || '';
            titleEl.innerText = `${year} ${make} ${model}`.trim() || 'Sold Vehicle Documents';
        }

        if (plateEl) {
            const regToDisplay = carReg || car.registration_number || deal.carReg || 'ENFC-129';
            plateEl.innerHTML = this.renderPlateHtml(regToDisplay);
        }

        if (buyerEl) {
            const buyerName = deal.customerName || 'Recorded Buyer';
            const inv = invoiceNumber || deal.invoiceNumber || 'INV-2026-0001';
            const date = deal.dealDate ? new Date(deal.dealDate).toLocaleDateString('en-GB') : 'Nov 2026';
            buyerEl.innerText = `Buyer: ${buyerName} • Invoice: ${inv} • Sold: ${date}`;
        }

        modal.classList.add('active');

        // Fetch documents from PC
        await this.reloadSoldCarDocuments();
    }

    async reloadSoldCarDocuments() {
        const listEl = document.getElementById('sold-docs-list');
        const countBadge = document.getElementById('sold-docs-count-badge');
        if (listEl) {
            listEl.innerHTML = `
                <div style="padding: 24px; text-align: center; color: var(--text-secondary);">
                    <i class="fa-solid fa-spinner fa-spin" style="font-size: 20px; margin-bottom: 8px;"></i>
                    <div>Scanning local PC storage and Downloads folder...</div>
                </div>
            `;
        }

        const { carId, carReg, invoiceNumber } = this.currentSoldCarReview || {};

        try {
            const res = await window.desktopApi.docs.getCarDocuments({ carId, carReg, invoiceNumber });
            const docs = (res && res.success) ? res.documents : [];
            this.currentSoldDocsList = docs;

            if (countBadge) {
                countBadge.innerText = `${docs.length} Found on PC`;
            }

            if (!listEl) return;

            if (docs.length === 0) {
                listEl.innerHTML = `
                    <div style="padding: 24px; text-align: center; color: var(--text-muted);">
                        <i class="fa-solid fa-folder-open" style="font-size: 24px; margin-bottom: 8px; opacity: 0.5;"></i>
                        <div style="font-size: 13px; font-weight: 600;">No saved documents found on PC</div>
                        <div style="font-size: 11.5px; margin-top: 4px;">Use Document Studio to generate & save A4 PDF contracts.</div>
                    </div>
                `;
                this.clearSoldDocPreview();
                return;
            }

            listEl.innerHTML = docs.map((doc, idx) => {
                const isSelected = idx === 0;
                const isPdf = (doc.fileName || '').toLowerCase().endsWith('.pdf');
                const icon = isPdf ? 'fa-file-pdf' : 'fa-file-lines';
                const iconColor = isPdf ? '#ef4444' : '#38bdf8';
                const locClass = doc.location === 'Downloads' ? 'badge-dl' : 'badge-inv';

                return `
                    <div class="sold-doc-item ${isSelected ? 'active' : ''}" 
                         id="sold-doc-item-${idx}" 
                         onclick="App.selectSoldDocument('${doc.filePath.replace(/\\/g, '\\\\')}', ${idx})">
                        <div style="display: flex; gap: 10px; align-items: flex-start;">
                            <div class="sold-doc-icon" style="color: ${iconColor};">
                                <i class="fa-solid ${icon}"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <div class="sold-doc-title">${doc.docTitle}</div>
                                <div class="sold-doc-filename" title="${doc.fileName}">${doc.fileName}</div>
                                <div class="sold-doc-meta">
                                    <span>${doc.fileSizeFormatted}</span>
                                    <span>•</span>
                                    <span>${new Date(doc.createdAt).toLocaleDateString('en-GB')}</span>
                                    <span class="sold-doc-loc-badge ${locClass}">${doc.location}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            // Automatically preview the first document
            if (docs.length > 0) {
                this.selectSoldDocument(docs[0].filePath, 0);
            }
        } catch (err) {
            console.error('Failed to load sold car documents:', err);
            if (listEl) {
                listEl.innerHTML = `<div style="padding: 16px; color: var(--color-danger); text-align: center;">Error scanning documents: ${err.message}</div>`;
            }
        }
    }

    async selectSoldDocument(filePath, index) {
        document.querySelectorAll('.sold-doc-item').forEach(el => el.classList.remove('active'));
        const activeEl = document.getElementById(`sold-doc-item-${index}`);
        if (activeEl) activeEl.classList.add('active');

        this.currentPreviewDocPath = filePath;

        const doc = (this.currentSoldDocsList || []).find(d => d.filePath === filePath);
        const titleEl = document.getElementById('sold-preview-title');
        const pathEl = document.getElementById('sold-preview-path');
        const sizeBadge = document.getElementById('sold-preview-size-badge');
        const iframe = document.getElementById('sold-doc-preview-frame');

        if (titleEl) titleEl.innerText = doc ? doc.docTitle : (filePath.split('/').pop() || filePath);
        if (pathEl) {
            pathEl.innerText = filePath;
            pathEl.title = filePath;
        }
        if (sizeBadge) sizeBadge.innerText = doc ? `${doc.fileSizeFormatted} • Stored on Local PC` : 'Local File';

        if (!iframe) return;

        iframe.style.display = 'none';
        const loadingEl = document.getElementById('sold-preview-loading');
        if (loadingEl) {
            loadingEl.style.display = 'flex';
            loadingEl.innerHTML = `
                <div style="text-align: center; color: var(--text-secondary); padding: 40px;">
                    <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; margin-bottom: 10px;"></i>
                    <div>Loading local file from PC disk...</div>
                </div>
            `;
        }

        try {
            // Read file directly from local PC disk (NO Supabase, NO re-rendering!)
            const res = await window.desktopApi.docs.readFileData(filePath);
            if (res && res.success && res.dataUrl) {
                iframe.src = res.dataUrl;
                iframe.style.display = 'block';
                if (loadingEl) loadingEl.style.display = 'none';
            } else {
                throw new Error(res?.message || 'Could not read local file data');
            }
        } catch (err) {
            console.error('Failed to preview document from disk:', err);
            if (loadingEl) {
                loadingEl.innerHTML = `
                    <div style="text-align: center; color: var(--color-danger); padding: 40px;">
                        <i class="fa-solid fa-triangle-exclamation" style="font-size: 28px; margin-bottom: 10px;"></i>
                        <div style="font-size: 14px; font-weight: 600;">Could not embed preview: ${err.message}</div>
                        <div style="font-size: 12px; color: var(--text-secondary); margin-top: 6px;">You can still open and print this file directly via system viewer.</div>
                        <button class="btn btn-secondary btn-sm" onclick="App.openSoldDocInDefaultApp()" style="margin-top: 14px;">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i> Open in System PDF Viewer
                        </button>
                    </div>
                `;
            }
        }
    }

    clearSoldDocPreview() {
        const iframe = document.getElementById('sold-doc-preview-frame');
        if (iframe) iframe.src = 'about:blank';
        this.currentPreviewDocPath = null;
    }

    closeSoldCarDocsModal() {
        const modal = document.getElementById('modal-sold-car-docs');
        if (modal) modal.classList.remove('active');
        this.clearSoldDocPreview();
    }

    async openSoldDocInDefaultApp() {
        if (!this.currentPreviewDocPath) return;
        try {
            await window.desktopApi.exporter.openFile(this.currentPreviewDocPath);
            this.showToast('Opened document in system viewer', 'info');
        } catch (e) {
            this.showToast('Could not open file: ' + e.message, 'error');
        }
    }

    async showSoldDocInFolder() {
        if (!this.currentPreviewDocPath) return;
        try {
            await window.desktopApi.exporter.showInFolder(this.currentPreviewDocPath);
            this.showToast('Revealed file in folder', 'info');
        } catch (e) {
            this.showToast('Could not reveal file: ' + e.message, 'error');
        }
    }
}

// Global App Instance
window.App = new ShowroomDesktopApp();
