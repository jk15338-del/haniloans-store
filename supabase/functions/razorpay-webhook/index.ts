// Razorpay → this URL (events: payment.captured, order.paid, payment.failed).
// Delivers the book even if the buyer closed the page before it returned. Turn OFF "Enforce JWT" for this function.
import { adminClient, env, grantOrder, hmacHex, safeEqual } from "../_shared/common.ts";

const ok = (msg = "ok") => new Response(msg, { status: 200 });

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const raw = await req.text();
  const expected = await hmacHex(env("RAZORPAY_WEBHOOK_SECRET"), raw);
  if (!safeEqual(expected, req.headers.get("x-razorpay-signature") ?? "")) return new Response("signature", { status: 400 });

  let evt: any;
  try { evt = JSON.parse(raw); } catch (_) { return new Response("body", { status: 400 }); }
  const payment = evt?.payload?.payment?.entity;
  if (!payment?.order_id) return ok("ignored");

  const db = adminClient();
  const { data: order } = await db.from("orders").select("id,user_id,email,book_id,amount_paise,status")
    .eq("razorpay_order_id", payment.order_id).maybeSingle();
  if (!order) return ok("unknown order");

  if (evt.event === "payment.captured" || evt.event === "order.paid") {
    if (Number(payment.amount) !== order.amount_paise || payment.currency !== "INR") return ok("amount mismatch");
    await grantOrder(db, order, String(payment.id));
    return ok("granted");
  }
  if (evt.event === "payment.failed" && order.status === "created") {
    await db.from("orders").update({ status: "failed", razorpay_payment_id: String(payment.id) }).eq("id", order.id).eq("status", "created");
    return ok("failed");
  }
  return ok("ignored");
});
