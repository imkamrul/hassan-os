// ============================================================================
// Supabase Edge Function: submit-website-enquiry (Hardened Phase 1 Edition)
// Project: Hassan OS / Hassan Construction CRM (Reference: cjvatkesdyvhkefhscpi)
// Target Client: https://hassanconstruction.in
// ============================================================================
// Security Model:
// 1. Strict CORS origin allowlist (production domains + optional dev origins).
// 2. Server-side SUPABASE_SERVICE_ROLE_KEY only (never exposed to browser).
// 3. Assigns lead to server-side secret CRM_OWNER_USER_ID.
// 4. 3-Layer Bot/Spam defense:
//    - Honeypot field (`website_hp_check`)
//    - Optional Cloudflare Turnstile verification (`TURNSTILE_SECRET_KEY`)
//    - Persistent DB-backed IP sliding rate limit (`public.enquiry_rate_limits`)
//      with in-memory fallback.
// 5. Strict Zod schema validation & input sanitization.
// 6. Auto-classification into canonical Hassan OS service categories.
// 7. Idempotency via `X-Idempotency-Key` + audit log trail.
// ============================================================================

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";
import { z } from "https://esm.sh/zod@3.23.8";

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15-minute window
const MAX_REQUESTS_PER_WINDOW = 5;
const fallbackIpHistory = new Map<string, number[]>();

const ALLOWED_ORIGINS = [
  "https://hassanconstruction.in",
  "https://www.hassanconstruction.in",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
  const extraOrigins = (Deno.env.get("ALLOWED_CORS_ORIGINS") || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const allowlist = [...ALLOWED_ORIGINS, ...extraOrigins];

  const origin =
    requestOrigin && allowlist.includes(requestOrigin)
      ? requestOrigin
      : "https://hassanconstruction.in";

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Idempotency-Key, Authorization, apikey",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateEnquiryReference(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `HC-ENQ-${year}${month}-${randomSuffix}`;
}

export type HassanServiceCategory =
  | "Building Construction"
  | "Turnkey"
  | "House Planning"
  | "Structural Design"
  | "Estimation"
  | "Interior"
  | "Renovation"
  | "Consultancy";

const EXACT_SERVICE_MAPPINGS: Record<
  string,
  { crmService: string; category: HassanServiceCategory }
> = {
  "Residential Construction": {
    crmService: "Turnkey Construction",
    category: "Building Construction",
  },
  "Commercial Construction": {
    crmService: "Turnkey Construction",
    category: "Building Construction",
  },
  "Religious & Community Projects": {
    crmService: "RCC Construction",
    category: "Building Construction",
  },
  "Turnkey Construction": {
    crmService: "Turnkey Construction",
    category: "Turnkey",
  },
  "Architectural Planning & Drawings": {
    crmService: "House Planning & Design",
    category: "House Planning",
  },
  "Structural Design & Engineering": {
    crmService: "Structural Design",
    category: "Structural Design",
  },
  "Construction Estimation & BOQ": {
    crmService: "BOQ & Estimation",
    category: "Estimation",
  },
  "Interior Design & Execution": {
    crmService: "Interior Design",
    category: "Interior",
  },
  "Renovation & Modernization": {
    crmService: "Renovation",
    category: "Renovation",
  },
  "Project Supervision": {
    crmService: "Site Supervision",
    category: "Consultancy",
  },
};

function classifyService(rawService: string, message?: string | null): {
  crmService: string;
  category: HassanServiceCategory;
} {
  if (EXACT_SERVICE_MAPPINGS[rawService]) {
    return EXACT_SERVICE_MAPPINGS[rawService];
  }

  const text = `${rawService} ${message || ""}`.toLowerCase();
  if (text.includes("turnkey")) {
    return { crmService: "Turnkey Construction", category: "Turnkey" };
  }
  if (text.includes("plan") || text.includes("2d") || text.includes("3d") || text.includes("architect") || text.includes("drawing")) {
    return { crmService: "House Planning & Design", category: "House Planning" };
  }
  if (text.includes("structur") || text.includes("rcc") || text.includes("column") || text.includes("beam")) {
    return { crmService: "Structural Design", category: "Structural Design" };
  }
  if (text.includes("boq") || text.includes("estimat") || text.includes("cost") || text.includes("quote")) {
    return { crmService: "BOQ & Estimation", category: "Estimation" };
  }
  if (text.includes("interior") || text.includes("kitchen") || text.includes("ceiling")) {
    return { crmService: "Interior Design", category: "Interior" };
  }
  if (text.includes("renovat") || text.includes("remodel") || text.includes("repair")) {
    return { crmService: "Renovation", category: "Renovation" };
  }
  if (text.includes("supervis") || text.includes("consult") || text.includes("permission")) {
    return { crmService: "Site Supervision", category: "Consultancy" };
  }
  return { crmService: "Turnkey Construction", category: "Building Construction" };
}

const EnquirySchema = z.object({
  name: z
    .string({ required_error: "Full Name is required." })
    .transform((s) => s.trim().slice(0, 100))
    .refine((s) => s.length >= 2, "Full Name is required (minimum 2 characters)."),
  phone: z
    .string({ required_error: "Phone number is required." })
    .transform((s) => s.replace(/[^0-9+]/g, "").slice(0, 20))
    .refine(
      (s) => s.replace(/\D/g, "").length >= 10,
      "A valid contact phone number with at least 10 digits is required."
    ),
  email: z
    .string()
    .nullable()
    .optional()
    .transform((s) => {
      const cleaned = s ? s.trim().toLowerCase().slice(0, 120) : null;
      return cleaned || null;
    })
    .refine(
      (s) => !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
      "Please provide a valid email address."
    ),
  location: z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim().slice(0, 200) : "")),
  service: z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim().slice(0, 100) : "Turnkey Construction")),
  area: z
    .union([z.string(), z.number()])
    .nullable()
    .optional()
    .transform((v) => (v !== null && v !== undefined ? String(v).trim().slice(0, 30) || null : null)),
  budget: z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim().slice(0, 100) || null : null)),
  startDate: z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim().slice(0, 100) || null : null)),
  message: z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim().slice(0, 1500) || null : null)),
  website_hp_check: z.string().nullable().optional(),
  turnstileToken: z.string().nullable().optional(),
});

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed. Use POST." }, 405, corsHeaders);
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return jsonResponse({ success: false, error: "Invalid JSON request payload." }, 400, corsHeaders);
    }

    // 1. Silent Honeypot Bot Interception
    if (
      rawBody &&
      typeof rawBody === "object" &&
      "website_hp_check" in rawBody &&
      typeof (rawBody as { website_hp_check?: unknown }).website_hp_check === "string" &&
      ((rawBody as { website_hp_check: string }).website_hp_check.trim().length > 0)
    ) {
      return jsonResponse(
        {
          success: true,
          reference: generateEnquiryReference(),
          message: "Thank you for your enquiry. Er. Kamrul Hassan will contact you shortly.",
        },
        200,
        corsHeaders
      );
    }

    // 2. Zod Validation & Sanitization
    const parsed = EnquirySchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid enquiry inputs.";
      return jsonResponse({ success: false, error: firstIssue }, 422, corsHeaders);
    }

    const { name, phone, email, location, service: rawService, area, budget, startDate, message, turnstileToken } =
      parsed.data;

    // 3. Optional Cloudflare Turnstile Verification (active when TURNSTILE_SECRET_KEY is configured)
    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
    if (turnstileSecret) {
      if (!turnstileToken) {
        return jsonResponse(
          { success: false, error: "Verification challenge missing. Please refresh and try again." },
          400,
          corsHeaders
        );
      }
      const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: turnstileToken,
          remoteip: clientIp,
        }),
      });
      const verifyJson = (await verifyRes.json()) as { success?: boolean };
      if (!verifyJson.success) {
        return jsonResponse(
          { success: false, error: "Security verification failed. Please retry." },
          403,
          corsHeaders
        );
      }
    }

    // 4. Server Environment Secrets
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const crmOwnerUserId = Deno.env.get("CRM_OWNER_USER_ID");

    if (!supabaseUrl || !supabaseServiceKey || !crmOwnerUserId) {
      console.error("[submit-website-enquiry] Missing server configuration secrets.");
      return jsonResponse(
        { success: false, error: "Server configuration error. Please contact the administrator." },
        500,
        corsHeaders
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 5. Persistent Rate Limiting (DB-backed with in-memory fallback)
    const ipHash = await hashIp(clientIp);
    const rateBlocked = await checkAndRecordRateLimit(supabaseAdmin, ipHash);
    if (rateBlocked) {
      return jsonResponse(
        {
          success: false,
          error: "Too many enquiries submitted from this network. Please wait before trying again.",
        },
        429,
        corsHeaders
      );
    }

    // 6. Idempotency Deduplication
    const idempotencyKey = req.headers.get("X-Idempotency-Key")?.trim().slice(0, 100) || null;
    if (idempotencyKey) {
      const { data: existingLead } = await supabaseAdmin
        .from("leads")
        .select("id, enquiry_reference")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();

      if (existingLead) {
        return jsonResponse(
          {
            success: true,
            reference: existingLead.enquiry_reference || "HC-ENQ-EXISTING",
            message: "Enquiry already received. Our team will contact you shortly.",
            is_duplicate: true,
          },
          200,
          corsHeaders
        );
      }
    }

    // 7. Auto-classify Service & Check Existing Phone Context
    const { crmService, category } = classifyService(rawService, message);
    const normPhone10 = phone.replace(/\D/g, "").slice(-10);

    const { data: matchingCustomer } = await supabaseAdmin
      .from("customers")
      .select("id, name")
      .ilike("phone", `%${normPhone10}`)
      .limit(1)
      .maybeSingle();

    const enquiryReference = generateEnquiryReference();

    const noteLines: string[] = [];
    noteLines.push(`[Website Consultation Enquiry — Ref: ${enquiryReference}]`);
    noteLines.push(`• Service Category: ${category}`);
    if (rawService) noteLines.push(`• Requested Option: ${rawService}`);
    if (location) noteLines.push(`• Project Location: ${location}`);
    if (area) noteLines.push(`• Approx Built-up Area: ${area} sq. ft.`);
    if (budget) noteLines.push(`• Budget Indication: ${budget}`);
    if (startDate) noteLines.push(`• Preferred Start: ${startDate}`);
    if (matchingCustomer) {
      noteLines.push(`• Returning Client Match: ${matchingCustomer.name} (${matchingCustomer.id.slice(0, 8)})`);
    }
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
      service_required: crmService,
      services_required: [crmService],
      service_other: rawService !== crmService ? rawService : null,
      notes: noteLines.join("\n"),
      expected_start_date: null,
      enquiry_reference: enquiryReference,
      idempotency_key: idempotencyKey,
      website_metadata: {
        submitted_at: new Date().toISOString(),
        client_ip_hash: ipHash,
        user_agent: req.headers.get("user-agent")?.slice(0, 200) || "Unknown",
        classified_category: category,
        website_service_selection: rawService,
        approx_area_sqft: area,
        budget_indication: budget,
        preferred_start: startDate,
        existing_customer_id: matchingCustomer?.id || null,
      },
    };

    const { data: insertedLead, error: insertError } = await supabaseAdmin
      .from("leads")
      .insert([leadPayload])
      .select("id, enquiry_reference, created_at")
      .single();

    if (insertError) {
      console.error("[submit-website-enquiry] Supabase insert error:", insertError.message);
      return jsonResponse(
        {
          success: false,
          error: "Unable to record enquiry at this moment. Please contact us via WhatsApp or phone.",
        },
        500,
        corsHeaders
      );
    }

    // 8. Record Audit Log (best-effort, non-blocking)
    await supabaseAdmin
      .from("audit_logs")
      .insert([
        {
          actor_id: crmOwnerUserId,
          action: "WEBSITE_ENQUIRY_RECEIVED",
          entity_type: "leads",
          entity_id: insertedLead.id,
          summary: `Inbound website lead ${enquiryReference} (${category})`,
        },
      ])
      .then(() => undefined, () => undefined);

    return jsonResponse(
      {
        success: true,
        reference: enquiryReference,
        lead_id: insertedLead.id,
        classified_category: category,
        message:
          "Your enquiry has been successfully registered with Hassan Construction. Er. Kamrul Hassan will review your requirements and reach out promptly.",
      },
      201,
      corsHeaders
    );
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Internal Server Error";
    console.error("[submit-website-enquiry] Unhandled exception:", errorMsg);
    return jsonResponse(
      { success: false, error: "An unexpected error occurred while processing your request." },
      500,
      corsHeaders
    );
  }
});

async function checkAndRecordRateLimit(
  supabaseAdmin: ReturnType<typeof createClient>,
  ipHash: string
): Promise<boolean> {
  const nowMs = Date.now();
  const windowCutoffIso = new Date(nowMs - RATE_LIMIT_WINDOW_MS).toISOString();

  const { data: existing, error: selectErr } = await supabaseAdmin
    .from("enquiry_rate_limits")
    .select("ip_hash, window_start, hit_count")
    .eq("ip_hash", ipHash)
    .maybeSingle();

  // Fallback to in-memory limiter if Migration 016 table doesn't exist yet
  if (selectErr) {
    const timestamps = (fallbackIpHistory.get(ipHash) || []).filter(
      (t) => nowMs - t < RATE_LIMIT_WINDOW_MS
    );
    if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) return true;
    timestamps.push(nowMs);
    fallbackIpHistory.set(ipHash, timestamps);
    return false;
  }

  if (!existing || existing.window_start < windowCutoffIso) {
    await supabaseAdmin.from("enquiry_rate_limits").upsert({
      ip_hash: ipHash,
      window_start: new Date(nowMs).toISOString(),
      hit_count: 1,
    });
    return false;
  }

  if (existing.hit_count >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }

  await supabaseAdmin
    .from("enquiry_rate_limits")
    .update({ hit_count: existing.hit_count + 1 })
    .eq("ip_hash", ipHash);
  return false;
}

async function hashIp(ip: string): Promise<string> {
  if (ip === "unknown-ip") return ip;
  const msgUint8 = new TextEncoder().encode(ip + "hassan-salt-2026");
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
