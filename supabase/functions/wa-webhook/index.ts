// Meta calls this address. It (1) confirms the address when you connect it, (2) stops all messages to anyone
// who replies STOP, and (3) records delivered / read / failed for messages we sent.
// Secrets: WA_VERIFY_TOKEN (any long word you choose, typed again in Meta) and WA_APP_SECRET (Meta app → Settings → Basic).
import { adminClient, env, hmacHex, safeEqual } from "../_shared/common.ts";

const STOP_WORDS = ["STOP", "UNSUBSCRIBE", "STOP ALL", "ఆపు", "ఆపండి", "వద్దు"];

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const ok = url.searchParams.get("hub.mode") === "subscribe" && env("WA_VERIFY_TOKEN") !== "" &&
      safeEqual(url.searchParams.get("hub.verify_token") ?? "", env("WA_VERIFY_TOKEN"));
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 }) : new Response("forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("method", { status: 405 });

  const raw = await req.text();
  const secret = env("WA_APP_SECRET");
  const given = (req.headers.get("x-hub-signature-256") ?? "").replace(/^sha256=/, "");
  if (!secret || !safeEqual(given, await hmacHex(secret, raw))) return new Response("bad signature", { status: 401 });

  let body: any = {};
  try { body = JSON.parse(raw); } catch (_) { return new Response("ok"); }
  const db = adminClient();
  for (const entry of body.entry ?? []) {
    for (const ch of entry.changes ?? []) {
      const v = ch.value ?? {};
      for (const m of v.messages ?? []) {
        const text = String(m?.text?.body ?? m?.button?.text ?? "").trim().toUpperCase();
        if (m.from && STOP_WORDS.includes(text)) {
          await db.from("whatsapp_optins").update({ order_updates: false, new_books: false, opted_out_at: new Date().toISOString(), updated_at: new Date().toISOString() })
            .eq("phone", String(m.from));
        }
      }
      for (const s of v.statuses ?? []) {
        if (s.id && ["delivered", "read", "failed"].includes(s.status)) {
          await db.from("whatsapp_log").update({ status: s.status, error: s.status === "failed" ? JSON.stringify(s.errors ?? []).slice(0, 500) : null }).eq("wa_message_id", s.id);
        }
      }
    }
  }
  return new Response("ok"); // always 200 quickly, or Meta keeps retrying
});
