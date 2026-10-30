// ============================================================================
// Supabase Edge Function: submit-website-enquiry
// Project: Hassan Construction CRM (Reference: cjvatkesdyvhkefhscpi)
// Target Client: Hassan Construction Website (https://hassanconstruction.in)
// ============================================================================
// Security Model:
// 1. Invoked publicly by website visitors (CORS restricted to authorized origins).
// 2. Uses SUPABASE_SERVICE_ROLE_KEY server-side only to bypass RLS safely.
// 3. Assigns lead to server-side secret CRM_OWNER_USER_ID (never client-controlled).
// 4. Rate-limiting via sliding IP window and honeypot spam protection.
// 5. Enforces Idempotency to prevent duplicate leads on network retries.
// 6. Sanitizes, validates, and truncates input lengths.
// 7. Returns safe, generic responses with tracking reference (HC-ENQ-YYYYMM-XXXX).
// ============================================================================

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

// In-memory rate limiting map for Edge Function instance: IP -> timestamp array
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS_PER_WINDOW = 5; // Max 5 submissions per minute per IP
const ipRequestHistory = new Map<string, number[]>();

// Allowed origins for Cross-Origin Resource Sharing (CORS)
const ALLOWED_ORIGINS = [
  "https://hassanconstruction.in",
  "https://www.hassanconstruction.in",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
  let origin = "https://hassanconstruction.in";
  if (requestOrigin && ALLOWED_ORIGINS.includes(requestOrigin)) {
    origin = requestOrigin;
  }

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Idempotency-Key, Authorization, apikey",
    "Access-Control-Max-Age": "86400",
  };
}

// Generate human-friendly enquiry reference: HC-ENQ-YYYYMM-XXXX
function generateEnquiryReference(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `HC-ENQ-${year}${month}-${randomSuffix}`;
}

// Map website service dropdown options to CRM standardized services
const SERVICE_MAPPINGS: Record<string, string> = {
  "Residential Construction": "Turnkey Construction",
  "Architectural Planning & Drawings": "House Planning & Design",
  "Structural Design & Engineering": "Structural Design",
  "Construction Estimation & BOQ": "BOQ & Estimation",
  "Project Supervision": "Site Supervision",
  "Commercial Construction": "Turnkey Construction",
  "Interior Design & Execution": "Interior Design",
  "Religious & Community Projects": "RCC Construction",
  "Renovation & Modernization": "Renovation",
};

interface RequestPayload {
  name: string;
  phone: string;
  email?: string | null;
  location: string;
  service?: string;
  area?: number | string | null;
  budget?: string | null;
  startDate?: string | null;
  message?: string | null;
  // Honeypot trap: bots fill this hidden field; humans don't
  website_hp_check?: string | null;
}

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight request
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  // Enforce HTTP POST
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Method not allowed. Use POST.",
      }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  // 1. IP Rate Limiting
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
  const now = Date.now();
  const timestamps = (ipRequestHistory.get(clientIp) || []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );

  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Too many enquiries submitted from this network. Please wait a minute before trying again.",
      }),
      {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
  timestamps.push(now);
  ipRequestHistory.set(clientIp, timestamps);

  try {
    // 2. Parse & Verify JSON Body
    let body: RequestPayload;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid JSON request payload.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 3. Honeypot check: If the hidden honeypot field has any value, silently accept to fool spam bot
    if (body.website_hp_check && body.website_hp_check.trim().length > 0) {
      return new Response(
        JSON.stringify({
          success: true,
          reference: generateEnquiryReference(),
          message: "Thank you for your enquiry. Er. Kamrul Hassan will contact you shortly.",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 4. Input Sanitization & Truncation
    const name = String(body.name || "").trim().slice(0, 100);
    const phone = String(body.phone || "").replace(/[^0-9+]/g, "").slice(0, 20);
    const email = body.email ? String(body.email).trim().toLowerCase().slice(0, 120) : null;
    const location = String(body.location || "").trim().slice(0, 200);
    const rawService = String(body.service || "Turnkey Construction").trim().slice(0, 100);
    const area = body.area ? String(body.area).trim().slice(0, 30) : null;
    const budgetRaw = body.budget ? String(body.budget).trim().slice(0, 100) : null;
    const startDate = body.startDate ? String(body.startDate).trim().slice(0, 100) : null;
    const message = body.message ? String(body.message).trim().slice(0, 1500) : null;

    // 5. Validation Rules
    if (!name || name.length < 2) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Full Name is required (minimum 2 characters).",
        }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const digitCount = phone.replace(/\D/g, "").length;
    if (!phone || digitCount < 10) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "A valid contact phone number with at least 10 digits is required.",
        }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Please provide a valid email address.",
        }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 6. Map Standardized Services
    const mappedService = SERVICE_MAPPINGS[rawService] || "Turnkey Construction";
    const servicesRequired = [mappedService];

    // 7. Extract Environment Secrets
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const crmOwnerUserId = Deno.env.get("CRM_OWNER_USER_ID");

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("[submit-website-enquiry] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret.");
      return new Response(
        JSON.stringify({
          success: false,
          error: "Server configuration error. Please contact the technical administrator.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!crmOwnerUserId) {
      console.error("[submit-website-enquiry] Missing CRM_OWNER_USER_ID secret in Supabase Edge Function environment.");
      return new Response(
        JSON.stringify({
          success: false,
          error: "CRM owner assignment not configured. Please set CRM_OWNER_USER_ID in Edge Function secrets.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Initialize Supabase admin client using Service Role (never exposed to client)
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // 8. Idempotency Check (prevent double-clicks or repeated network retries)
    const idempotencyKey = req.headers.get("X-Idempotency-Key")?.trim() || null;
    if (idempotencyKey) {
      const { data: existingLead } = await supabaseAdmin
        .from("leads")
        .select("id, enquiry_reference")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();

      if (existingLead) {
        return new Response(
          JSON.stringify({
            success: true,
            reference: existingLead.enquiry_reference || "HC-ENQ-EXISTING",
            message: "Enquiry already received. Our team will contact you shortly.",
            is_duplicate: true,
          }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    // 9. Prepare CRM Lead Record
    const enquiryReference = generateEnquiryReference();

    // Compile comprehensive notes combining user notes and website submission context
    const noteLines: string[] = [];
    noteLines.push(`[Website Consultation Enquiry — Ref: ${enquiryReference}]`);
    if (rawService) noteLines.push(`• Requested Service: ${rawService}`);
    if (location) noteLines.push(`• Project Location: ${location}`);
    if (area) noteLines.push(`• Approx Built-up Area: ${area} sq. ft.`);
    if (budgetRaw) noteLines.push(`• Budget Indication: ${budgetRaw}`);
    if (startDate) noteLines.push(`• Preferred Start: ${startDate}`);
    if (message) {
      noteLines.push(`\nCustomer Message/Notes:`);
      noteLines.push(message);
    }

    const leadPayload: Record<string, unknown> = {
      user_id: crmOwnerUserId,
      name,
      phone,
      email,
      address: location || "Assam",
      lead_source: "Website",
      status: "New Enquiry",
      service_required: mappedService,
      services_required: servicesRequired,
      service_other: rawService !== mappedService ? rawService : null,
      notes: noteLines.join("\n"),
      expected_start_date: null,
      enquiry_reference: enquiryReference,
      idempotency_key: idempotencyKey,
      website_metadata: {
        submitted_at: new Date().toISOString(),
        client_ip_hash: await hashIp(clientIp),
        user_agent: req.headers.get("user-agent")?.slice(0, 200) || "Unknown",
        website_service_selection: rawService,
        approx_area_sqft: area,
        budget_indication: budgetRaw,
        preferred_start: startDate,
      },
    };

    // 10. Insert Lead into Supabase Database
    const { data: insertedLead, error: insertError } = await supabaseAdmin
      .from("leads")
      .insert([leadPayload])
      .select("id, enquiry_reference, created_at")
      .single();

    if (insertError) {
      // Handle fallback if optional migration columns (enquiry_reference / website_metadata) are not yet applied
      if (insertError.code === "42703") {
        console.warn("[submit-website-enquiry] Optional migration columns not present; falling back to core leads schema.");
        delete leadPayload.enquiry_reference;
        delete leadPayload.idempotency_key;
        delete leadPayload.website_metadata;

        const { error: retryError } = await supabaseAdmin.from("leads").insert([leadPayload]);
        if (retryError) {
          console.error("[submit-website-enquiry] Core insert failed:", retryError);
          return new Response(
            JSON.stringify({
              success: false,
              error: "Unable to process enquiry at this moment. Please try contacting via WhatsApp.",
            }),
            {
              status: 500,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
      } else {
        console.error("[submit-website-enquiry] Supabase insert error:", insertError.message);
        return new Response(
          JSON.stringify({
            success: false,
            error: "Unable to record enquiry. Please contact us directly via WhatsApp or phone.",
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    // 11. Return Generic Safe Success Response
    return new Response(
      JSON.stringify({
        success: true,
        reference: enquiryReference,
        lead_id: insertedLead?.id || null,
        message: "Your enquiry has been successfully registered with Hassan Construction. Er. Kamrul Hassan will review your requirements and reach out promptly.",
      }),
      {
        status: 201,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Internal Server Error";
    console.error("[submit-website-enquiry] Unhandled exception:", errorMsg);

    return new Response(
      JSON.stringify({
        success: false,
        error: "An unexpected error occurred while processing your request.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

// SHA-256 IP hasher for privacy-compliant logging
async function hashIp(ip: string): Promise<string> {
  if (ip === "unknown-ip") return ip;
  const msgUint8 = new TextEncoder().encode(ip + "hassan-salt-2026");
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
