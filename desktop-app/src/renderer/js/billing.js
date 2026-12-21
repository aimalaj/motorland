/**
 * Showroom Desktop App - Billing Calculation Engine & Invoice Renderer
 */

const BillingEngine = {
    formatCurrency(amount) {
        if (amount === null || amount === undefined || isNaN(amount)) return '£0.00';
        return '£' + Number(amount).toLocaleString('en-GB', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    },

    formatUkPlate(plate) {
        if (!plate) return '';
        const clean = plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (clean.length === 7) {
            return `${clean.substring(0, 4)} ${clean.substring(4)}`;
        }
        return plate.toUpperCase();
    },

    calculateDeal(inputs) {
        const vehiclePrice = parseFloat(inputs.vehiclePrice) || 0;
        const warrantyPrice = parseFloat(inputs.warrantyPrice) || 0;
        const adminFee = parseFloat(inputs.adminFee) || 0;
        const otherAddons = parseFloat(inputs.otherAddons) || 0;
        const partExchangeValue = parseFloat(inputs.partExchangeValue) || 0;

        const subtotal = vehiclePrice + warrantyPrice + adminFee + otherAddons;
        const netTotalPayable = Math.max(0, subtotal - partExchangeValue);

        const depositPaid = parseFloat(inputs.depositPaid) || 0;
        const paymentCash = parseFloat(inputs.paymentCash) || 0;
        const paymentBank = parseFloat(inputs.paymentBank) || 0;
        const paymentCard = parseFloat(inputs.paymentCard) || 0;
        const paymentFinance = parseFloat(inputs.paymentFinance) || 0;

        const directPayments = paymentCash + paymentBank + paymentCard + paymentFinance;
        const totalPaid = depositPaid + directPayments;
        const balanceRemaining = netTotalPayable - totalPaid;

        let settlementStatus = 'settled';
        if (Math.abs(balanceRemaining) < 0.01) {
            settlementStatus = 'settled';
        } else if (balanceRemaining > 0) {
            settlementStatus = 'unsettled';
        } else {
            settlementStatus = 'overpaid';
        }

        return {
            vehiclePrice,
            warrantyPrice,
            adminFee,
            otherAddons,
            subtotal,
            partExchangeValue,
            netTotalPayable,
            depositPaid,
            paymentCash,
            paymentBank,
            paymentCard,
            paymentFinance,
            directPayments,
            totalPaid,
            balanceRemaining,
            settlementStatus
        };
    },

    generateInvoiceHtml(deal, settings) {
        const compName = settings.companyName || 'MotorLand Motors LTD';
        const address1 = settings.addressLine1 || '30 Lynn Road';
        const address2 = settings.addressLine2 || '';
        const city = settings.city || 'Ilford';
        const postcode = settings.postcode || 'IG2 7DS';
        const phone = settings.phone || '07860281584';
        const email = settings.email || 'sales@motorlandmotors.co.uk';
        const vatNo = settings.vatNumber || '';
        const compReg = settings.companyRegNumber || '';
        const marginNotice = settings.vatMarginSchemeNotice || 'This vehicle is sold under the Secondhand Margin Scheme. No VAT can be claimed by the purchaser.';
        const warrantyTerms = deal.warrantyTerms || settings.warrantyTerms || '3 Months / 3,000 miles mechanical breakdown warranty included.';

        const dateStr = deal.dealDate ? new Date(deal.dealDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : new Date().toLocaleDateString('en-GB');

        const plateFormatted = this.formatUkPlate(deal.carReg);

        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Invoice - ${deal.invoiceNumber}</title>
    <link rel="stylesheet" href="css/invoice.css">
    <style>
        @page { size: A4; margin: 10mm 15mm; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #fff; color: #111; margin: 0; padding: 15px; }
        .inv-container { max-width: 800px; margin: 0 auto; }
        .inv-header { display: flex; justify-content: space-between; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 14px; }
        .inv-brand h1 { margin: 0; font-size: 22px; color: #1e3a8a; }
        .inv-brand p { margin: 2px 0; font-size: 11px; color: #4b5563; }
        .inv-meta { text-align: right; }
        .inv-meta h2 { margin: 0; font-size: 18px; color: #111; text-transform: uppercase; }
        .inv-meta .badge { background: #dbeafe; color: #1e40af; font-size: 10px; font-weight: bold; padding: 2px 8px; border-radius: 4px; display: inline-block; margin-top: 4px; }
        .inv-meta-table { font-size: 11px; margin-top: 6px; text-align: right; }
        .inv-meta-table td { padding: 1px 4px; }
        .inv-parties { display: flex; gap: 16px; margin-bottom: 14px; }
        .inv-party-box { flex: 1; border: 1px solid #d1d5db; border-radius: 6px; padding: 8px 12px; background: #f9fafb; }
        .inv-party-box h4 { margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; color: #1e3a8a; border-bottom: 1px solid #e5e7eb; padding-bottom: 3px; }
        .inv-party-box p { margin: 2px 0; font-size: 11px; color: #1f2937; }
        .inv-veh-card { border: 1.5px solid #1e3a8a; border-radius: 6px; margin-bottom: 14px; overflow: hidden; }
        .inv-veh-bar { background: #1e3a8a; color: #fff; padding: 6px 12px; display: flex; justify-content: space-between; align-items: center; font-weight: bold; font-size: 13px; }
        .inv-plate { background: #fcd34d; color: #000; border: 1px solid #000; padding: 2px 8px; border-radius: 4px; font-weight: 900; font-size: 13px; letter-spacing: 1px; }
        .inv-veh-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px 12px; padding: 8px 12px; background: #fff; font-size: 11px; }
        .inv-v-item label { display: block; font-size: 9px; color: #6b7280; text-transform: uppercase; font-weight: bold; }
        .inv-v-item span { font-weight: bold; color: #111; }
        .inv-fin-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11.5px; }
        .inv-fin-table th { background: #f3f4f6; border: 1px solid #d1d5db; padding: 6px 10px; text-align: left; font-size: 10px; text-transform: uppercase; }
        .inv-fin-table td { border: 1px solid #d1d5db; padding: 6px 10px; }
        .inv-total { font-weight: bold; background: #f9fafb; }
        .inv-grand { font-size: 13px; font-weight: bold; background: #e0e7ff; color: #1e3a8a; }
        .inv-payments { border: 1px solid #d1d5db; border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; background: #f9fafb; font-size: 11px; }
        .inv-pay-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 4px; }
        .inv-disclaimer { font-size: 9.5px; color: #4b5563; background: #f3f4f6; border-left: 3px solid #1e3a8a; padding: 6px 10px; margin-bottom: 14px; line-height: 1.35; }
        .inv-signatures { display: flex; justify-content: space-between; gap: 40px; margin-top: 18px; }
        .inv-sig { flex: 1; border-top: 1px solid #9ca3af; padding-top: 6px; font-size: 11px; }
        .inv-sig-space { height: 28px; }
    </style>
</head>
<body class="invoice-body">
    <div class="inv-container">
        <!-- HEADER -->
        <div class="inv-header">
            <div class="inv-brand">
                <h1>${compName}</h1>
                <p>${address1}, ${address2 ? address2 + ', ' : ''}${city} ${postcode}</p>
                <p>Tel: ${phone} | Email: ${email} | Web: ${settings.website || 'www.motorlandmotors.co.uk'}</p>
                <p>Company Reg: ${compReg} | VAT Reg: ${vatNo}</p>
            </div>
            <div class="inv-meta">
                <h2>Sales Invoice</h2>
                <div class="badge">SECONDHAND MARGIN SCHEME</div>
                <table class="inv-meta-table">
                    <tr><td><strong>Invoice No:</strong></td><td>${deal.invoiceNumber}</td></tr>
                    <tr><td><strong>Date of Sale:</strong></td><td>${dateStr}</td></tr>
                    <tr><td><strong>Tax Point:</strong></td><td>${dateStr}</td></tr>
                </table>
            </div>
        </div>

        <!-- PARTIES -->
        <div class="inv-parties">
            <div class="inv-party-box">
                <h4>Purchaser Details</h4>
                <p><strong>${deal.customerName || 'Private Buyer'}</strong></p>
                <p>${deal.customerAddress || 'Address on file'}</p>
                <p>${deal.customerPostcode ? deal.customerPostcode : ''}</p>
                <p>Tel: ${deal.customerPhone || 'N/A'}</p>
                ${deal.customerIdNumber ? `<p>ID / Driving Licence: ${deal.customerIdNumber}</p>` : ''}
            </div>
            <div class="inv-party-box">
                <h4>Supplying Dealer</h4>
                <p><strong>${compName}</strong></p>
                <p>${address1}, ${city} ${postcode}</p>
                <p>Authorised Representative: Sales Department</p>
                <p>Sales Ref: ${deal.salesRef || 'DIRECT'}</p>
            </div>
        </div>

        <!-- VEHICLE SPECIFICATION -->
        <div class="inv-veh-card">
            <div class="inv-veh-bar">
                <span>VEHICLE DETAILS: ${deal.carMake || ''} ${deal.carModel || ''}</span>
                <span class="inv-plate">${plateFormatted}</span>
            </div>
            <div class="inv-veh-grid">
                <div class="inv-v-item"><label>Registration</label><span>${plateFormatted}</span></div>
                <div class="inv-v-item"><label>Make & Model</label><span>${deal.carMake || ''} ${deal.carModel || ''}</span></div>
                <div class="inv-v-item"><label>Year</label><span>${deal.carYear || 'N/A'}</span></div>
                <div class="inv-v-item"><label>Colour</label><span>${deal.carColor || 'Silver'}</span></div>
                <div class="inv-v-item"><label>Engine Size</label><span>${deal.carEngine || '2.0L'}</span></div>
                <div class="inv-v-item"><label>Fuel Type</label><span>${deal.carFuel || 'Petrol'}</span></div>
                <div class="inv-v-item"><label>Transmission</label><span>${deal.carTransmission || 'Manual'}</span></div>
                <div class="inv-v-item"><label>Mileage</label><span>${deal.carMileage ? Number(deal.carMileage).toLocaleString() + ' miles' : 'Disclosed'}</span></div>
                <div class="inv-v-item" style="grid-column: span 2;"><label>VIN / Chassis Number</label><span>${deal.carVin || 'Recorded on V5C'}</span></div>
                <div class="inv-v-item" style="grid-column: span 2;"><label>MOT Expiry</label><span>${deal.carMot || 'Valid at delivery'}</span></div>
            </div>
        </div>

        <!-- FINANCIALS -->
        <table class="inv-fin-table">
            <thead>
                <tr>
                    <th>Description</th>
                    <th style="text-align: right; width: 140px;">Amount (£)</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>
                        <strong>${deal.carYear || ''} ${deal.carMake || ''} ${deal.carModel || ''}</strong> (${plateFormatted})
                        <div style="font-size: 9.5px; color: #4b5563; margin-top: 2px;">admin fee 250 included (non refundable)</div>
                    </td>
                    <td style="text-align: right; vertical-align: top;">
                        <div>${this.formatCurrency(deal.vehiclePrice)}</div>
                        <div style="font-size: 9px; color: #6b7280; margin-top: 2px;">admin fee 250 included (non refundable)</div>
                    </td>
                </tr>
                ${deal.warrantyPrice > 0 ? `
                <tr>
                    <td>Mechanical Breakdown Warranty / Coverage (${deal.warrantyOption || 'Extended'})</td>
                    <td style="text-align: right;">${this.formatCurrency(deal.warrantyPrice)}</td>
                </tr>` : ''}
                ${deal.otherAddons > 0 ? `
                <tr>
                    <td>Accessories & Add-ons (${deal.addonDescription || 'Included Items'})</td>
                    <td style="text-align: right;">${this.formatCurrency(deal.otherAddons)}</td>
                </tr>` : ''}
                <tr class="inv-total">
                    <td>Subtotal Payable</td>
                    <td style="text-align: right;">${this.formatCurrency(deal.subtotal)}</td>
                </tr>
                ${deal.partExchangeValue > 0 ? `
                <tr>
                    <td>Less Part Exchange Allowance: <strong>${this.formatUkPlate(deal.partExchangeReg)}</strong> (${deal.partExchangeMakeModel || 'Trade-in'})</td>
                    <td style="text-align: right; color: #b91c1c;">-${this.formatCurrency(deal.partExchangeValue)}</td>
                </tr>` : ''}
                <tr class="inv-grand">
                    <td>NET BALANCE PAYABLE</td>
                    <td style="text-align: right;">${this.formatCurrency(deal.netTotalPayable)}</td>
                </tr>
                ${deal.depositPaid > 0 ? `
                <tr>
                    <td>Less Initial Deposit Paid</td>
                    <td style="text-align: right; color: #047857;">-${this.formatCurrency(deal.depositPaid)}</td>
                </tr>` : ''}
                <tr class="inv-total" style="background: #f0fdf4;">
                    <td>TOTAL AMOUNT PAID / SETTLED</td>
                    <td style="text-align: right; color: #047857;">${this.formatCurrency(deal.totalPaid)}</td>
                </tr>
                <tr style="font-weight: bold; ${deal.balanceRemaining > 0 ? 'background: #fffbeb; color: #b45309;' : 'background: #f3f4f6;'}">
                    <td>OUTSTANDING BALANCE DUE</td>
                    <td style="text-align: right;">${this.formatCurrency(deal.balanceRemaining)}</td>
                </tr>
            </tbody>
        </table>

        <!-- PAYMENT METHOD BREAKDOWN -->
        <div class="inv-payments">
            <strong style="text-transform: uppercase; font-size: 10px; color: #1e3a8a;">Settlement Allocation:</strong>
            <div class="inv-pay-grid">
                <div>Cash: <strong>${this.formatCurrency(deal.paymentCash)}</strong></div>
                <div>Bank Transfer: <strong>${this.formatCurrency(deal.paymentBank)}</strong></div>
                <div>Card: <strong>${this.formatCurrency(deal.paymentCard)}</strong></div>
                <div>Finance: <strong>${this.formatCurrency(deal.paymentFinance)}</strong> ${deal.financeCompany ? `(${deal.financeCompany})` : ''}</div>
                <div>P/X Trade-In: <strong>${this.formatCurrency(deal.partExchangeValue)}</strong></div>
            </div>
        </div>

        <!-- STATUTORY NOTICE & TERMS -->
        <div class="inv-disclaimer">
            <p><strong>MARGIN SCHEME COMPLIANCE:</strong> ${marginNotice}</p>
            <p><strong>WARRANTY & ROADWORTHINESS:</strong> ${warrantyTerms}</p>
            <p><strong>PURCHASER CONFIRMATION:</strong> The purchaser confirms having inspected the vehicle, examined the MOT/service documentation, and undergone a road test to their satisfaction prior to handover.</p>
        </div>

        <!-- SIGNATURES -->
        <div class="inv-signatures">
            <div class="inv-sig">
                <div class="inv-sig-space"></div>
                <div><strong>Purchaser Signature:</strong> _______________________</div>
                <div style="margin-top: 4px; font-size: 9.5px; color: #6b7280;">Date: ${dateStr}</div>
            </div>
            <div class="inv-sig">
                <div class="inv-sig-space"></div>
                <div><strong>For ${compName}:</strong> _______________________</div>
                <div style="margin-top: 4px; font-size: 9.5px; color: #6b7280;">Authorised Representative | Date: ${dateStr}</div>
            </div>
        </div>
    </div>
</body>
</html>
        `.trim();
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = BillingEngine;
}
