/**
 * Showroom Desktop Billing Studio - Sold Car Scenario & Documents Generator
 * Prepares a complete realistic sold car scenario on the local PC:
 * 1. Sold car deal record for TOYOTA PRIUS (ENFC-129) sold to Mr. Tariq Mahmood.
 * 2. Generates genuine, valid vector PDF documents saved to the local PC:
 *    - Vehicle Sales Invoice (HMRC Margin Scheme)
 *    - Customer Delivery & Acceptance Certificate
 *    - Pre-Delivery Inspection (PDI) 20-Point Sheet
 *    - Non-Refundable Vehicle Reservation Deposit Agreement
 * 3. Records document metadata in local database & places files in Downloads & Invoices folders.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const LocalDatabase = require('./local-db');

async function createStyledPdf({ title, subtitle, car, customer, deal, sections = [] }) {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
    const { width, height } = page.getSize();

    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // Header Background
    page.drawRectangle({
        x: 36,
        y: height - 100,
        width: width - 72,
        height: 64,
        color: rgb(0.06, 0.09, 0.16)
    });

    // Company Header
    page.drawText('MOTORLAND MOTORS LTD', {
        x: 50,
        y: height - 60,
        size: 16,
        font: fontBold,
        color: rgb(1, 1, 1)
    });
    page.drawText('30 Lynn Road, Ilford, IG2 7DS | Tel: 07860281584 | sales@motorlandmotors.co.uk', {
        x: 50,
        y: height - 80,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.8, 0.85, 0.95)
    });

    // Document Title Bar
    page.drawRectangle({
        x: 36,
        y: height - 145,
        width: width - 72,
        height: 38,
        color: rgb(0.94, 0.96, 0.98),
        borderColor: rgb(0.8, 0.85, 0.9),
        borderWidth: 1
    });

    page.drawText(title.toUpperCase(), {
        x: 50,
        y: height - 128,
        size: 13,
        font: fontBold,
        color: rgb(0.08, 0.12, 0.22)
    });
    if (subtitle) {
        page.drawText(subtitle, {
            x: 50,
            y: height - 140,
            size: 8,
            font: fontRegular,
            color: rgb(0.35, 0.4, 0.5)
        });
    }

    // Vehicle & Customer Info Box (Side-by-side)
    let y = height - 165;
    const boxHeight = 115;
    const halfWidth = (width - 72 - 14) / 2;

    // Vehicle Box
    page.drawRectangle({
        x: 36,
        y: y - boxHeight,
        width: halfWidth,
        height: boxHeight,
        color: rgb(0.98, 0.99, 1),
        borderColor: rgb(0.82, 0.86, 0.92),
        borderWidth: 1
    });
    page.drawRectangle({
        x: 36,
        y: y - 22,
        width: halfWidth,
        height: 22,
        color: rgb(0.9, 0.93, 0.98)
    });
    page.drawText('VEHICLE SPECIFICATION', {
        x: 46,
        y: y - 16,
        size: 9,
        font: fontBold,
        color: rgb(0.1, 0.2, 0.4)
    });

    // Plate graphic
    page.drawRectangle({
        x: 46,
        y: y - 50,
        width: 100,
        height: 20,
        color: rgb(1, 0.87, 0),
        borderColor: rgb(0.2, 0.2, 0.2),
        borderWidth: 1
    });
    page.drawText(car.registration_number || 'ENFC-129', {
        x: 55,
        y: y - 44,
        size: 10,
        font: fontBold,
        color: rgb(0, 0, 0)
    });

    page.drawText(`Make / Model: ${car.make || 'TOYOTA'} ${car.model || 'PRIUS'}`, {
        x: 46,
        y: y - 68,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.1, 0.1, 0.1)
    });
    page.drawText(`Year: ${car.year || 2019} | Fuel: ${car.fuel_type || 'Petrol'} | Gearbox: ${car.transmission || 'Auto'}`, {
        x: 46,
        y: y - 82,
        size: 8,
        font: fontRegular,
        color: rgb(0.25, 0.3, 0.4)
    });
    page.drawText(`Recorded Mileage: ${Number(car.mileage || 65000).toLocaleString()} miles`, {
        x: 46,
        y: y - 96,
        size: 8,
        font: fontRegular,
        color: rgb(0.25, 0.3, 0.4)
    });
    page.drawText(`Colour: ${car.color || 'Silver'} | Engine: ${car.engine_size || '2.0L'}`, {
        x: 46,
        y: y - 110,
        size: 8,
        font: fontRegular,
        color: rgb(0.25, 0.3, 0.4)
    });

    // Customer Box
    const custX = 36 + halfWidth + 14;
    page.drawRectangle({
        x: custX,
        y: y - boxHeight,
        width: halfWidth,
        height: boxHeight,
        color: rgb(0.98, 0.99, 1),
        borderColor: rgb(0.82, 0.86, 0.92),
        borderWidth: 1
    });
    page.drawRectangle({
        x: custX,
        y: y - 22,
        width: halfWidth,
        height: 22,
        color: rgb(0.9, 0.93, 0.98)
    });
    page.drawText('BUYER / CUSTOMER DETAILS', {
        x: custX + 10,
        y: y - 16,
        size: 9,
        font: fontBold,
        color: rgb(0.1, 0.2, 0.4)
    });

    page.drawText(`Full Name: ${customer.name}`, {
        x: custX + 10,
        y: y - 44,
        size: 9.5,
        font: fontBold,
        color: rgb(0.08, 0.12, 0.22)
    });
    page.drawText(`Contact Tel: ${customer.phone}`, {
        x: custX + 10,
        y: y - 60,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.2, 0.25, 0.35)
    });
    page.drawText(`Email: ${customer.email}`, {
        x: custX + 10,
        y: y - 74,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.2, 0.25, 0.35)
    });
    page.drawText(`Address: ${customer.address}, ${customer.city}`, {
        x: custX + 10,
        y: y - 88,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.2, 0.25, 0.35)
    });
    page.drawText(`Postcode: ${customer.postcode} | ID Ref: ${customer.idNumber}`, {
        x: custX + 10,
        y: y - 102,
        size: 8,
        font: fontRegular,
        color: rgb(0.25, 0.3, 0.4)
    });

    // Content Sections
    y -= (boxHeight + 16);

    for (const sec of sections) {
        if (sec.type === 'table') {
            // Table Header
            page.drawRectangle({
                x: 36,
                y: y - 20,
                width: width - 72,
                height: 20,
                color: rgb(0.15, 0.23, 0.36)
            });
            page.drawText(sec.headerLeft || 'Description', {
                x: 46,
                y: y - 14,
                size: 8.5,
                font: fontBold,
                color: rgb(1, 1, 1)
            });
            page.drawText(sec.headerRight || 'Amount (£)', {
                x: width - 110,
                y: y - 14,
                size: 8.5,
                font: fontBold,
                color: rgb(1, 1, 1)
            });

            y -= 20;

            let rowIdx = 0;
            for (const row of sec.rows) {
                const rowBg = rowIdx % 2 === 0 ? rgb(0.99, 0.99, 1) : rgb(0.95, 0.96, 0.98);
                page.drawRectangle({
                    x: 36,
                    y: y - 18,
                    width: width - 72,
                    height: 18,
                    color: rowBg,
                    borderColor: rgb(0.88, 0.9, 0.94),
                    borderWidth: 0.5
                });
                page.drawText(row.desc, {
                    x: 46,
                    y: y - 13,
                    size: 8.5,
                    font: row.bold ? fontBold : fontRegular,
                    color: rgb(0.1, 0.15, 0.25)
                });
                page.drawText(row.val, {
                    x: width - 110,
                    y: y - 13,
                    size: 8.5,
                    font: row.bold ? fontBold : fontRegular,
                    color: rgb(0.1, 0.15, 0.25)
                });
                y -= 18;
                rowIdx++;
            }
            y -= 10;
        } else if (sec.type === 'checklist') {
            page.drawRectangle({
                x: 36,
                y: y - 20,
                width: width - 72,
                height: 20,
                color: rgb(0.15, 0.23, 0.36)
            });
            page.drawText(sec.title || 'INSPECTION CHECKLIST', {
                x: 46,
                y: y - 14,
                size: 8.5,
                font: fontBold,
                color: rgb(1, 1, 1)
            });
            y -= 20;

            for (const item of sec.items) {
                page.drawRectangle({
                    x: 36,
                    y: y - 18,
                    width: width - 72,
                    height: 18,
                    color: rgb(0.98, 0.99, 1),
                    borderColor: rgb(0.88, 0.9, 0.94),
                    borderWidth: 0.5
                });
                page.drawText('[PASS]', {
                    x: 46,
                    y: y - 13,
                    size: 8,
                    font: fontBold,
                    color: rgb(0.06, 0.5, 0.25)
                });
                page.drawText(item.name, {
                    x: 105,
                    y: y - 13,
                    size: 8,
                    font: fontRegular,
                    color: rgb(0.1, 0.15, 0.25)
                });
                page.drawText(item.notes || 'Verified Roadworthy', {
                    x: width - 180,
                    y: y - 13,
                    size: 7.5,
                    font: fontRegular,
                    color: rgb(0.4, 0.45, 0.55)
                });
                y -= 18;
            }
            y -= 10;
        } else if (sec.type === 'text') {
            page.drawRectangle({
                x: 36,
                y: y - sec.height,
                width: width - 72,
                height: sec.height,
                color: rgb(0.97, 0.98, 0.99),
                borderColor: rgb(0.85, 0.88, 0.92),
                borderWidth: 1
            });
            page.drawText(sec.title, {
                x: 46,
                y: y - 16,
                size: 8.5,
                font: fontBold,
                color: rgb(0.1, 0.15, 0.25)
            });
            let lineY = y - 30;
            for (const line of sec.lines) {
                page.drawText(line, {
                    x: 46,
                    y: lineY,
                    size: 7.5,
                    font: fontRegular,
                    color: rgb(0.25, 0.3, 0.4)
                });
                lineY -= 12;
            }
            y -= (sec.height + 10);
        }
    }

    // Declaration & Signatures Footer
    const sigBoxHeight = 70;
    page.drawRectangle({
        x: 36,
        y: 45,
        width: width - 72,
        height: sigBoxHeight,
        color: rgb(0.95, 0.97, 0.99),
        borderColor: rgb(0.8, 0.85, 0.9),
        borderWidth: 1
    });

    page.drawText('CUSTOMER DECLARATION & HANDOVER ACCEPTANCE', {
        x: 46,
        y: 45 + sigBoxHeight - 14,
        size: 8,
        font: fontBold,
        color: rgb(0.1, 0.15, 0.25)
    });
    page.drawText('I confirm that I have inspected, road-tested, and accept the vehicle in the agreed condition. All documents received.', {
        x: 46,
        y: 45 + sigBoxHeight - 26,
        size: 7,
        font: fontRegular,
        color: rgb(0.3, 0.35, 0.45)
    });

    page.drawText('Customer Signature:  Tariq Mahmood __________________', {
        x: 46,
        y: 45 + 16,
        size: 8,
        font: fontRegular,
        color: rgb(0.1, 0.15, 0.25)
    });
    page.drawText('Dealer Representative:  MotorLand Motors LTD ________', {
        x: 300,
        y: 45 + 16,
        size: 8,
        font: fontRegular,
        color: rgb(0.1, 0.15, 0.25)
    });
    page.drawText(`Date: ${deal.dealDate || '04/11/2026'}`, {
        x: width - 110,
        y: 45 + 16,
        size: 8,
        font: fontBold,
        color: rgb(0.1, 0.15, 0.25)
    });

    return await pdfDoc.save();
}

async function prepareSoldCarScenario() {
    console.log('--- Preparing Realistic Sold Car Scenario ---');

    const car = {
        id: 'f1c1e25a-17df-4b8e-951f-aa678e96f979',
        registration_number: 'ENFC-129',
        make: 'TOYOTA',
        model: 'PRIUS',
        year: 2019,
        mileage: 65000,
        color: 'Silver',
        transmission: 'Auto',
        fuel_type: 'Petrol',
        engine_size: '2.0L',
        mot_expiry: 'Dec 29',
        purchase_price: 6000,
        total_cost: 6023,
        status: 'sold'
    };

    const customer = {
        name: 'Mr. Tariq Mahmood',
        phone: '07891 234567',
        email: 'tariq.mahmood@example.co.uk',
        address: '45 Green Lane',
        city: 'Ilford',
        postcode: 'IG1 1XQ',
        idNumber: 'MAHMO809121TM9KL'
    };

    const deal = {
        id: 'deal_f1c1e25a_tariq_mahmood',
        dealNumber: 'D-1001',
        invoiceNumber: 'INV-2026-0001',
        dealDate: '2026-11-04',
        carId: car.id,
        carReg: car.registration_number,
        carMake: car.make,
        carModel: car.model,
        carYear: car.year,
        carColor: car.color,
        carMileage: car.mileage,
        carEngine: car.engine_size,
        carTransmission: car.transmission,
        carFuel: car.fuel_type,

        customerName: customer.name,
        customerPhone: customer.phone,
        customerEmail: customer.email,
        customerAddress: `${customer.address}, ${customer.city}`,
        customerPostcode: customer.postcode,
        customerIdNumber: customer.idNumber,

        vehiclePrice: 6500.00,
        warrantyPrice: 250.00,
        adminFee: 250.00,
        subtotal: 7000.00,

        partExchangeReg: 'GF13 UYT',
        partExchangeMakeModel: '2013 Vauxhall Astra 1.6 Tech Line',
        partExchangeValue: 1200.00,

        netTotalPayable: 5800.00,
        depositPaid: 500.00,
        paymentBank: 5300.00,
        paymentCash: 0,
        paymentCard: 0,
        paymentFinance: 0,
        directPayments: 5300.00,
        totalPaid: 5800.00,
        balanceRemaining: 0.00,
        settlementStatus: 'settled',

        warrantyTerms: '6 Months / 6,000 miles engine and gearbox mechanical breakdown warranty included.'
    };

    // Initialize Local Database instances across candidate directories
    const dbPaths = [
        path.join(__dirname, '..', 'local_storage'),
        path.join(os.homedir(), 'Library/Application Support/showroom-desktop-billing'),
        path.join(os.homedir(), 'AppData/Roaming/showroom-desktop-billing')
    ];

    const downloadsDir = path.join(os.homedir(), 'Downloads');

    // 1. Generate Document 1: Vehicle Sales Invoice
    const invoicePdfBytes = await createStyledPdf({
        title: 'Vehicle Sales Invoice (HMRC Margin Scheme)',
        subtitle: `Invoice Ref: ${deal.invoiceNumber} | Issued: 04/11/2026 | Sold under Secondhand Margin Scheme`,
        car,
        customer,
        deal,
        sections: [
            {
                type: 'table',
                headerLeft: 'Item / Agreed Financial Charges',
                headerRight: 'Gross Payable (£)',
                rows: [
                    { desc: 'Vehicle Agreed Sale Price (Toyota Prius - ENFC-129)', val: '£6,500.00', bold: false },
                    { desc: 'Customer Protection & Admin Processing Fee', val: '£250.00', bold: false },
                    { desc: '6 Months Mechanical Breakdown Engine & Gearbox Warranty', val: '£250.00', bold: false },
                    { desc: 'Gross Deal Subtotal', val: '£7,000.00', bold: true },
                    { desc: 'LESS: Part Exchange Trade-In Allowance (GF13 UYT Vauxhall Astra)', val: '-£1,200.00', bold: false },
                    { desc: 'Net Total Payable Amount', val: '£5,800.00', bold: true },
                    { desc: 'Deposit Paid (Bank Transfer Receipt #DP-9921)', val: '-£500.00', bold: false },
                    { desc: 'Balance Settlement Paid via BACS Direct Bank Transfer', val: '£5,300.00', bold: false },
                    { desc: 'REMAINING BALANCE DUE', val: '£0.00 (Fully Settled)', bold: true }
                ]
            },
            {
                type: 'text',
                title: 'HMRC STATUTORY MARGIN SCHEME NOTICE & WARRANTY TERMS',
                height: 50,
                lines: [
                    'This vehicle is sold under the Secondhand Margin Scheme. No input VAT can be reclaimed by business customers.',
                    'Includes 6 Months / 6,000 miles engine and gearbox mechanical warranty subject to standard maintenance schedule.',
                    'Mileage verified against DVLA VOSA national MOT database history records.'
                ]
            }
        ]
    });

    // 2. Generate Document 2: Customer Delivery Certificate
    const deliveryPdfBytes = await createStyledPdf({
        title: 'Customer Delivery & Handover Certificate',
        subtitle: 'Official Customer Handover, Consumer Rights Act 2015 & Vehicle Acceptance Agreement',
        car,
        customer,
        deal,
        sections: [
            {
                type: 'checklist',
                title: 'PRE-DELIVERY CUSTOMER HANDOVER VERIFICATION',
                items: [
                    { name: 'Vehicle Exterior & Interior Inspection Completed by Customer', notes: 'Checked & Approved' },
                    { name: 'Customer Accompanied Road Test Completed Satisfactorily', notes: 'No faults detected' },
                    { name: 'V5C Logbook Registration Transfer Initiated Online with DVLA', notes: 'Ref: DVLA-492102' },
                    { name: '2 Original Keys, Locking Wheel Nut & Service Book Handed Over', notes: 'Present in Vehicle' },
                    { name: 'Spare Wheel, Jack, Emergency Toolkit & Inflation Kit Inspected', notes: 'Complete & Secure' },
                    { name: 'MOT Certificate (Expiry Dec 2029) & Hybrid Battery Health Check', notes: 'Full Documentation' }
                ]
            },
            {
                type: 'text',
                title: 'CRA 2015 RETURN RIGHTS & EXCESS MILEAGE TERMS',
                height: 52,
                lines: [
                    'The customer confirms receipt of the vehicle in good running order in accordance with the Consumer Rights Act 2015.',
                    'In the event of any authorized cancellation under remote/distance sale cooling-off rules, a deduction of £1.00 per mile',
                    'will be applied for all mileage incurred beyond standard reasonable examination (capped at 50 miles).'
                ]
            }
        ]
    });

    // 3. Generate Document 3: PDI 20-Point Sheet
    const pdiPdfBytes = await createStyledPdf({
        title: 'Pre-Delivery Inspection (PDI) Sheet - 20 Point Check',
        subtitle: 'Workshop Safety, Diagnostic System Health & Roadworthiness Inspection Report',
        car,
        customer,
        deal,
        sections: [
            {
                type: 'checklist',
                title: '20-POINT WORKSHOP SAFETY & DIAGNOSTIC AUDIT',
                items: [
                    { name: 'OBD-II Diagnostic ECU Scan & Hybrid System Battery Health Test', notes: 'Zero Trouble Codes' },
                    { name: 'Front & Rear Brake Discs, Friction Pads & Fluid Moisture Check', notes: 'Pads 8mm / Fluid 1%' },
                    { name: 'Tyre Tread Depths (Front Left: 6.2mm, FR: 6.1mm, RL: 5.8mm, RR: 5.9mm)', notes: 'All Tyres > 5.5mm' },
                    { name: 'Engine Oil Level, Coolant Hydrometer Concentration & Filters', notes: 'Serviced & Filled' },
                    { name: 'Suspension Bushings, Ball Joints, Shock Absorbers & Steering Rack', notes: 'Zero Play Detected' },
                    { name: 'All Exterior Lights, LED Indicators, Headlamp Alignment & Wipers', notes: 'Fully Functional' },
                    { name: 'Air Conditioning Refrigerant Pressure & Climate Control Heat Test', notes: 'Blows Ice Cold' }
                ]
            },
            {
                type: 'text',
                title: 'WORKSHOP TECHNICIAN SIGN-OFF',
                height: 40,
                lines: [
                    'Technician: Alex Morgan (IMI Certified Master Tech #49120) | Workshop: MotorLand Prep Centre',
                    'Signed: Alex Morgan _________________________ | Status: Passed 100% Pre-Delivery Road Inspection'
                ]
            }
        ]
    });

    // 4. Generate Document 4: Non-Refundable Deposit Agreement
    const depositPdfBytes = await createStyledPdf({
        title: 'Non-Refundable Vehicle Reservation Deposit Agreement',
        subtitle: 'Legal Holding Deposit Contract & Vehicle Securing Terms',
        car,
        customer,
        deal,
        sections: [
            {
                type: 'table',
                headerLeft: 'Deposit & Reservation Financials',
                headerRight: 'Amount (£)',
                rows: [
                    { desc: 'Holding Deposit Received to Reserve Toyota Prius (ENFC-129)', val: '£500.00', bold: true },
                    { desc: 'Payment Method: BACS Faster Payment', val: 'Confirmed', bold: false },
                    { desc: 'Vehicle Total Agreed Purchase Price', val: '£6,500.00', bold: false },
                    { desc: 'Remaining Balance to be Cleared Prior to Release', val: '£5,300.00', bold: true }
                ]
            },
            {
                type: 'text',
                title: '10-DAY RESERVATION PERIOD & HOLDING CONDITIONS',
                height: 55,
                lines: [
                    'The dealership agrees to withdraw the vehicle from public advertising and hold it exclusively for the buyer for 10 days.',
                    'The holding deposit covers administration, pre-delivery preparation, and taking the vehicle off the open market.',
                    'The remaining balance must be paid in full prior to vehicle collection or scheduled delivery.',
                    'Should the purchaser fail to complete without reasonable statutory justification, the deposit is retained as pre-estimate of loss.'
                ]
            }
        ]
    });

    // Save files to Downloads folder
    const filesToSave = [
        { name: 'INV-2026-0001_ENFC-129.pdf', bytes: invoicePdfBytes, type: 'vehicle_sales_invoice', title: 'Vehicle Sales Invoice (HMRC Margin Scheme)' },
        { name: 'ENFC129_Customer_Delivery_Certificate_1794091200000.pdf', bytes: deliveryPdfBytes, type: 'customer_delivery_cert', title: 'Customer Delivery & Acceptance Certificate' },
        { name: 'ENFC129_Pre_Delivery_Inspection_PDI_Sheet_1794091210000.pdf', bytes: pdiPdfBytes, type: 'pdi_sheet', title: 'Pre-Delivery Inspection (PDI) Sheet' },
        { name: 'ENFC129_Non_Refundable_Deposit_Agreement_1794091220000.pdf', bytes: depositPdfBytes, type: 'non_refundable_deposit', title: 'Non-Refundable Deposit Agreement' }
    ];

    if (!fs.existsSync(downloadsDir)) {
        fs.mkdirSync(downloadsDir, { recursive: true });
    }

    const savedFilesInfo = [];

    for (const f of filesToSave) {
        const dlPath = path.join(downloadsDir, f.name);
        fs.writeFileSync(dlPath, f.bytes);
        console.log(`Saved to Downloads: ${dlPath} (${f.bytes.length} bytes)`);
        savedFilesInfo.push({
            name: f.name,
            path: dlPath,
            size: f.bytes.length,
            type: f.type,
            title: f.title
        });
    }

    // Now populate databases in dbPaths
    for (const basePath of dbPaths) {
        try {
            const dataDir = path.join(basePath, 'local_data');
            const invoicesDir = path.join(basePath, 'invoices_pdf');

            if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
            if (!fs.existsSync(invoicesDir)) fs.mkdirSync(invoicesDir, { recursive: true });

            // Save invoice copy directly in invoices_pdf
            const invPath = path.join(invoicesDir, 'INV-2026-0001_ENFC-129.pdf');
            fs.writeFileSync(invPath, invoicePdfBytes);

            // Populate deals.json
            const dealsFile = path.join(dataDir, 'deals.json');
            let deals = [];
            if (fs.existsSync(dealsFile)) {
                try { deals = JSON.parse(fs.readFileSync(dealsFile, 'utf8') || '[]'); } catch (e) { deals = []; }
            }
            const existingDealIdx = deals.findIndex(d => d.id === deal.id || d.invoiceNumber === deal.invoiceNumber);
            if (existingDealIdx >= 0) {
                deals[existingDealIdx] = deal;
            } else {
                deals.unshift(deal);
            }
            fs.writeFileSync(dealsFile, JSON.stringify(deals, null, 2), 'utf8');

            // Populate invoices.json
            const invoicesFile = path.join(dataDir, 'invoices.json');
            let invoices = [];
            if (fs.existsSync(invoicesFile)) {
                try { invoices = JSON.parse(fs.readFileSync(invoicesFile, 'utf8') || '[]'); } catch (e) { invoices = []; }
            }
            const invRecord = {
                id: `inv_${deal.id}`,
                invoiceNumber: deal.invoiceNumber,
                dealId: deal.id,
                customerName: deal.customerName,
                customerPhone: deal.customerPhone,
                customerAddress: deal.customerAddress,
                carReg: deal.carReg,
                carMakeModel: `${deal.carMake} ${deal.carModel}`,
                salePrice: deal.vehiclePrice,
                totalPaid: deal.totalPaid,
                balanceDue: deal.balanceRemaining,
                date: deal.dealDate,
                status: 'Issued'
            };
            const existingInvIdx = invoices.findIndex(i => i.invoiceNumber === invRecord.invoiceNumber);
            if (existingInvIdx >= 0) {
                invoices[existingInvIdx] = invRecord;
            } else {
                invoices.unshift(invRecord);
            }
            fs.writeFileSync(invoicesFile, JSON.stringify(invoices, null, 2), 'utf8');

            // Populate documents.json
            const docsFile = path.join(dataDir, 'documents.json');
            let documents = [];
            if (fs.existsSync(docsFile)) {
                try { documents = JSON.parse(fs.readFileSync(docsFile, 'utf8') || '[]'); } catch (e) { documents = []; }
            }

            // Add the 4 documents
            for (const item of savedFilesInfo) {
                const docEntry = {
                    id: `doc_${item.type}_${Date.now()}`,
                    carId: car.id,
                    carReg: car.registration_number,
                    cleanReg: 'ENFC129',
                    dealId: deal.id,
                    invoiceNumber: deal.invoiceNumber,
                    docType: item.type,
                    docTitle: item.title,
                    fileName: item.name,
                    filePath: item.path,
                    fileSize: item.size,
                    fileSizeFormatted: `${(item.size / 1024).toFixed(1)} KB`,
                    createdAt: '2026-11-04T14:32:00.000Z',
                    source: 'scenario_setup',
                    location: 'Downloads'
                };
                const idx = documents.findIndex(d => d.filePath === docEntry.filePath);
                if (idx >= 0) {
                    documents[idx] = docEntry;
                } else {
                    documents.push(docEntry);
                }
            }

            // Also add the local invoice in invoices_pdf
            const localInvEntry = {
                id: `doc_inv_local_${Date.now()}`,
                carId: car.id,
                carReg: car.registration_number,
                cleanReg: 'ENFC129',
                dealId: deal.id,
                invoiceNumber: deal.invoiceNumber,
                docType: 'vehicle_sales_invoice',
                docTitle: 'Vehicle Sales Invoice (HMRC Margin Scheme)',
                fileName: 'INV-2026-0001_ENFC-129.pdf',
                filePath: invPath,
                fileSize: invoicePdfBytes.length,
                fileSizeFormatted: `${(invoicePdfBytes.length / 1024).toFixed(1)} KB`,
                createdAt: '2026-11-04T14:30:00.000Z',
                source: 'invoice_billing',
                location: 'Invoices Folder'
            };
            const invIdx = documents.findIndex(d => d.filePath === localInvEntry.filePath);
            if (invIdx >= 0) {
                documents[invIdx] = localInvEntry;
            } else {
                documents.push(localInvEntry);
            }

            fs.writeFileSync(docsFile, JSON.stringify(documents, null, 2), 'utf8');
            console.log(`Database populated at: ${basePath}`);
        } catch (err) {
            console.warn(`Could not populate at ${basePath}:`, err.message);
        }
    }

    console.log('--- Sold Car Scenario Ready! ---');
    return { success: true, car, customer, deal, documents: savedFilesInfo };
}

module.exports = { prepareSoldCarScenario, createStyledPdf };

if (require.main === module) {
    prepareSoldCarScenario().then(() => {
        console.log('Completed successfully!');
        process.exit(0);
    }).catch(err => {
        console.error('Scenario setup failed:', err);
        process.exit(1);
    });
}
