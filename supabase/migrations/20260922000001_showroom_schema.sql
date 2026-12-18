-- ==============================================================================
-- UK SHOWROOM MANAGEMENT SYSTEM - SUPABASE DATABASE MIGRATION
-- Migration: 20260922000001_showroom_schema.sql
-- Description: Core tables, RLS policies, views, triggers, and RPC functions
-- ==============================================================================

-- 1. EXTENSIONS & SCHEMAS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. UPDATED_AT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. VEHICLES TABLE (cars)
CREATE TABLE IF NOT EXISTS public.cars (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_number VARCHAR(12) NOT NULL UNIQUE,
    make VARCHAR(50) NOT NULL,
    model VARCHAR(100) NOT NULL,
    year INTEGER NOT NULL CHECK (year >= 1950 AND year <= 2050),
    mileage INTEGER NOT NULL DEFAULT 0 CHECK (mileage >= 0),
    vin VARCHAR(30) DEFAULT '',
    engine_number VARCHAR(50) DEFAULT '',
    color VARCHAR(50) NOT NULL,
    wheels_condition VARCHAR(150) DEFAULT 'Standard Alloys',
    condition_rating VARCHAR(50) NOT NULL DEFAULT 'Good' 
        CHECK (condition_rating IN ('Excellent', 'Very Good', 'Good', 'Fair', 'Requires Work')),
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (purchase_price >= 0),
    seller_name VARCHAR(100) DEFAULT '',
    seller_phone VARCHAR(30) DEFAULT '',
    seller_location VARCHAR(150) DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'in_preparation' 
        CHECK (status IN ('in_stock', 'in_preparation', 'ready_for_sale', 'reserved', 'sold')),
    target_sale_price NUMERIC(12, 2) DEFAULT NULL CHECK (target_sale_price IS NULL OR target_sale_price >= 0),
    sold_price NUMERIC(12, 2) DEFAULT NULL CHECK (sold_price IS NULL OR sold_price >= 0),
    sold_date TIMESTAMPTZ DEFAULT NULL,
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Index for searching and filtering
CREATE INDEX IF NOT EXISTS idx_cars_registration ON public.cars(registration_number);
CREATE INDEX IF NOT EXISTS idx_cars_status ON public.cars(status);
CREATE INDEX IF NOT EXISTS idx_cars_make_model ON public.cars(make, model);
CREATE INDEX IF NOT EXISTS idx_cars_created_at ON public.cars(created_at DESC);

-- Trigger for cars updated_at
DROP TRIGGER IF EXISTS trg_cars_updated_at ON public.cars;
CREATE TRIGGER trg_cars_updated_at
    BEFORE UPDATE ON public.cars
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 4. CAR EXPENSES TABLE (car_expenses)
CREATE TABLE IF NOT EXISTS public.car_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE CASCADE,
    category VARCHAR(40) NOT NULL 
        CHECK (category IN ('bodywork', 'mechanical', 'tyres', 'valeting', 'mot_inspection', 'parts', 'transport', 'other')),
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT NOT NULL,
    vendor_garage VARCHAR(100) DEFAULT '',
    receipt_ref VARCHAR(60) DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Index for foreign key lookup
CREATE INDEX IF NOT EXISTS idx_car_expenses_car_id ON public.car_expenses(car_id);
CREATE INDEX IF NOT EXISTS idx_car_expenses_category ON public.car_expenses(category);
CREATE INDEX IF NOT EXISTS idx_car_expenses_date ON public.car_expenses(expense_date DESC);

-- Trigger for car_expenses updated_at
DROP TRIGGER IF EXISTS trg_car_expenses_updated_at ON public.car_expenses;
CREATE TRIGGER trg_car_expenses_updated_at
    BEFORE UPDATE ON public.car_expenses
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 5. VIEW: v_cars_financial_summary
CREATE OR REPLACE VIEW public.v_cars_financial_summary AS
SELECT 
    c.id,
    c.registration_number,
    c.make,
    c.model,
    c.year,
    c.mileage,
    c.vin,
    c.engine_number,
    c.color,
    c.wheels_condition,
    c.condition_rating,
    c.purchase_date,
    c.purchase_price,
    c.seller_name,
    c.seller_phone,
    c.seller_location,
    c.status,
    c.target_sale_price,
    c.sold_price,
    c.sold_date,
    c.notes,
    c.created_at,
    c.updated_at,
    COALESCE(e.total_expenses, 0.00)::numeric(12,2) AS total_expenses,
    COALESCE(e.expense_count, 0)::integer AS expense_count,
    (c.purchase_price + COALESCE(e.total_expenses, 0.00))::numeric(12,2) AS total_investment,
    (c.purchase_price + COALESCE(e.total_expenses, 0.00))::numeric(12,2) AS breakeven_price,
    CASE 
        WHEN c.target_sale_price IS NOT NULL THEN 
            (c.target_sale_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00)))::numeric(12,2)
        ELSE NULL
    END AS projected_profit,
    CASE 
        WHEN c.target_sale_price IS NOT NULL AND c.target_sale_price > 0 THEN 
            ROUND((((c.target_sale_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00))) / c.target_sale_price) * 100)::numeric, 1)
        ELSE NULL
    END AS projected_margin_pct,
    CASE 
        WHEN c.sold_price IS NOT NULL THEN 
            (c.sold_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00)))::numeric(12,2)
        ELSE NULL
    END AS actual_profit
FROM public.cars c
LEFT JOIN (
    SELECT 
        car_id,
        SUM(amount) AS total_expenses,
        COUNT(id) AS expense_count
    FROM public.car_expenses
    GROUP BY car_id
) e ON c.id = e.car_id;

-- 6. ROW LEVEL SECURITY (RLS)
ALTER TABLE public.cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_expenses ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users full showroom access
DROP POLICY IF EXISTS "Authenticated users full access to cars" ON public.cars;
CREATE POLICY "Authenticated users full access to cars" 
    ON public.cars 
    FOR ALL 
    TO authenticated 
    USING (true) 
    WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users full access to car_expenses" ON public.car_expenses;
CREATE POLICY "Authenticated users full access to car_expenses" 
    ON public.car_expenses 
    FOR ALL 
    TO authenticated 
    USING (true) 
    WITH CHECK (true);

-- Allow anon users read/write if project has anon key active (configurable for development / showroom kiosk)
DROP POLICY IF EXISTS "Anon users access to cars" ON public.cars;
CREATE POLICY "Anon users access to cars" 
    ON public.cars 
    FOR ALL 
    TO anon 
    USING (true) 
    WITH CHECK (true);

DROP POLICY IF EXISTS "Anon users access to car_expenses" ON public.car_expenses;
CREATE POLICY "Anon users access to car_expenses" 
    ON public.car_expenses 
    FOR ALL 
    TO anon 
    USING (true) 
    WITH CHECK (true);

-- ==============================================================================
-- 7. POSTGRESQL RPC FUNCTIONS (Callable via supabase.rpc)
-- ==============================================================================

-- 7.1 ADD CAR
CREATE OR REPLACE FUNCTION public.rpc_add_car(
    p_registration_number TEXT,
    p_make TEXT,
    p_model TEXT,
    p_year INTEGER,
    p_mileage INTEGER,
    p_color TEXT,
    p_purchase_price NUMERIC,
    p_vin TEXT DEFAULT '',
    p_engine_number TEXT DEFAULT '',
    p_wheels_condition TEXT DEFAULT 'Standard Alloys',
    p_condition_rating TEXT DEFAULT 'Good',
    p_purchase_date DATE DEFAULT CURRENT_DATE,
    p_seller_name TEXT DEFAULT '',
    p_seller_phone TEXT DEFAULT '',
    p_seller_location TEXT DEFAULT '',
    p_status TEXT DEFAULT 'in_preparation',
    p_target_sale_price NUMERIC DEFAULT NULL,
    p_notes TEXT DEFAULT ''
)
RETURNS SETOF public.cars
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_clean_plate TEXT;
BEGIN
    -- Normalize UK registration plate: uppercase and trimmed
    v_clean_plate := UPPER(TRIM(p_registration_number));
    
    RETURN QUERY
    INSERT INTO public.cars (
        registration_number,
        make,
        model,
        year,
        mileage,
        vin,
        engine_number,
        color,
        wheels_condition,
        condition_rating,
        purchase_date,
        purchase_price,
        seller_name,
        seller_phone,
        seller_location,
        status,
        target_sale_price,
        notes
    ) VALUES (
        v_clean_plate,
        TRIM(p_make),
        TRIM(p_model),
        p_year,
        COALESCE(p_mileage, 0),
        TRIM(COALESCE(p_vin, '')),
        TRIM(COALESCE(p_engine_number, '')),
        TRIM(p_color),
        TRIM(COALESCE(p_wheels_condition, 'Standard Alloys')),
        COALESCE(p_condition_rating, 'Good'),
        COALESCE(p_purchase_date, CURRENT_DATE),
        COALESCE(p_purchase_price, 0.00),
        TRIM(COALESCE(p_seller_name, '')),
        TRIM(COALESCE(p_seller_phone, '')),
        TRIM(COALESCE(p_seller_location, '')),
        COALESCE(p_status, 'in_preparation'),
        p_target_sale_price,
        TRIM(COALESCE(p_notes, ''))
    )
    RETURNING *;
END;
$$;

-- 7.2 UPDATE CAR
CREATE OR REPLACE FUNCTION public.rpc_update_car(
    p_id UUID,
    p_registration_number TEXT DEFAULT NULL,
    p_make TEXT DEFAULT NULL,
    p_model TEXT DEFAULT NULL,
    p_year INTEGER DEFAULT NULL,
    p_mileage INTEGER DEFAULT NULL,
    p_vin TEXT DEFAULT NULL,
    p_engine_number TEXT DEFAULT NULL,
    p_color TEXT DEFAULT NULL,
    p_wheels_condition TEXT DEFAULT NULL,
    p_condition_rating TEXT DEFAULT NULL,
    p_purchase_date DATE DEFAULT NULL,
    p_purchase_price NUMERIC DEFAULT NULL,
    p_seller_name TEXT DEFAULT NULL,
    p_seller_phone TEXT DEFAULT NULL,
    p_seller_location TEXT DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_target_sale_price NUMERIC DEFAULT NULL,
    p_sold_price NUMERIC DEFAULT NULL,
    p_sold_date TIMESTAMPTZ DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS SETOF public.cars
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.cars
    SET
        registration_number = COALESCE(UPPER(TRIM(p_registration_number)), registration_number),
        make = COALESCE(TRIM(p_make), make),
        model = COALESCE(TRIM(p_model), model),
        year = COALESCE(p_year, year),
        mileage = COALESCE(p_mileage, mileage),
        vin = COALESCE(TRIM(p_vin), vin),
        engine_number = COALESCE(TRIM(p_engine_number), engine_number),
        color = COALESCE(TRIM(p_color), color),
        wheels_condition = COALESCE(TRIM(p_wheels_condition), wheels_condition),
        condition_rating = COALESCE(p_condition_rating, condition_rating),
        purchase_date = COALESCE(p_purchase_date, purchase_date),
        purchase_price = COALESCE(p_purchase_price, purchase_price),
        seller_name = COALESCE(TRIM(p_seller_name), seller_name),
        seller_phone = COALESCE(TRIM(p_seller_phone), seller_phone),
        seller_location = COALESCE(TRIM(p_seller_location), seller_location),
        status = COALESCE(p_status, status),
        target_sale_price = CASE WHEN p_target_sale_price IS NOT NULL THEN p_target_sale_price ELSE target_sale_price END,
        sold_price = CASE WHEN p_sold_price IS NOT NULL THEN p_sold_price ELSE sold_price END,
        sold_date = CASE WHEN p_sold_date IS NOT NULL THEN p_sold_date ELSE sold_date END,
        notes = COALESCE(TRIM(p_notes), notes)
    WHERE id = p_id
    RETURNING *;
END;
$$;

-- 7.3 DELETE CAR (Cascades expenses automatically)
CREATE OR REPLACE FUNCTION public.rpc_delete_car(p_car_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM public.cars WHERE id = p_car_id;
    RETURN FOUND;
END;
$$;

-- 7.4 ADD CAR EXPENSE
CREATE OR REPLACE FUNCTION public.rpc_add_car_expense(
    p_car_id UUID,
    p_category TEXT,
    p_amount NUMERIC,
    p_description TEXT,
    p_expense_date DATE DEFAULT CURRENT_DATE,
    p_vendor_garage TEXT DEFAULT '',
    p_receipt_ref TEXT DEFAULT ''
)
RETURNS SETOF public.car_expenses
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    INSERT INTO public.car_expenses (
        car_id,
        category,
        amount,
        description,
        expense_date,
        vendor_garage,
        receipt_ref
    ) VALUES (
        p_car_id,
        p_category,
        p_amount,
        TRIM(p_description),
        COALESCE(p_expense_date, CURRENT_DATE),
        TRIM(COALESCE(p_vendor_garage, '')),
        TRIM(COALESCE(p_receipt_ref, ''))
    )
    RETURNING *;
END;
$$;

-- 7.5 DELETE CAR EXPENSE
CREATE OR REPLACE FUNCTION public.rpc_delete_car_expense(p_expense_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM public.car_expenses WHERE id = p_expense_id;
    RETURN FOUND;
END;
$$;

-- 7.6 GET CAR SUMMARY (Detailed financial view + nested itemized expenses)
CREATE OR REPLACE FUNCTION public.rpc_get_car_summary(p_car_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_car JSONB;
    v_expenses JSONB;
    v_category_breakdown JSONB;
BEGIN
    -- 1. Get vehicle overview with calculated totals
    SELECT to_jsonb(v) INTO v_car
    FROM public.v_cars_financial_summary v
    WHERE v.id = p_car_id;

    IF v_car IS NULL THEN
        RETURN NULL;
    END IF;

    -- 2. Get list of expenses
    SELECT COALESCE(jsonb_agg(to_jsonb(e) ORDER BY e.expense_date DESC, e.created_at DESC), '[]'::jsonb)
    INTO v_expenses
    FROM public.car_expenses e
    WHERE e.car_id = p_car_id;

    -- 3. Get category breakdown
    SELECT COALESCE(jsonb_object_agg(category, cat_sum), '{}'::jsonb)
    INTO v_category_breakdown
    FROM (
        SELECT category, SUM(amount) AS cat_sum
        FROM public.car_expenses
        WHERE car_id = p_car_id
        GROUP BY category
    ) cb;

    RETURN jsonb_build_object(
        'car', v_car,
        'expenses', v_expenses,
        'category_breakdown', v_category_breakdown
    );
END;
$$;

-- 7.7 GET INVENTORY KPIS (Dashboard overview)
CREATE OR REPLACE FUNCTION public.rpc_get_inventory_kpis()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_total_stock_count INTEGER;
    v_total_sold_count INTEGER;
    v_total_invested NUMERIC(14, 2);
    v_total_expenses NUMERIC(14, 2);
    v_total_target_value NUMERIC(14, 2);
    v_projected_gross_profit NUMERIC(14, 2);
    v_status_breakdown JSONB;
BEGIN
    -- Active inventory metrics (status != 'sold')
    SELECT 
        COUNT(*),
        COALESCE(SUM(total_investment), 0.00),
        COALESCE(SUM(total_expenses), 0.00),
        COALESCE(SUM(target_sale_price), 0.00),
        COALESCE(SUM(projected_profit), 0.00)
    INTO 
        v_total_stock_count,
        v_total_invested,
        v_total_expenses,
        v_total_target_value,
        v_projected_gross_profit
    FROM public.v_cars_financial_summary
    WHERE status != 'sold';

    -- Total sold count
    SELECT COUNT(*) INTO v_total_sold_count
    FROM public.cars
    WHERE status = 'sold';

    -- Status count breakdown
    SELECT COALESCE(jsonb_object_agg(status, cnt), '{}'::jsonb)
    INTO v_status_breakdown
    FROM (
        SELECT status, COUNT(*) AS cnt
        FROM public.cars
        GROUP BY status
    ) sc;

    RETURN jsonb_build_object(
        'total_active_cars', v_total_stock_count,
        'total_sold_cars', v_total_sold_count,
        'total_capital_invested', v_total_invested,
        'total_expenses_spent', v_total_expenses,
        'total_target_value', v_total_target_value,
        'projected_gross_profit', v_projected_gross_profit,
        'status_breakdown', v_status_breakdown
    );
END;
$$;

-- ==============================================================================
-- 8. OPTIONAL SEED DATA (Demo UK showroom cars for immediate verification)
-- ==============================================================================
DO $$
DECLARE
    v_car1_id UUID;
    v_car2_id UUID;
    v_car3_id UUID;
BEGIN
    -- Only seed if the cars table is completely empty
    IF NOT EXISTS (SELECT 1 FROM public.cars LIMIT 1) THEN
        -- Car 1: BMW 3 Series 320d M Sport
        INSERT INTO public.cars (
            registration_number, make, model, year, mileage, vin, engine_number,
            color, wheels_condition, condition_rating, purchase_date, purchase_price,
            seller_name, seller_phone, seller_location, status, target_sale_price, notes
        ) VALUES (
            'WP19 XDF', 'BMW', '3 Series 320d M Sport', 2019, 46200, 'WBA7K32080K123456', 'N47D20C98124',
            'Portimao Blue', '19" Orbit Grey M Alloys - 6mm Tread', 'Good',
            CURRENT_DATE - INTERVAL '12 days', 14200.00,
            'David Jenkins', '07700 900123', 'Reading, Berkshire', 'in_preparation', 17495.00,
            'Purchased from private owner in Reading. Excellent service history.'
        ) RETURNING id INTO v_car1_id;

        -- Car 1 Expenses
        INSERT INTO public.car_expenses (car_id, category, amount, expense_date, description, vendor_garage, receipt_ref)
        VALUES 
            (v_car1_id, 'bodywork', 280.00, CURRENT_DATE - INTERVAL '10 days', 'Rear bumper scuff smart repair & machine polish', 'Apex Smart Repairs', 'APX-4421'),
            (v_car1_id, 'tyres', 240.00, CURRENT_DATE - INTERVAL '8 days', '2x Bridgestone Potenza front tyres fitted & balanced', 'Kwik Fit Reading', 'KF-88910'),
            (v_car1_id, 'valeting', 95.00, CURRENT_DATE - INTERVAL '5 days', 'Stage 2 full interior/exterior valet & leather treatment', 'Shine Auto Valet', 'SAV-312');

        -- Car 2: Audi A4 Avant 2.0 TDI S Line
        INSERT INTO public.cars (
            registration_number, make, model, year, mileage, vin, engine_number,
            color, wheels_condition, condition_rating, purchase_date, purchase_price,
            seller_name, seller_phone, seller_location, status, target_sale_price, notes
        ) VALUES (
            'LO68 NJK', 'Audi', 'A4 Avant 2.0 TDI S Line', 2018, 58400, 'WAUZZZF43JA889911', 'DETA110293',
            'Daytona Grey', '18" 5-Spoke S-Line Alloys - All Good', 'Very Good',
            CURRENT_DATE - INTERVAL '18 days', 12800.00,
            'Sarah Collins', '07890 123456', 'Guildford, Surrey', 'ready_for_sale', 15990.00,
            'Bought directly from family owner. Cambelt replaced last year.'
        ) RETURNING id INTO v_car2_id;

        -- Car 2 Expenses
        INSERT INTO public.car_expenses (car_id, category, amount, expense_date, description, vendor_garage, receipt_ref)
        VALUES 
            (v_car2_id, 'mechanical', 320.00, CURRENT_DATE - INTERVAL '14 days', 'Minor oil service, pollen filter, brake fluid flush', 'VAG Tech Specialist', 'VAG-1092'),
            (v_car2_id, 'mot_inspection', 45.00, CURRENT_DATE - INTERVAL '12 days', '12 Months Fresh MOT passed (0 advisories)', 'Crown MOT Centre', 'MOT-9023'),
            (v_car2_id, 'valeting', 80.00, CURRENT_DATE - INTERVAL '10 days', 'Showroom preparation valet', 'Shine Auto Valet', 'SAV-324');

        -- Car 3: Volkswagen Golf GTI 2.0 TSI Performance
        INSERT INTO public.cars (
            registration_number, make, model, year, mileage, vin, engine_number,
            color, wheels_condition, condition_rating, purchase_date, purchase_price,
            seller_name, seller_phone, seller_location, status, target_sale_price, notes
        ) VALUES (
            'BT21 YTR', 'Volkswagen', 'Golf GTI 2.0 TSI Performance', 2021, 28100, 'WVWZZZCDZMW332211', 'DNPA554321',
            'Tornado Red', '19" Adelaide Diamond Cut Alloys - Minor Kerbing Refurbished', 'Excellent',
            CURRENT_DATE - INTERVAL '6 days', 21500.00,
            'Mark Robertson', '07711 223344', 'Milton Keynes', 'in_stock', 24995.00,
            'Pristine condition Golf 8 GTI with panoramic sunroof.'
        ) RETURNING id INTO v_car3_id;

        -- Car 3 Expenses
        INSERT INTO public.car_expenses (car_id, category, amount, expense_date, description, vendor_garage, receipt_ref)
        VALUES 
            (v_car3_id, 'bodywork', 180.00, CURRENT_DATE - INTERVAL '4 days', 'Alloy wheel face diamond cut refurbishment (2 wheels)', 'Wheel Specialists MK', 'WS-5501'),
            (v_car3_id, 'valeting', 120.00, CURRENT_DATE - INTERVAL '2 days', 'Ceramic paint protection and interior deep clean', 'Elite Auto Spa', 'EAS-881');
    END IF;
END $$;
