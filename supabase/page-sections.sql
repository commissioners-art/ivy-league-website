-- ---------------------------------------------------------------
-- page-sections.sql: lets "More pages" store each page as a list of
-- sections (headline, subsections, footer), built in the league office.
--
-- Safe to run more than once. Adds one column and changes nothing else:
-- existing pages keep their title/kicker/body/image and still show.
-- ---------------------------------------------------------------
alter table public.custom_pages
  add column if not exists sections jsonb;

comment on column public.custom_pages.sections is
  'Page sections from the league office builder (assets/js/sections.js). Null = old single-body page.';

-- the column must be a list of sections, not some other JSON value
alter table public.custom_pages drop constraint if exists custom_pages_sections_is_array;
alter table public.custom_pages
  add constraint custom_pages_sections_is_array
  check (sections is null or jsonb_typeof(sections) = 'array');

notify pgrst, 'reload schema';
