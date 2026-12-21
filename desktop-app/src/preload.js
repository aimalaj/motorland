/**
 * Showroom Desktop App - Electron Preload Script
 * Bridges safe IPC APIs to the renderer window
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
    isElectron: true,
    platform: process.platform,

    // Database operations (Local PC only)
    db: {
        getDeals: () => ipcRenderer.invoke('db:get-deals'),
        getDeal: (id) => ipcRenderer.invoke('db:get-deal', id),
        saveDeal: (dealData) => ipcRenderer.invoke('db:save-deal', dealData),
        deleteDeal: (id) => ipcRenderer.invoke('db:delete-deal', id),
        getInvoices: () => ipcRenderer.invoke('db:get-invoices'),
        getNextInvoiceNumber: () => ipcRenderer.invoke('db:get-next-invoice-number'),
        getSettings: () => ipcRenderer.invoke('db:get-settings'),
        saveSettings: (settings) => ipcRenderer.invoke('db:save-settings', settings),
        getStoragePaths: () => ipcRenderer.invoke('db:get-storage-paths'),
        exportBackup: () => ipcRenderer.invoke('db:export-backup')
    },

    // Staff Authentication (required before syncing stock)
    auth: {
        login: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
        logout: () => ipcRenderer.invoke('auth:logout'),
        getUser: () => ipcRenderer.invoke('auth:get-user')
    },

    // Cloud Stock sync (Inventory reading, expenses & status updates ONLY)
    supabase: {
        testConnection: () => ipcRenderer.invoke('supabase:test-connection'),
        getInventory: () => ipcRenderer.invoke('supabase:get-inventory'),
        getExpenses: () => ipcRenderer.invoke('supabase:get-expenses'),
        markSold: (carId, status = 'sold') => ipcRenderer.invoke('supabase:mark-sold', { carId, status })
    },

    // Stock export actions (Excel & CSV)
    exporter: {
        exportStock: (payload) => ipcRenderer.invoke('stock:export', payload),
        openFile: (filePath) => ipcRenderer.invoke('stock:open-file', filePath),
        showInFolder: (filePath) => ipcRenderer.invoke('stock:show-in-folder', filePath)
    },

    // System file & folder interactions
    system: {
        openStorageFolder: () => ipcRenderer.invoke('system:open-storage-folder'),
        openInvoicesFolder: () => ipcRenderer.invoke('system:open-invoices-folder'),
        chooseInvoicesFolder: () => ipcRenderer.invoke('system:choose-invoices-folder'),
        openPath: (targetPath) => ipcRenderer.invoke('system:open-path', targetPath)
    },

    // Invoice actions
    invoice: {
        exportPdf: (payload) => ipcRenderer.invoke('invoice:export-pdf', payload),
        printDirect: (payload) => ipcRenderer.invoke('invoice:print-direct', payload)
    },

    // Document Templates & Contracts actions
    docs: {
        savePdf: (payload) => ipcRenderer.invoke('docs:save-pdf', payload),
        print: (payload) => ipcRenderer.invoke('docs:print', payload),
        openDownloads: () => ipcRenderer.invoke('docs:open-downloads'),
        getCarDocuments: (params) => ipcRenderer.invoke('docs:get-car-documents', params),
        readFileData: (filePath) => ipcRenderer.invoke('docs:read-file-data', filePath),
        recordDocument: (docData) => ipcRenderer.invoke('docs:record-document', docData)
    }
});
