-- LASMER / Rami-lasmer — تحديث الترتيب (صورة + XP + مباريات)
-- الصق هذا الملف كله في: Supabase > SQL Editor > New query، ثم Run.
-- لازم تكون شغّلت supabase-setup.sql قبل. آمن للتشغيل أكثر من مرة.

-- جدول الملفات الشخصية (الاسم + الصورة الصغيرة + XP)
create table if not exists public.rl_players (
  player_id  text primary key check (player_id ~ '^[0-9a-f]{16}$'),
  token      text not null check (token ~ '^[0-9a-f]{64}$'),
  name       text not null check (char_length(name) between 1 and 20),
  avatar     text check (avatar is null or (char_length(avatar) <= 12000 and avatar like 'data:image/jpeg;base64,%')),
  xp         int  not null default 0 check (xp between 0 and 10000000),
  updated_at timestamptz not null default now()
);

-- RLS شغّال وما فيه حتى policy: ما أحد يقدر يقرا ولا يكتب في الجدول مباشرة.
alter table public.rl_players enable row level security;
revoke all on public.rl_players from anon, authenticated;

-- حفظ الملف الشخصي: صاحب الحساب برك (بالـ token السري متاعو) يقدر يبدّل ملفو.
create or replace function public.rl_save_profile(
  p_id text, p_token text, p_name text, p_avatar text, p_xp int)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.rl_players as p (player_id, token, name, avatar, xp)
  values (p_id, p_token, p_name, p_avatar, greatest(coalesce(p_xp, 0), 0))
  on conflict (player_id) do update
    set name = excluded.name,
        avatar = excluded.avatar,
        xp = greatest(p.xp, excluded.xp),
        updated_at = now()
    where p.token = excluded.token;
$$;

revoke all on function public.rl_save_profile(text, text, text, text, int) from public;
grant execute on function public.rl_save_profile(text, text, text, text, int) to anon, authenticated;

-- قراءة الترتيب (حسب XP ثم الفوز)
create or replace function public.rl_board(p_ids text[] default null, p_limit int default 20)
returns table (player_id text, player_name text, avatar text, xp int, games bigint, wins bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.player_id,
    p.name as player_name,
    p.avatar,
    p.xp,
    count(r.id) filter (where r.mode = 'room')                 as games,
    count(r.id) filter (where r.mode = 'room' and r.won)       as wins
  from public.rl_players p
  left join public.rl_results r on r.player_id = p.player_id
  where p_ids is null or p.player_id = any (p_ids[1:200])
  group by p.player_id, p.name, p.avatar, p.xp
  order by xp desc, wins desc, games desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke all on function public.rl_board(text[], int) from public;
grant execute on function public.rl_board(text[], int) to anon, authenticated;

-- الدالة القديمة ما عادش نحتاجوها
drop function if exists public.rl_leaderboard(text[], int);
