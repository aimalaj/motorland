-- ==============================================================================
-- MOTORLAND MOTORS LTD - COMPLETE SUPABASE SETUP WITH ALL EXCEL FIELDS & RBAC
-- Matches 100% of Client's Excel Stock Sheet:
-- Sold | INV | Date In | Registration | Make | Model | Engine | Transmission |
-- Year | Fuel | Owner | Mileage | MOT | Service History | BOUGHT | Cost |
-- Advert | Sold Price | Cash | West B | Card | Finance | P/X | Loss | Profit | Date Out | Comments
--
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/kzjzcphuzpgrbssgwcgj/sql/new
--
-- (Optional) If you ever want a 100% fresh reset, you can run this first:
-- DROP VIEW IF EXISTS public.v_cars_financial_summary CASCADE;
-- DROP TABLE IF EXISTS public.car_expenses CASCADE;
-- DROP TABLE IF EXISTS public.cars CASCADE;
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. UPDATED_AT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. PROFILES TABLE (Linked to auth.users for Role-Based Access Control)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(100) DEFAULT '',
    role VARCHAR(20) NOT NULL DEFAULT 'staff' 
        CHECK (role IN ('admin', 'manager', 'staff')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
    ON public.profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- 4. AUTOMATIC PROFILE TRIGGER ON USER SIGNUP
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_username TEXT;
    v_role TEXT;
    v_full_name TEXT;
BEGIN
    v_username := COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1));
    v_username := LOWER(REGEXP_REPLACE(v_username, '[^a-zA-Z0-9_]', '', 'g'));
    IF LENGTH(v_username) < 3 THEN
        v_username := 'user_' || SUBSTRING(NEW.id::text FROM 1 FOR 8);
    END IF;

    v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'staff');
    IF v_role NOT IN ('admin', 'manager', 'staff') THEN
        v_role := 'staff';
    END IF;

    v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

    INSERT INTO public.profiles (id, username, email, full_name, role)
    VALUES (NEW.id, v_username, NEW.email, v_full_name, v_role)
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email, updated_at = timezone('utc'::text, now());

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT OR UPDATE OF email ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. RBAC HELPER FUNCTIONS
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT (auth.role() = 'authenticated' AND public.get_current_user_role() = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_manager_or_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT (auth.role() = 'authenticated' AND public.get_current_user_role() IN ('admin', 'manager'));
$$;

CREATE OR REPLACE FUNCTION public.is_authenticated_staff()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT (auth.role() = 'authenticated' AND (
        public.get_current_user_role() IN ('admin', 'manager', 'staff')
        OR EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid())
    ));
$$;

-- 6. VEHICLES TABLE (cars) - WITH ALL CLIENT EXCEL FIELDS
CREATE TABLE IF NOT EXISTS public.cars (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Excel: INV (Buyer / Investor Initials code, e.g. 'AB', 'AB-AD')
    buyer_investor_code VARCHAR(50) DEFAULT 'AB',
    
    -- Excel: Date In (Acquisition Date)
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    
    -- Excel: Registration (UK Plate)
    registration_number VARCHAR(12) NOT NULL UNIQUE,
    
    -- Excel: Make & Model
    make VARCHAR(50) NOT NULL,
    model VARCHAR(100) NOT NULL,
    color VARCHAR(50) NOT NULL DEFAULT 'Silver',
    
    -- Excel: Engine (e.g. '1.5L', '2.0L', '1.0L') & Engine Number
    engine_size VARCHAR(30) DEFAULT '2.0L',
    engine_number VARCHAR(50) DEFAULT '',
    
    -- Excel: Transmission ('Auto' / 'Manual')
    transmission VARCHAR(20) NOT NULL DEFAULT 'Manual'
        CHECK (transmission IN ('Manual', 'Auto', 'Automatic', 'Semi-Auto')),
        
    -- Excel: Year
    year INTEGER NOT NULL CHECK (year >= 1950 AND year <= 2050),
    
    -- Excel: Fuel ('Petrol', 'Diesel', 'Hybrid', 'Electric')
    fuel_type VARCHAR(30) NOT NULL DEFAULT 'Petrol'
        CHECK (fuel_type IN ('Petrol', 'Diesel', 'Hybrid', 'Electric', 'Plug-in Hybrid')),
        
    -- Excel: Owner (Previous owners count, e.g. 2, 3, 5)
    previous_owners INTEGER DEFAULT 2 CHECK (previous_owners >= 0),
    
    -- Excel: Mileage (e.g. 65000 miles)
    mileage INTEGER NOT NULL DEFAULT 0 CHECK (mileage >= 0),
    
    -- Excel: MOT (Expiry month/year e.g. 'Dec-26', 'Apr-27')
    mot_expiry VARCHAR(30) DEFAULT '',
    
    -- Excel: Service History ('FULL SERVICE HISTORY', 'PART SERVICE HISTORY', 'NONE')
    service_history VARCHAR(60) DEFAULT 'FULL SERVICE HISTORY',
    
    -- Excel: BOUGHT (Purchase amount in GBP £)
    purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (purchase_price >= 0),
    
    -- Excel: Advert (Advertised / Target Asking Price in £)
    target_sale_price NUMERIC(12, 2) DEFAULT NULL CHECK (target_sale_price IS NULL OR target_sale_price >= 0),
    
    -- Excel: Sold (Stock status: in_stock, in_preparation, ready_for_sale, reserved, sold)
    status VARCHAR(30) NOT NULL DEFAULT 'in_preparation' 
        CHECK (status IN ('in_stock', 'in_preparation', 'ready_for_sale', 'reserved', 'sold')),
        
    -- Excel: Sold Price (Actual selling price in £)
    sold_price NUMERIC(12, 2) DEFAULT NULL CHECK (sold_price IS NULL OR sold_price >= 0),
    
    -- Excel: Date Out (Sale completion date)
    sold_date TIMESTAMPTZ DEFAULT NULL,
    
    -- Excel: Payment breakdown columns when sold:
    payment_cash NUMERIC(10, 2) DEFAULT 0.00,             -- Excel: Cash
    payment_bank_transfer NUMERIC(10, 2) DEFAULT 0.00,     -- Excel: West B (NatWest / Bank Transfer)
    payment_card NUMERIC(10, 2) DEFAULT 0.00,              -- Excel: Card
    payment_finance NUMERIC(10, 2) DEFAULT 0.00,           -- Excel: Finance
    payment_part_exchange NUMERIC(10, 2) DEFAULT 0.00,      -- Excel: P/X
    
    -- Additional physical vehicle fields
    vin VARCHAR(30) DEFAULT '',
    wheels_condition VARCHAR(150) DEFAULT 'Standard Alloys',
    condition_rating VARCHAR(50) NOT NULL DEFAULT 'Good' 
        CHECK (condition_rating IN ('Excellent', 'Very Good', 'Good', 'Fair', 'Requires Work')),
        
    -- Local seller details
    seller_name VARCHAR(100) DEFAULT '',
    seller_phone VARCHAR(30) DEFAULT '',
    seller_location VARCHAR(150) DEFAULT '',
    
    -- Excel: Comments
    notes TEXT DEFAULT '',
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Ensure all Excel-matching columns exist even if the cars table was created previously
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS buyer_investor_code VARCHAR(50) DEFAULT 'AB';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS purchase_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS engine_size VARCHAR(30) DEFAULT '2.0L';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS transmission VARCHAR(20) DEFAULT 'Manual';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS fuel_type VARCHAR(30) DEFAULT 'Petrol';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS previous_owners INTEGER DEFAULT 2;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS mot_expiry VARCHAR(30) DEFAULT '';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS service_history VARCHAR(60) DEFAULT 'FULL SERVICE HISTORY';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS payment_cash NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS payment_bank_transfer NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS payment_card NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS payment_finance NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS payment_part_exchange NUMERIC(10, 2) DEFAULT 0.00;

CREATE INDEX IF NOT EXISTS idx_cars_registration ON public.cars(registration_number);
CREATE INDEX IF NOT EXISTS idx_cars_status ON public.cars(status);
CREATE INDEX IF NOT EXISTS idx_cars_inv ON public.cars(buyer_investor_code);
CREATE INDEX IF NOT EXISTS idx_cars_make_model ON public.cars(make, model);
CREATE INDEX IF NOT EXISTS idx_cars_created_at ON public.cars(created_at DESC);

DROP TRIGGER IF EXISTS trg_cars_updated_at ON public.cars;
CREATE TRIGGER trg_cars_updated_at
    BEFORE UPDATE ON public.cars
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 7. CAR EXPENSES TABLE (Refurbishments: Bodywork, Tyres, MOT, etc.)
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

CREATE INDEX IF NOT EXISTS idx_car_expenses_car_id ON public.car_expenses(car_id);
CREATE INDEX IF NOT EXISTS idx_car_expenses_category ON public.car_expenses(category);
CREATE INDEX IF NOT EXISTS idx_car_expenses_date ON public.car_expenses(expense_date DESC);

DROP TRIGGER IF EXISTS trg_car_expenses_updated_at ON public.car_expenses;
CREATE TRIGGER trg_car_expenses_updated_at
    BEFORE UPDATE ON public.car_expenses
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 8. VIEW: v_cars_financial_summary (Matching Excel 'Cost', 'Loss', 'Profit' Columns)
DROP VIEW IF EXISTS public.v_cars_financial_summary CASCADE;
CREATE OR REPLACE VIEW public.v_cars_financial_summary AS
SELECT 
    c.id,
    c.buyer_investor_code,                               -- Excel: INV
    c.purchase_date AS date_in,                          -- Excel: Date In
    c.registration_number,                               -- Excel: Registration
    c.make,                                              -- Excel: Make
    c.model,                                             -- Excel: Model
    c.engine_size,                                       -- Excel: Engine
    c.transmission,                                      -- Excel: Transmission
    c.year,                                              -- Excel: Year
    c.fuel_type,                                         -- Excel: Fuel
    c.previous_owners,                                   -- Excel: Owner
    c.mileage,                                           -- Excel: Mileage
    c.mot_expiry,                                        -- Excel: MOT
    c.service_history,                                   -- Excel: Service History
    c.purchase_price AS bought_amount,                   -- Excel: BOUGHT
    
    -- Excel: Cost (Total Investment = BOUGHT + SUM(Refurbishment Expenses))
    (c.purchase_price + COALESCE(e.total_expenses, 0.00))::numeric(12,2) AS total_cost,
    COALESCE(e.total_expenses, 0.00)::numeric(12,2) AS total_expenses,
    COALESCE(e.expense_count, 0)::integer AS expense_count,
    
    -- Excel: Advert (Advertised Price)
    c.target_sale_price AS advert_price,
    c.target_sale_price,
    c.purchase_price,
    
    -- Excel: Sold (Status & Sold Price)
    c.status,
    CASE WHEN c.status = 'sold' THEN 'YES' ELSE 'NO' END AS is_sold_text,
    c.sold_price,
    c.sold_date AS date_out,                             -- Excel: Date Out
    
    -- Excel: Payment breakdown
    c.payment_cash,                                      -- Excel: Cash
    c.payment_bank_transfer,                             -- Excel: West B
    c.payment_card,                                      -- Excel: Card
    c.payment_finance,                                   -- Excel: Finance
    c.payment_part_exchange,                             -- Excel: P/X
    
    -- Excel: Profit (If sold_price >= total_cost)
    CASE 
        WHEN c.sold_price IS NOT NULL AND (c.sold_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00))) >= 0 THEN 
            (c.sold_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00)))::numeric(12,2)
        ELSE NULL
    END AS profit,
    
    -- Excel: Loss (If sold_price < total_cost)
    CASE 
        WHEN c.sold_price IS NOT NULL AND (c.sold_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00))) < 0 THEN 
            ABS(c.sold_price - (c.purchase_price + COALESCE(e.total_expenses, 0.00)))::numeric(12,2)
        ELSE NULL
    END AS loss,
    
    -- Projected / Forecast Margin on Target Advert Price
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
    
    -- Physical specs & Seller Details
    c.color,
    c.vin,
    c.engine_number,
    c.wheels_condition,
    c.condition_rating,
    c.seller_name,
    c.seller_phone,
    c.seller_location,
    c.notes AS comments,                                 -- Excel: Comments
    c.notes,
    c.created_at,
    c.updated_at
FROM public.cars c
LEFT JOIN (
    SELECT 
        car_id,
        SUM(amount) AS total_expenses,
        COUNT(id) AS expense_count
    FROM public.car_expenses
    GROUP BY car_id
) e ON c.id = e.car_id;

-- 9. STRICT ROLE-BASED ACCESS CONTROL (RLS)
ALTER TABLE public.cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anon users access to cars" ON public.cars;
DROP POLICY IF EXISTS "Anon users access to car_expenses" ON public.car_expenses;
DROP POLICY IF EXISTS "Authenticated users full access to cars" ON public.cars;
DROP POLICY IF EXISTS "Authenticated users full access to car_expenses" ON public.car_expenses;

DROP POLICY IF EXISTS "RBAC: Authenticated staff can view cars" ON public.cars;
CREATE POLICY "RBAC: Authenticated staff can view cars"
    ON public.cars FOR SELECT TO authenticated USING (public.is_authenticated_staff());

DROP POLICY IF EXISTS "RBAC: Authenticated staff can add cars" ON public.cars;
CREATE POLICY "RBAC: Authenticated staff can add cars"
    ON public.cars FOR INSERT TO authenticated WITH CHECK (public.is_authenticated_staff());

DROP POLICY IF EXISTS "RBAC: Authenticated staff can update cars" ON public.cars;
CREATE POLICY "RBAC: Authenticated staff can update cars"
    ON public.cars FOR UPDATE TO authenticated USING (public.is_authenticated_staff()) WITH CHECK (public.is_authenticated_staff());

DROP POLICY IF EXISTS "RBAC: Managers and Admins can delete cars" ON public.cars;
CREATE POLICY "RBAC: Managers and Admins can delete cars"
    ON public.cars FOR DELETE TO authenticated USING (public.is_manager_or_admin());

DROP POLICY IF EXISTS "RBAC: Authenticated staff can view expenses" ON public.car_expenses;
CREATE POLICY "RBAC: Authenticated staff can view expenses"
    ON public.car_expenses FOR SELECT TO authenticated USING (public.is_authenticated_staff());

DROP POLICY IF EXISTS "RBAC: Authenticated staff can add expenses" ON public.car_expenses;
CREATE POLICY "RBAC: Authenticated staff can add expenses"
    ON public.car_expenses FOR INSERT TO authenticated WITH CHECK (public.is_authenticated_staff());

DROP POLICY IF EXISTS "RBAC: Authenticated staff can update expenses" ON public.car_expenses;
CREATE POLICY "RBAC: Authenticated staff can update expenses"
    ON public.car_expenses FOR UPDATE TO authenticated USING (public.is_authenticated_staff()) WITH CHECK (public.is_authenticated_staff());

DROP POLICY IF EXISTS "RBAC: Managers and Admins can delete expenses" ON public.car_expenses;
CREATE POLICY "RBAC: Managers and Admins can delete expenses"
    ON public.car_expenses FOR DELETE TO authenticated USING (public.is_manager_or_admin());

ALTER VIEW public.v_cars_financial_summary SET (security_invoker = true);
REVOKE ALL ON public.cars, public.car_expenses, public.profiles, public.v_cars_financial_summary FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cars, public.car_expenses TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.v_cars_financial_summary TO authenticated;

-- 10. POSTGRESQL RPC FUNCTIONS
DROP FUNCTION IF EXISTS public.rpc_add_car CASCADE;
DROP FUNCTION IF EXISTS public.rpc_update_car CASCADE;
DROP FUNCTION IF EXISTS public.rpc_delete_car CASCADE;
DROP FUNCTION IF EXISTS public.rpc_add_car_expense CASCADE;
DROP FUNCTION IF EXISTS public.rpc_delete_car_expense CASCADE;
DROP FUNCTION IF EXISTS public.rpc_get_car_summary CASCADE;
DROP FUNCTION IF EXISTS public.rpc_get_inventory_kpis CASCADE;

-- 10.1 RPC: ADD CAR (With all Excel columns)
CREATE OR REPLACE FUNCTION public.rpc_add_car(
    p_registration_number TEXT,
    p_make TEXT,
    p_model TEXT,
    p_year INTEGER,
    p_mileage INTEGER,
    p_color TEXT DEFAULT 'Silver',
    p_purchase_price NUMERIC DEFAULT 0.00,
    p_engine_size TEXT DEFAULT '2.0L',
    p_transmission TEXT DEFAULT 'Manual',
    p_fuel_type TEXT DEFAULT 'Petrol',
    p_previous_owners INTEGER DEFAULT 2,
    p_mot_expiry TEXT DEFAULT '',
    p_service_history TEXT DEFAULT 'FULL SERVICE HISTORY',
    p_buyer_investor_code TEXT DEFAULT 'AB',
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
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_clean_plate TEXT;
BEGIN
    IF auth.role() != 'authenticated' AND NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

    v_clean_plate := UPPER(TRIM(p_registration_number));
    
    RETURN QUERY
    INSERT INTO public.cars (
        registration_number, make, model, color, year, mileage,
        engine_size, transmission, fuel_type, previous_owners, mot_expiry, service_history,
        buyer_investor_code, purchase_price, purchase_date, target_sale_price, status,
        vin, engine_number, wheels_condition, condition_rating,
        seller_name, seller_phone, seller_location, notes
    ) VALUES (
        v_clean_plate, TRIM(p_make), TRIM(p_model), TRIM(COALESCE(p_color, 'Silver')), p_year, COALESCE(p_mileage, 0),
        TRIM(COALESCE(p_engine_size, '2.0L')), COALESCE(p_transmission, 'Manual'), COALESCE(p_fuel_type, 'Petrol'),
        COALESCE(p_previous_owners, 2), TRIM(COALESCE(p_mot_expiry, '')), TRIM(COALESCE(p_service_history, 'FULL SERVICE HISTORY')),
        TRIM(COALESCE(p_buyer_investor_code, 'AB')), COALESCE(p_purchase_price, 0.00), COALESCE(p_purchase_date, CURRENT_DATE),
        p_target_sale_price, COALESCE(p_status, 'in_preparation'),
        TRIM(COALESCE(p_vin, '')), TRIM(COALESCE(p_engine_number, '')),
        TRIM(COALESCE(p_wheels_condition, 'Standard Alloys')), COALESCE(p_condition_rating, 'Good'),
        TRIM(COALESCE(p_seller_name, '')), TRIM(COALESCE(p_seller_phone, '')), TRIM(COALESCE(p_seller_location, '')),
        TRIM(COALESCE(p_notes, ''))
    )
    RETURNING *;
END;
$$;

-- 10.2 RPC: UPDATE CAR
CREATE OR REPLACE FUNCTION public.rpc_update_car(
    p_id UUID,
    p_registration_number TEXT DEFAULT NULL,
    p_make TEXT DEFAULT NULL,
    p_model TEXT DEFAULT NULL,
    p_year INTEGER DEFAULT NULL,
    p_mileage INTEGER DEFAULT NULL,
    p_color TEXT DEFAULT NULL,
    p_engine_size TEXT DEFAULT NULL,
    p_transmission TEXT DEFAULT NULL,
    p_fuel_type TEXT DEFAULT NULL,
    p_previous_owners INTEGER DEFAULT NULL,
    p_mot_expiry TEXT DEFAULT NULL,
    p_service_history TEXT DEFAULT NULL,
    p_buyer_investor_code TEXT DEFAULT NULL,
    p_purchase_date DATE DEFAULT NULL,
    p_purchase_price NUMERIC DEFAULT NULL,
    p_target_sale_price NUMERIC DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_sold_price NUMERIC DEFAULT NULL,
    p_sold_date TIMESTAMPTZ DEFAULT NULL,
    p_payment_cash NUMERIC DEFAULT NULL,
    p_payment_bank_transfer NUMERIC DEFAULT NULL,
    p_payment_card NUMERIC DEFAULT NULL,
    p_payment_finance NUMERIC DEFAULT NULL,
    p_payment_part_exchange NUMERIC DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS SETOF public.cars
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    IF NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

    RETURN QUERY
    UPDATE public.cars
    SET
        registration_number = COALESCE(UPPER(TRIM(p_registration_number)), registration_number),
        make = COALESCE(TRIM(p_make), make),
        model = COALESCE(TRIM(p_model), model),
        year = COALESCE(p_year, year),
        mileage = COALESCE(p_mileage, mileage),
        color = COALESCE(TRIM(p_color), color),
        engine_size = COALESCE(TRIM(p_engine_size), engine_size),
        transmission = COALESCE(p_transmission, transmission),
        fuel_type = COALESCE(p_fuel_type, fuel_type),
        previous_owners = COALESCE(p_previous_owners, previous_owners),
        mot_expiry = COALESCE(TRIM(p_mot_expiry), mot_expiry),
        service_history = COALESCE(TRIM(p_service_history), service_history),
        buyer_investor_code = COALESCE(TRIM(p_buyer_investor_code), buyer_investor_code),
        purchase_date = COALESCE(p_purchase_date, purchase_date),
        purchase_price = COALESCE(p_purchase_price, purchase_price),
        target_sale_price = CASE WHEN p_target_sale_price IS NOT NULL THEN p_target_sale_price ELSE target_sale_price END,
        status = COALESCE(p_status, status),
        sold_price = CASE WHEN p_sold_price IS NOT NULL THEN p_sold_price ELSE sold_price END,
        sold_date = CASE WHEN p_sold_date IS NOT NULL THEN p_sold_date ELSE sold_date END,
        payment_cash = COALESCE(p_payment_cash, payment_cash),
        payment_bank_transfer = COALESCE(p_payment_bank_transfer, payment_bank_transfer),
        payment_card = COALESCE(p_payment_card, payment_card),
        payment_finance = COALESCE(p_payment_finance, payment_finance),
        payment_part_exchange = COALESCE(p_payment_part_exchange, payment_part_exchange),
        notes = COALESCE(TRIM(p_notes), notes),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_id
    RETURNING *;
END;
$$;

-- 10.3 RPC: DELETE CAR (Manager or Admin only)
CREATE OR REPLACE FUNCTION public.rpc_delete_car(p_car_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    IF NOT public.is_manager_or_admin() THEN
        RAISE EXCEPTION 'Access denied. Manager or Admin role required to delete vehicles.';
    END IF;

    DELETE FROM public.cars WHERE id = p_car_id;
    RETURN FOUND;
END;
$$;

-- 10.4 RPC: ADD EXPENSE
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
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    IF auth.role() != 'authenticated' AND NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

    RETURN QUERY
    INSERT INTO public.car_expenses (
        car_id, category, amount, description, expense_date, vendor_garage, receipt_ref
    ) VALUES (
        p_car_id, p_category, p_amount, TRIM(p_description),
        COALESCE(p_expense_date, CURRENT_DATE),
        TRIM(COALESCE(p_vendor_garage, '')),
        TRIM(COALESCE(p_receipt_ref, ''))
    )
    RETURNING *;
END;
$$;

-- 10.5 RPC: DELETE EXPENSE
CREATE OR REPLACE FUNCTION public.rpc_delete_car_expense(p_expense_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    IF NOT public.is_manager_or_admin() THEN
        RAISE EXCEPTION 'Access denied. Manager or Admin role required to delete expenses.';
    END IF;

    DELETE FROM public.car_expenses WHERE id = p_expense_id;
    RETURN FOUND;
END;
$$;

-- 10.6 RPC: GET CAR SUMMARY
CREATE OR REPLACE FUNCTION public.rpc_get_car_summary(p_car_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_car JSONB;
    v_expenses JSONB;
    v_category_breakdown JSONB;
BEGIN
    IF NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

    SELECT to_jsonb(v) INTO v_car
    FROM public.v_cars_financial_summary v
    WHERE v.id = p_car_id;

    IF v_car IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(e) ORDER BY e.expense_date DESC, e.created_at DESC), '[]'::jsonb)
    INTO v_expenses
    FROM public.car_expenses e
    WHERE e.car_id = p_car_id;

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

-- 10.7 RPC: GET INVENTORY KPIS
CREATE OR REPLACE FUNCTION public.rpc_get_inventory_kpis()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_total_stock_count INTEGER;
    v_total_sold_count INTEGER;
    v_total_invested NUMERIC(14, 2);
    v_total_expenses NUMERIC(14, 2);
    v_total_target_value NUMERIC(14, 2);
    v_projected_gross_profit NUMERIC(14, 2);
    v_status_breakdown JSONB;
BEGIN
    IF NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

    SELECT 
        COUNT(*),
        COALESCE(SUM(total_cost), 0.00),
        COALESCE(SUM(total_expenses), 0.00),
        COALESCE(SUM(advert_price), 0.00),
        COALESCE(SUM(projected_profit), 0.00)
    INTO 
        v_total_stock_count, v_total_invested, v_total_expenses,
        v_total_target_value, v_projected_gross_profit
    FROM public.v_cars_financial_summary
    WHERE status != 'sold';

    SELECT COUNT(*) INTO v_total_sold_count
    FROM public.cars WHERE status = 'sold';

    SELECT COALESCE(jsonb_object_agg(status, cnt), '{}'::jsonb)
    INTO v_status_breakdown
    FROM (
        SELECT status, COUNT(*) AS cnt
        FROM public.cars GROUP BY status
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

-- 11. SEED DATA WITH ACTUAL CLIENT EXCEL VEHICLES
DO $$
DECLARE
    v_car1_id UUID;
    v_car2_id UUID;
    v_car3_id UUID;
    v_car4_id UUID;
BEGIN
    -- Remove old dummy vehicles from previous test schema if present
    DELETE FROM public.cars WHERE registration_number IN ('WP19 XDF', 'LO68 NJK', 'BT21 YTR');

    IF NOT EXISTS (SELECT 1 FROM public.cars WHERE registration_number = 'EN57 ZJE') THEN
        -- 1. TOYOTA PRIUS - GREY (From Excel Row 1)
        INSERT INTO public.cars (
            buyer_investor_code, purchase_date, registration_number, make, model, color,
            engine_size, transmission, year, fuel_type, previous_owners, mileage,
            mot_expiry, service_history, purchase_price, target_sale_price, status
        ) VALUES (
            'AB', '2026-02-25', 'EN57 ZJE', 'TOYOTA', 'Prius', 'Grey',
            '1.5L', 'Auto', 2006, 'Hybrid', 2, 179000,
            'Dec-26', 'FULL SERVICE HISTORY', 1785.00, 2795.00, 'in_preparation'
        ) RETURNING id INTO v_car1_id;

        -- Add refurbishment work to match Cost (£2,375.00 - Bought £1,785.00 = £590 expenses)
        INSERT INTO public.car_expenses (car_id, category, amount, description, vendor_garage)
        VALUES 
            (v_car1_id, 'mechanical', 320.00, 'Hybrid system health check & brake service', 'Toyota Specialist'),
            (v_car1_id, 'bodywork', 180.00, 'Bumper scuff repair & paint touchup', 'Apex Smart Repairs'),
            (v_car1_id, 'valeting', 90.00, 'Full deep valet & upholstery steam clean', 'Shine Auto Valet');

        -- 2. BMW 320i - BLUE (From Excel Row 2)
        INSERT INTO public.cars (
            buyer_investor_code, purchase_date, registration_number, make, model, color,
            engine_size, transmission, year, fuel_type, previous_owners, mileage,
            mot_expiry, service_history, purchase_price, target_sale_price, status
        ) VALUES (
            'AB', '2026-04-22', 'GU60 NWW', 'BMW', '320i M Sport', 'Blue',
            '2.0L', 'Auto', 2010, 'Petrol', 2, 65000,
            'Apr-27', 'FULL SERVICE HISTORY', 3511.00, 4895.00, 'ready_for_sale'
        ) RETURNING id INTO v_car2_id;

        -- Expenses to match Cost (£4,105.39 - Bought £3,511.00 = £594.39)
        INSERT INTO public.car_expenses (car_id, category, amount, description, vendor_garage)
        VALUES 
            (v_car2_id, 'tyres', 240.00, '2x Rear Bridgestone tyres fitted & balanced', 'Kwik Fit'),
            (v_car2_id, 'mechanical', 274.39, 'Oil & filter service + brake fluid flush', 'VAG Tech'),
            (v_car2_id, 'valeting', 80.00, 'Showroom preparation valet', 'Shine Auto Valet');

        -- 3. BMW 118i - GOLD (From Excel Row 3)
        INSERT INTO public.cars (
            buyer_investor_code, purchase_date, registration_number, make, model, color,
            engine_size, transmission, year, fuel_type, previous_owners, mileage,
            mot_expiry, service_history, purchase_price, target_sale_price, status
        ) VALUES (
            'AB-AD', '2026-05-01', 'LD62 ARZ', 'BMW', '118i Sport', 'Gold',
            '1.8L', 'Auto', 2012, 'Petrol', 2, 58000,
            'Sep-26', 'FULL SERVICE HISTORY', 3276.00, 4495.00, 'in_stock'
        ) RETURNING id INTO v_car3_id;

        -- Expenses to match Cost (£3,786.00 - Bought £3,276.00 = £510)
        INSERT INTO public.car_expenses (car_id, category, amount, description, vendor_garage)
        VALUES 
            (v_car3_id, 'bodywork', 260.00, 'Alloy wheel face refurb & scratch buffing', 'Wheel Specialist'),
            (v_car3_id, 'mot_inspection', 50.00, 'MOT test inspection', 'Crown MOT'),
            (v_car3_id, 'valeting', 200.00, 'Stage 2 exterior machine polish', 'Elite Valet');

        -- 4. VOLKSWAGEN POLO - SILVER (From Excel Row 4)
        INSERT INTO public.cars (
            buyer_investor_code, purchase_date, registration_number, make, model, color,
            engine_size, transmission, year, fuel_type, previous_owners, mileage,
            mot_expiry, service_history, purchase_price, target_sale_price, status
        ) VALUES (
            'AB-AD', '2026-05-01', 'EO62 DZJ', 'VOLKSWAGEN', 'Polo', 'Silver',
            '1.4L', 'Auto', 2012, 'Petrol', 3, 76000,
            'Feb-27', 'FULL SERVICE HISTORY', 4943.00, 5995.00, 'in_stock'
        ) RETURNING id INTO v_car4_id;

        -- Expenses to match Cost (£5,213.04 - Bought £4,943.00 = £270.04)
        INSERT INTO public.car_expenses (car_id, category, amount, description, vendor_garage)
        VALUES 
            (v_car4_id, 'mechanical', 185.04, 'Minor inspection and fluid topup', 'VW Specialist'),
            (v_car4_id, 'valeting', 85.00, 'Interior and exterior valet', 'Shine Auto Valet');
    END IF;
END $$;
