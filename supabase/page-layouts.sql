-- ---------------------------------------------------------------
-- page-layouts.sql: section-by-section layouts for the site's own
-- pages (Schedule, Standings, Live, Register, News), built in the
-- league office under Pages > Page layouts. See assets/js/layouts.js.
--
-- One row per page. A page shows its built-in design until its row
-- is published. Safe to run more than once.
-- ---------------------------------------------------------------
create table if not exists public.page_layouts (
  page        text primary key check (page ~ '^[a-z][a-z0-9-]*$'),
  sections    jsonb not null default '[]'::jsonb check (jsonb_typeof(sections) = 'array'),
  published   boolean not null default false,
  updated_at  timestamptz not null default now()
);

alter table public.page_layouts enable row level security;

drop policy if exists "public read live layouts" on public.page_layouts;
create policy "public read live layouts" on public.page_layouts
  for select using (published = true);

drop policy if exists "admin read all" on public.page_layouts;
create policy "admin read all" on public.page_layouts
  for select using (is_admin());

drop policy if exists "admin write" on public.page_layouts;
create policy "admin write" on public.page_layouts
  for all using (is_admin()) with check (is_admin());

notify pgrst, 'reload schema';
