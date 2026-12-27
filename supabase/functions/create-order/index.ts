// POST {book_id} → creates a Razorpay order for the signed-in user. The price always comes from the database.
import { adminClient, corsHeaders, env, json, userFrom } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const db = adminClient();
  const user = await userFrom(req, db);
  if (!user) return json(req, { error: "signin" }, 401);

  let bookId = 0;
  try { bookId = Number((await req.json()).book_id); } catch (_) { /* handled below */ }
  if (!Number.isInteger(bookId) || bookId <= 0) return json(req, { error: "book" }, 400);

  const { data: book } = await db.from("books").select("id,title,price_inr,is_released").eq("id", bookId).maybeSingle();
  if (!book || !book.is_released) return json(req, { error: "not_released" }, 400);
  if (book.price_inr <= 0) return json(req, { error: "free" }, 400);

  const { data: owned } = await db.from("library").select("book_id").eq("user_id", user.id).eq("book_id", bookId).maybeSingle();
  if (owned) return json(req, { error: "owned" }, 409);

  const keyId = env("RAZORPAY_KEY_ID"), keySecret = env("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) return json(req, { error: "payments_off" }, 503);

  const amount = book.price_inr * 100;
  const receipt = `hani_b${bookId}_${crypto.randomUUID().slice(0, 8)}`;
  const rz = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Authorization": "Basic " + btoa(`${keyId}:${keySecret}`), "Content-Type": "application/json" },
    body: JSON.stringify({ amount, currency: "INR", receipt, notes: { book_id: String(bookId), user_id: user.id } }),
  });
  if (!rz.ok) return json(req, { error: "gateway", detail: (await rz.text()).slice(0, 300) }, 502);
  const rzOrder = await rz.json();

  const { error } = await db.from("orders").insert({
    user_id: user.id, email: user.email ?? null, book_id: bookId, amount_paise: amount, razorpay_order_id: rzOrder.id, status: "created",
  });
  if (error) return json(req, { error: "db" }, 500);

  return json(req, { order_id: rzOrder.id, amount, currency: "INR", key_id: keyId, title: book.title, email: user.email ?? "" });
});
