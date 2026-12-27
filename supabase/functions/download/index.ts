// POST {book_id, lang?: "te"|"en"} → returns the owner's own copy of the PDF, stamped on every page with their e-mail and order.
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";
import { adminClient, corsHeaders, env, json, userFrom } from "../_shared/common.ts";

const MAX_DOWNLOADS = Number(env("MAX_DOWNLOADS", "25"));

export async function stamp(pdfBytes: Uint8Array, line: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 6.5;
  for (const page of doc.getPages()) {
    const { width } = page.getSize();
    const w = font.widthOfTextAtSize(line, size);
    page.drawText(line, { x: Math.max(8, (width - w) / 2), y: 6, size, font, color: rgb(0.45, 0.47, 0.52), opacity: 0.85 });
  }
  doc.setSubject(line);
  doc.setKeywords(["HANI Loans", "licensed copy"]);
  return await doc.save({ useObjectStreams: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const db = adminClient();
  const user = await userFrom(req, db);
  if (!user) return json(req, { error: "signin" }, 401);

  let bookId = 0, lang = "te";
  try { const b = await req.json(); bookId = Number(b.book_id); lang = b.lang === "en" ? "en" : "te"; } catch (_) { /* below */ }
  const { data: lib } = await db.from("library").select("book_id,source,order_id,downloads").eq("user_id", user.id).eq("book_id", bookId).maybeSingle();
  if (!lib) return json(req, { error: "not_owned" }, 403);
  if (lib.downloads >= MAX_DOWNLOADS) return json(req, { error: "limit" }, 429);

  const { data: book } = await db.from("books").select("id,title,file_path,file_path_en").eq("id", bookId).single();
  const path = lang === "en" ? book?.file_path_en : book?.file_path;
  if (!book || !path) return json(req, { error: lang === "en" ? "no_english" : "no_file" }, 404);
  const { data: file, error } = await db.storage.from("books").download(path);
  if (error || !file) return json(req, { error: "no_file" }, 404);

  const who = (user.email ?? user.id).replace(/[^\x20-\x7E]/g, "?");
  const ref = lib.order_id ? `Order ${String(lib.order_id).slice(0, 8).toUpperCase()}` : (lib.source === "free" ? "Free copy" : "Gift copy");
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); // India time
  const line = `Licensed to ${who} | ${ref} | ${day} | HANI Loans - for personal use only, please do not share`;

  let out: Uint8Array;
  try { out = await stamp(new Uint8Array(await file.arrayBuffer()), line); }
  catch (_) { return json(req, { error: "stamp" }, 500); }

  await db.from("library").update({ downloads: lib.downloads + 1 }).eq("user_id", user.id).eq("book_id", bookId);
  const name = `HANI-Book${String(book.id).padStart(2, "0")}-${lang === "en" ? "English" : "Telugu"}.pdf`;
  return new Response(new Blob([out as BlobPart]), { headers: { ...corsHeaders(req), "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"` } });
});
