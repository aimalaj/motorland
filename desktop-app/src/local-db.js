/**
 * Showroom Desktop App - Local PC Database Storage Engine
 * Stores all customer deals, invoices, and billing records strictly on the local machine.
 * ZERO billing / customer data is sent to the live cloud database.
 */

const fs = require('fs');
const path = require('path');
let electronApp = null;
try {
    const electron = require('electron');
    if (electron && typeof electron === 'object' && electron.app) {
        electronApp = electron.app;
    }
} catch (e) {}

class LocalDatabase {
    constructor(customDataDir = null) {
        // Default to app userData directory (e.g. %APPDATA%/showroom-desktop-billing on Windows)
        // or a custom path if specified
        let defaultPath = path.join(process.cwd(), 'local_storage');
        try {
            if (electronApp && typeof electronApp.getPath === 'function') {
                defaultPath = electronApp.getPath('userData');
            } else {
                const devStorage = path.join(__dirname, '..', 'local_storage');
                if (fs.existsSync(devStorage)) {
                    defaultPath = devStorage;
                }
            }
        } catch (e) {
            defaultPath = path.join(process.cwd(), 'local_storage');
        }
        this.baseDir = customDataDir || defaultPath;
        this.dataDir = path.join(this.baseDir, 'local_data');
        this.invoicesDir = path.join(this.baseDir, 'invoices_pdf');

        this.dealsFile = path.join(this.dataDir, 'deals.json');
        this.invoicesFile = path.join(this.dataDir, 'invoices.json');
        this.settingsFile = path.join(this.dataDir, 'settings.json');
        this.documentsFile = path.join(this.dataDir, 'documents.json');

        this.init();
    }

    init() {
        try {
            if (!fs.existsSync(this.dataDir)) {
                fs.mkdirSync(this.dataDir, { recursive: true });
            }
            if (!fs.existsSync(this.invoicesDir)) {
                fs.mkdirSync(this.invoicesDir, { recursive: true });
            }

            if (!fs.existsSync(this.dealsFile)) {
                fs.writeFileSync(this.dealsFile, JSON.stringify([], null, 2), 'utf-8');
            }
            if (!fs.existsSync(this.invoicesFile)) {
                fs.writeFileSync(this.invoicesFile, JSON.stringify([], null, 2), 'utf-8');
            }
            if (!fs.existsSync(this.documentsFile)) {
                fs.writeFileSync(this.documentsFile, JSON.stringify([], null, 2), 'utf-8');
            }
            if (!fs.existsSync(this.settingsFile)) {
                const defaultSettings = {
                    companyName: 'MotorLand Motors LTD',
                    companyTagline: 'Quality Pre-Owned Vehicles & Automotive Services',
                    companyRegNumber: '',
                    vatNumber: '',
                    addressLine1: '30 Lynn Road',
                    addressLine2: '',
                    city: 'Ilford',
                    postcode: 'IG2 7DS',
                    phone: '07860281584',
                    email: 'sales@motorlandmotors.co.uk',
                    website: 'www.motorlandmotors.co.uk',
                    invoicePrefix: 'INV',
                    currencySymbol: '£',
                    vatMarginSchemeNotice: 'This vehicle is sold under the Secondhand Margin Scheme. No VAT can be claimed on this purchase by the customer.',
                    warrantyTerms: '3 Months / 3,000 miles standard mechanical breakdown warranty included unless otherwise specified.',
                    supabaseUrl: 'https://kzjzcphuzpgrbssgwcgj.supabase.co',
                    supabaseAnonKey: 'sb_publishable_rpj64kGViN_96zQVweVWJg_cNpIGaAO',
                    syncSoldStatusToSupabase: true,
                    statusToSetOnSupabase: 'sold'
                };
                fs.writeFileSync(this.settingsFile, JSON.stringify(defaultSettings, null, 2), 'utf-8');
            }
        } catch (err) {
            console.error('Failed to initialize local database:', err);
        }
    }

    _readFileSafe(filePath, fallback = []) {
        try {
            if (!fs.existsSync(filePath)) return fallback;
            const content = fs.readFileSync(filePath, 'utf-8');
            return JSON.parse(content || '[]');
        } catch (err) {
            console.error(`Error reading ${filePath}:`, err);
            return fallback;
        }
    }

    _writeFileSafe(filePath, data) {
        try {
            const tempPath = `${filePath}.tmp_${Date.now()}`;
            fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
            fs.renameSync(tempPath, filePath);
            return true;
        } catch (err) {
            console.error(`Error writing to ${filePath}:`, err);
            return false;
        }
    }

    // --- DEALS ---
    getDeals() {
        const deals = this._readFileSafe(this.dealsFile, []);
        return deals.sort((a, b) => new Date(b.dealDate || b.createdAt) - new Date(a.dealDate || a.createdAt));
    }

    getDealById(id) {
        const deals = this.getDeals();
        return deals.find(d => d.id === id) || null;
    }

    saveDeal(dealData) {
        const deals = this._readFileSafe(this.dealsFile, []);
        const settings = this.getSettings();

        const id = dealData.id || `deal_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const invoiceNumber = dealData.invoiceNumber || this.generateNextInvoiceNumber();

        const newDeal = {
            ...dealData,
            id,
            invoiceNumber,
            createdAt: dealData.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        const existingIdx = deals.findIndex(d => d.id === id);
        if (existingIdx >= 0) {
            deals[existingIdx] = newDeal;
        } else {
            deals.unshift(newDeal);
        }

        this._writeFileSafe(this.dealsFile, deals);

        // Also record the invoice
        this.saveInvoiceRecord({
            id: `inv_${id}`,
            invoiceNumber,
            dealId: id,
            customerName: dealData.customerName,
            customerPhone: dealData.customerPhone,
            customerAddress: dealData.customerAddress,
            carReg: dealData.carReg,
            carMakeModel: `${dealData.carMake || ''} ${dealData.carModel || ''}`.trim(),
            salePrice: dealData.salePrice,
            totalPaid: dealData.totalPaid,
            balanceDue: dealData.balanceDue,
            date: dealData.dealDate || new Date().toISOString(),
            status: 'Issued'
        });

        return newDeal;
    }

    deleteDeal(id) {
        const deals = this._readFileSafe(this.dealsFile, []);
        const filtered = deals.filter(d => d.id !== id);
        this._writeFileSafe(this.dealsFile, filtered);

        const invoices = this._readFileSafe(this.invoicesFile, []);
        const filteredInvoices = invoices.filter(i => i.dealId !== id);
        this._writeFileSafe(this.invoicesFile, filteredInvoices);

        return true;
    }

    // --- INVOICES ---
    getInvoices() {
        const invoices = this._readFileSafe(this.invoicesFile, []);
        return invoices.sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    saveInvoiceRecord(invData) {
        const invoices = this._readFileSafe(this.invoicesFile, []);
        const idx = invoices.findIndex(i => i.invoiceNumber === invData.invoiceNumber);
        if (idx >= 0) {
            invoices[idx] = { ...invoices[idx], ...invData, updatedAt: new Date().toISOString() };
        } else {
            invoices.unshift({ ...invData, createdAt: new Date().toISOString() });
        }
        this._writeFileSafe(this.invoicesFile, invoices);
    }

    generateNextInvoiceNumber() {
        const settings = this.getSettings();
        const prefix = settings.invoicePrefix || 'INV';
        const year = new Date().getFullYear();

        const invoices = this._readFileSafe(this.invoicesFile, []);
        const currentYearInvoices = invoices.filter(inv => 
            inv.invoiceNumber && inv.invoiceNumber.startsWith(`${prefix}-${year}-`)
        );

        let maxSeq = 0;
        currentYearInvoices.forEach(inv => {
            const parts = inv.invoiceNumber.split('-');
            if (parts.length >= 3) {
                const seq = parseInt(parts[2], 10);
                if (!isNaN(seq) && seq > maxSeq) {
                    maxSeq = seq;
                }
            }
        });

        const nextSeq = String(maxSeq + 1).padStart(4, '0');
        return `${prefix}-${year}-${nextSeq}`;
    }

    // --- SETTINGS ---
    getSettings() {
        return this._readFileSafe(this.settingsFile, {
            companyName: 'MotorLand Motors LTD',
            invoicePrefix: 'INV',
            currencySymbol: '£'
        });
    }

    saveSettings(updatedSettings) {
        const current = this.getSettings();
        const merged = { ...current, ...updatedSettings, updatedAt: new Date().toISOString() };
        this._writeFileSafe(this.settingsFile, merged);
        return merged;
    }

    // --- DOCUMENTS TRACKING & LOCAL PC SCANNER ---
    getRecordedDocuments() {
        return this._readFileSafe(this.documentsFile, []);
    }

    recordDocument(docData) {
        if (!docData || !docData.filePath) return null;
        const docs = this._readFileSafe(this.documentsFile, []);

        const normalizedReg = (docData.carReg || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const id = docData.id || `doc_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        
        let stats = null;
        try {
            if (fs.existsSync(docData.filePath)) {
                stats = fs.statSync(docData.filePath);
            }
        } catch (e) {}

        const entry = {
            id,
            carId: docData.carId || null,
            carReg: docData.carReg || '',
            cleanReg: normalizedReg,
            dealId: docData.dealId || null,
            invoiceNumber: docData.invoiceNumber || '',
            docType: docData.docType || this._guessDocType(docData.fileName || docData.filePath),
            docTitle: docData.docTitle || this._guessDocTitle(docData.fileName || docData.filePath),
            fileName: docData.fileName || path.basename(docData.filePath),
            filePath: path.resolve(docData.filePath),
            fileSize: stats ? stats.size : (docData.fileSize || 0),
            fileSizeFormatted: stats ? this._formatBytes(stats.size) : (docData.fileSizeFormatted || 'N/A'),
            createdAt: docData.createdAt || (stats ? stats.birthtime.toISOString() : new Date().toISOString()),
            source: docData.source || 'app',
            updatedAt: new Date().toISOString()
        };

        const existingIdx = docs.findIndex(d => path.resolve(d.filePath) === entry.filePath);
        if (existingIdx >= 0) {
            docs[existingIdx] = { ...docs[existingIdx], ...entry };
        } else {
            docs.unshift(entry);
        }

        this._writeFileSafe(this.documentsFile, docs);
        return entry;
    }

    _formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    _guessDocTitle(fileName) {
        const lower = (fileName || '').toLowerCase();
        if (lower.includes('delivery')) return 'Customer Delivery & Acceptance Certificate';
        if (lower.includes('pdi')) return 'Pre-Delivery Inspection (PDI) Sheet';
        if (lower.includes('deposit')) return 'Non-Refundable Deposit Agreement';
        if (lower.includes('trade')) return 'MLM Trade & Spares Invoice';
        if (lower.includes('non_runner') || lower.includes('scrap')) return 'Customer Non-Runner / Scrap Certificate';
        if (lower.includes('invoice')) return 'Vehicle Sales Invoice (HMRC Margin Scheme)';
        return fileName.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
    }

    _guessDocType(fileName) {
        const lower = (fileName || '').toLowerCase();
        if (lower.includes('delivery')) return 'customer_delivery_cert';
        if (lower.includes('pdi')) return 'pdi_sheet';
        if (lower.includes('deposit')) return 'non_refundable_deposit';
        if (lower.includes('trade')) return 'mlm_trade_invoice';
        if (lower.includes('invoice')) return 'vehicle_sales_invoice';
        return 'custom_doc';
    }

    getDocumentsForCar(carId, carReg, invoiceNumber = '') {
        const cleanReg = (carReg || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const rawReg = (carReg || '').toUpperCase().trim();
        const cleanInv = (invoiceNumber || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

        const resultsMap = new Map();

        // 1. Check recorded documents in documents.json
        const recorded = this.getRecordedDocuments();
        for (const doc of recorded) {
            const docRegClean = (doc.cleanReg || doc.carReg || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
            const docInvClean = (doc.invoiceNumber || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
            const matchesCar = (carId && doc.carId === carId) ||
                               (cleanReg && docRegClean === cleanReg) ||
                               (cleanInv && docInvClean && docInvClean === cleanInv);

            if (matchesCar && fs.existsSync(doc.filePath)) {
                try {
                    const stats = fs.statSync(doc.filePath);
                    resultsMap.set(path.resolve(doc.filePath), {
                        ...doc,
                        fileSize: stats.size,
                        fileSizeFormatted: this._formatBytes(stats.size),
                        modifiedAt: stats.mtime.toISOString(),
                        exists: true,
                        location: doc.filePath.includes('Downloads') ? 'Downloads' : 'Invoices Folder'
                    });
                } catch (e) {}
            }
        }

        // 2. Discover local files from disk (invoices_pdf and Downloads)
        const searchDirs = [this.invoicesDir];
        try {
            if (electronApp && typeof electronApp.getPath === 'function') {
                const dl = electronApp.getPath('downloads');
                if (dl && fs.existsSync(dl)) searchDirs.push(dl);
            } else {
                const os = require('os');
                const defaultDl = path.join(os.homedir(), 'Downloads');
                if (fs.existsSync(defaultDl)) searchDirs.push(defaultDl);
            }
        } catch (e) {}

        const searchTokens = [];
        if (cleanReg && cleanReg.length >= 3) searchTokens.push(cleanReg);
        if (rawReg && rawReg.length >= 3) searchTokens.push(rawReg);
        if (invoiceNumber && invoiceNumber.length >= 3) searchTokens.push(invoiceNumber);
        if (cleanInv && cleanInv.length >= 3) searchTokens.push(cleanInv);
        if (carId && carId.length >= 8) searchTokens.push(carId.substring(0, 8));

        for (const dir of searchDirs) {
            try {
                if (!fs.existsSync(dir)) continue;
                const entries = fs.readdirSync(dir);
                for (const entry of entries) {
                    if (entry.startsWith('.')) continue;
                    const fullPath = path.join(dir, entry);
                    const ext = path.extname(entry).toLowerCase();
                    if (!['.pdf', '.html', '.xlsx', '.csv'].includes(ext)) continue;

                    const cleanEntry = entry.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                    const matched = searchTokens.some(tok => {
                        const cleanTok = tok.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                        return cleanEntry.includes(cleanTok) || entry.includes(tok);
                    });

                    if (matched) {
                        const resolvedPath = path.resolve(fullPath);
                        if (!resultsMap.has(resolvedPath)) {
                            const stats = fs.statSync(resolvedPath);
                            resultsMap.set(resolvedPath, {
                                id: `file_${stats.ino || Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                                carId: carId || null,
                                carReg: carReg || '',
                                cleanReg,
                                invoiceNumber: invoiceNumber || '',
                                docType: this._guessDocType(entry),
                                docTitle: this._guessDocTitle(entry),
                                fileName: entry,
                                filePath: resolvedPath,
                                fileSize: stats.size,
                                fileSizeFormatted: this._formatBytes(stats.size),
                                createdAt: stats.birthtime.toISOString(),
                                modifiedAt: stats.mtime.toISOString(),
                                exists: true,
                                source: 'local_disk_scan',
                                location: dir.includes('Downloads') ? 'Downloads' : 'Invoices Folder'
                            });
                        }
                    }
                }
            } catch (e) {
                // Silently skip directories where access is restricted
            }
        }

        // Return array sorted by newest creation / modification date
        return Array.from(resultsMap.values()).sort((a, b) => 
            new Date(b.modifiedAt || b.createdAt) - new Date(a.modifiedAt || a.createdAt)
        );
    }

    // --- PATHS & EXPORT ---
    getStoragePaths() {
        return {
            baseDir: this.baseDir,
            dataDir: this.dataDir,
            invoicesDir: this.invoicesDir,
            dealsFile: this.dealsFile,
            invoicesFile: this.invoicesFile,
            settingsFile: this.settingsFile,
            documentsFile: this.documentsFile
        };
    }

    exportFullDatabase() {
        return {
            exportedAt: new Date().toISOString(),
            deals: this.getDeals(),
            invoices: this.getInvoices(),
            settings: this.getSettings(),
            documents: this.getRecordedDocuments()
        };
    }
}

module.exports = LocalDatabase;
