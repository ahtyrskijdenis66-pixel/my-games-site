-- Выполните этот SQL в Supabase -> SQL Editor -> New Query

-- 1. Профили реальных игроков
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  level integer not null default 1,
  xp integer not null default 0,
  tokens integer not null default 50,
  streak integer not null default 1,
  playtime jsonb not null default '{}'::jsonb,
  achievements jsonb not null default '{}'::jsonb,
  avatar jsonb not null default '{}'::jsonb,
  unlocked_games jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Профили видны всем" on public.profiles for select using (true);
create policy "Игрок создаёт свой профиль" on public.profiles for insert with check (auth.uid() = id);
create policy "Игрок обновляет свой профиль" on public.profiles for update using (auth.uid() = id);

-- 2. Реальная таблица лидеров (только живые игроки)
create table if not exists public.leaderboard_scores (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade not null,
  username text not null,
  game_id text not null,
  score bigint not null default 0,
  updated_at timestamptz default now(),
  unique (user_id, game_id)
);

alter table public.leaderboard_scores enable row level security;

create policy "Рекорды видны всем" on public.leaderboard_scores for select using (true);
create policy "Игрок сохраняет свой рекорд" on public.leaderboard_scores for insert with check (auth.uid() = user_id);
create policy "Игрок обновляет свой рекорд" on public.leaderboard_scores for update using (auth.uid() = user_id);

-- 3. Реальные комментарии игроков
create table if not exists public.game_comments (
  id bigint generated always as identity primary key,
  game_id text not null,
  user_id uuid references auth.users on delete set null,
  author text not null,
  content text not null,
  likes integer not null default 0,
  created_at timestamptz default now()
);

alter table public.game_comments enable row level security;

create policy "Комментарии видны всем" on public.game_comments for select using (true);
create policy "Авторизованные игроки могут комментировать" on public.game_comments for insert with check (auth.uid() = user_id);
create policy "Лайки комментариев" on public.game_comments for update using (true);

-- 4. Реальные оценки игр (1-5 звёзд, 1 оценка на игрока на игру)
create table if not exists public.game_ratings (
  id bigint generated always as identity primary key,
  game_id text not null,
  user_id uuid references auth.users on delete cascade not null,
  rating smallint not null check (rating >= 1 and rating <= 5),
  updated_at timestamptz default now(),
  unique (user_id, game_id)
);

alter table public.game_ratings enable row level security;

create policy "Оценки видны всем" on public.game_ratings for select using (true);
create policy "Игрок ставит оценку" on public.game_ratings for insert with check (auth.uid() = user_id);
create policy "Игрок меняет свою оценку" on public.game_ratings for update using (auth.uid() = user_id);

-- 5. Счётчик реальных запусков игр
create table if not exists public.game_stats (
  game_id text primary key,
  plays bigint not null default 0
);

alter table public.game_stats enable row level security;

create policy "Статистика видна всем" on public.game_stats for select using (true);
create policy "Создание записи статистики" on public.game_stats for insert with check (true);
create policy "Обновление счётчика запусков" on public.game_stats for update using (true);

-- Если таблица profiles уже была создана ранее, выполните:
-- alter table public.profiles add column if not exists playtime jsonb not null default '{}'::jsonb;
-- alter table public.profiles add column if not exists achievements jsonb not null default '{}'::jsonb;
-- alter table public.profiles add column if not exists unlocked_games jsonb not null default '[]'::jsonb;
-- alter table public.profiles add column if not exists avatar jsonb not null default '{}'::jsonb;

-- 6. Система друзей
create table if not exists public.friendships (
  id uuid default gen_random_uuid() primary key,
  requester_id uuid not null,
  requester_name text not null,
  addressee_id uuid not null,
  addressee_name text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz default now(),
  unique(requester_id, addressee_id)
);

alter table public.friendships enable row level security;

create policy "Anyone can read friendships" on public.friendships for select using (true);
create policy "Users can send requests" on public.friendships for insert with check (true);
create policy "Users can update friendships" on public.friendships for update using (true);
create policy "Users can delete friendships" on public.friendships for delete using (true);

-- 7. Автоматическое создание профиля при регистрации + перенос уже созданных аккаунтов
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

insert into public.profiles (id, username)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data->>'username'), ''), split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;
