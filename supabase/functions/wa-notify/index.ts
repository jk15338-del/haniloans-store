// Owner only. POST {book_id, mode} where mode is:
//   "count"  → how many people agreed to new-book messages
//   "me"     → send the new-book message only to the owner's own WhatsApp (from the owner's opt-in) as a test
//   "all"    → send it to everyone who agreed (never twice to the same person for the same book)
import { adminClient, corsHeaders, json, SITE, userFrom, waConfigured, waSend } from "../_shared/common.ts";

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
