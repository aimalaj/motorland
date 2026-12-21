/**
 * Showroom Desktop App - Electron Main Process
 * Windows Desktop Application for Local Billing, Invoicing & Supabase Status Sync.
 */

const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { autoUpdater } = require('electron-updater');

function getActiveInvoicesDir() {
    const paths = localDb.getStoragePaths();
    const settings = localDb.getSettings() || {};
    const customDir = (settings.customInvoicesDir || '').trim();
    const targetDir = customDir || paths.invoicesDir;
    try {
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }
        return targetDir;
    } catch (e) {
        if (!fs.existsSync(paths.invoicesDir)) {
            fs.mkdirSync(paths.invoicesDir, { recursive: true });
        }
        return paths.invoicesDir;
    }
}

async function loadHtmlViaTempFile(win, htmlContent) {
    const tmpFile = path.join(os.tmpdir(), `motorland_doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.html`);
    fs.writeFileSync(tmpFile, String(htmlContent || ''), 'utf-8');
    try {
        await win.loadFile(tmpFile);
    } catch (err) {
        try { fs.unlinkSync(tmpFile); } catch (e) {}
        throw err;
    }
    return tmpFile;
}

function safeUnlink(filePath) {
    if (!filePath) return;
    try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (e) {}
}

const LocalDatabase = require('./local-db');
const SupabaseService = require('./supabase-service');
const StockExporter = require('./stock-exporter');

let mainWindow = null;
let localDb = null;
let supabaseService = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1300,
        height: 860,
        minWidth: 1080,
        minHeight: 720,
        backgroundColor: '#0f172a',
        title: 'MotorLand Motors LTD - Desktop Billing & Invoicing Studio',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: false,
            plugins: true
        }
    });

    // Remove default menu bar for clean modern desktop look, but keep Alt key access
    mainWindow.setMenuBarVisibility(false);

    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

app.whenReady().then(() => {
    // Standardize userData path across dev and packaged runs
    try {
        app.setPath('userData', path.join(app.getPath('appData'), 'showroom-desktop-billing'));
    } catch (e) {}

    // Initialize Local Database in user's AppData directory
    localDb = new LocalDatabase();

    // Initialize Supabase Service with stored credentials
    const settings = localDb.getSettings();
    supabaseService = new SupabaseService(settings.supabaseUrl, settings.supabaseAnonKey);

    registerIpcHandlers();
    createWindow();
    setupAutoUpdater();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

function setupAutoUpdater() {
    if (!app.isPackaged) {
        return;
    }

    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('error', (err) => {
        console.warn('Update check skipped:', err ? err.message : err);
    });

    autoUpdater.on('update-downloaded', (info) => {
        const versionText = info && info.version ? ` (v${info.version})` : '';
        dialog.showMessageBox(mainWindow, {
            type: 'info',
            buttons: ['Restart & Update', 'Later'],
            defaultId: 0,
            cancelId: 1,
            title: 'Update Ready',
            message: `A new version${versionText} of MotorLand Showroom Billing Studio is ready.`,
            detail: 'Click "Restart & Update" to install it now, or it will install automatically when you close the app.'
        }).then(({ response }) => {
            if (response === 0) {
                autoUpdater.quitAndInstall();
            }
        }).catch(() => {});
    });

    // Check shortly after launch, then every 4 hours
    setTimeout(() => {
        autoUpdater.checkForUpdates().catch(() => {});
    }, 5000);

    setInterval(() => {
        autoUpdater.checkForUpdates().catch(() => {});
    }, 4 * 60 * 60 * 1000);
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

function registerIpcHandlers() {
    // --- LOCAL DB HANDLERS ---
    ipcMain.handle('db:get-deals', async () => {
        return localDb.getDeals();
    });

    ipcMain.handle('db:get-deal', async (_, id) => {
        return localDb.getDealById(id);
    });

    ipcMain.handle('db:save-deal', async (_, dealData) => {
        return localDb.saveDeal(dealData);
    });

    ipcMain.handle('db:delete-deal', async (_, id) => {
        return localDb.deleteDeal(id);
    });

    ipcMain.handle('db:get-invoices', async () => {
        return localDb.getInvoices();
    });

    ipcMain.handle('db:get-next-invoice-number', async () => {
        return localDb.generateNextInvoiceNumber();
    });

    ipcMain.handle('db:get-settings', async () => {
        return localDb.getSettings();
    });

    ipcMain.handle('db:save-settings', async (_, updatedSettings) => {
        const saved = localDb.saveSettings(updatedSettings);
        if (saved.supabaseUrl && saved.supabaseAnonKey) {
            supabaseService.updateConfig(saved.supabaseUrl, saved.supabaseAnonKey);
        }
        return saved;
    });

    ipcMain.handle('db:get-storage-paths', async () => {
        const paths = localDb.getStoragePaths();
        return {
            ...paths,
            invoicesDir: getActiveInvoicesDir()
        };
    });

    ipcMain.handle('db:export-backup', async () => {
        return localDb.exportFullDatabase();
    });

    // --- AUTHENTICATION HANDLERS ---
    ipcMain.handle('auth:login', async (_, { username, password }) => {
        return await supabaseService.signIn(username, password);
    });

    ipcMain.handle('auth:logout', async () => {
        return await supabaseService.signOut();
    });

    ipcMain.handle('auth:get-user', async () => {
        return supabaseService.getCurrentUser();
    });

    // --- CLOUD STOCK SYNC HANDLERS ---
    ipcMain.handle('supabase:test-connection', async () => {
        return await supabaseService.testConnection();
    });

    ipcMain.handle('supabase:get-inventory', async () => {
        return await supabaseService.getInventory();
    });

    ipcMain.handle('supabase:get-expenses', async () => {
        return await supabaseService.getExpenses();
    });

    ipcMain.handle('supabase:mark-sold', async (_, { carId, status = 'sold' }) => {
        // STRICT PRIVACY: Only status and sold_date are sent to Supabase.
        // Billing & invoice details are NEVER sent.
        return await supabaseService.markCarAsSold(carId, status);
    });

    // --- STOCK EXPORT HANDLERS (EXCEL & CSV) ---
    ipcMain.handle('stock:export', async (_, { format = 'xlsx', filter = 'all', customCars = null }) => {
        try {
            const downloadsDir = app.getPath('downloads');
            const cars = customCars || await supabaseService.getInventory();
            const expenses = await supabaseService.getExpenses();
            const deals = localDb.getDeals();

            return StockExporter.exportToDisk({
                cars,
                expenses,
                deals,
                format,
                filter,
                targetDir: downloadsDir
            });
        } catch (err) {
            console.error('Failed to export stock:', err);
            return { success: false, message: err.message };
        }
    });

    ipcMain.handle('stock:open-file', async (_, filePath) => {
        if (filePath && fs.existsSync(filePath)) {
            await shell.openPath(filePath);
            return true;
        }
        return false;
    });

    ipcMain.handle('stock:show-in-folder', async (_, filePath) => {
        if (filePath && fs.existsSync(filePath)) {
            shell.showItemInFolder(filePath);
            return true;
        }
        return false;
    });

    // --- SYSTEM & FILE HANDLERS ---
    ipcMain.handle('system:open-storage-folder', async () => {
        const paths = localDb.getStoragePaths();
        await shell.openPath(paths.dataDir);
        return true;
    });

    ipcMain.handle('system:open-invoices-folder', async () => {
        await shell.openPath(getActiveInvoicesDir());
        return true;
    });

    ipcMain.handle('system:choose-invoices-folder', async () => {
        const result = await dialog.showOpenDialog(mainWindow, {
            title: 'Select Folder for Saved PDF Invoices',
            defaultPath: getActiveInvoicesDir(),
            properties: ['openDirectory', 'createDirectory']
        });
        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
            return { success: false, canceled: true };
        }
        const selectedDir = result.filePaths[0];
        localDb.saveSettings({ customInvoicesDir: selectedDir });
        return { success: true, folderPath: selectedDir };
    });

    ipcMain.handle('system:open-path', async (_, targetPath) => {
        if (fs.existsSync(targetPath)) {
            await shell.openPath(targetPath);
            return { success: true };
        }
        return { success: false, message: 'File not found' };
    });

    // --- INVOICE PDF EXPORT & PRINTING ---
    ipcMain.handle('invoice:export-pdf', async (_, payload = {}) => {
        const { htmlContent, invoiceNumber, filename, carId = null, carReg = '', dealId = null } = payload;
        const invoicesDir = getActiveInvoicesDir();
        const safeName = (filename || `${invoiceNumber || 'Invoice'}_${Date.now()}.pdf`).replace(/[^a-zA-Z0-9_\-\.]/g, '_');
        const pdfPath = path.join(invoicesDir, safeName);

        let printWin = new BrowserWindow({
            show: false,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true
            }
        });
        let tmpHtml = null;

        try {
            tmpHtml = await loadHtmlViaTempFile(printWin, htmlContent);

            const pdfData = await printWin.webContents.printToPDF({
                margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
                pageSize: 'A4',
                printBackground: true,
                preferCSSPageSize: true
            });

            fs.writeFileSync(pdfPath, pdfData);
            if (printWin && !printWin.isDestroyed()) printWin.close();
            printWin = null;
            safeUnlink(tmpHtml);
            tmpHtml = null;

            try {
                localDb.recordDocument({
                    carId,
                    carReg,
                    dealId,
                    invoiceNumber: invoiceNumber || '',
                    docType: 'vehicle_sales_invoice',
                    docTitle: 'Vehicle Sales Invoice (HMRC Margin Scheme)',
                    filePath: pdfPath,
                    fileName: safeName,
                    fileSize: pdfData.length,
                    source: 'invoice_billing'
                });
            } catch (e) {}

            return {
                success: true,
                filePath: pdfPath,
                fileName: safeName,
                folderPath: invoicesDir
            };
        } catch (err) {
            console.error('Failed to export invoice PDF:', err);
            if (printWin && !printWin.isDestroyed()) printWin.close();
            safeUnlink(tmpHtml);
            return {
                success: false,
                message: err.message
            };
        }
    });

    ipcMain.handle('invoice:print-direct', async (_, payload = {}) => {
        const { htmlContent, docTitle = 'Sales Invoice' } = payload;
        let printWin = new BrowserWindow({
            show: true,
            width: 880,
            height: 960,
            title: docTitle,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true
            }
        });
        let tmpHtml = null;

        try {
            tmpHtml = await loadHtmlViaTempFile(printWin, htmlContent);
            printWin.on('closed', () => safeUnlink(tmpHtml));

            return await new Promise((resolve) => {
                printWin.webContents.print({
                    silent: false,
                    printBackground: true,
                    pageSize: 'A4'
                }, (success, failureReason) => {
                    if (!success && failureReason && failureReason !== 'cancelled') {
                        resolve({ success: false, message: failureReason });
                    } else {
                        resolve({ success: true });
                    }
                    setTimeout(() => {
                        if (printWin && !printWin.isDestroyed()) {
                            printWin.close();
                        }
                    }, 1500);
                });
            });
        } catch (err) {
            console.error('Failed to print invoice:', err);
            if (printWin && !printWin.isDestroyed()) printWin.close();
            safeUnlink(tmpHtml);
            return { success: false, message: err.message };
        }
    });

    // --- DOCUMENT TEMPLATES & CONTRACTS EXPORT & PRINTING ---
    ipcMain.handle('docs:save-pdf', async (_, payload = {}) => {
        const {
            htmlContent,
            filename,
            subfolder = '',
            carId = null,
            carReg = '',
            invoiceNumber = '',
            docType = 'custom_document',
            docTitle = ''
        } = payload;
        let printWin = null;
        let tmpHtml = null;
        try {
            const baseSaveDir = getActiveInvoicesDir() || app.getPath('downloads');
            const targetDir = subfolder ? path.join(baseSaveDir, subfolder) : baseSaveDir;
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
            }

            const cleanName = (filename || `Document_${Date.now()}.pdf`).replace(/[^a-zA-Z0-9_\-\.]/g, '_');
            const finalPdfPath = path.join(targetDir, cleanName);

            printWin = new BrowserWindow({
                show: false,
                webPreferences: {
                    nodeIntegration: false,
                    contextIsolation: true
                }
            });

            tmpHtml = await loadHtmlViaTempFile(printWin, htmlContent);

            const pdfData = await printWin.webContents.printToPDF({
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                pageSize: 'A4',
                printBackground: true,
                preferCSSPageSize: true
            });

            fs.writeFileSync(finalPdfPath, pdfData);
            if (printWin && !printWin.isDestroyed()) printWin.close();
            printWin = null;
            safeUnlink(tmpHtml);
            tmpHtml = null;

            try {
                localDb.recordDocument({
                    carId,
                    carReg,
                    invoiceNumber,
                    docType,
                    docTitle: docTitle || cleanName,
                    filePath: finalPdfPath,
                    fileName: cleanName,
                    fileSize: pdfData.length,
                    source: 'doc_studio'
                });
            } catch (e) {}

            return {
                success: true,
                filePath: finalPdfPath,
                fileName: cleanName,
                downloadsFolder: targetDir
            };
        } catch (err) {
            console.error('Failed to export document PDF:', err);
            if (printWin && !printWin.isDestroyed()) printWin.close();
            safeUnlink(tmpHtml);
            return {
                success: false,
                message: err.message
            };
        }
    });

    ipcMain.handle('docs:print', async (_, payload = {}) => {
        const { htmlContent, docTitle = 'Print Document', carId = null, carReg = '', docType = 'printed_document' } = payload;
        let printWin = new BrowserWindow({
            show: true,
            width: 880,
            height: 960,
            title: docTitle,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true
            }
        });
        let tmpHtml = null;

        try {
            tmpHtml = await loadHtmlViaTempFile(printWin, htmlContent);
            printWin.on('closed', () => safeUnlink(tmpHtml));

            return await new Promise((resolve) => {
                printWin.webContents.print({
                    silent: false,
                    printBackground: true,
                    pageSize: 'A4'
                }, (success, failureReason) => {
                    // Archive a copy cleanly after print dialog completes
                    if (printWin && !printWin.isDestroyed()) {
                        try {
                            const paths = localDb.getStoragePaths();
                            const printedDir = path.join(paths.baseDir, 'printed_docs');
                            if (!fs.existsSync(printedDir)) {
                                fs.mkdirSync(printedDir, { recursive: true });
                            }
                            const cleanReg = (carReg || 'VEHICLE').replace(/[^a-zA-Z0-9]/g, '');
                            const safeTitle = (docTitle || 'Document').replace(/[^a-zA-Z0-9_\-\.]/g, '_');
                            const archiveName = `${cleanReg}_${safeTitle}_${Date.now()}.pdf`;
                            const archivePath = path.join(printedDir, archiveName);

                            printWin.webContents.printToPDF({
                                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                                pageSize: 'A4',
                                printBackground: true,
                                preferCSSPageSize: true
                            }).then(pdfData => {
                                fs.writeFileSync(archivePath, pdfData);
                                localDb.recordDocument({
                                    carId,
                                    carReg,
                                    docType,
                                    docTitle: `${docTitle} (Printed)`,
                                    filePath: archivePath,
                                    fileName: archiveName,
                                    fileSize: pdfData.length,
                                    source: 'print_archive'
                                });
                            }).catch(() => {}).finally(() => {
                                if (printWin && !printWin.isDestroyed()) printWin.close();
                            });
                        } catch (e) {
                            if (printWin && !printWin.isDestroyed()) printWin.close();
                        }
                    }

                    if (!success && failureReason && failureReason !== 'cancelled') {
                        resolve({ success: false, message: failureReason });
                    } else {
                        resolve({ success: true });
                    }
                });
            });
        } catch (err) {
            console.error('Failed to print document:', err);
            if (printWin && !printWin.isDestroyed()) printWin.close();
            safeUnlink(tmpHtml);
            return { success: false, message: err.message };
        }
    });

    ipcMain.handle('docs:open-downloads', async () => {
        const downloadsDir = app.getPath('downloads');
        await shell.openPath(downloadsDir);
        return true;
    });

    // --- SOLD CAR DOCUMENTS REVIEW & DIRECT PC PREVIEW ---
    ipcMain.handle('docs:get-car-documents', async (_, { carId, carReg, invoiceNumber }) => {
        try {
            const docs = localDb.getDocumentsForCar(carId, carReg, invoiceNumber);
            return { success: true, documents: docs };
        } catch (err) {
            console.error('Failed to get car documents:', err);
            return { success: false, message: err.message, documents: [] };
        }
    });

    ipcMain.handle('docs:read-file-data', async (_, filePath) => {
        try {
            if (!filePath || !fs.existsSync(filePath)) {
                return { success: false, message: 'File not found on local disk' };
            }

            const stats = fs.statSync(filePath);
            const ext = path.extname(filePath).toLowerCase();
            const fileName = path.basename(filePath);

            let mimeType = 'application/octet-stream';
            if (ext === '.pdf') mimeType = 'application/pdf';
            else if (ext === '.html' || ext === '.htm') mimeType = 'text/html';
            else if (ext === '.png') mimeType = 'image/png';
            else if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
            else if (ext === '.csv') mimeType = 'text/csv';

            const fileBuffer = fs.readFileSync(filePath);
            const base64Data = fileBuffer.toString('base64');
            const dataUrl = `data:${mimeType};base64,${base64Data}`;

            return {
                success: true,
                filePath: path.resolve(filePath),
                fileName,
                mimeType,
                dataUrl,
                fileSizeBytes: stats.size,
                fileSizeFormatted: localDb._formatBytes(stats.size),
                createdAt: stats.birthtime.toISOString(),
                modifiedAt: stats.mtime.toISOString()
            };
        } catch (err) {
            console.error('Failed to read local file data:', err);
            return { success: false, message: err.message };
        }
    });

    ipcMain.handle('docs:record-document', async (_, docData) => {
        try {
            const recorded = localDb.recordDocument(docData);
            return { success: true, document: recorded };
        } catch (err) {
            return { success: false, message: err.message };
        }
    });
}
