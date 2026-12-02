// ============================================================================
// Supabase Edge Function: whatsapp-webhook
// WhatsApp Business Cloud API Inbound Webhook Readiness for Hassan Construction
// ============================================================================

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

function getAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function verifyMetaSignature(rawBody: string, sigHeader: string | null): Promise<boolean> {
  const secret = Deno.env.get("WHATSAPP_APP_SECRET");
  if (!secret) return true; // Allows sandbox testing until WHATSAPP_APP_SECRET is provisioned
  if (!sigHeader || !sigHeader.startsWith("sha256=")) return false;

  const expectedHex = sigHeader.slice(7).toLowerCase();
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const actualHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return actualHex === expectedHex;
}

serve(async (req) => {
  const url = new URL(req.url);

  // Meta Webhook Verification Challenge (GET)
  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const verifyToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN") || "hassan_os_verify";

    if (mode === "subscribe" && token === verifyToken && challenge) {
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  try {
    const rawBody = await req.text();
    const isValidSig = await verifyMetaSignature(rawBody, req.headers.get("X-Hub-Signature-256"));
    if (!isValidSig) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const messages = payload?.entry?.[0]?.changes?.[0]?.value?.messages || [];
    const contacts = payload?.entry?.[0]?.changes?.[0]?.value?.contacts || [];

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ status: "ignored_non_message_event" }), { status: 200 });
    }

    const admin = getAdminClient();
    const contactName = contacts?.[0]?.profile?.name || "WhatsApp Contact";

    for (const msg of messages) {
      const fromPhone = String(msg.from || "");
      const bodyText = String(msg.text?.body || "[Non-text WhatsApp message]");
      const waId = String(msg.id || "");

      if (!fromPhone) continue;

      await admin.from("whatsapp_message_logs").insert({
        direction: "inbound_webhook",
        recipient_phone: fromPhone,
        recipient_name: contactName,
        message_body: bodyText.slice(0, 1000),
        status: "received",
        provider_message_id: waId || null,
      });

      await admin.from("notifications").insert({
        target_roles: ["super_admin", "operations_manager", "sales_executive"],
        event_type: "NEW_LEAD",
        severity: "info",
        title: "Inbound WhatsApp Message",
        message: `${contactName} (${fromPhone}): ${bodyText.slice(0, 140)}`,
        link_path: "/marketing",
        entity_key: `wa_in:${waId || Date.now()}`,
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Webhook processing error" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
});
