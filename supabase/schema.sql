-- =====================================================================
-- HANI Loans Books – database (Supabase / Postgres)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to run again: it only creates what is missing.
-- =====================================================================

-- ---------- books: one row per book (price in rupees) ----------
create table if not exists public.books (
  id           int primary key,              -- book number (1 = Loan Basics)
  slug         text unique not null,         -- page name without .html
  title        text not null,
  price_inr    int  not null default 0 check (price_inr >= 0),
  is_released  boolean not null default false,
  file_path    text,                         -- path inside the private "books" storage bucket
  pages        int,
  updated_at   timestamptz not null default now()
);

-- ---------- admins: e-mails allowed to open admin.html ----------
create table if not exists public.admins (
  email text primary key
);

-- ---------- orders: one row per payment attempt ----------
create table if not exists public.orders (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  email                text,
  book_id              int  not null references public.books(id),
  amount_paise         int  not null check (amount_paise > 0),
  currency             text not null default 'INR',
  razorpay_order_id    text unique,
  razorpay_payment_id  text,
  status               text not null default 'created' check (status in ('created','paid','failed')),
  created_at           timestamptz not null default now(),
  paid_at              timestamptz
);
create index if not exists orders_user_idx on public.orders(user_id);

-- ---------- library: which user owns which book ----------
create table if not exists public.library (
  user_id     uuid not null references auth.users(id) on delete cascade,
  book_id     int  not null references public.books(id),
  source      text not null check (source in ('purchase','free','gift')),
  order_id    uuid references public.orders(id),
  downloads   int  not null default 0,
  created_at  timestamptz not null default now(),
  primary key (user_id, book_id)
);

-- ---------- reviews: only readers who own the book ----------
create table if not exists public.reviews (
  id            uuid primary key default gen_random_uuid(),
  book_id       int  not null references public.books(id),
  user_id       uuid not null references auth.users(id) on delete cascade,
  rating        int  not null check (rating between 1 and 5),
  body          text not null check (char_length(body) between 10 and 1500),
  display_name  text not null check (char_length(display_name) between 2 and 60),
  town          text check (town is null or char_length(town) <= 60),
  status        text not null default 'pending' check (status in ('pending','approved','hidden')),
  created_at    timestamptz not null default now(),
  unique (book_id, user_id)
);

-- ---------- helper functions ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email','')));
$$;

create or replace function public.owns_book(b int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.library l where l.user_id = auth.uid() and l.book_id = b);
$$;

-- Add a released free book to the signed-in user's library.
create or replace function public.claim_free_book(b int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from public.books where id = b and price_inr = 0 and is_released) then
    raise exception 'this book is not free';
  end if;
  insert into public.library(user_id, book_id, source) values (auth.uid(), b, 'free')
  on conflict do nothing;
  return true;
end $$;

-- Public rating summary for one book (approved reviews only).
create or replace function public.review_summary(b int) returns table(avg_rating numeric, review_count bigint)
language sql stable security definer set search_path = public as $$
  select round(avg(rating)::numeric, 1), count(*) from public.reviews where book_id = b and status = 'approved';
$$;

-- Owner dashboard numbers.
create or replace function public.admin_stats() returns table(paid_orders bigint, revenue_inr numeric, buyers bigint, pending_reviews bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query select
    (select count(*) from public.orders where status = 'paid'),
    (select round(coalesce(sum(amount_paise),0)/100.0, 2) from public.orders where status = 'paid'),
    (select count(distinct user_id) from public.orders where status = 'paid'),
    (select count(*) from public.reviews where status = 'pending');
end $$;

-- ---------- row level security ----------
alter table public.books   enable row level security;
alter table public.admins  enable row level security;
alter table public.orders  enable row level security;
alter table public.library enable row level security;
alter table public.reviews enable row level security;

drop policy if exists books_read on public.books;
create policy books_read on public.books for select using (true);
drop policy if exists books_admin on public.books;
create policy books_admin on public.books for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select using (public.is_admin());

drop policy if exists orders_own on public.orders;
create policy orders_own on public.orders for select using (user_id = auth.uid() or public.is_admin());
-- orders are written only by the server functions (service role), never by the browser

drop policy if exists library_own on public.library;
create policy library_own on public.library for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists library_admin on public.library;
create policy library_admin on public.library for insert with check (public.is_admin());

drop policy if exists reviews_public on public.reviews;
create policy reviews_public on public.reviews for select using (status = 'approved' or user_id = auth.uid() or public.is_admin());
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert
  with check (user_id = auth.uid() and status = 'pending' and public.owns_book(book_id));
drop policy if exists reviews_update_own on public.reviews;
create policy reviews_update_own on public.reviews for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'pending' and public.owns_book(book_id));
drop policy if exists reviews_admin on public.reviews;
create policy reviews_admin on public.reviews for update using (public.is_admin()) with check (public.is_admin());

grant execute on function public.claim_free_book(int) to authenticated;
grant execute on function public.review_summary(int) to anon, authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------- private storage bucket for book PDFs ----------
insert into storage.buckets (id, name, public) values ('books', 'books', false)
on conflict (id) do nothing;
drop policy if exists books_bucket_admin on storage.objects;
create policy books_bucket_admin on storage.objects for all
  using (bucket_id = 'books' and public.is_admin())
  with check (bucket_id = 'books' and public.is_admin());
-- buyers never read the bucket directly: the "download" function fetches and watermarks the file.

-- =====================================================================
-- STAGE 5 – audiobooks and WhatsApp updates
-- =====================================================================

-- ---------- audio_tracks: one row per chapter recording ----------
create table if not exists public.audio_tracks (
  id            uuid primary key default gen_random_uuid(),
  book_id       int  not null references public.books(id) on delete cascade,
  track_no      int  not null check (track_no between 0 and 199),
  title_te      text not null check (char_length(title_te) between 1 and 120),
  title_en      text check (title_en is null or char_length(title_en) <= 120),
  file_path     text not null,                -- path inside the private "audio" storage bucket
  duration_sec  int  not null default 0 check (duration_sec >= 0),
  is_sample     boolean not null default false, -- sample tracks can be heard by anyone
  updated_at    timestamptz not null default now(),
  unique (book_id, track_no)
);

-- ---------- listen_progress: where each listener stopped ----------
create table if not exists public.listen_progress (
  user_id       uuid not null references auth.users(id) on delete cascade,
  book_id       int  not null references public.books(id) on delete cascade,
  track_no      int  not null default 0 check (track_no >= 0),
  position_sec  numeric(8,1) not null default 0 check (position_sec >= 0),
  updated_at    timestamptz not null default now(),
  primary key (user_id, book_id)
);

-- ---------- whatsapp_optins: only people who said yes get messages ----------
create table if not exists public.whatsapp_optins (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  phone          text not null check (phone ~ '^91[6-9][0-9]{9}$'),  -- 91 + 10-digit mobile
  lang           text not null default 'te' check (lang in ('te','en')),
  order_updates  boolean not null default true,
  new_books      boolean not null default false,
  consent_text   text not null check (char_length(consent_text) between 10 and 600),
  opted_out_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists whatsapp_optins_phone_idx on public.whatsapp_optins(phone);

-- ---------- whatsapp_log: every message the server sent (no duplicates) ----------
create table if not exists public.whatsapp_log (
  id             bigserial primary key,
  user_id        uuid references auth.users(id) on delete set null,
  phone          text,
  template       text not null,
  ref            text not null,               -- order id or "book:<n>"
  status         text not null,               -- sent / failed / delivered / read
  wa_message_id  text,
  error          text,
  created_at     timestamptz not null default now(),
  unique (user_id, template, ref)
);
create index if not exists whatsapp_log_msg_idx on public.whatsapp_log(wa_message_id);

alter table public.audio_tracks    enable row level security;
alter table public.listen_progress enable row level security;
alter table public.whatsapp_optins enable row level security;
alter table public.whatsapp_log    enable row level security;

-- track list (titles, lengths) is public; the sound files stay private
drop policy if exists audio_read on public.audio_tracks;
create policy audio_read on public.audio_tracks for select using (true);
drop policy if exists audio_admin on public.audio_tracks;
create policy audio_admin on public.audio_tracks for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists progress_own_read on public.listen_progress;
create policy progress_own_read on public.listen_progress for select using (user_id = auth.uid());
drop policy if exists progress_own_insert on public.listen_progress;
create policy progress_own_insert on public.listen_progress for insert with check (user_id = auth.uid() and public.owns_book(book_id));
drop policy if exists progress_own_update on public.listen_progress;
create policy progress_own_update on public.listen_progress for update using (user_id = auth.uid()) with check (user_id = auth.uid() and public.owns_book(book_id));

drop policy if exists wa_own_read on public.whatsapp_optins;
create policy wa_own_read on public.whatsapp_optins for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists wa_own_insert on public.whatsapp_optins;
create policy wa_own_insert on public.whatsapp_optins for insert with check (user_id = auth.uid());
drop policy if exists wa_own_update on public.whatsapp_optins;
create policy wa_own_update on public.whatsapp_optins for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists wa_own_delete on public.whatsapp_optins;
create policy wa_own_delete on public.whatsapp_optins for delete using (user_id = auth.uid());

drop policy if exists walog_admin on public.whatsapp_log;
create policy walog_admin on public.whatsapp_log for select using (public.is_admin());
-- whatsapp_log is written only by the server functions

-- How many people agreed to new-book messages (for the owner page).
create or replace function public.wa_audience() returns bigint
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select count(*) from public.whatsapp_optins where new_books and opted_out_at is null);
end $$;
grant execute on function public.wa_audience() to authenticated;

-- ---------- private storage bucket for audiobook files ----------
insert into storage.buckets (id, name, public) values ('audio', 'audio', false)
on conflict (id) do nothing;
drop policy if exists audio_bucket_admin on storage.objects;
create policy audio_bucket_admin on storage.objects for all
  using (bucket_id = 'audio' and public.is_admin())
  with check (bucket_id = 'audio' and public.is_admin());
-- listeners never read the bucket directly: the "audio-url" function gives a short-lived link
-- for sample tracks, or for tracks of books the listener owns.

-- =====================================================================
-- STAGE 6 – language editions (English PDF beside the Telugu one)
-- =====================================================================
alter table public.books add column if not exists file_path_en text;  -- English edition PDF in the private "books" bucket (optional)
