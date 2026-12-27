// POST {razorpay_order_id, razorpay_payment_id, razorpay_signature} → checks Razorpay's signature and adds the book to the library.
import { adminClient, corsHeaders, env, grantOrder, hmacHex, json, safeEqual, userFrom } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const db = adminClient();
  const user = await userFrom(req, db);
  if (!user) return json(req, { error: "signin" }, 401);

  let b: Record<string, string> = {};
  try { b = await req.json(); } catch (_) { return json(req, { error: "body" }, 400); }
  const orderId = String(b.razorpay_order_id ?? ""), paymentId = String(b.razorpay_payment_id ?? ""), signature = String(b.razorpay_signature ?? "");
  if (!orderId || !paymentId || !signature) return json(req, { error: "body" }, 400);

  const { data: order } = await db.from("orders").select("id,user_id,email,book_id,amount_paise,status")
    .eq("razorpay_order_id", orderId).eq("user_id", user.id).maybeSingle();
  if (!order) return json(req, { error: "order" }, 404);

  const expected = await hmacHex(env("RAZORPAY_KEY_SECRET"), `${orderId}|${paymentId}`);
  if (!safeEqual(expected, signature)) return json(req, { error: "signature" }, 400);

  await grantOrder(db, order, paymentId);
  return json(req, { ok: true, book_id: order.book_id });
});
