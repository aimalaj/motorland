-- ==============================================================================
-- MOTORLAND MOTORS LTD - RLS & RPC SECURITY HARDENING
-- Migration: 20261218000003_harden_rls_and_rpcs.sql
-- Removes legacy anon open policies, restricts v_cars_financial_summary to
-- invoker security, and enforces authentication/RBAC inside all RPC functions.
-- ==============================================================================

-- 1. Drop legacy open / anon policies left over from initial schema migration
DROP POLICY IF EXISTS "Anon users access to cars" ON public.cars;
DROP POLICY IF EXISTS "Anon users access to car_expenses" ON public.car_expenses;
DROP POLICY IF EXISTS "Authenticated users full access to cars" ON public.cars;
DROP POLICY IF EXISTS "Authenticated users full access to car_expenses" ON public.car_expenses;
DROP POLICY IF EXISTS "Showroom staff can view cars" ON public.cars;
DROP POLICY IF EXISTS "Showroom staff can insert cars" ON public.cars;
DROP POLICY IF EXISTS "Showroom staff can update cars" ON public.cars;
DROP POLICY IF EXISTS "Showroom staff can delete cars" ON public.cars;

-- 2. Revoke direct table/view privileges from anon
REVOKE ALL ON public.cars FROM anon;
REVOKE ALL ON public.car_expenses FROM anon;
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.v_cars_financial_summary FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cars TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.car_expenses TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.v_cars_financial_summary TO authenticated;

-- 3. Enforce RLS of the calling user on the summary view
ALTER VIEW public.v_cars_financial_summary SET (security_invoker = true);

-- 4. Harden RPC functions so anon callers cannot bypass RLS via SECURITY DEFINER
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

-- 5. Restrict RPC execute privileges to authenticated users only
REVOKE EXECUTE ON FUNCTION public.rpc_add_car(TEXT, TEXT, TEXT, INTEGER, INTEGER, TEXT, NUMERIC, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_update_car(UUID, TEXT, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, DATE, NUMERIC, NUMERIC, TEXT, NUMERIC, TIMESTAMPTZ, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, TEXT) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_delete_car(UUID) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_add_car_expense(UUID, TEXT, NUMERIC, TEXT, DATE, TEXT, TEXT) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_delete_car_expense(UUID) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_get_car_summary(UUID) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_get_inventory_kpis() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.rpc_add_car(TEXT, TEXT, TEXT, INTEGER, INTEGER, TEXT, NUMERIC, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_car(UUID, TEXT, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, DATE, NUMERIC, NUMERIC, TEXT, NUMERIC, TIMESTAMPTZ, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_car(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_add_car_expense(UUID, TEXT, NUMERIC, TEXT, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_car_expense(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_get_car_summary(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_get_inventory_kpis() TO authenticated;
