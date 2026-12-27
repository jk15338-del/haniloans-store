// POST {book_id, track_no} → a short-lived link to one audiobook track.
// Sample tracks: anyone. Other tracks: only people who have the book in their library.
import { adminClient, corsHeaders, env, json, userFrom } from "../_shared/common.ts";

const LINK_SECONDS = Number(env("AUDIO_LINK_SECONDS", "10800")); // 3 hours

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const db = adminClient();

  let bookId = NaN, trackNo = NaN;
  try { const b = await req.json(); bookId = Number(b.book_id); trackNo = Number(b.track_no); } catch (_) { /* below */ }
  if (!Number.isInteger(bookId) || !Number.isInteger(trackNo)) return json(req, { error: "bad_request" }, 400);

  const { data: track } = await db.from("audio_tracks").select("book_id,track_no,file_path,duration_sec,is_sample")
    .eq("book_id", bookId).eq("track_no", trackNo).maybeSingle();
  if (!track) return json(req, { error: "no_track" }, 404);

  if (!track.is_sample) {
    const user = await userFrom(req, db);
    if (!user) return json(req, { error: "signin" }, 401);
    const { data: lib } = await db.from("library").select("book_id").eq("user_id", user.id).eq("book_id", bookId).maybeSingle();
    if (!lib) return json(req, { error: "not_owned" }, 403);
  }

  const { data: signed, error } = await db.storage.from("audio").createSignedUrl(track.file_path, LINK_SECONDS);
  if (error || !signed?.signedUrl) return json(req, { error: "no_file" }, 404);
  return json(req, { url: signed.signedUrl, expires_in: LINK_SECONDS, duration_sec: track.duration_sec, sample: track.is_sample });
});
