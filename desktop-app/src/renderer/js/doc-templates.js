/**
 * Showroom Desktop App - Document Templates & Contract Generator
 * Generates pixel-perfect, A4-constrained legal documents and invoices
 * with automatic database data filling, customizable conditions, and clean page breaks.
 */

const DocTemplates = {
    // Registry of all 6 templates (Unified Sales Invoice + 5 specialized contracts/sheets)
    templates: [
        {
            id: 'sales-invoice',
            fileOrigin: '1.Import Distance Sales- Invoice.pdf / 1.Import Sales- Invoice.pdf / 2.Distance Sales- Invoice.pdf',
            title: 'Vehicle Sales Invoice',
            badge: '2 Pages A4 • Sales Invoice',
            category: 'Invoice',
            icon: 'fa-file-invoice-dollar',
            pageCount: 2,
            description: 'Unified 2-page sales invoice. Dealership admin can toggle Distance Sale (14-day cancellation notice), Japanese/Overseas Import (unconfirmed mileage disclaimer), £200 CarPlay screen upgrade, £250 admin fee, and 6-month warranty on the fly.',
            defaultConditions: {
                isDistance: true,
                distanceNotice: true,
                isImport: true,
                importMileage: true,
                adminFee: true,
                warranty6M: true,
                carPlay: false,
                carPlayPrice: 200,
                includePartExchange: true,
                invoiceComment: ''
            }
        },
        {
            id: 'trade-invoice',
            fileOrigin: '3.MLM TRADE INVOICE.pdf',
            title: 'MLM Trade & Spares Invoice',
            badge: '2 Pages A4 • Trade Sale / Spares',
            category: 'Trade',
            icon: 'fa-screwdriver-wrench',
            pageCount: 2,
            description: 'B2B Trade sale, clearance, spares and repair, non-runner contract. Explicitly excludes consumer rights warranty with signed trade buyer acknowledgement.',
            defaultConditions: {
                adminFee: true,
                tradeClearanceNotice: true,
                sparesRepairNotice: true,
                includePartExchange: true
            }
        },
        {
            id: 'pdi-pads',
            fileOrigin: '4. PDI Pads - Mandatary.pdf',
            title: 'Pre-Delivery Inspection (PDI) Sheet',
            badge: '1 Page A4 • Mandatory Workshop PDI',
            category: 'Inspection',
            icon: 'fa-clipboard-check',
            pageCount: 1,
            description: 'Mandatory 20-category workshop safety and mechanical handover checklist with road test verification and vehicle bodywork diagram.',
            defaultConditions: {
                allSatisfactory: true,
                includeDiagram: true,
                pdiComments: 'Full PDI workshop safety check completed. Fluid levels inspected & road test verified.\nTyres and braking systems meet required safety standards.'
            }
        },
        {
            id: 'customer-certificate',
            fileOrigin: '5.Customer Certificate - Mandatary.pdf',
            title: 'Customer Delivery Certificate',
            badge: '1 Page A4 • Mandatory Handover',
            category: 'Certificate',
            icon: 'fa-certificate',
            pageCount: 1,
            description: 'Mandatory customer handover certificate verifying key/locking nut receipt, PDI acceptance, £1/mile CRA 2015 return deduction disclaimer, and GDPR consent.',
            defaultConditions: {
                receivedKeys: 'YES',
                pdiAware: 'YES',
                controlsExplained: 'YES',
                shownSimilar: 'NO',
                mileageDisclaimer: true,
                gdprConsent: 'CONSENT'
            }
        },
        {
            id: 'customer-certificate-non-runners',
            fileOrigin: '6.Customer Certificate for non runners pdf.pdf',
            title: 'Certificate for Non-Runners / Scrap',
            badge: '1 Page A4 • Scrap / Unroadworthy',
            category: 'Certificate',
            icon: 'fa-triangle-exclamation',
            pageCount: 1,
            description: 'Customer certificate explicitly confirming vehicle is unroadworthy, cannot be legally driven on roads until repaired & MOT tested, and conveyed from premises.',
            defaultConditions: {
                over18: true,
                unroadworthyWaiver: true
            }
        },
        {
            id: 'non-refundable-deposit',
            fileOrigin: '7.Non Refundable Deposit - Mandatary.pdf',
            title: 'Non-Refundable Deposit Agreement',
            badge: '1 Page A4 • Vehicle Holding Contract',
            category: 'Deposit',
            icon: 'fa-hand-holding-dollar',
            pageCount: 1,
            description: 'Mandatory vehicle reservation agreement for holding deposits. Outlines non-refundable deposit terms, 10-day completion balance, and storage fee liability.',
            defaultConditions: {
                holdingDays: 10,
                adminFeeLiability: true
            }
        }
    ],

    getTemplateById(id) {
        if (!id || id === 'sales-invoice' || id === 'import-distance-invoice' || id === 'import-sales-invoice' || id === 'distance-sales-invoice') {
            return this.templates.find(t => t.id === 'sales-invoice') || this.templates[0];
        }
        return this.templates.find(t => t.id === id) || this.templates[0];
    },

    /**
     * Format UK plate for documents
     */
    formatPlate(plate) {
        if (!plate) return 'NOT REGISTERED';
        const clean = plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (clean.length === 7) {
            return `${clean.substring(0, 4)} ${clean.substring(4)}`;
        }
        return plate.toUpperCase();
    },

    formatMoney(val) {
        if (val === null || val === undefined || isNaN(val)) return '0.00';
        return Number(val).toLocaleString('en-GB', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    },

    formatDate(dateStr) {
        if (!dateStr) return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return String(dateStr);
            return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
        } catch {
            return String(dateStr);
        }
    },

    /**
     * Master Generator: Produces full A4 HTML for any of the 8 templates
     */
    generateDocumentHtml(templateId, car = {}, customer = {}, deal = {}, settings = {}, conditions = {}) {
        const template = this.getTemplateById(templateId);

        // Normalize company details with graceful fallbacks matching original templates
        const comp = {
            name: settings.companyName || 'MOTORLAND MOTORS LTD',
            address1: settings.addressLine1 || '30 Lynn Road',
            address2: settings.addressLine2 || '',
            city: settings.city || 'Ilford',
            postcode: settings.postcode || 'IG2 7DS',
            phone: settings.phone || '07860281584',
            email: settings.email || 'sales@motorlandmotors.co.uk',
            vatNumber: settings.vatNumber || '',
            companyRegNumber: settings.companyRegNumber || ''
        };

        const compAddressLine = [comp.address1, comp.address2, comp.city, comp.postcode].filter(Boolean).join(', ');

        // Normalize car details
        const v = {
            id: car.id || '',
            make: (car.make || '').toUpperCase(),
            model: (car.model || '').toUpperCase(),
            year: car.year || '',
            reg: this.formatPlate(car.registration_number || ''),
            color: car.color || 'Silver',
            mileage: car.mileage ? Number(car.mileage).toLocaleString('en-GB') : '0',
            vin: car.vin || car.chassis_no || 'NOT SPECIFIED',
            engineNumber: car.engine_number || car.engine_size || 'NOT SPECIFIED',
            firstReg: car.year ? `01/03/${car.year}` : '01/03/2020',
            stockNo: car.stock_no || (car.registration_number ? car.registration_number.replace(/\s+/g, '') : 'STK-001')
        };

        // Normalize buyer details
        const b = {
            name: customer.name || customer.fullName || '',
            address: customer.address || customer.streetAddress || '',
            postcode: customer.postcode || '',
            phone: customer.phone || customer.contactNumber || '',
            email: customer.email || '',
            idNum: customer.idNum || customer.drivingLicence || ''
        };

        // Normalize deal financial details
        const salePrice = parseFloat(deal.salePrice ?? car.target_sale_price ?? car.purchase_price ?? 0);
        const adminFeeVal = conditions.adminFee ? 250 : 0;
        const carPlayVal = conditions.carPlay ? (parseFloat(conditions.carPlayPrice) || 200) : 0;
        const warrantyPrice = parseFloat(deal.warrantyPrice || 0);

        const pxAllowance = parseFloat(deal.partExchangeValue || deal.pxAllowance || 0);
        const px = {
            hasPx: conditions.includePartExchange && (pxAllowance > 0 || deal.pxReg),
            reg: this.formatPlate(deal.pxReg || ''),
            make: (deal.pxMake || '').toUpperCase(),
            model: (deal.pxModel || '').toUpperCase(),
            color: deal.pxColor || '',
            mileage: deal.pxMileage ? Number(deal.pxMileage).toLocaleString('en-GB') : '',
            vin: deal.pxVin || '',
            price: pxAllowance
        };

        const totalPayable = Math.max(0, salePrice + carPlayVal - pxAllowance);
        const amountPaid = parseFloat(deal.amountPaid ?? deal.totalPaid ?? (deal.paymentCash || 0) + (deal.paymentBank || 0) + (deal.paymentCard || 0) + (deal.paymentFinance || 0) + (deal.depositPaid || 0));
        const amountOutstanding = Math.max(0, totalPayable - amountPaid);

        const paymentMethod = deal.paymentMethod || [
            parseFloat(deal.paymentCard) > 0 ? 'Card' : null,
            parseFloat(deal.paymentCash) > 0 ? 'Cash' : null,
            parseFloat(deal.paymentBank) > 0 ? 'Bank Transfer' : null,
            parseFloat(deal.paymentFinance) > 0 ? 'Finance' : null
        ].filter(Boolean).join(' / ') || 'Bank Transfer / Card';

        const dealDateFormatted = this.formatDate(deal.dealDate || deal.invoiceDate || new Date());
        const warrantyMonths = deal.warrantyMonths || (conditions.warranty6M ? '6 Months' : '3 Months');

        // Choose template renderer
        let bodyContent = '';
        switch (templateId) {
            case 'sales-invoice':
            case 'import-distance-invoice':
            case 'import-sales-invoice':
            case 'distance-sales-invoice':
                bodyContent = this.renderInvoiceTemplate(template, comp, compAddressLine, v, b, px, salePrice, amountPaid, amountOutstanding, paymentMethod, dealDateFormatted, warrantyMonths, conditions);
                break;
            case 'trade-invoice':
                bodyContent = this.renderTradeInvoiceTemplate(template, comp, compAddressLine, v, b, px, salePrice, amountPaid, amountOutstanding, paymentMethod, dealDateFormatted, conditions);
                break;
            case 'pdi-pads':
                bodyContent = this.renderPdiTemplate(template, comp, v, b, dealDateFormatted, conditions);
                break;
            case 'customer-certificate':
                bodyContent = this.renderCustomerCertTemplate(template, comp, v, b, px, dealDateFormatted, conditions);
                break;
            case 'customer-certificate-non-runners':
                bodyContent = this.renderNonRunnerCertTemplate(template, comp, v, b, salePrice, dealDateFormatted, conditions);
                break;
            case 'non-refundable-deposit':
                bodyContent = this.renderDepositTemplate(template, comp, compAddressLine, v, b, px, deal, salePrice, dealDateFormatted, conditions);
                break;
            default:
                bodyContent = `<div class="doc-page">Unknown document template: ${templateId}</div>`;
        }

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${template.title} - ${v.reg}</title>
    <style>
        ${this.getBaseCss()}
    </style>
</head>
<body>
    ${bodyContent}
</body>
</html>`;
    },

    // =========================================================================
    // UNIFIED TEMPLATE 1: VEHICLE SALES INVOICE (IMPORT / DISTANCE / SHOWROOM)
    // =========================================================================
    renderInvoiceTemplate(template, comp, compAddress, v, b, px, salePrice, amountPaid, amountOutstanding, paymentMethod, dateStr, warrantyMonths, conditions) {
        const isImport = conditions.isImport !== undefined ? conditions.isImport : conditions.importMileage;
        const isDistance = conditions.isDistance !== undefined ? conditions.isDistance : conditions.distanceNotice;

        return `
        <!-- PAGE 1: INVOICE DETAILS -->
        <div class="doc-page">
            <div class="doc-header-center">
                <div class="company-brand-title">${comp.name}</div>
                <div class="company-brand-sub">${compAddress}</div>
                <div class="company-brand-sub">Mob: ${comp.phone}${comp.email ? ' | ' + comp.email : ''}</div>
                <h1 class="doc-title-main">USED CAR INVOICE</h1>
                <div class="doc-date-line"><strong>Dated:</strong> ${dateStr}</div>
            </div>

            <!-- BUYER DETAILS -->
            <div class="doc-section-title">Buyer Details</div>
            <div class="doc-box">
                <div class="doc-line-row">
                    <span class="doc-label">Full Name:</span>
                    <span class="doc-value font-strong">${b.name || '&nbsp;'}</span>
                </div>
                <div class="doc-line-row">
                    <span class="doc-label">Address:</span>
                    <span class="doc-value">${b.address || '&nbsp;'}</span>
                </div>
                <div class="doc-grid-2">
                    <div class="doc-line-row">
                        <span class="doc-label">Postcode:</span>
                        <span class="doc-value font-mono">${b.postcode || '&nbsp;'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Phone Number:</span>
                        <span class="doc-value font-mono">${b.phone || '&nbsp;'}</span>
                    </div>
                </div>
            </div>

            <!-- VEHICLE DETAILS -->
            <div class="doc-section-title">Vehicle Details</div>
            <div class="doc-box">
                <div class="doc-grid-3">
                    <div class="doc-line-row">
                        <span class="doc-label">Make:</span>
                        <span class="doc-value font-strong">${v.make || '&nbsp;'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Model:</span>
                        <span class="doc-value font-strong">${v.model || '&nbsp;'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Registration Number:</span>
                        <span class="doc-value font-strong font-mono">${v.reg || '&nbsp;'}</span>
                    </div>
                </div>
                <div class="doc-grid-3" style="margin-top: 6px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Colour:</span>
                        <span class="doc-value">${v.color || '&nbsp;'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Mileage:</span>
                        <span class="doc-value font-mono">${v.mileage} miles</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">VIN Number:</span>
                        <span class="doc-value font-mono font-sm">${v.vin || '&nbsp;'}</span>
                    </div>
                </div>
            </div>

            <!-- PART EXCHANGE DETAILS -->
            <div class="doc-section-title">Part Exchange Details</div>
            <div class="doc-box">
                <div class="doc-grid-4">
                    <div class="doc-line-row">
                        <span class="doc-label">Part Exchanged:</span>
                        <span class="doc-value font-strong">${px.hasPx ? 'YES' : 'NO'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Make:</span>
                        <span class="doc-value">${px.make || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Model:</span>
                        <span class="doc-value">${px.model || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Reg Number:</span>
                        <span class="doc-value font-mono">${px.reg || 'N/A'}</span>
                    </div>
                </div>
                <div class="doc-grid-3" style="margin-top: 6px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Colour:</span>
                        <span class="doc-value">${px.color || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Mileage:</span>
                        <span class="doc-value font-mono">${px.mileage ? px.mileage + ' mi' : 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">P/X Allowance Value:</span>
                        <span class="doc-value font-strong">£${this.formatMoney(px.price)}</span>
                    </div>
                </div>
            </div>

            <!-- WARRANTY & SALE PRICE -->
            <div class="doc-grid-2-col" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div>
                    <div class="doc-section-title">Warranty</div>
                    <div class="doc-box" style="min-height: 58px;">
                        <div class="doc-grid-2">
                            <div class="doc-line-row">
                                <span class="doc-label">Warranty:</span>
                                <span class="doc-value font-strong">${conditions.warranty6M ? 'Yes (6 Months)' : 'Sold as seen'}</span>
                            </div>
                            <div class="doc-line-row">
                                <span class="doc-label">Duration:</span>
                                <span class="doc-value">${warrantyMonths}</span>
                            </div>
                        </div>
                    </div>
                </div>
                <div>
                    <div class="doc-section-title">Sale Price Summary</div>
                    <div class="doc-box" style="min-height: 58px;">
                        <div class="doc-grid-3">
                            <div class="doc-line-row">
                                <span class="doc-label">Sale Price:</span>
                                <span class="doc-value font-strong">£${this.formatMoney(salePrice)}</span>
                            </div>
                            <div class="doc-line-row">
                                <span class="doc-label">Amount Paid:</span>
                                <span class="doc-value font-strong font-green">£${this.formatMoney(amountPaid)}</span>
                            </div>
                            <div class="doc-line-row">
                                <span class="doc-label">Outstanding:</span>
                                <span class="doc-value font-strong ${amountOutstanding > 0 ? 'font-red' : ''}">£${this.formatMoney(amountOutstanding)}</span>
                            </div>
                        </div>
                        <div style="font-size: 9px; color: #333; margin-top: 3px;">admin fee 250 included (non refundable)</div>
                    </div>
                </div>
            </div>

            <!-- METHOD OF PAYMENT -->
            <div class="doc-line-row" style="margin-top: 8px;">
                <span class="doc-label font-strong">Method of Payment (Card / Cash / Bank Transfer / Finance):</span>
                <span class="doc-value font-strong font-mono">${paymentMethod}</span>
            </div>

            <!-- CONDITIONS / CLAUSES BLOCK -->
            <div class="clauses-container" style="margin-top: 10px; border: 1.5px solid #000; padding: 8px; border-radius: 4px; font-size: 10.5px; line-height: 1.35;">
                ${conditions.adminFee ? `
                    <div style="font-weight: bold; margin-bottom: 4px;">
                        • Admin Charges £250, included in total car price. (Not refundable)
                    </div>
                ` : ''}

                ${isImport ? `
                    <div style="margin-bottom: 4px;">
                        <strong>NOTE:</strong> Unconfirmed and not warranted mileage because of import and customer agreed to buy this car as seen on the mileage meter.
                    </div>
                ` : ''}

                ${conditions.carPlay ? `
                    <div style="font-weight: bold; margin-bottom: 4px;">
                        • £${conditions.carPlayPrice || 200} = Car play screen (fitted).
                    </div>
                ` : ''}

                ${conditions.warranty6M ? `
                    <div style="margin-bottom: 4px;">
                        <strong>6 MONTH WARRANTY:</strong> IT'S CUSTOMER'S RESPONSIBILITY TO BRING VEHICLE TO GARAGE IF THERE IS ANY ISSUE AND COVERED UNDER WARRANTY. WEAR AND TEAR ARE NOT COVERED BY OUR WARRANTY.
                    </div>
                ` : ''}

                ${(conditions.invoiceComment && conditions.invoiceComment.trim()) ? `
                    <div style="margin-bottom: 4px; white-space: pre-wrap;">
                        <strong>COMMENTS:</strong> ${conditions.invoiceComment.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}
                    </div>
                ` : ''}

                <div style="display: flex; justify-content: flex-end; align-items: center; margin-top: 6px;">
                    <span style="font-weight: bold; margin-right: 8px;">CUSTOMER'S SIGNATURE:</span>
                    <span style="border-bottom: 1px solid #000; width: 220px; display: inline-block;">&nbsp;</span>
                </div>
            </div>

            <!-- SIGNATURES BLOCK -->
            <div class="doc-grid-2" style="margin-top: 14px; padding-top: 8px;">
                <div class="signature-box">
                    <div class="sig-line">
                        <span>Seller's Signature:</span>
                        <div class="sig-line-draw"></div>
                    </div>
                    <div class="sig-line" style="margin-top: 6px;">
                        <span>Date:</span>
                        <span class="font-mono">${dateStr}</span>
                    </div>
                </div>
                <div class="signature-box">
                    <div class="sig-line">
                        <span>Buyer's Signature:</span>
                        <div class="sig-line-draw"></div>
                    </div>
                    <div class="sig-line" style="margin-top: 6px;">
                        <span>Date:</span>
                        <span class="font-mono">${dateStr}</span>
                    </div>
                </div>
            </div>

            <div class="doc-page-footer">
                <span>MotorLand Showroom Management System</span>
                <span>Page 1 of 2</span>
            </div>
        </div>

        <!-- PAGE 2: TERMS AND CONDITIONS -->
        <div class="doc-page">
            <div class="doc-header-center" style="margin-bottom: 10px;">
                <h2 style="font-size: 15px; font-weight: 800; text-transform: uppercase; margin: 0;">${comp.name} – Used Car Sale Terms & Conditions</h2>
            </div>

            <div class="terms-text" style="font-size: 9.8px; line-height: 1.34; text-align: justify;">
                <p><strong>Used Car Sales Commitment:</strong> ${comp.name} are committed to providing a high level of customer service, satisfaction, and quality products. We transparently advertise any used vehicles featured in Third Party warranty, pricing and marketing publications. We provide the most up to date information regarding the used vehicle.</p>

                <p><strong>Customer Advice:</strong><br>
                <strong>(a) Pre-Purchase Customer Precautions:</strong> We advise that necessary precautions are taken to check that the specification, appearance and dimensions of your potential purchase match your requirements. Customers who are buying a used car should: Check the vehicle history in detail; Check that the vehicle has all the required features requested; and thoroughly inspect the vehicle to ensure the condition is as per the customer’s expectation. We suggest that any specification queries must be taken up before purchase. A test drive of the vehicle is highly recommended.<br>
                <strong>(b) Customer Purchase Checks:</strong> We advise customers to think well, make an informed decision and verify all information provided and documents for their purchase satisfaction.<br>
                <strong>(c) Post-Purchase Matters:</strong> In the event of an issue arising after the purchase of a used car, the contested issues should be taken up with the Sales Manager. Alternatively, if you feel that the issue is not resolved through the Sales Manager, you can contact the proprietor to resolve the issue through the proprietor.</p>

                <p><strong>Used Car after-Sales Warranty:</strong> ${comp.name} does not provide after-sales service and repair facilities at its own premises and as its own business. That is why ${comp.name} does not cover any after-sales warranty by itself. However, ${comp.name} can assist our customers by providing a Third Party After-Sales Warranty which is solely managed and conducted by the Third-Party provider of After-Sales Warranty. That would be an independent agreement between the Customer and Third Party After-Sales Warranty Provider, in which ${comp.name} will not be a party and will not be liable for the contracting parties’ rights and obligations.</p>

                <p><strong>Fair Trade Used Car Sale Policy - Used Car Repair, Return & Refund, Re-Purchase Policy:</strong><br>
                ${comp.name} accepts repair as the first option, return and refund as a second option for any faulty or repairable used car sold which was not pre-disclosed in the advertisement description subject to our Used Car Sale terms and conditions and statutory consumer protection rights.<br>
                <strong>Repair Option:</strong> ${comp.name} will offer a quick repair of the fault from a Third-Party Repair Garage.<br>
                <strong>Return & Refund Option:</strong> If the customer changes their mind after purchase, ${comp.name} requires the vehicle to be returned in the same pre-sale condition within 5 days of purchase date and time as when it was purchased. ${comp.name} will also exercise its right to deduct a reasonable sum of money having considered the usage of the vehicle and any failure of the customer during the time of occupancy to keep the vehicle in good repair and running condition. This will include but not limited to ${comp.name}’s right to charge the consumer <strong>75 pence per mile</strong> for each mile covered since the date of sale, along with the cost of any Third-Party estimate for repairs required to any damage to the vehicle interior and exterior that was caused whilst the vehicle was in your possession.<br>
                <strong>Re-Purchase Policy:</strong> Alternatively, ${comp.name} may consider buying back its own sold used car as a new independent purchase without part exchange or as with part exchange for another used car from its fleet at trade price, deducting its margin of <strong>40%</strong> from the original sold price of the used car.</p>

                <p><strong>Administration Fee:</strong> ${comp.name} charges an administration fee of £250.00 for its used car sale activity.</p>

                <p><strong>Deposit Requirements of Holding a Used Car:</strong> A first non-refundable minimum deposit (administration fee) of £250.00 is required to secure/hold a used car for 72 hours (3 days) subject to our Terms and Conditions and statutory consumer protection rights. An extension of further two (2) days can be requested with a second deposit equal to a total of 10% of the purchase value of the vehicle including the first non-refundable minimum deposit of £250.00. The 10% deposit can extend holding time up to a maximum of 5 Days including the first 3 days. If the customer changes their mind after a 10% deposit for 5 days’ of holding a used car, his balance amount from the 10% deposit after the deduction of the first minimum non-refundable deposit (administration fee) of £250.00 will be refunded. The car will then be placed back on advertisement for sale without further notice given.</p>

                ${isDistance ? `
                    <div style="margin-top: 8px; margin-bottom: 6px; font-weight: bold; font-size: 10px; color: #000;">
                        *Distance sell Note: The customer has 14 days after delivery of the goods to cancel the order.
                    </div>
                ` : ''}

                <div style="border: 1px solid #111; padding: 7px; margin-top: ${isDistance ? '4px' : '8px'}; border-radius: 4px; background: #fafafa;">
                    <strong>Declaration:</strong> I have taken necessary precautions for pre-purchase, at the point of purchase and post-purchase dealings with ${comp.name}. I have done my independent due diligence checks. I have had an opportunity to test drive the vehicle. I have had the opportunity to seek independent legal advice on my rights and obligation mentioned in the Terms and Conditions, statutory consumer rights and obligations, and have read and understood the sales Terms and Conditions of ${comp.name}. I have no coercion, persuasion, and pressure to buy this vehicle from the trader. This purchase is my own independent, informed, and well-thought-out decision.
                </div>

                <div class="doc-grid-3" style="margin-top: 14px;">
                    <div><strong>Signature:</strong> _____________________________</div>
                    <div><strong>Name:</strong> ${b.name || '__________________________'}</div>
                    <div><strong>Date:</strong> ${dateStr}</div>
                </div>

                <div style="margin-top: 10px; font-size: 8.8px; color: #444; border-top: 1px solid #ccc; padding-top: 4px;">
                    Note: ${comp.name} reserve the right to alter these terms and conditions at any time, and it is your obligation prior to purchasing the deal to check if changes have been made.
                </div>
            </div>

            <div class="doc-page-footer">
                <span>${comp.name} Sales Terms</span>
                <span>Page 2 of 2</span>
            </div>
        </div>
        `;
    },

    // =========================================================================
    // TEMPLATE 4: MLM TRADE INVOICE (CLEARANCE / SPARES & REPAIR)
    // =========================================================================
    renderTradeInvoiceTemplate(template, comp, compAddress, v, b, px, salePrice, amountPaid, amountOutstanding, paymentMethod, dateStr, conditions) {
        return `
        <!-- PAGE 1: TRADE INVOICE -->
        <div class="doc-page">
            <div class="doc-header-center">
                <div class="company-brand-title">${comp.name}</div>
                <div class="company-brand-sub">${compAddress}</div>
                <div class="company-brand-sub">Mob: ${comp.phone}</div>
                <h1 class="doc-title-main" style="margin-top: 4px;">USED CAR INVOICE</h1>
                <div class="trade-banner" style="background: #000; color: #fff; padding: 6px; font-weight: 800; font-size: 12px; margin: 6px 0; border-radius: 3px; text-transform: uppercase;">
                    DISCOUNTED RATES / P/X CLEARANCE / TRADE SALE<br>
                    NO WARRANTY / NON-RUNNER / NO RETURN
                </div>
                <div class="doc-date-line"><strong>Dated:</strong> ${dateStr}</div>
            </div>

            <!-- BUYER DETAILS -->
            <div class="doc-section-title">Buyer Details (Trade Purchaser)</div>
            <div class="doc-box">
                <div class="doc-line-row">
                    <span class="doc-label">Full Name / Trading Name:</span>
                    <span class="doc-value font-strong">${b.name || '&nbsp;'}</span>
                </div>
                <div class="doc-line-row">
                    <span class="doc-label">Address:</span>
                    <span class="doc-value">${b.address || '&nbsp;'}</span>
                </div>
                <div class="doc-grid-2">
                    <div class="doc-line-row">
                        <span class="doc-label">Postcode:</span>
                        <span class="doc-value font-mono">${b.postcode || '&nbsp;'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Phone Number:</span>
                        <span class="doc-value font-mono">${b.phone || '&nbsp;'}</span>
                    </div>
                </div>
            </div>

            <!-- VEHICLE DETAILS -->
            <div class="doc-section-title">Vehicle Details</div>
            <div class="doc-box">
                <div class="doc-grid-3">
                    <div class="doc-line-row">
                        <span class="doc-label">Make:</span>
                        <span class="doc-value font-strong">${v.make}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Model:</span>
                        <span class="doc-value font-strong">${v.model}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Registration Number:</span>
                        <span class="doc-value font-strong font-mono">${v.reg}</span>
                    </div>
                </div>
                <div class="doc-grid-3" style="margin-top: 6px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Colour:</span>
                        <span class="doc-value">${v.color}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Mileage:</span>
                        <span class="doc-value font-mono">${v.mileage} mi (Unwarranted)</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">VIN Number:</span>
                        <span class="doc-value font-mono font-sm">${v.vin}</span>
                    </div>
                </div>
            </div>

            <!-- PART EXCHANGE DETAILS -->
            <div class="doc-section-title">Part Exchange Details</div>
            <div class="doc-box">
                <div class="doc-grid-4">
                    <div class="doc-line-row">
                        <span class="doc-label">Yes/No:</span>
                        <span class="doc-value font-strong">${px.hasPx ? 'YES' : 'NO'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Make:</span>
                        <span class="doc-value">${px.make || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Model:</span>
                        <span class="doc-value">${px.model || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Reg:</span>
                        <span class="doc-value font-mono">${px.reg || 'N/A'}</span>
                    </div>
                </div>
                <div class="doc-grid-3" style="margin-top: 6px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Colour:</span>
                        <span class="doc-value">${px.color || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Mileage:</span>
                        <span class="doc-value font-mono">${px.mileage || 'N/A'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Allowance:</span>
                        <span class="doc-value font-strong">£${this.formatMoney(px.price)}</span>
                    </div>
                </div>
            </div>

            <!-- WARRANTY / TRADE NOTICE -->
            <div class="trade-warning-card" style="border: 2px dashed #000; padding: 8px; margin-top: 10px; background: #fff;">
                <div style="font-weight: 800; font-size: 11px; text-align: center; text-transform: uppercase;">
                    *************** IMPORTANT NOTE ***************<br>
                    DISCOUNTED RATES / P/X CLEARANCE / TRADE SALE NO WARRANTY /<br>
                    SPARE AND REPAIR / NON-RUNNER / NO RETURN.<br>
                    ANY KNOWN OR UNKNOWN FAULTS ARE CUSTOMER RESPONSIBILITY.
                </div>
                <div style="margin-top: 8px; display: flex; justify-content: flex-end; align-items: center; font-size: 11px;">
                    <strong style="margin-right: 8px;">BUYER'S SIGNATURE:</strong>
                    <span style="border-bottom: 1.5px solid #000; width: 240px; display: inline-block;">&nbsp;</span>
                </div>
            </div>

            <!-- SALE PRICE -->
            <div class="doc-section-title" style="margin-top: 8px;">Sale Price (Trade Settlement)</div>
            <div class="doc-box">
                <div class="doc-grid-3">
                    <div class="doc-line-row">
                        <span class="doc-label">Sale Price:</span>
                        <span class="doc-value font-strong">£${this.formatMoney(salePrice)}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Amount Paid:</span>
                        <span class="doc-value font-strong font-green">£${this.formatMoney(amountPaid)}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Amount Outstanding:</span>
                        <span class="doc-value font-strong ${amountOutstanding > 0 ? 'font-red' : ''}">£${this.formatMoney(amountOutstanding)}</span>
                    </div>
                </div>
                ${conditions.adminFee ? `
                    <div style="font-size: 10px; font-weight: bold; margin-top: 4px; color: #444;">
                        Admin Charges £250, included in total car price. (Not refundable)
                    </div>
                ` : ''}
            </div>

            <!-- METHOD OF PAYMENT -->
            <div class="doc-line-row" style="margin-top: 8px;">
                <span class="doc-label font-strong">Method of Payment (Card / Cash / Bank Transfer / Finance):</span>
                <span class="doc-value font-strong font-mono">${paymentMethod}</span>
            </div>

            <!-- SIGNATURES -->
            <div class="doc-grid-2" style="margin-top: 14px;">
                <div class="signature-box">
                    <div class="sig-line">
                        <span>Seller's Signature:</span>
                        <div class="sig-line-draw"></div>
                    </div>
                    <div class="sig-line" style="margin-top: 6px;">
                        <span>Date:</span>
                        <span class="font-mono">${dateStr}</span>
                    </div>
                </div>
                <div class="signature-box">
                    <div class="sig-line">
                        <span>Buyer's Signature:</span>
                        <div class="sig-line-draw"></div>
                    </div>
                    <div class="sig-line" style="margin-top: 6px;">
                        <span>Date:</span>
                        <span class="font-mono">${dateStr}</span>
                    </div>
                </div>
            </div>

            <div class="doc-page-footer">
                <span>${comp.name} Trade Clearance</span>
                <span>Page 1 of 2</span>
            </div>
        </div>

        <!-- PAGE 2: TRADE TERMS & CONDITIONS -->
        <div class="doc-page">
            <div class="doc-header-center" style="margin-bottom: 12px;">
                <h2 style="font-size: 15px; font-weight: 800; text-transform: uppercase; margin: 0;">${comp.name} – Terms & Conditions</h2>
            </div>

            <div class="terms-text" style="font-size: 10.2px; line-height: 1.38; text-align: justify;">
                <p><strong>Used Car Sales Commitment:</strong><br>
                ${comp.name} are committed to providing a high level of customer service, satisfaction and quality products. Customers who are buying a used car should check the vehicle history in detail, check that the vehicle has all the required features requested, and thoroughly inspect the vehicle to ensure the condition is per expectation. Any used vehicles featured in our warranty, pricing and marketing publications will be advertised transparently. The most up to date information regarding used vehicle can be obtained from ${comp.name}. We advise that necessary precautions are taken to check that the specification, appearance and dimensions of your potential purchase match your requirements. A test drive of the vehicle is highly recommended and we suggest that any specification queries are taken up before purchase.<br>
                In the event of an issue arising from the purchase of a used car, through the proprietor, the contested issues should be taken up with the Sales Manager or alternatively if you feel that the issue is not resolved you can contact the proprietor.</p>

                <p><strong>Trade Sale Customers:</strong><br>
                I, the trade buyer, fully acknowledge and agree that the vehicle is sold in its current state and condition, as a trade sale, spares or repair, and may have existing faults, and without any express or implied warranty and this is fully reflected in the trade price I am paying. I, the trade buyer acknowledge that our business is that of selling used, stolen recovered, accident-damaged and /or insurance write off vehicles, you acknowledge that as a trade buyer you trade in such vehicles whether or not this is your first occasion that you use our services, you are purchasing our stock with a view to trade with a view to a profit. You expressly acknowledge and agree that you are not a consumer of our services, but a trade buyer. As such you accept that it is fair and reasonable in all circumstances for us to exclude, restrict or limit (as the case may be) our obligations and liability to you in respect of the stock we offer for sale on behalf of sellers on a commission basis (who on occasions may be us). It is your sole responsibility as a trade buyer to ascertain, confirm, inspect and/or investigate to your satisfaction the stock we offer for sale and all information prior to deciding to proceed with agreeing and signing our trade terms and conditions of sale and committing to purchase. You agree that all stock are sold “as is, where is” and while some may have passed a government approved mot test, may not be mechanically sound or maintained at a level of quality whatsoever, the stock may still require substantial repairs. At your expense, the stock may not be of satisfactory quality, taking into account all considerations, including without limitation the price you pay for any stock we offer for sale. You acknowledge and agree that we have excluded our liability in respect of the terms that would otherwise have been implied into the contract of sale under the sale of goods act 1979 (as amended), general product safety regulations 2005 and the consumers rights act 2015 to the fullest extent permitted by law, including without limitation the terms relating to stock complying with their description and/or being fit for purpose. Given the nature of our business, the nature of the stock we offer for sale, and the fact you are a trade buyer, you acknowledge and agree that it is fair and reasonable in all the circumstances for us to rely fully upon the restrictions, limitations and exclusions of our liability set out in this clause and the terms and conditions you have agreed to. You are able to purchase stock from us solely on the basis you sign this contact of sale and the basis that these terms and conditions have been read and understood by you, and you accepting under the circumstances they are fair and reasonable. As a trade buyer you are buying stock as a trade buyer, so consumer protection laws do not apply to make an offer purchase and all implied terms (statutory or otherwise) are excluded to the fullest extent permitted by law. All offers accepted are final – returns are not accepted – and are made on an “as is, where is” basis. It is you sole responsibility to make all necessary enquiries and inspections to satisfy yourself as to the stocks status, condition and history before making an offer on our stock. I, the trade buyer, am satisfied that this vehicle is fit for purpose i.e. travelling from A to B, in that once insured and taxed it can legally be driven, by a licensed driver, on the roads within the UK as it is subject to a current MOT certificate (where appropriate) and has therefore met the minimum acceptable environmental and road safety standards required by law. Vehicles over 3 years old are offered minimum 06 month MOT when arriving into stock, therefore may not have a full MOT on purchase/collection.</p>

                <p><strong>Deposits:</strong><br>
                A £250 minimum deposit is required to secure a car, this is non-refundable, non- transferable and is subject to statutory rights. A further deposit may be placed to extend the collection date; this would be a maximum of £1000 which would secure the car for up to 5 days in total. A cost deductible for storage and administration of up to £500 but not exceeding £1000.00 Shall be taken off the Deposits if you fail to collect the car at the arranged time. The car will then be placed back for sales without further notice given.</p>

                <div style="border: 1px solid #000; padding: 8px; margin-top: 10px; font-weight: bold;">
                    I have had an opportunity to seek independent legal advice and have read and understood the sales Terms and & Conditions of ${comp.name}.
                </div>

                <div class="doc-grid-3" style="margin-top: 18px;">
                    <div><strong>Signature:</strong> _____________________________</div>
                    <div><strong>Name:</strong> ${b.name || '__________________________'}</div>
                    <div><strong>Date:</strong> ${dateStr}</div>
                </div>

                <div style="margin-top: 12px; font-size: 8.8px; color: #444; border-top: 1px solid #ccc; padding-top: 4px;">
                    Note: ${comp.name} reserve the right to alter these terms and conditions at any time. and it is your obligation to check if changes have been made.
                </div>
            </div>

            <div class="doc-page-footer">
                <span>${comp.name} Trade Terms</span>
                <span>Page 2 of 2</span>
            </div>
        </div>
        `;
    },

    // =========================================================================
    // TEMPLATE 5: PRE-DELIVERY INSPECTION (PDI) PADS
    // =========================================================================
    renderPdiTemplate(template, comp, v, b, dateStr, conditions) {
        const mark = conditions.allSatisfactory ? '✓' : '';

        // 20 Categories matching the original pad
        const categories = [
            {
                title: 'AIRBAGS AND SAFETY BELTS',
                items: ['Airbags', 'Safety belts']
            },
            {
                title: 'AUDIO AND ALARM SYSTEMS',
                items: ['Radio, antenna, CD, speakers', 'Phone system', 'Alarm/Theft deterrent', 'Navigation system']
            },
            {
                title: 'BRAKES',
                items: ['Calipers and wheel cylinders', 'Brake pads and shoes', 'Rotors and drums', 'Brake lines, hoses, fittings', 'Parking brake', 'Master cylinder and booster']
            },
            {
                title: 'COOLING SYSTEM',
                items: ['Radiator', 'Pressure-test cap and radiator', 'Cooling fans and motors', 'Water pump', 'Coolant recovery tank', 'Cabin air filter']
            },
            {
                title: 'ELECTRICAL SYSTEM',
                items: ['Starter operation', 'Ignition system', 'Battery', 'Alternator output', 'Diesel glow plug system']
            },
            {
                title: 'ENGINE',
                items: ['Fluid leaks', 'Hoses, lines and fittings', 'Belts', 'Wiring', 'Oil in air cleaner housing', 'Water/sludge in oil', 'Oil pressure', 'Timing belt', 'Engine mounts', 'Inspect turbocharger / intercooler']
            },
            {
                title: 'EXHAUST SYSTEM',
                items: ['Exhaust system condition', 'Emissions control test']
            },
            {
                title: 'FLUIDS & COOLANTS',
                items: ['Engine oil/filter change & lube', 'Coolant', 'Brake fluid', 'Automatic transmission fluid', 'Transfer case fluid', 'Drive axle fluid', 'Power steering fluid', 'Manual transmission fluid', 'Washer fluid']
            },
            {
                title: 'FUEL SYSTEM',
                items: ['Fuel pump noise normal', 'Fuel pump pressure', 'Fuel filter', 'Engine air filter']
            },
            {
                title: 'FRAME',
                items: ['Frame damage / chassis condition']
            },
            {
                title: 'HEATERS / VENTS / AC / DEFOG',
                items: ['Air-conditioning system', 'Heating system', 'Defog/Defrost']
            },
            {
                title: 'ROAD TEST',
                items: ['Engine starts and idles properly', 'Engine noise normal', 'Transmission operation & shift', 'Transmission noise normal', 'Clutch operates properly', 'Steers normally & centering', 'Body and suspension rattles', 'Brakes/ABS operate properly', 'Cruise control', 'Gauges operate properly']
            },
            {
                title: 'SEATS',
                items: ['Folding seats', 'Heated seats/Cooled seats', 'Electrically operated seats']
            },
            {
                title: 'SUNROOF / CONVERTIBLE TOP',
                items: ['Sunroof', 'Convertible top']
            },
            {
                title: 'TRANSMISSION & DIFFERENTIAL',
                items: ['Automatic transmission/transaxle', 'Manual transmission & transfer case']
            },
            {
                title: 'TYRES AND WHEELS',
                items: ['Tyres & wheels match & correct size', 'Tyre tread depth', 'Tyre pressure', 'TPMS monitoring system', 'Wheel covers & centre caps', 'Rack-and-pinion & boots', 'Control arms & ball joints', 'Tie-rods and idler arm', 'Sway bars and bushings', 'Springs & Struts / shocks', 'Wheel alignment', 'Power steering pump', 'Spare wheel / sealant', 'Locking nuts']
            },
            {
                title: 'WINDOWS AND DOOR LOCKS',
                items: ['Windows operate properly', 'Door locks operate properly']
            },
            {
                title: 'INTERIOR FACILITIES',
                items: ['Steering column lock', 'Steering wheel controls', 'Instrument panel warning lights', 'Wipers/Washers', 'Power outlets & lighter']
            },
            {
                title: 'CONVENIENCE',
                items: ['Owners manual', 'Keys and remote controls']
            }
        ];

        // Split into 3 columns for tight A4 presentation
        const col1 = categories.slice(0, 6);
        const col2 = categories.slice(6, 12);
        const col3 = categories.slice(12);

        const renderCategory = (cat) => `
            <div class="pdi-cat">
                <div class="pdi-cat-title">${cat.title}</div>
                ${cat.items.map(item => `
                    <div class="pdi-item">
                        <span class="pdi-item-name">${item}</span>
                        <span class="pdi-item-pill ${mark ? 'sat' : ''}">${mark || '&nbsp;'}</span>
                    </div>
                `).join('')}
            </div>
        `;

        return `
        <!-- PAGE 1: PRE DELIVERY INSPECTION DOCUMENT -->
        <div class="doc-page pdi-page">
            <div class="doc-header-center" style="margin-bottom: 6px;">
                <h1 class="doc-title-main" style="font-size: 19px; margin: 0 0 4px 0;">Pre Delivery Inspection Document</h1>
            </div>

            <!-- VEHICLE & CUSTOMER TOP BAR -->
            <div class="pdi-top-grid">
                <div class="pdi-cell"><strong>Date:</strong> <span>${dateStr}</span></div>
                <div class="pdi-cell"><strong>Customer's Name:</strong> <span>${b.name || 'Not Assigned'}</span></div>
                <div class="pdi-cell"><strong>Contact Number:</strong> <span>${b.phone || 'N/A'}</span></div>
            </div>
            <div class="pdi-top-grid" style="margin-top: 4px; margin-bottom: 6px;">
                <div class="pdi-cell"><strong>Vehicle Model:</strong> <span>${v.make} ${v.model}</span></div>
                <div class="pdi-cell"><strong>Reg. No:</strong> <span class="font-mono font-strong">${v.reg}</span></div>
                <div class="pdi-cell"><strong>Mileage:</strong> <span class="font-mono">${v.mileage} mi</span></div>
            </div>

            <div class="pdi-legend">
                <span>Please indicate:</span>
                <span class="leg-pill"><strong>x</strong> - Unsatisfactory</span>
                <span class="leg-pill"><strong>?</strong> - Advisory</span>
                <span class="leg-pill"><strong>✓</strong> - Satisfactory</span>
            </div>

            <!-- 3 COLUMN CHECKLIST -->
            <div class="pdi-columns">
                <div class="pdi-col">${col1.map(renderCategory).join('')}</div>
                <div class="pdi-col">${col2.map(renderCategory).join('')}</div>
                <div class="pdi-col">${col3.map(renderCategory).join('')}</div>
            </div>

            <!-- BOTTOM INSPECTION & COMMENTS ROW -->
            <div class="pdi-bottom-grid">
                <!-- DIAGRAM -->
                <div class="pdi-diagram-box">
                    <div style="font-weight: bold; font-size: 9px; margin-bottom: 3px;">BODYWORK / WINDOW GLASS / MIRRORS</div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <div class="pdi-code-legend">
                            <div><strong>D</strong> = dent</div>
                            <div><strong>S</strong> = scratch</div>
                            <div><strong>CH</strong> = chip</div>
                            <div><strong>CR</strong> = crack</div>
                            <div><strong>W</strong> = wheel trim missing</div>
                            <div><strong>T</strong> = tear/mark</div>
                            <div><strong>A</strong> = Alloy wheel marked</div>
                        </div>
                        <div class="car-diagram-svg">
                            <!-- Vector Stylized Top-Down Car Outline -->
                            <svg viewBox="0 0 160 220" width="100" height="110" style="display: block; margin: 0 auto;">
                                <rect x="35" y="15" width="90" height="190" rx="28" fill="#f8fafc" stroke="#1e293b" stroke-width="2.5" />
                                <!-- Windscreen -->
                                <path d="M 45 65 Q 80 52 115 65 L 110 95 Q 80 88 50 95 Z" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/>
                                <!-- Rear Screen -->
                                <path d="M 48 160 Q 80 168 112 160 L 115 140 Q 80 144 45 140 Z" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/>
                                <!-- Roof -->
                                <rect x="52" y="98" width="56" height="38" rx="4" fill="#ffffff" stroke="#94a3b8" stroke-width="1" />
                                <!-- Wheels -->
                                <rect x="25" y="40" width="10" height="28" rx="4" fill="#0f172a" />
                                <rect x="125" y="40" width="10" height="28" rx="4" fill="#0f172a" />
                                <rect x="25" y="150" width="10" height="28" rx="4" fill="#0f172a" />
                                <rect x="125" y="150" width="10" height="28" rx="4" fill="#0f172a" />
                                <!-- Headlights & Grille -->
                                <circle cx="50" cy="22" r="5" fill="#fef08a" stroke="#ca8a04" stroke-width="1"/>
                                <circle cx="110" cy="22" r="5" fill="#fef08a" stroke="#ca8a04" stroke-width="1"/>
                            </svg>
                        </div>
                    </div>
                </div>

                <!-- COMMENTS & RECOMMENDATIONS -->
                <div class="pdi-comments-box">
                    <div style="font-weight: bold; font-size: 9px; margin-bottom: 3px;">COMMENTS / RECOMMENDATIONS</div>
                    <div class="comments-ruled-lines">
                        ${(() => {
                            const raw = (conditions.pdiComments !== undefined ? conditions.pdiComments : 'Full PDI workshop safety check completed. Fluid levels inspected & road test verified.\nTyres and braking systems meet required safety standards.');
                            const lines = String(raw).split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 4);
                            const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                            const rows = [];
                            for (let i = 0; i < 4; i++) {
                                rows.push(`<div class="ruled-line font-sm">${lines[i] ? escapeHtml(lines[i]) : '&nbsp;'}</div>`);
                            }
                            return rows.join('');
                        })()}
                    </div>
                    <div style="font-size: 8px; font-style: italic; margin-top: 4px; color: #444;">
                        I confirm that I have test driven the above vehicle and there are no apparent faults, other than those listed above.
                    </div>
                </div>
            </div>

            <!-- PDI SIGNATURES -->
            <div class="pdi-sign-row" style="margin-top: 6px;">
                <div class="pdi-sig-item">
                    <span>Inspected By: (Signature) .....................................................</span>
                    <span>(Print Name) <strong>MotorLand Workshop Manager</strong></span>
                </div>
                <div class="pdi-sig-item">
                    <span>Customer: (Signature) .....................................................</span>
                    <span>(Print Name) <strong>${b.name || '.....................................................'}</strong></span>
                </div>
            </div>

            <div class="doc-page-footer" style="margin-top: 4px;">
                <span>Mandatory Workshop Pre-Delivery Inspection</span>
                <span>Page 1 of 1</span>
            </div>
        </div>
        `;
    },

    // =========================================================================
    // TEMPLATE 6: CUSTOMER CERTIFICATE (HANDOVER & CRA 2015)
    // =========================================================================
    renderCustomerCertTemplate(template, comp, v, b, px, dateStr, conditions) {
        const isKeysYes = conditions.receivedKeys !== 'NO';
        const isPdiYes = conditions.pdiAware !== 'NO';
        const isControlsYes = conditions.controlsExplained !== 'NO';
        const isShownSimilarNo = conditions.shownSimilar !== 'YES';
        const isGdprConsent = conditions.gdprConsent !== 'NO_CONSENT';

        return `
        <!-- PAGE 1: CUSTOMER CERTIFICATE -->
        <div class="doc-page cert-page">
            <div class="doc-header-center" style="margin-bottom: 8px;">
                <h1 class="doc-title-main" style="font-size: 19px; margin: 0 0 2px 0;">Customer Certificate</h1>
                <div style="font-size: 11px; font-weight: 600; color: #444;">Vehicle Delivery Receipt & Statutory Handover Acknowledgement</div>
            </div>

            <div class="cert-body-text" style="font-size: 9.9px; line-height: 1.34; text-align: justify;">
                <p>I certify that I am the buyer of the vehicle <strong>${v.make} ${v.model} (${v.reg})</strong> as stated on the sales invoice. I acknowledge receiving delivery. I am over 18 years of age.</p>

                <p>I understand that it is my responsibility to return the vehicle to the seller in the event that I require a statutory repair or wish to exercise my statutory right to reject or indeed have the vehicle inspected after the first 30 days of ownership.</p>

                <!-- CHECKLIST QUESTIONS -->
                <div class="cert-qa-box" style="margin: 8px 0; border: 1px solid #000; padding: 6px 10px; border-radius: 4px; background: #fafafa;">
                    <div class="cert-qa-row">
                        <span>- You confirm that you have received the keys and locking wheel nut for the vehicle?</span>
                        <span class="qa-choices">
                            <span class="qa-pill ${isKeysYes ? 'active' : ''}">YES ${isKeysYes ? '✓' : ''}</span>
                            <span class="qa-pill ${!isKeysYes ? 'active' : ''}">NO ${!isKeysYes ? '✓' : ''}</span>
                        </span>
                    </div>

                    <div class="cert-qa-row">
                        <span>- Were you made aware of the pre-delivery inspection content and accept that this forms part of the contract of sale?</span>
                        <span class="qa-choices">
                            <span class="qa-pill ${isPdiYes ? 'active' : ''}">YES ${isPdiYes ? '✓' : ''}</span>
                            <span class="qa-pill ${!isPdiYes ? 'active' : ''}">NO ${!isPdiYes ? '✓' : ''}</span>
                        </span>
                    </div>

                    <div class="cert-qa-row">
                        <span>- Have you been made aware of the operation and controls for the vehicle purchased?</span>
                        <span class="qa-choices">
                            <span class="qa-pill ${isControlsYes ? 'active' : ''}">YES ${isControlsYes ? '✓' : ''}</span>
                            <span class="qa-pill ${!isControlsYes ? 'active' : ''}">NO ${!isControlsYes ? '✓' : ''}</span>
                        </span>
                    </div>

                    <div class="cert-qa-row">
                        <span>- If no were they shown on a similar vehicle?</span>
                        <span class="qa-choices">
                            <span class="qa-pill ${!isShownSimilarNo ? 'active' : ''}">YES ${!isShownSimilarNo ? '✓' : ''}</span>
                            <span class="qa-pill ${isShownSimilarNo ? 'active' : ''}">NO ${isShownSimilarNo ? '✓' : ''}</span>
                        </span>
                    </div>
                </div>

                <p><strong>Mileage Disclaimer:</strong> The mileage recorded on the vehicle's odometer is not warranted.</p>

                <p>I understand and agree that in the event of the vehicle being returned or rejected under the Consumer Rights Act 2015 (except if rejected within the first 30 days) that a deduction of <strong>£1/mile</strong> will be deducted from the return of the purchase price for any mileage carried out in the vehicle. The completed mileage will be based upon the difference between the mileage as stated on the vehicle odometer when the vehicle is returned to the dealerships premises and the mileage at the point of sale. The dealership will also deduct monies for any damage caused to the vehicle that was not present at the point of sale.</p>

                <p>I have been given full opportunity to examine the vehicle registration <strong>${v.reg}</strong> sold to me under this sales invoice prior to accepting delivery of the said vehicle. I am satisfied that the Vehicle is free from all reasonable defects save for those listed on the pre delivery inspection sheet and I accept its condition at the times of the said vehicle’s delivery to me.</p>

                <p>I confirm that I am the seller/or authorised to sell the part exchange vehicle ${px.hasPx ? `<strong>${px.make} ${px.model} (${px.reg})</strong>` : ''} at the stated price and the details overleaf are true and accurate.<br>
                - It was / was not used outside the UK before UK registration.<br>
                - It has / has not been involved in any incident resulting in a total loss claim or serious accidental damage.<br>
                - It has / has not been used for a driving instruction business, taxi, hackney carriage, self drive/private hire or police work.<br>
                - It is / is not subject to a finance agreement or other claim or liability.<br>
                - The vehicle is free from any defect and I am unaware of any faults with the vehicle apart from: None disclosed.<br>
                - The Mileage on the vehicle is correct and warranted.</p>

                <p style="font-size: 8.8px; color: #555;">Nothing herein contained is intended to affect, nor will it affect a consumer’s statutory rights under the Consumer Rights Act 2015 or any amendment thereof.</p>

                <div class="gdpr-box" style="border: 1px dashed #333; padding: 6px; margin: 6px 0; font-size: 9px; line-height: 1.3;">
                    <strong>GDPR:</strong> I confirm that I have received a privacy notice and I consent to how you process my personal data and how it is used and disclosed and 
                    <strong>${isGdprConsent ? '[✓] I CONSENT' : '[✓] I DO NOT CONSENT'}</strong> to you using my information to keep in touch with me. I also understand that I can withdraw my consent at any time and my data will be removed by emailing you or writing to you at your Trading Address.
                </div>

                <div class="doc-grid-2" style="margin-top: 14px;">
                    <div><strong>Signed:</strong> ........................................................................</div>
                    <div><strong>Date:</strong> <span>${dateStr}</span></div>
                </div>
            </div>

            <div class="doc-page-footer">
                <span>Customer Certificate - Mandatory</span>
                <span>Page 1 of 1</span>
            </div>
        </div>
        `;
    },

    // =========================================================================
    // TEMPLATE 7: CERTIFICATE FOR NON-RUNNERS / SCRAP CARS
    // =========================================================================
    renderNonRunnerCertTemplate(template, comp, v, b, salePrice, dateStr, conditions) {
        return `
        <!-- PAGE 1: NON RUNNERS / SCRAP CERTIFICATE -->
        <div class="doc-page non-runner-page">
            <div class="doc-header-center" style="margin-bottom: 16px;">
                <div class="company-brand-title">${comp.name}</div>
                <h1 class="doc-title-main" style="margin-top: 6px;">Customer Certificate</h1>
                <h2 style="font-size: 15px; color: #dc2626; font-weight: 800; margin: 4px 0; text-transform: uppercase;">
                    Non Runner / Scrap Cars / Spares Only
                </h2>
                <div class="doc-date-line"><strong>Dated:</strong> ${dateStr}</div>
            </div>

            <!-- VEHICLE & BUYER DETAILS -->
            <div class="doc-box" style="margin-bottom: 16px;">
                <div class="doc-grid-2">
                    <div class="doc-line-row">
                        <span class="doc-label">Customer Name:</span>
                        <span class="doc-value font-strong">${b.name || '__________________________'}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Telephone:</span>
                        <span class="doc-value font-mono">${b.phone || 'N/A'}</span>
                    </div>
                </div>
                <div class="doc-grid-3" style="margin-top: 6px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Vehicle:</span>
                        <span class="doc-value font-strong">${v.make} ${v.model}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Registration:</span>
                        <span class="doc-value font-strong font-mono">${v.reg}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Agreed Scrap Price:</span>
                        <span class="doc-value font-strong">£${this.formatMoney(salePrice)}</span>
                    </div>
                </div>
            </div>

            <!-- STATUTORY DECLARATION -->
            <div class="non-runner-declaration-box" style="border: 2px solid #000; padding: 16px; border-radius: 4px; font-size: 12px; line-height: 1.6; text-align: justify; background: #fff;">
                <p style="margin-bottom: 12px;">
                    I confirm that I am over 18 years of age and purchased the above mentioned vehicle at the stated price.
                </p>
                <p style="margin-bottom: 12px;">
                    I understand and accept that <strong>the vehicle is unroadworthy, will not be used on the road until it is repaired and tested to MOT standards, receives a valid new MOT certificate</strong>, that it is illegal to use it on the road in its current condition and that it will be conveyed from the sales premises.
                </p>
                <p style="margin-bottom: 12px;">
                    I also understand and accept that the recorded mileage must be considered incorrect. I confirm that neither verbally or otherwise have I been given the impression that the mileage was correct.
                </p>
                <p style="margin-bottom: 0;">
                    I also confirm that nothing has been indicated to me in respect of the vehicle's age, condition, specification or fitness for any purpose.
                </p>
            </div>

            <div class="doc-grid-2" style="margin-top: 36px; padding: 10px 0;">
                <div>
                    <strong>Signed:</strong> ........................................................................
                </div>
                <div>
                    <strong>Date:</strong> <span>${dateStr}</span>
                </div>
            </div>

            <div class="doc-page-footer" style="margin-top: 60px;">
                <span>Customer Certificate for Non-Runners</span>
                <span>Page 1 of 1</span>
            </div>
        </div>
        `;
    },

    // =========================================================================
    // TEMPLATE 8: NON-REFUNDABLE DEPOSIT AGREEMENT
    // =========================================================================
    renderDepositTemplate(template, comp, compAddress, v, b, px, deal, salePrice, dateStr, conditions) {
        const depositAmount = parseFloat(deal.depositPaid || deal.payDeposit || 250);
        const pxAllowance = px && px.price ? parseFloat(px.price) || 0 : 0;
        const totalDeductions = depositAmount + pxAllowance;
        const remainingBalance = Math.max(0, salePrice - totalDeductions);
        const holdingDays = conditions.holdingDays || 10;

        return `
        <!-- PAGE 1: DEPOSIT AGREEMENT -->
        <div class="doc-page deposit-page">
            <div class="doc-header-center" style="margin-bottom: 10px;">
                <h1 class="doc-title-main" style="font-size: 20px; margin: 0 0 4px 0;">DEPOSIT AGREEMENT</h1>
                <div style="font-size: 9.8px; color: #444; font-style: italic;">
                    The signing of this document does not and is not intended to affect the customer’s statutory rights under the Consumer Rights Act 2015
                </div>
            </div>

            <!-- SELLER DETAILS BOX -->
            <div class="doc-box" style="margin-bottom: 10px;">
                <div class="doc-grid-2">
                    <div class="doc-line-row">
                        <span class="doc-label">Name of the seller:</span>
                        <span class="doc-value font-strong">${comp.name}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Date:</span>
                        <span class="doc-value font-mono">${dateStr}</span>
                    </div>
                </div>
                <div class="doc-grid-2" style="margin-top: 6px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Address:</span>
                        <span class="doc-value">${compAddress}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Stock No:</span>
                        <span class="doc-value font-mono font-strong">${v.stockNo}</span>
                    </div>
                </div>
            </div>

            <!-- VEHICLE DETAILS BOX -->
            <div class="doc-section-title" style="text-align: center; font-size: 12px; margin-bottom: 5px;">VEHICLE DETAILS</div>
            <div class="doc-box" style="margin-bottom: 10px;">
                <div class="doc-grid-2">
                    <div class="doc-line-row">
                        <span class="doc-label">Make:</span>
                        <span class="doc-value font-strong">${v.make}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Reg No:</span>
                        <span class="doc-value font-strong font-mono">${v.reg}</span>
                    </div>
                </div>
                <div class="doc-grid-2" style="margin-top: 5px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Model:</span>
                        <span class="doc-value font-strong">${v.model}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">First Reg:</span>
                        <span class="doc-value font-mono">${v.firstReg}</span>
                    </div>
                </div>
                <div class="doc-line-row" style="margin-top: 5px;">
                    <span class="doc-label">Colour:</span>
                    <span class="doc-value">${v.color}</span>
                </div>
                <div class="doc-grid-2" style="margin-top: 5px;">
                    <div class="doc-line-row">
                        <span class="doc-label">Chassis No (VIN):</span>
                        <span class="doc-value font-mono font-sm">${v.vin}</span>
                    </div>
                    <div class="doc-line-row">
                        <span class="doc-label">Engine No:</span>
                        <span class="doc-value font-mono font-sm">${v.engineNumber}</span>
                    </div>
                </div>
            </div>

            <!-- PART EXCHANGE TABLE -->
            <div class="doc-section-title" style="text-align: center; font-size: 11px; margin-bottom: 4px;">PART EXCHANGE DETAILS</div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10.5px;">
                <thead>
                    <tr style="background: #f3f4f6;">
                        <th style="border: 1px solid #000; padding: 4px 8px; text-align: left;">Reg No</th>
                        <th style="border: 1px solid #000; padding: 4px 8px; text-align: left;">Make &amp; Model</th>
                        <th style="border: 1px solid #000; padding: 4px 8px; text-align: right; width: 130px;">P/X Allowance (£)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="border: 1px solid #000; padding: 5px 8px; font-weight: bold;">${px && px.reg ? px.reg : 'N/A'}</td>
                        <td style="border: 1px solid #000; padding: 5px 8px;">${px && (px.make || px.model) ? `${px.make || ''} ${px.model || ''}`.trim() : 'N/A'}</td>
                        <td style="border: 1px solid #000; padding: 5px 8px; text-align: right; font-weight: bold;">£${this.formatMoney(pxAllowance)}</td>
                    </tr>
                </tbody>
            </table>

            <!-- CUSTOMER DECLARATION -->
            <div class="doc-section-title" style="text-align: center; font-size: 12px; margin-bottom: 6px;">Customer Declaration</div>
            <div class="deposit-declaration-box" style="font-size: 10.5px; line-height: 1.45; text-align: justify; margin-bottom: 12px;">
                <p style="margin-bottom: 6px;">
                    I understand that the payment of <strong>£${this.formatMoney(depositAmount)}</strong> as a deposit for the vehicle is taken by the seller as part payment and I am entering into a contract to purchase the vehicle (Agreed Vehicle Sale Price: <strong>£${this.formatMoney(salePrice)}</strong>, admin fee 250 included (non refundable)${pxAllowance > 0 ? `, Less Part Exchange Allowance: <strong>-£${this.formatMoney(pxAllowance)}</strong>` : ''}, Total Deductions: <strong>£${this.formatMoney(totalDeductions)}</strong>).
                </p>
                <p style="margin-bottom: 6px;">
                    I acknowledge that <strong>this payment is not refundable</strong> in the event of myself withdrawing from the contract and deciding not to pay the total remaining balance of <strong>£${this.formatMoney(remainingBalance)}</strong> within <strong>${holdingDays} days</strong> of the deposit.
                </p>
                <p style="margin-bottom: 0;">
                    I also understand that I will be personally liable for any expense incurred by the seller in preparing the vehicle ready for delivery and any other loss incurred by my withdrawing from the contract, including storage charges at their daily rate.
                </p>
            </div>

            <!-- CUSTOMER DETAILS & SIGNATURE BOX -->
            <div class="doc-box" style="padding: 12px; margin-top: 10px;">
                <div class="doc-line-row" style="margin-bottom: 8px;">
                    <span class="doc-label">Signature:</span>
                    <span class="doc-value font-strong">................................................................................................</span>
                </div>
                <div class="doc-line-row" style="margin-bottom: 8px;">
                    <span class="doc-label">Name:</span>
                    <span class="doc-value font-strong">${b.name || '................................................................................................'}</span>
                </div>
                <div class="doc-line-row" style="margin-bottom: 8px;">
                    <span class="doc-label">Address:</span>
                    <span class="doc-value">${b.address ? b.address + (b.postcode ? ', ' + b.postcode : '') : '................................................................................................'}</span>
                </div>
                <div class="doc-line-row" style="margin-bottom: 8px;">
                    <span class="doc-label">Phone:</span>
                    <span class="doc-value font-mono">${b.phone || '................................................................................................'}</span>
                </div>
            </div>

            <div class="doc-page-footer" style="margin-top: 24px;">
                <span>Vehicle Holding Deposit Agreement - Mandatory</span>
                <span>Page 1 of 1</span>
            </div>
        </div>
        `;
    },

    // =========================================================================
    // BASE CSS: STRICT A4 PRINT CONSTRAINTS & PRECISION TYPOGRAPHY
    // =========================================================================
    getBaseCss() {
        return `
            @page {
                size: A4 portrait;
                margin: 0;
            }

            * {
                box-sizing: border-box;
                -webkit-font-smoothing: antialiased;
            }

            html, body {
                margin: 0;
                padding: 0;
                background-color: #525659;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                color: #111827;
                font-size: 11px;
            }

            .doc-page {
                width: 210mm;
                height: 297mm;
                min-height: 297mm;
                max-height: 297mm;
                padding: 10mm 14mm 8mm 14mm;
                margin: 10px auto;
                background: #ffffff;
                box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
                position: relative;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                justify-content: flex-start;
                page-break-after: always;
                break-after: page;
            }

            .doc-page:last-child {
                page-break-after: avoid;
                break-after: avoid;
            }

            @media print {
                html, body {
                    background: transparent;
                    padding: 0;
                    margin: 0;
                    width: 210mm;
                }
                .doc-page {
                    width: 210mm;
                    height: 297mm;
                    min-height: 297mm;
                    max-height: 297mm;
                    padding: 10mm 14mm 8mm 14mm;
                    margin: 0;
                    box-shadow: none;
                    page-break-after: always;
                    break-after: page;
                }
                .doc-page:last-child {
                    page-break-after: avoid;
                    break-after: avoid;
                }
            }

            /* Header & Branding */
            .doc-header-center {
                text-align: center;
                margin-bottom: 8px;
            }
            .company-brand-title {
                font-size: 18px;
                font-weight: 800;
                letter-spacing: 0.5px;
                color: #000;
                text-transform: uppercase;
            }
            .company-brand-sub {
                font-size: 10px;
                color: #333;
                margin-top: 1px;
            }
            .doc-title-main {
                font-size: 17px;
                font-weight: 800;
                text-decoration: underline;
                color: #1e3a8a;
                margin: 4px 0 2px 0;
                letter-spacing: 0.5px;
            }
            .doc-date-line {
                text-align: right;
                font-size: 11px;
                margin-top: -8px;
                margin-bottom: 4px;
            }

            /* Section & Boxes */
            .doc-section-title {
                font-size: 11.5px;
                font-weight: 700;
                text-decoration: underline;
                margin: 4px 0 2px 0;
                color: #000;
            }
            .doc-box {
                border: 1px solid #94a3b8;
                border-radius: 4px;
                padding: 6px 8px;
                background: #ffffff;
                margin-bottom: 4px;
            }
            .doc-line-row {
                display: flex;
                align-items: baseline;
                gap: 6px;
                margin-bottom: 2px;
            }
            .doc-label {
                font-size: 10.5px;
                color: #334155;
                white-space: nowrap;
            }
            .doc-value {
                font-size: 11px;
                color: #0f172a;
                flex: 1;
                border-bottom: 1px dotted #cbd5e1;
                padding-bottom: 1px;
            }

            /* Grids */
            .doc-grid-2 {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
            }
            .doc-grid-3 {
                display: grid;
                grid-template-columns: 1fr 1fr 1fr;
                gap: 8px;
            }
            .doc-grid-4 {
                display: grid;
                grid-template-columns: 1fr 1.2fr 1.2fr 1fr;
                gap: 6px;
            }

            /* Typography Helpers */
            .font-strong { font-weight: 700; }
            .font-mono { font-family: 'JetBrains Mono', Consolas, 'Courier New', monospace; }
            .font-sm { font-size: 9.5px; }
            .font-green { color: #059669; }
            .font-red { color: #dc2626; }

            /* Signatures */
            .signature-box {
                border: 1px solid #94a3b8;
                border-radius: 4px;
                padding: 8px;
                background: #fdfdfd;
            }
            .sig-line {
                display: flex;
                align-items: flex-end;
                gap: 8px;
            }
            .sig-line-draw {
                flex: 1;
                border-bottom: 1px solid #000;
                height: 18px;
            }

            /* Footer */
            .doc-page-footer {
                margin-top: auto;
                padding-top: 6px;
                border-top: 1px solid #e2e8f0;
                display: flex;
                justify-content: space-between;
                font-size: 8.5px;
                color: #64748b;
            }

            /* PDI Specific Styles */
            .pdi-page {
                font-size: 9px;
            }
            .pdi-top-grid {
                display: grid;
                grid-template-columns: 1fr 1.2fr 1.2fr;
                gap: 4px;
                border: 1px solid #000;
                background: #f8fafc;
                padding: 3px 6px;
            }
            .pdi-cell {
                display: flex;
                gap: 4px;
                font-size: 9.5px;
            }
            .pdi-legend {
                background: #e2e8f0;
                padding: 2px 6px;
                font-size: 8.5px;
                display: flex;
                gap: 12px;
                margin-bottom: 4px;
                align-items: center;
            }
            .pdi-columns {
                display: grid;
                grid-template-columns: 1fr 1fr 1fr;
                gap: 6px;
            }
            .pdi-cat {
                margin-bottom: 4px;
                border: 1px solid #cbd5e1;
                border-radius: 2px;
                padding: 2px 3px;
                background: #ffffff;
            }
            .pdi-cat-title {
                font-weight: 800;
                font-size: 8px;
                background: #1e293b;
                color: #ffffff;
                padding: 1px 3px;
                margin: -2px -3px 2px -3px;
                text-transform: uppercase;
                letter-spacing: 0.2px;
            }
            .pdi-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 8px;
                border-bottom: 1px dotted #e2e8f0;
                padding: 1px 0;
                line-height: 1.1;
            }
            .pdi-item-name {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 145px;
            }
            .pdi-item-pill {
                width: 13px;
                height: 11px;
                border: 1px solid #64748b;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 7.5px;
                font-weight: bold;
            }
            .pdi-item-pill.sat {
                color: #047857;
                background: #ecfdf5;
                border-color: #10b981;
            }

            .pdi-bottom-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 6px;
                margin-top: 4px;
            }
            .pdi-diagram-box, .pdi-comments-box {
                border: 1px solid #000;
                padding: 4px 6px;
                border-radius: 2px;
                background: #fafafa;
                min-height: 115px;
            }
            .pdi-code-legend {
                font-size: 7.5px;
                line-height: 1.25;
            }
            .comments-ruled-lines .ruled-line {
                border-bottom: 1px solid #cbd5e1;
                height: 17px;
                padding-top: 1px;
            }
            .pdi-sign-row {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
                font-size: 8.5px;
            }
            .pdi-sig-item {
                display: flex;
                flex-direction: column;
                gap: 3px;
            }

            /* Certificate QA Styles */
            .cert-qa-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 3px 0;
                border-bottom: 1px dotted #ccc;
            }
            .qa-choices {
                display: flex;
                gap: 6px;
            }
            .qa-pill {
                padding: 1px 6px;
                border: 1px solid #64748b;
                border-radius: 3px;
                font-size: 9px;
                font-weight: 700;
            }
            .qa-pill.active {
                background: #0f172a;
                color: #ffffff;
                border-color: #0f172a;
            }
        `;
    }
};

// Export for node or browser
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DocTemplates;
}
