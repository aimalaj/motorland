-- ==============================================================================
-- SUPABASE SCRIPT: CREATE / UPDATE ADMIN USER
-- Email: aimalaemi@gmail.com
-- Password: abc1234
-- Role: admin
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/kzjzcphuzpgrbssgwcgj/sql/new
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$
DECLARE
    v_user_id UUID;
    v_email TEXT := 'aimalaemi@gmail.com';
    v_password TEXT := 'abc1234';
    v_username TEXT := 'aimal';
    v_role TEXT := 'admin';
    v_encrypted_pw TEXT;
BEGIN
    -- 1. Generate bcrypt hash for the password
    v_encrypted_pw := crypt(v_password, gen_salt('bf'));

    -- 2. Check if user already exists in auth.users
    SELECT id INTO v_user_id FROM auth.users WHERE email = v_email;

    IF v_user_id IS NULL THEN
        -- Generate fresh UUID
        v_user_id := gen_random_uuid();

        -- Insert user into auth.users (Pre-confirmed, no email verification needed)
        INSERT INTO auth.users (
            instance_id,
            id,
            aud,
            role,
            email,
            encrypted_password,
            email_confirmed_at,
            recovery_sent_at,
            last_sign_in_at,
            raw_app_meta_data,
            raw_user_meta_data,
            created_at,
            updated_at,
            confirmation_token,
            email_change,
            email_change_token_new,
            recovery_token
        ) VALUES (
            '00000000-0000-0000-0000-000000000000',
            v_user_id,
            'authenticated',
            'authenticated',
            v_email,
            v_encrypted_pw,
            now(),
            now(),
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object(
                'username', v_username,
                'role', v_role,
                'full_name', 'Aimal'
            ),
            now(),
            now(),
            '',
            '',
            '',
            ''
        );

        -- Insert identity into auth.identities (Required by GoTrue for login)
        INSERT INTO auth.identities (
            id,
            user_id,
            identity_data,
            provider,
            provider_id,
            last_sign_in_at,
            created_at,
            updated_at
        ) VALUES (
            gen_random_uuid(),
            v_user_id,
            jsonb_build_object('sub', v_user_id::text, 'email', v_email),
            'email',
            v_email,
            now(),
            now(),
            now()
        );

        RAISE NOTICE 'Created new user % with ID %', v_email, v_user_id;
    ELSE
        -- Update existing user password and metadata
        UPDATE auth.users
        SET 
            encrypted_password = v_encrypted_pw,
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_user_meta_data = jsonb_build_object(
                'username', v_username,
                'role', v_role,
                'full_name', 'Aimal'
            ),
            updated_at = now()
        WHERE id = v_user_id;

        RAISE NOTICE 'Updated existing user % password and role', v_email;
    END IF;

    -- 3. Insert or update record in public.profiles table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
        INSERT INTO public.profiles (id, username, email, full_name, role)
        VALUES (v_user_id, v_username, v_email, 'Aimal', v_role)
        ON CONFLICT (id) DO UPDATE
        SET 
            username = EXCLUDED.username,
            email = EXCLUDED.email,
            role = EXCLUDED.role,
            updated_at = now();
            
        RAISE NOTICE 'Updated public.profiles for % with role %', v_email, v_role;
    END IF;

END $$;
