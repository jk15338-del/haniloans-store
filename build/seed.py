from data import load
rows=[]
for b in load():
    t=b["title"].replace("'","''")
    fp = "'book-01-loan-basics.pdf'" if b["ready"] else "null"
    pg = "45" if b["ready"] else "null"
    rel = "true" if b["ready"] else "false"
    rows.append(f"({b['n']}, '{b['slug']}', '{t}', {b['price']}, {rel}, {fp}, {pg})")
sql = ("-- Book list (run after schema.sql). Prices are the planned prices; change them later in admin.html.\n"
       "insert into public.books (id, slug, title, price_inr, is_released, file_path, pages) values\n"
       + ",\n".join(rows) +
       "\non conflict (id) do update set slug = excluded.slug, title = excluded.title;\n\n"
       "-- Owner e-mail that may open admin.html (change if you sign in with another e-mail).\n"
       "insert into public.admins (email) values ('haniconsultancyservices.india@gmail.com') on conflict do nothing;\n")
open("/home/claude/haniloans-store/supabase/seed.sql","w").write(sql); print(len(rows))
