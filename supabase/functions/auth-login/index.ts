// ==============================================================================
// SUPABASE EDGE FUNCTION: auth-login
// Validates username/email and password, checks role, and returns access token
// ==============================================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req: Request) => {
  // Handle CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed. Only POST is accepted." }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { username, email, password } = body;

    const identifier = (username || email || "").trim();
    if (!identifier || !password) {
      return new Response(
        JSON.stringify({ error: "Username (or email) and password are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase Client with Environment variables
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || supabaseAnonKey;

    if (!supabaseUrl || !supabaseAnonKey) {
      return new Response(
        JSON.stringify({ error: "Supabase server environment variables not configured." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Service client to query profiles table by username if needed
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const authClient = createClient(supabaseUrl, supabaseAnonKey);

    let resolvedEmail = identifier;

    // If identifier is not an email (no '@'), look up email from public.profiles table
    if (!identifier.includes("@")) {
      const normalizedUsername = identifier.toLowerCase();
      const { data: profile } = await adminClient
        .from("profiles")
        .select("email, username, role")
        .eq("username", normalizedUsername)
        .maybeSingle();

      if (profile && profile.email) {
        resolvedEmail = profile.email;
      } else {
        // In case username isn't found in profiles, append default domain or attempt direct
        resolvedEmail = `${normalizedUsername}@motorlandmotors.co.uk`;
      }
    }

    // Authenticate user via Supabase Auth
    const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
      email: resolvedEmail,
      password: password,
    });

    if (authError || !authData.session) {
      return new Response(
        JSON.stringify({
          error: authError?.message || "Invalid credentials. Please check your username and password.",
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { session, user } = authData;

    // Fetch user profile & RBAC role
    const { data: userProfile } = await adminClient
      .from("profiles")
      .select("username, role, full_name")
      .eq("id", user.id)
      .maybeSingle();

    const userRole = userProfile?.role || user.user_metadata?.role || "staff";
    const userUsername = userProfile?.username || user.user_metadata?.username || resolvedEmail.split("@")[0];

    // Return access token, refresh token, expiry, and user RBAC details
    return new Response(
      JSON.stringify({
        success: true,
        message: "Authentication successful",
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        token_type: "bearer",
        user: {
          id: user.id,
          email: user.email,
          username: userUsername,
          role: userRole,
          full_name: userProfile?.full_name || "",
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error during authentication." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
