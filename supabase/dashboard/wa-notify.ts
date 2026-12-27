// HANI Loans Books – function "wa-notify" (single file for the Supabase dashboard). Generated from supabase/functions.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
// Shared helpers for the HANI Loans Books server functions (Supabase Edge Functions, Deno).

export const env = (k: string, d = ""): string => Deno.env.get(k) ?? d;
export const SITE = () => env("SITE_URL", "https://store.haniloans.in").replace(/\/$/, "");

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed = env("ALLOWED_ORIGINS", "https://store.haniloans.in").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });
}

export function adminClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function userFrom(req: Request, db: SupabaseClient) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  return error ? null : data.user;
}

export async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

type OrderRow = { id: string; user_id: string; email: string | null; book_id: number; amount_paise: number; status: string };

/** Marks an order paid and adds the book to the buyer's library. Safe to call twice. Returns true only the first time. */
export async function grantOrder(db: SupabaseClient, order: OrderRow, paymentId: string): Promise<boolean> {
  const { data: updated, error } = await db.from("orders")
    .update({ status: "paid", razorpay_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("id", order.id).neq("status", "paid").select("id");
  if (error) throw error;
  const { error: libErr } = await db.from("library")
    .upsert({ user_id: order.user_id, book_id: order.book_id, source: "purchase", order_id: order.id }, { onConflict: "user_id,book_id", ignoreDuplicates: true });
  if (libErr) throw libErr;
  const first = (updated ?? []).length > 0;
  if (first && order.email) {
    const { data: book } = await db.from("books").select("title").eq("id", order.book_id).single();
    await sendMail(order.email, `Your HANI book is ready: ${book?.title ?? "Book " + order.book_id}`,
      `<p>Thank you for your purchase.</p><p><b>${escapeHtml(book?.title ?? "")}</b> is now in your library.</p>` +
      `<p><a href="${SITE()}/library.html">Open my library</a></p>` +
      `<p>Order: ${order.id.slice(0, 8).toUpperCase()} · Amount: ₹${(order.amount_paise / 100).toFixed(2)}</p>` +
      `<p>మీ బుక్ మీ లైబ్రరీలో సిద్ధంగా ఉంది. పై లింక్ నొక్కి డౌన్‌లోడ్ చేసుకోండి.</p><p>HANI Consultancy Services · +91 83280 24726</p>`);
  }
  if (first) await notifyOrderWhatsApp(db, order);
  return first;
}

/* ---------------- WhatsApp Cloud API ---------------- */
export const waConfigured = (): boolean => env("WA_TOKEN") !== "" && env("WA_PHONE_ID") !== "";

/** Sends one approved template message. Never throws. Does nothing (ok:false, error "wa_off") until WA_TOKEN and WA_PHONE_ID are set. */
export async function waSend(phone: string, template: string, lang: string, params: string[]): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!waConfigured()) return { ok: false, error: "wa_off" };
  try {
    const r = await fetch(`https://graph.facebook.com/${env("WA_API_VERSION", "v23.0")}/${env("WA_PHONE_ID")}/messages`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${env("WA_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to: phone, type: "template",
        template: { name: template, language: { code: lang === "en" ? "en" : "te" },
          components: [{ type: "body", parameters: params.map((t) => ({ type: "text", text: t })) }] },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: String(j?.error?.message ?? r.status).slice(0, 300) };
    return { ok: true, id: j?.messages?.[0]?.id };
  } catch (e) { return { ok: false, error: String(e).slice(0, 300) }; }
}

/** "Your book is ready" on WhatsApp, only if the buyer agreed to order updates. Never throws. */
export async function notifyOrderWhatsApp(db: SupabaseClient, order: OrderRow): Promise<void> {
  try {
    if (!waConfigured()) return;
    const { data: p } = await db.from("whatsapp_optins").select("phone,lang,order_updates,opted_out_at").eq("user_id", order.user_id).maybeSingle();
    if (!p || !p.order_updates || p.opted_out_at) return;
    const { data: slot } = await db.from("whatsapp_log")
      .upsert({ user_id: order.user_id, phone: p.phone, template: "hani_order_ready", ref: order.id, status: "sending" }, { onConflict: "user_id,template,ref", ignoreDuplicates: true })
      .select("id");
    if (!slot || slot.length === 0) return;
    const { data: book } = await db.from("books").select("title").eq("id", order.book_id).single();
    const r = await waSend(p.phone, "hani_order_ready", p.lang, [book?.title ?? `Book ${order.book_id}`, `${SITE()}/library.html`]);
    await db.from("whatsapp_log").update({ status: r.ok ? "sent" : "failed", wa_message_id: r.id ?? null, error: r.error ?? null }).eq("id", slot[0].id);
  } catch (_) { /* WhatsApp is a convenience; the library already has the book */ }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

/** Sends an e-mail through Resend if RESEND_API_KEY is set; otherwise does nothing. Never throws. */
export async function sendMail(to: string, subject: string, html: string): Promise<void> {
  const key = env("RESEND_API_KEY");
  if (!key) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env("MAIL_FROM", "HANI Loans <books@haniloans.in>"), to: [to], subject, html }),
    });
  } catch (_) { /* mail is a convenience; the library already has the book */ }
}
// Owner only. POST {book_id, mode} where mode is:
//   "count"  → how many people agreed to new-book messages
//   "me"     → send the new-book message only to the owner's own WhatsApp (from the owner's opt-in) as a test
//   "all"    → send it to everyone who agreed (never twice to the same person for the same book)

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const db = adminClient();
  const user = await userFrom(req, db);
  if (!user) return json(req, { error: "signin" }, 401);
  const { data: adm } = await db.from("admins").select("email").ilike("email", user.email ?? "-").maybeSingle();
  if (!adm) return json(req, { error: "not_allowed" }, 403);

  let bookId = 0, mode = "count";
  try { const b = await req.json(); bookId = Number(b.book_id); mode = String(b.mode || "count"); } catch (_) { /* below */ }
  const { data: book } = await db.from("books").select("id,slug,title,is_released").eq("id", bookId).maybeSingle();
  if (!book) return json(req, { error: "no_book" }, 404);
  if (!book.is_released) return json(req, { error: "not_released" }, 400);

  let q = db.from("whatsapp_optins").select("user_id,phone,lang").eq("new_books", true).is("opted_out_at", null);
  if (mode === "me") q = q.eq("user_id", user.id);
  const { data: people, error } = await q;
  if (error) return json(req, { error: "generic" }, 500);
  const list = people ?? [];
  if (mode === "count") return json(req, { count: list.length, configured: waConfigured() });
  if (mode !== "me" && mode !== "all") return json(req, { error: "bad_request" }, 400);
  if (!waConfigured()) return json(req, { error: "wa_off" }, 400);
  if (mode === "me" && list.length === 0) return json(req, { error: "no_optin" }, 400);

  const ref = `book:${book.id}` + (mode === "me" ? `:test:${Date.now()}` : "");
  const link = `${SITE()}/${book.slug}.html`;
  let sent = 0, failed = 0, skipped = 0;
  for (const p of list) {
    // claim the (person, template, book) slot first, so a double click or a retry never sends twice
    const { data: slot } = await db.from("whatsapp_log")
      .upsert({ user_id: p.user_id, phone: p.phone, template: "hani_new_book", ref, status: "sending" }, { onConflict: "user_id,template,ref", ignoreDuplicates: true })
      .select("id");
    if (!slot || slot.length === 0) { skipped++; continue; }
    const r = await waSend(p.phone, "hani_new_book", p.lang, [book.title, link]);
    await db.from("whatsapp_log").update({ status: r.ok ? "sent" : "failed", wa_message_id: r.id ?? null, error: r.error ?? null }).eq("id", slot[0].id);
    r.ok ? sent++ : failed++;
  }
  return json(req, { sent, failed, skipped });
});
