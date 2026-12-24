-- ArtVolna: База данных Supabase для общей платформы и Telegram-бота
-- Вставь этот код в SQL Editor в проекте Supabase и нажми Run

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  sync_code text unique not null,
  telegram_user_id bigint unique,
  share_music boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  artist text not null,
  title text not null,
  cover_url text,
  audio_url text,
  telegram_file_id text,
  duration_sec integer,
  lyrics text,
  uploaded_by uuid references auth.users(id) on delete set null,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists tracks_search_idx
  on public.tracks (lower(artist), lower(title));

create table if not exists public.user_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  is_favorite boolean not null default false,
  folder_name text not null default '',
  created_at timestamptz not null default now(),
  unique(user_id, track_id)
);

-- Базовые права (RLS)
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.user_collections enable row level security;

create policy "Профиль видит только владелец"
  on public.profiles for all using (auth.uid() = id);

create policy "Публичные треки видны всем без данных владельца"
  on public.tracks for select using (is_public = true or auth.uid() = uploaded_by);

create policy "Пользователь может добавлять треки"
  on public.tracks for insert with check (auth.uid() = uploaded_by);

create policy "Пользователь управляет своей коллекцией"
  on public.user_collections for all using (auth.uid() = user_id);
