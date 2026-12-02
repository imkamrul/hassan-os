// ============================================================================
// Supabase Edge Function: ingest-website-lead
// Integrates https://hassanconstruction.in with Hassan OS (app.hassanconstruction.in)
// ============================================================================

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";
import { z } from "https://esm.sh/zod@3.23.8";

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 8;
const ipHistory = new Map<string, number[]>();

const ALLOWED_ORIGINS = [
  "https://hassanconstruction.in",
  "https://www.hassanconstruction.in",
  "https://app.hassanconstruction.in",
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
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipHistory.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    ipHistory.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipHistory.set(ip, timestamps);
  return false;
}

const CANONICAL_SERVICES = [
  "Turnkey Construction",
  "Building Construction",
  "House Planning",
  "Structural Design",
  "Estimation",
  "Interior Design",
  "Renovation",
  "Consultancy",
  "Buy/Sell/Rent Property",
] as const;

function mapServiceCategory(raw?: string | null): (typeof CANONICAL_SERVICES)[number] {
  const s = (raw || "").toLowerCase();
  if (s.includes("turnkey")) return "Turnkey Construction";
  if (s.includes("plan") || s.includes("draw") || s.includes("architect")) return "House Planning";
  if (s.includes("structur") || s.includes("seismic")) return "Structural Design";
  if (s.includes("estimat") || s.includes("boq") || s.includes("calculat")) return "Estimation";
  if (s.includes("interior")) return "Interior Design";
  if (s.includes("renovat") || s.includes("remodel")) return "Renovation";
  if (s.includes("consult")) return "Consultancy";
  if (s.includes("plot") || s.includes("property") || s.includes("buy") || s.includes("rent") || s.includes("sell")) {
    return "Buy/Sell/Rent Property";
  }
  if (s.includes("building") || s.includes("construct") || s.includes("civil")) {
    return "Building Construction";
  }
  return "Turnkey Construction";
}

const PayloadSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-]/g, ""))
    .refine((v) => /^(?:\+91|91|0)?[6-9]\d{9}$/.test(v), "Invalid 10-digit Indian phone number"),
  email: z.string().trim().email().optional().or(z.literal("")),
  district: z.string().trim().max(80).optional().nullable(),
  locality: z.string().trim().max(120).optional().nullable(),
  source_page: z.string().trim().max(120).optional().default("/contact"),
  service_category: z.string().trim().max(120).optional().default("Turnkey Construction"),
  plot_area: z.union([z.number(), z.string()]).optional().nullable(),
  builtup_area: z.union([z.number(), z.string()]).optional().nullable(),
  floors: z.union([z.number(), z.string()]).optional().nullable(),
  selected_package: z.string().trim().max(120).optional().nullable(),
  estimated_budget_inr: z.union([z.number(), z.string()]).optional().nullable(),
  referral_code: z.string().trim().max(40).optional().nullable(),
  message: z.string().trim().max(2000).optional().nullable(),
  honeypot: z.string().max(200).optional().nullable(),
});

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
  }

  const clientIp =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return jsonResponse({ error: "Too many requests. Please try again in a few minutes." }, 429, corsHeaders);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400, corsHeaders);
  }

  const parsed = PayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message || "Invalid submission fields" },
      400,
      corsHeaders,
    );
  }

  const data = parsed.data;

  // Honeypot silent bot trap
  if (data.honeypot && data.honeypot.trim().length > 0) {
    return jsonResponse({ ok: true, reference: "HC-OK" }, 200, corsHeaders);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const crmOwnerUserId = Deno.env.get("CRM_OWNER_USER_ID") || null;

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration missing" }, 500, corsHeaders);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Resolve referral attribution if referral_code matches an approved agent
  let referredByAgentId: string | null = null;
  let cleanRefCode: string | null = null;

  if (data.referral_code) {
    cleanRefCode = data.referral_code.trim().toUpperCase();
    const { data: agent } = await admin
      .from("agent_profiles")
      .select("id")
      .eq("agent_code", cleanRefCode)
      .eq("approval_status", "approved")
      .maybeSingle();

    if (agent?.id) {
      referredByAgentId = agent.id;
    }
  }

  const canonicalService = mapServiceCategory(data.service_category);
  const addressParts = [data.locality, data.district].filter(Boolean);
  const areaDetails = [
    data.plot_area ? `Plot: ${data.plot_area} sq.ft.` : null,
    data.builtup_area ? `Built-up: ${data.builtup_area} sq.ft.` : null,
    data.floors ? `Floors: ${data.floors}` : null,
    data.selected_package ? `Package: ${data.selected_package}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const budgetNumeric =
    data.estimated_budget_inr !== null && data.estimated_budget_inr !== undefined && data.estimated_budget_inr !== ""
      ? Number(String(data.estimated_budget_inr).replace(/[^\d.]/g, "")) || null
      : null;

  const combinedNotes = [
    `Source Page: ${data.source_page}`,
    areaDetails || null,
    data.message || null,
  ]
    .filter(Boolean)
    .join("\n");

  const referenceCode = `HC-WEB-${Math.floor(100000 + Math.random() * 900000)}`;

  const { data: insertedLead, error: insertError } = await admin
    .from("leads")
    .insert({
      user_id: crmOwnerUserId,
      name: data.full_name,
      phone: data.phone,
      email: data.email || null,
      address: addressParts.join(", ") || null,
      district: data.district || null,
      locality: data.locality || null,
      service_required: canonicalService,
      services_required: [canonicalService],
      service_or_trade: canonicalService,
      lead_source: "Website",
      lead_type: canonicalService === "Buy/Sell/Rent Property" ? "buy_property" : "construction_project",
      area_details: areaDetails || null,
      budget_max: budgetNumeric,
      notes: combinedNotes,
      status: "New Enquiry",
      referred_by_agent_id: referredByAgentId,
      referral_code_used: cleanRefCode,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("[ingest-website-lead] Lead insert error:", insertError);
    return jsonResponse({ error: "Unable to register enquiry right now." }, 500, corsHeaders);
  }

  // Best-effort internal notification in Hassan OS
  if (crmOwnerUserId) {
    try {
      await admin.from("notifications").insert({
        user_id: crmOwnerUserId,
        title: `New Website Lead: ${data.full_name}`,
        message: `${canonicalService} enquiry from ${data.source_page}${cleanRefCode ? ` (Ref: ${cleanRefCode})` : ""}`,
        type: "lead",
        reference_id: insertedLead?.id ?? null,
      });
    } catch {
      // ignore if notifications table schema differs
    }
  }

  return jsonResponse(
    {
      ok: true,
      reference: referenceCode,
      lead_id: insertedLead?.id ?? null,
      service_category: canonicalService,
      referred_by_agent_id: referredByAgentId,
    },
    201,
    corsHeaders,
  );
});
