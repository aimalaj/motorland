/**
 * Showroom Desktop App - Stock, Expenses & Deals Exporter
 * Generates formatted multi-sheet Microsoft Excel (.xlsx) and CSV files
 * containing complete car specs, seller details, itemized refurbishment expenses,
 * buyer contract records, and profit/loss calculations.
 */

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

class StockExporter {
    /**
     * Format UK plate
     */
    static formatPlate(plate) {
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

    /**
     * Compute auto-fit column widths for worksheet
     */
    static autoFitColumns(rows, ws) {
        if (!rows || rows.length === 0) return;
        const colKeys = Object.keys(rows[0]);
        ws['!cols'] = colKeys.map(k => {
            let maxLen = k.length;
            for (let i = 0; i < Math.min(rows.length, 150); i++) {
                const val = rows[i][k];
                if (val !== null && val !== undefined) {
                    const len = String(val).length;
                    if (len > maxLen) maxLen = len;
                }
            }
            return { wch: Math.min(Math.max(maxLen + 3, 11), 65) };
        });
    }

    /**
     * Build structured data objects
     */
    static buildExportData(cars = [], expenses = [], deals = [], filter = 'all') {
        const cleanStr = s => (s || '').replace(/\s+/g, '').toUpperCase();

        // 1. CAR LEVEL OVERVIEW (Merged with Seller, Expenses, and Buyer)
        const carRows = cars.map((c, idx) => {
            // Match deal / buyer details
            const matchedDeal = deals.find(d => 
                (d.carId && d.carId === c.id) || 
                (d.carReg && c.registration_number && cleanStr(d.carReg) === cleanStr(c.registration_number))
            );

            // Match expenses
            const carExps = expenses.filter(e => e.car_id === c.id);
            const expenseCount = carExps.length || Number(c.expense_count || 0);
            const totalExpenses = carExps.reduce((sum, e) => sum + Number(e.amount || 0), 0) || Number(c.total_expenses || 0);
            
            const boughtPrice = Number(c.purchase_price ?? c.bought_amount ?? 0);
            const totalCost = Number(c.total_cost || (boughtPrice + totalExpenses));
            const advertPrice = c.target_sale_price ? Number(c.target_sale_price) : (c.advert_price ? Number(c.advert_price) : null);

            // Sale & buyer details
            const isSold = c.status === 'sold' || !!matchedDeal;
            const soldPrice = matchedDeal ? Number(matchedDeal.vehiclePrice || matchedDeal.subtotal || 0) : (c.sold_price ? Number(c.sold_price) : null);
            const soldDate = matchedDeal ? matchedDeal.dealDate : (c.sold_date ? String(c.sold_date).split('T')[0] : '');

            // Financial margins
            let profit = null;
            let loss = null;
            if (soldPrice !== null && soldPrice > 0) {
                if (soldPrice >= totalCost) {
                    profit = Number((soldPrice - totalCost).toFixed(2));
                } else {
                    loss = Number((totalCost - soldPrice).toFixed(2));
                }
            }

            // Refurbishment details string
            const expenseSummary = carExps.length > 0
                ? carExps.map(e => `${(e.category || 'work').toUpperCase()}: £${Number(e.amount).toFixed(2)} (${e.description || 'N/A'})`).join('; ')
                : (totalExpenses > 0 ? `Total Expenses: £${totalExpenses.toFixed(2)}` : 'None');

            return {
                'Stock No': c.stock_no || `STK-${String(idx + 1).padStart(3, '0')}`,
                'Date In (Acquired)': c.purchase_date || c.date_in || '',
                'Sold Date': soldDate || 'N/A',
                'Stock Status': (c.status || 'available').toUpperCase().replace(/_/g, ' '),
                'Registration': this.formatPlate(c.registration_number),
                'Make': (c.make || '').toUpperCase(),
                'Model': (c.model || '').toUpperCase(),
                'Year': c.year || '',
                'Colour': c.color || 'Silver',
                'Mileage (miles)': c.mileage ? Number(c.mileage).toLocaleString('en-GB') : '0',
                'Transmission': c.transmission || 'Manual',
                'Fuel Type': c.fuel_type || 'Petrol',
                'Engine Size': c.engine_size || '',
                'Engine Number': c.engine_number || 'N/A',
                'VIN / Chassis Number': c.vin || 'N/A',
                'Previous Owners': c.previous_owners !== undefined ? c.previous_owners : 2,
                'MOT Expiry': c.mot_expiry || 'N/A',
                'Service History': c.service_history || 'N/A',
                'Condition Rating': c.condition_rating || 'Good',
                'Wheels / Alloys': c.wheels_condition || 'Standard',

                // Financials & Refurbishment
                'Bought Price (£)': boughtPrice,
                'Total Expenses (£)': totalExpenses,
                'Refurbishment Count': expenseCount,
                'Total Invested Cost (£)': totalCost,
                'Advert Asking Price (£)': advertPrice,

                // Seller Details
                'Seller Full Name': c.seller_name || 'N/A',
                'Seller Phone': c.seller_phone || 'N/A',
                'Seller Location': c.seller_location || 'N/A',
                'Buyer/Investor Code': c.buyer_investor_code || 'AB',

                // Sale & Buyer Details
                'Sold Price (£)': soldPrice !== null ? soldPrice : 'UNSOLD',
                'Buyer Full Name': matchedDeal ? matchedDeal.customerName : (isSold ? 'Sold (Customer Private)' : 'N/A'),
                'Buyer Phone': matchedDeal ? matchedDeal.customerPhone : 'N/A',
                'Buyer Email': matchedDeal ? (matchedDeal.customerEmail || 'N/A') : 'N/A',
                'Buyer Address': matchedDeal ? (matchedDeal.customerAddress || 'N/A') : 'N/A',
                'Buyer Postcode': matchedDeal ? (matchedDeal.customerPostcode || 'N/A') : 'N/A',
                'Buyer ID / Licence #': matchedDeal ? (matchedDeal.customerIdNumber || 'N/A') : 'N/A',
                'Invoice Number': matchedDeal ? matchedDeal.invoiceNumber : (isSold ? 'RECORDED' : 'N/A'),
                'Payment Method': matchedDeal ? (matchedDeal.paymentMethod || [
                    Number(matchedDeal.paymentCash) > 0 ? 'Cash: £' + matchedDeal.paymentCash : null,
                    Number(matchedDeal.paymentBank) > 0 ? 'Bank: £' + matchedDeal.paymentBank : null,
                    Number(matchedDeal.paymentCard) > 0 ? 'Card: £' + matchedDeal.paymentCard : null,
                    Number(matchedDeal.paymentFinance) > 0 ? 'Finance: £' + matchedDeal.paymentFinance : null
                ].filter(Boolean).join(', ') || 'Settled') : 'N/A',
                'Part-Exchange Reg': matchedDeal ? (matchedDeal.partExchangeReg || 'None') : 'None',
                'Part-Exchange Value (£)': matchedDeal ? Number(matchedDeal.partExchangeValue || 0) : 0,

                // Margins
                'Realized Net Profit (£)': profit !== null ? profit : '',
                'Loss (£)': loss !== null ? loss : '',
                'Expense Breakdown Summary': expenseSummary,
                'Notes & Comments': c.notes || c.comments || ''
            };
        });

        // 2. ITEMIZED EXPENSES SHEET
        const expenseRows = expenses.map(e => {
            const matchedCar = cars.find(c => c.id === e.car_id);
            return {
                'Expense ID': (e.id || '').substring(0, 8),
                'Vehicle Reg': matchedCar ? this.formatPlate(matchedCar.registration_number) : 'UNASSIGNED',
                'Vehicle Make & Model': matchedCar ? `${matchedCar.make} ${matchedCar.model}` : 'N/A',
                'Expense Date': e.expense_date || (e.created_at ? e.created_at.split('T')[0] : ''),
                'Category': (e.category || 'other').toUpperCase().replace(/_/g, ' '),
                'Amount (£)': Number(e.amount || 0),
                'Work Description': e.description || '',
                'Vendor / Workshop': e.vendor_garage || 'In-House Workshop',
                'Receipt / Invoice Ref': e.receipt_ref || 'N/A'
            };
        });

        // 3. SALES & BUYERS LEDGER SHEET
        const salesRows = deals.map(d => {
            return {
                'Invoice Number': d.invoiceNumber || 'INV-001',
                'Deal Date': d.dealDate || '',
                'Vehicle Reg': this.formatPlate(d.carReg),
                'Make & Model': `${d.carMake || ''} ${d.carModel || ''}`.trim(),
                'Year': d.carYear || '',
                'Buyer Full Name': d.customerName || '',
                'Buyer Phone': d.customerPhone || '',
                'Buyer Email': d.customerEmail || '',
                'Buyer Address': d.customerAddress || '',
                'Buyer Postcode': d.customerPostcode || '',
                'Buyer Driving Licence / ID': d.customerIdNumber || '',
                'Vehicle Agreed Price (£)': Number(d.vehiclePrice || 0),
                'Admin Fee (£)': Number(d.adminFee || 0),
                'Warranty Price (£)': Number(d.warrantyPrice || 0),
                'Subtotal (£)': Number(d.subtotal || d.vehiclePrice || 0),
                'P/X Reg': d.partExchangeReg || 'None',
                'P/X Make/Model': d.partExchangeMakeModel || '',
                'P/X Allowance (£)': Number(d.partExchangeValue || 0),
                'Net Payable (£)': Number(d.netTotalPayable || 0),
                'Deposit Paid (£)': Number(d.depositPaid || 0),
                'Cash Paid (£)': Number(d.paymentCash || 0),
                'Bank Transfer (£)': Number(d.paymentBank || 0),
                'Card Paid (£)': Number(d.paymentCard || 0),
                'Finance Amount (£)': Number(d.paymentFinance || 0),
                'Finance Company': d.financeCompany || '',
                'Total Paid (£)': Number(d.totalPaid || 0),
                'Balance Remaining (£)': Number(d.balanceRemaining || 0),
                'Settlement Status': d.settlementStatus || 'Settled',
                'Warranty Terms': d.warrantyTerms || '6 Months Engine & Gearbox'
            };
        });

        return { carRows, expenseRows, salesRows };
    }

    /**
     * Create workbook buffer or CSV string
     */
    static generateWorkbook({ cars = [], expenses = [], deals = [], filter = 'all', format = 'xlsx' }) {
        const { carRows, expenseRows, salesRows } = this.buildExportData(cars, expenses, deals, filter);

        const wb = XLSX.utils.book_new();

        // 1. Sheet 1: Stock Overview
        const wsStock = XLSX.utils.json_to_sheet(carRows);
        this.autoFitColumns(carRows, wsStock);
        XLSX.utils.book_append_sheet(wb, wsStock, 'Stock & Car Overview');

        // 2. Sheet 2: Itemized Refurbishment Expenses (if any exist)
        if (expenseRows.length > 0) {
            const wsExpenses = XLSX.utils.json_to_sheet(expenseRows);
            this.autoFitColumns(expenseRows, wsExpenses);
            XLSX.utils.book_append_sheet(wb, wsExpenses, 'Itemized Expenses');
        }

        // 3. Sheet 3: Sales & Buyer Ledger (if any deals exist)
        if (salesRows.length > 0) {
            const wsSales = XLSX.utils.json_to_sheet(salesRows);
            this.autoFitColumns(salesRows, wsSales);
            XLSX.utils.book_append_sheet(wb, wsSales, 'Sales & Buyers Ledger');
        }

        if (format === 'csv') {
            const csvContent = XLSX.utils.sheet_to_csv(wsStock);
            return {
                type: 'csv',
                data: csvContent,
                carCount: carRows.length,
                expenseCount: expenseRows.length,
                soldCount: salesRows.length
            };
        }

        const xlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        return {
            type: 'xlsx',
            data: xlsxBuffer,
            carCount: carRows.length,
            expenseCount: expenseRows.length,
            soldCount: salesRows.length
        };
    }

    /**
     * Export directly to disk
     */
    static exportToDisk({ cars = [], expenses = [], deals = [], format = 'xlsx', filter = 'all', targetDir, customFilename }) {
        const result = this.generateWorkbook({ cars, expenses, deals, filter, format });
        
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const fileName = customFilename || `MotorLand_Stock_Export_${timestamp}.${format}`;
        const finalPath = path.join(targetDir, fileName);

        if (result.type === 'csv') {
            fs.writeFileSync(finalPath, result.data, 'utf8');
        } else {
            fs.writeFileSync(finalPath, Buffer.from(result.data));
        }

        return {
            success: true,
            filePath: finalPath,
            fileName: fileName,
            format: format,
            carCount: result.carCount,
            expenseCount: result.expenseCount,
            soldCount: result.soldCount,
            downloadsFolder: targetDir
        };
    }
}

module.exports = StockExporter;
