// ============================================================================
// Supabase Edge Function: whatsapp-send-approved
// Requires authenticated internal staff JWT + human-approved message log row.
// ============================================================================

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authErr } = await callerClient.auth.getUser();
    if (authErr || !authData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const { messageLogId } = await req.json();
    if (!messageLogId) {
      return new Response(JSON.stringify({ error: "messageLogId is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: logRow, error: logErr } = await admin
      .from("whatsapp_message_logs")
      .select("*")
      .eq("id", messageLogId)
      .single();

    if (logErr || !logRow) {
      return new Response(JSON.stringify({ error: "Message log not found" }), {
        status: 404,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    if (!logRow.approved_by) {
      return new Response(
        JSON.stringify({ error: "Human approval required before dispatching WhatsApp message." }),
        { status: 403, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    const waPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
    const waToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN");

    if (!waPhoneId || !waToken) {
      return new Response(
        JSON.stringify({
          success: true,
          mode: "dry_run",
          message:
            "Approved & queued. Configure WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN secrets for Meta Cloud API live delivery.",
        }),
        { status: 200, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    const cleanDigits = String(logRow.recipient_phone).replace(/\D/g, "");
    const toE164 = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

    const metaRes = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${waToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toE164,
        type: "text",
        text: { body: logRow.message_body },
      }),
    });

    const metaJson = await metaRes.json();
    if (!metaRes.ok) {
      await admin
        .from("whatsapp_message_logs")
        .update({ status: "failed" })
        .eq("id", messageLogId);
      return new Response(
        JSON.stringify({ error: metaJson?.error?.message || "WhatsApp Cloud API error" }),
        { status: 502, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    await admin
      .from("whatsapp_message_logs")
      .update({
        status: "dispatched",
        provider_message_id: metaJson?.messages?.[0]?.id || null,
      })
      .eq("id", messageLogId);

    return new Response(
      JSON.stringify({
        success: true,
        mode: "live",
        message: "Dispatched via Meta WhatsApp Business Cloud API.",
      }),
      { status: 200, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Dispatch failed" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  }
});
