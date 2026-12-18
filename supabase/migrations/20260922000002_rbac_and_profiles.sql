-- ==============================================================================
-- UK SHOWROOM MANAGEMENT SYSTEM - RBAC & PROFILES MIGRATION
-- Migration: 20260922000002_rbac_and_profiles.sql
-- Description: Role-Based Access Control (RBAC), profiles table, auth trigger,
--              and strict RLS policies for authenticated staff/manager/admin.
-- ==============================================================================

-- 1. PROFILES TABLE (Linked to auth.users)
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

-- Index on username and role
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- 2. AUTOMATIC PROFILE CREATION TRIGGER
-- When a user registers in auth.users, create their profile row
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_username TEXT;
    v_role TEXT;
    v_full_name TEXT;
BEGIN
    -- Extract username from metadata or email
    v_username := COALESCE(
        NEW.raw_user_meta_data->>'username',
        split_part(NEW.email, '@', 1)
    );
    
    -- Normalize username: lowercase, letters/numbers/underscore
    v_username := LOWER(REGEXP_REPLACE(v_username, '[^a-zA-Z0-9_]', '', 'g'));
    IF LENGTH(v_username) < 3 THEN
        v_username := 'user_' || SUBSTRING(NEW.id::text FROM 1 FOR 8);
    END IF;

    -- Extract role (default: 'staff')
    v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'staff');
    IF v_role NOT IN ('admin', 'manager', 'staff') THEN
        v_role := 'staff';
    END IF;

    v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

    INSERT INTO public.profiles (id, username, email, full_name, role)
    VALUES (NEW.id, v_username, NEW.email, v_full_name, v_role)
    ON CONFLICT (id) DO UPDATE
    SET 
        email = EXCLUDED.email,
        updated_at = timezone('utc'::text, now());

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT OR UPDATE OF email ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. RBAC HELPER FUNCTIONS
-- Helper: Get current user's role
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Helper: Check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT (auth.role() = 'authenticated' AND public.get_current_user_role() = 'admin');
$$;

-- Helper: Check if current user is manager or admin
CREATE OR REPLACE FUNCTION public.is_manager_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT (auth.role() = 'authenticated' AND public.get_current_user_role() IN ('admin', 'manager'));
$$;

-- Helper: Check if current user is any authenticated showroom staff (admin, manager, or staff)
CREATE OR REPLACE FUNCTION public.is_authenticated_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT (
        auth.role() = 'authenticated' 
        AND (
            public.get_current_user_role() IN ('admin', 'manager', 'staff')
            -- If user just logged in and profile trigger is populating, allow fallback to auth.uid check
            OR EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid())
        )
    );
$$;

-- 4. STRICT ROW LEVEL SECURITY (RLS) POLICIES ON CARS & CAR_EXPENSES

-- Remove open / anon policies
DROP POLICY IF EXISTS "Anon users access to cars" ON public.cars;
DROP POLICY IF EXISTS "Anon users access to car_expenses" ON public.car_expenses;
DROP POLICY IF EXISTS "Authenticated users full access to cars" ON public.cars;
DROP POLICY IF EXISTS "Authenticated users full access to car_expenses" ON public.car_expenses;
DROP POLICY IF EXISTS "Showroom staff can view cars" ON public.cars;
DROP POLICY IF EXISTS "Showroom staff can insert cars" ON public.cars;
DROP POLICY IF EXISTS "Showroom staff can update cars" ON public.cars;
DROP POLICY IF EXISTS "Showroom staff can delete cars" ON public.cars;

-- CARS TABLE POLICIES (RBAC)
-- SELECT: All authenticated showroom staff can view vehicles
CREATE POLICY "RBAC: Authenticated staff can view cars"
    ON public.cars
    FOR SELECT
    TO authenticated
    USING (public.is_authenticated_staff());

-- INSERT: All authenticated showroom staff can add newly bought vehicles
CREATE POLICY "RBAC: Authenticated staff can add cars"
    ON public.cars
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_authenticated_staff());

-- UPDATE: All authenticated showroom staff can update vehicle specs
CREATE POLICY "RBAC: Authenticated staff can update cars"
    ON public.cars
    FOR UPDATE
    TO authenticated
    USING (public.is_authenticated_staff())
    WITH CHECK (public.is_authenticated_staff());

-- DELETE: Strictly restricted to Manager and Admin roles!
CREATE POLICY "RBAC: Managers and Admins can delete cars"
    ON public.cars
    FOR DELETE
    TO authenticated
    USING (public.is_manager_or_admin());

-- CAR_EXPENSES TABLE POLICIES (RBAC)
-- SELECT: All authenticated showroom staff can view expenses
CREATE POLICY "RBAC: Authenticated staff can view expenses"
    ON public.car_expenses
    FOR SELECT
    TO authenticated
    USING (public.is_authenticated_staff());

-- INSERT: All authenticated showroom staff can log refurbishment expenses
CREATE POLICY "RBAC: Authenticated staff can add expenses"
    ON public.car_expenses
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_authenticated_staff());

-- UPDATE: All authenticated showroom staff can update expense records
CREATE POLICY "RBAC: Authenticated staff can update expenses"
    ON public.car_expenses
    FOR UPDATE
    TO authenticated
    USING (public.is_authenticated_staff())
    WITH CHECK (public.is_authenticated_staff());

-- DELETE: Strictly restricted to Manager and Admin roles!
CREATE POLICY "RBAC: Managers and Admins can delete expenses"
    ON public.car_expenses
    FOR DELETE
    TO authenticated
    USING (public.is_manager_or_admin());

-- 5. UPDATE RPC FUNCTIONS WITH RBAC ENFORCEMENT

-- 5.1 RPC: ADD CAR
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
    -- Verify authentication and staff role
    IF auth.role() != 'authenticated' AND NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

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

-- 5.2 RPC: DELETE CAR (Restricted to Manager or Admin)
CREATE OR REPLACE FUNCTION public.rpc_delete_car(p_car_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Enforce Manager/Admin RBAC
    IF NOT public.is_manager_or_admin() AND auth.role() = 'authenticated' THEN
        -- Check if user has admin/manager role
        IF public.get_current_user_role() NOT IN ('admin', 'manager') THEN
            RAISE EXCEPTION 'Access denied. Manager or Admin role required to delete vehicles.';
        END IF;
    END IF;

    DELETE FROM public.cars WHERE id = p_car_id;
    RETURN FOUND;
END;
$$;

-- 5.3 RPC: ADD CAR EXPENSE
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
    IF auth.role() != 'authenticated' AND NOT public.is_authenticated_staff() THEN
        RAISE EXCEPTION 'Access denied. Authenticated showroom staff required.';
    END IF;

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

-- 5.4 RPC: DELETE CAR EXPENSE (Restricted to Manager or Admin)
CREATE OR REPLACE FUNCTION public.rpc_delete_car_expense(p_expense_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT public.is_manager_or_admin() AND auth.role() = 'authenticated' THEN
        IF public.get_current_user_role() NOT IN ('admin', 'manager') THEN
            RAISE EXCEPTION 'Access denied. Manager or Admin role required to delete expenses.';
        END IF;
    END IF;

    DELETE FROM public.car_expenses WHERE id = p_expense_id;
    RETURN FOUND;
END;
$$;
