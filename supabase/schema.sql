-- Run once in Supabase > SQL Editor. Safe to run again.

-- One row per section of the site (gallery, stories, reviews, clients, contact).
create table if not exists public.content (
  key text primary key check (key in ('gallery', 'stories', 'reviews', 'clients', 'contact')),
  value jsonb not null,
  version int not null default 1
);

-- Who may edit. No policy on purpose: nobody reads or changes it through the API.
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

alter table public.content enable row level security;
alter table public.admins enable row level security;

revoke all on public.content, public.admins from anon, authenticated;
grant select on public.content to anon, authenticated;
grant insert, update on public.content to authenticated;

drop policy if exists "public read" on public.content;
drop policy if exists "admin insert" on public.content;
drop policy if exists "admin update" on public.content;
create policy "public read" on public.content for select using (true);
create policy "admin insert" on public.content for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.content for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Photos uploaded from the control panel, already shrunk by the browser.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin media read" on storage.objects;
drop policy if exists "admin media insert" on storage.objects;
drop policy if exists "admin media delete" on storage.objects;
create policy "admin media read" on storage.objects for select to authenticated using (bucket_id = 'media' and public.is_admin());
create policy "admin media insert" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
create policy "admin media delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- After creating Sara's user in Authentication > Users, run this line with her email:
-- insert into public.admins select id from auth.users where email = 'EMAIL' on conflict do nothing;
