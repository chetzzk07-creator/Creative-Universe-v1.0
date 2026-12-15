-- CHETZ CREATIVE UNIVERSE — Phase 6 backend schema (Supabase / Postgres)
-- Run in the Supabase SQL editor after creating the project.
-- Drive is the source of truth; nothing publishes without admin approval.

create extension if not exists pgcrypto;

create type media_section as enum ('design', 'photography', 'motion', 'journal', 'brand');
create type media_status as enum ('pending', 'approved', 'published', 'rejected', 'archived');

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  drive_file_id text not null unique,            -- idempotency key for sync
  section media_section not null,
  title text,                                     -- set by admin review, never invented
  description text,
  category text,
  status media_status not null default 'pending',
  mime_type text not null,
  width int,
  height int,
  duration_sec numeric,
  drive_modified_at timestamptz,
  drive_md5 text,
  thumb_path text,                                -- Supabase Storage object paths
  large_path text,
  poster_path text,
  video_path text,
  published_at timestamptz,
  archived_at timestamptz,                        -- soft-delete when Drive file is removed
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index media_items_section_status_idx on public.media_items (section, status);

create table public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  trigger text not null check (trigger in ('scheduled', 'push_notification', 'manual')),
  status text not null check (status in ('running', 'succeeded', 'failed')),
  added int not null default 0,
  updated int not null default 0,
  deleted int not null default 0,
  errors jsonb not null default '[]'::jsonb
);

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.media_items enable row level security;
alter table public.sync_runs enable row level security;
alter table public.admin_users enable row level security;

-- Public visitors can read only published media.
create policy "public reads published media"
  on public.media_items for select
  using (status = 'published');

-- Admins (rows in admin_users) can do everything.
create policy "admins manage media"
  on public.media_items for all
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

create policy "admins read sync runs"
  on public.sync_runs for select
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

create policy "admins read admin list"
  on public.admin_users for select
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- The sync worker uses the service-role key server-side only (never in the
-- browser) to upsert by drive_file_id, soft-archive deletions, and write
-- sync_runs rows. A failed sync must never unpublish existing content.
