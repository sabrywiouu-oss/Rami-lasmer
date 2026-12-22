-- LASMER / Rami-lasmer — قاعدة البيانات الكاملة والموحّدة لـ Supabase
-- الصق هذا الملف كامل في: Supabase > SQL Editor > New query، ثم اضغط Run.
-- آمن للتشغيل أكثر من مرة (idempotent) ولا يمسح أي جدول أو بيانات قديمة.
-- متوافق 100% مع leaderboard.js و enhancements.js و app.js.
-- نظام الـ XP (محسوب في السيرفر فقط):
--   • الأونلاين (room): +20 XP للمباراة و+30 XP إضافية للفوز (المجموع 50 XP عند الفوز)
--   • البوت (bot):       +5 XP للمباراة و+10 XP إضافية للفوز (المجموع 15 XP عند الفوز)

-- 1) جدول الملفات الشخصية (الاسم + الصورة المصغّرة + XP + الطرح + وقت اللعب + الاتصال)
create table if not exists public.rl_players (
  player_id    text primary key check (player_id ~ '^[0-9a-f]{16}$'),
  token        text not null check (token ~ '^[0-9a-f]{64}$'),
  name         text not null check (char_length(name) between 1 and 20),
  avatar       text check (avatar is null or (char_length(avatar) <= 12000 and avatar like 'data:image/jpeg;base64,%')),
  xp           int  not null default 0 check (xp between 0 and 10000000),
  rounds       int  not null default 0 check (rounds between 0 and 10000000),
  play_seconds int  not null default 0 check (play_seconds between 0 and 100000000),
  last_seen    timestamptz,
  room         text check (room is null or room ~ '^[0-9]{4}$'),
  room_for     text[],
  updated_at   timestamptz not null default now()
);

alter table public.rl_players
  add column if not exists rounds       int not null default 0,
  add column if not exists play_seconds int not null default 0,
  add column if not exists last_seen    timestamptz,
  add column if not exists room         text,
  add column if not exists room_for     text[],
  add column if not exists updated_at   timestamptz not null default now();

create index if not exists rl_players_xp_idx        on public.rl_players (xp desc);
create index if not exists rl_players_last_seen_idx on public.rl_players (last_seen desc);
create index if not exists rl_players_name_idx      on public.rl_players (name);
do $$
declare v_rec record; v_suf text; v_base text;
begin
  for v_rec in (
    select player_id, name, rn from (
      select player_id, name, row_number() over (partition by lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) order by xp desc, updated_at asc) as rn
      from public.rl_players
    ) d where rn > 1
  ) loop
    v_suf := '_' || v_rec.rn;
    v_base := left(regexp_replace(btrim(v_rec.name), '\s+', ' ', 'g'), 20 - char_length(v_suf));
    update public.rl_players set name = v_base || v_suf where player_id = v_rec.player_id;
  end loop;
end;
$$;
create unique index if not exists rl_players_name_unique_idx on public.rl_players (lower(regexp_replace(btrim(name), '\s+', ' ', 'g')));

-- قفل الجدول: RLS مفعّل وبلا صلاحيات مباشرة لـ anon أو authenticated
alter table public.rl_players enable row level security;
revoke all on public.rl_players from anon, authenticated;

-- 2) جدول نتائج المباريات (يحفظ كل مباراة مرة وحدة فقط عبر id الفريد)
create table if not exists public.rl_results (
  id            uuid primary key,
  player_id     text not null references public.rl_players(player_id) on delete cascade,
  player_name   text not null check (char_length(player_name) between 1 and 20),
  mode          text not null check (mode in ('room', 'bot')),
  players_count int  not null check (players_count between 2 and 4),
  final_score   int  not null check (final_score between -500 and 10000),
  rank          int  not null check (rank between 1 and 4),
  won           boolean not null default false,
  target        int  check (target is null or target in (201, 501, 701, 1001)),
  created_at    timestamptz not null default now()
);

create index if not exists rl_results_player_idx      on public.rl_results (player_id);
create index if not exists rl_results_player_mode_idx on public.rl_results (player_id, mode, won);
create index if not exists rl_results_created_idx     on public.rl_results (created_at desc);

alter table public.rl_results enable row level security;
revoke all on public.rl_results from anon, authenticated;

-- 3) حفظ الملف الشخصي (بدون قبول XP من التليفون)
drop function if exists public.rl_save_profile(text, text, text, text, int);
drop function if exists public.rl_save_profile(text, text, text, text, int, int);

create or replace function public.rl_save_profile(
  p_id      text,
  p_token   text,
  p_name    text,
  p_avatar  text,
  p_seconds int,
  p_rounds  int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := left(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'), 20);
  v_norm text := lower(v_name);
  v_av   text := case
                   when p_avatar is not null
                    and char_length(p_avatar) <= 12000
                    and p_avatar like 'data:image/jpeg;base64,%'
                   then p_avatar
                   else null
                 end;
  v_sec  int  := greatest(0, least(coalesce(p_seconds, 0), 100000000));
  v_rnd  int  := greatest(0, least(coalesce(p_rounds, 0), 10000000));
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return; end if;
  if char_length(v_name) < 1 then return; end if;

  if exists (
    select 1 from public.rl_players p
    where lower(regexp_replace(btrim(p.name), '\s+', ' ', 'g')) = v_norm
      and p.player_id <> p_id
  ) then
    raise exception 'name_taken' using errcode = '23505';
  end if;

  begin
    insert into public.rl_players as p (player_id, token, name, avatar, play_seconds, rounds, updated_at)
    values (p_id, p_token, v_name, v_av, v_sec, v_rnd, now())
    on conflict (player_id) do update
      set name         = excluded.name,
          avatar       = coalesce(excluded.avatar, p.avatar),
          play_seconds = greatest(p.play_seconds, excluded.play_seconds),
          rounds       = greatest(p.rounds, excluded.rounds),
          updated_at   = now()
      where p.token = excluded.token;
  exception when unique_violation then
    raise exception 'name_taken' using errcode = '23505';
  end;
end;
$$;

revoke all on function public.rl_save_profile(text, text, text, text, int, int) from public;
grant execute on function public.rl_save_profile(text, text, text, text, int, int) to anon, authenticated;

drop function if exists public.rl_check_name(text, text);
create or replace function public.rl_check_name(p_name text, p_exclude_id text default null)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v_norm text := lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
  v_excl text := nullif(btrim(coalesce(p_exclude_id, '')), '');
begin
  if char_length(v_norm) < 1 then return false; end if;
  if v_excl is not null and v_excl !~ '^[0-9a-f]{16}$' then v_excl := null; end if;
  return not exists (
    select 1 from public.rl_players p
    where lower(regexp_replace(btrim(p.name), '\s+', ' ', 'g')) = v_norm
      and (v_excl is null or p.player_id <> v_excl)
  );
end;
$$;
revoke all on function public.rl_check_name(text, text) from public;
grant execute on function public.rl_check_name(text, text) to anon, authenticated;

-- 4) تسجيل نتيجة مباراة (محمي بالـ token، ويمنع التكرار، ويحسب XP في السيرفر)
drop function if exists public.rl_submit_result(uuid, text, text, text, text, int, int, int, int);

create or replace function public.rl_submit_result(
  p_rid     uuid,
  p_id      text,
  p_token   text,
  p_name    text,
  p_mode    text,
  p_players int,
  p_score   int,
  p_rank    int,
  p_target  int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name   text    := left(btrim(coalesce(p_name, '')), 20);
  v_won    boolean := (p_rank = 1);
  v_xp_add int     := 0;
  v_ok     int     := 0;
begin
  if p_rid is null then
    raise exception 'missing result id';
  end if;
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then
    raise exception 'invalid player id';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid token';
  end if;
  if char_length(v_name) < 1 then
    v_name := 'لاعب';
  end if;
  if p_mode not in ('room', 'bot') then
    raise exception 'invalid mode';
  end if;
  if p_players is null or p_players < 2 or p_players > 4 then
    raise exception 'invalid players count';
  end if;
  if p_rank is null or p_rank < 1 or p_rank > p_players then
    raise exception 'invalid rank';
  end if;
  if p_score is null or p_score < -500 or p_score > 10000 then
    raise exception 'invalid score';
  end if;
  if p_target is not null and p_target not in (201, 501, 701, 1001) then
    raise exception 'invalid target';
  end if;

  -- تأكيد وجود اللاعب وتطابق الـ token
  insert into public.rl_players (player_id, token, name, updated_at)
  values (p_id, p_token, v_name, now())
  on conflict (player_id) do nothing;

  select 1 into v_ok
  from public.rl_players
  where player_id = p_id and token = p_token;

  if v_ok is distinct from 1 then
    raise exception 'unauthorized';
  end if;

  -- إدخال آمن: إذا نفس p_rid موجود من قبل، لا يُعاد احتساب XP
  insert into public.rl_results (
    id, player_id, player_name, mode, players_count, final_score, rank, won, target
  )
  values (
    p_rid, p_id, v_name, p_mode, p_players, p_score, p_rank, v_won, p_target
  )
  on conflict (id) do nothing;

  if found then
    -- الأونلاين نقاط كاملة (+20 / +30 للفوز)، البوت نقاط أقل (+5 / +10 للفوز)
    if p_mode = 'room' then
      v_xp_add := 20 + case when v_won then 30 else 0 end;
    else
      v_xp_add := 5 + case when v_won then 10 else 0 end;
    end if;

    update public.rl_players
      set xp         = least(10000000, xp + v_xp_add),
          name       = v_name,
          updated_at = now()
      where player_id = p_id and token = p_token;
  end if;
end;
$$;

revoke all on function public.rl_submit_result(uuid, text, text, text, text, int, int, int, int) from public;
grant execute on function public.rl_submit_result(uuid, text, text, text, text, int, int, int, int) to anon, authenticated;

-- 5) قراءة الترتيب العالمي (GLOBAL) وترتيب الأصدقاء
drop function if exists public.rl_board(text[], int);

create or replace function public.rl_board(
  p_ids   text[] default null,
  p_limit int    default 20
)
returns table (
  player_id    text,
  player_name  text,
  avatar       text,
  xp           int,
  games        bigint,
  wins         bigint,
  rounds       int,
  play_seconds int
)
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
    count(r.id) filter (where r.mode = 'room')           as games,
    count(r.id) filter (where r.mode = 'room' and r.won) as wins,
    p.rounds,
    p.play_seconds
  from public.rl_players p
  left join public.rl_results r on r.player_id = p.player_id
  where p_ids is null or p.player_id = any (p_ids[1:200])
  group by p.player_id, p.name, p.avatar, p.xp, p.rounds, p.play_seconds
  order by p.xp desc, wins desc, games desc, p.rounds desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke all on function public.rl_board(text[], int) from public;
grant execute on function public.rl_board(text[], int) to anon, authenticated;

-- 6) البحث الآمن عن لاعب بالاسم (يحمي من حروف % و _ و \)
drop function if exists public.rl_search(text, int);

create or replace function public.rl_search(
  p_q     text,
  p_limit int default 15
)
returns table (
  player_id    text,
  player_name  text,
  avatar       text,
  xp           int,
  games        bigint,
  wins         bigint,
  rounds       int,
  play_seconds int
)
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
    count(r.id) filter (where r.mode = 'room')           as games,
    count(r.id) filter (where r.mode = 'room' and r.won) as wins,
    p.rounds,
    p.play_seconds
  from public.rl_players p
  left join public.rl_results r on r.player_id = p.player_id
  where char_length(btrim(coalesce(p_q, ''))) >= 2
    and p.name ilike '%' || replace(replace(replace(btrim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
  group by p.player_id, p.name, p.avatar, p.xp, p.rounds, p.play_seconds
  order by p.xp desc, wins desc, games desc
  limit greatest(1, least(coalesce(p_limit, 15), 30));
$$;

revoke all on function public.rl_search(text, int) from public;
grant execute on function public.rl_search(text, int) to anon, authenticated;

-- 7) حالة الأصدقاء المتصلين ومشاركة كود الغرفة المفتوحة
drop function if exists public.rl_ping(text, text, text, text[]);

create or replace function public.rl_ping(
  p_id      text,
  p_token   text,
  p_room    text,
  p_friends text[]
)
returns table (
  player_id text,
  name      text,
  online    boolean,
  room      text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return; end if;

  update public.rl_players p
    set last_seen = now(),
        room      = case when p_room ~ '^[0-9]{4}$' then p_room else null end,
        room_for  = coalesce(p_friends[1:100], '{}'::text[])
    where p.player_id = p_id and p.token = p_token;

  if not found then return; end if;

  return query
    select
      f.player_id,
      f.name,
      coalesce(f.last_seen > now() - interval '75 seconds', false),
      case
        when f.last_seen > now() - interval '75 seconds'
         and p_id = any (coalesce(f.room_for, '{}'::text[]))
        then f.room
        else null
      end
    from public.rl_players f
    where f.player_id = any (coalesce(p_friends[1:100], '{}'::text[]))
      and f.player_id <> p_id;
end;
$$;

revoke all on function public.rl_ping(text, text, text, text[]) from public;
grant execute on function public.rl_ping(text, text, text, text[]) to anon, authenticated;

-- حذف اسم الدالة القديمة المهجورة فقط (لا يمسح أي جدول أو بيانات)
drop function if exists public.rl_leaderboard(text[], int);

-- 8) حفظ واسترجاع رصيد الكوينز والمشتريات والإطارات والمهام في السحابة
alter table public.rl_players
  add column if not exists wallet            jsonb,
  add column if not exists wallet_updated_at timestamptz;

drop function if exists public.rl_save_wallet(text, text, jsonb);

create or replace function public.rl_save_wallet(
  p_id     text,
  p_token  text,
  p_wallet jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok int := 0;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return false; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  if p_wallet is null or jsonb_typeof(p_wallet) <> 'object' then return false; end if;
  if octet_length(p_wallet::text) > 16000 then return false; end if;

  select 1 into v_ok
  from public.rl_players
  where player_id = p_id and token = p_token;

  if v_ok is distinct from 1 then return false; end if;

  update public.rl_players
    set wallet            = p_wallet,
        wallet_updated_at = now(),
        updated_at        = now()
    where player_id = p_id and token = p_token;

  return true;
end;
$$;

revoke all on function public.rl_save_wallet(text, text, jsonb) from public;
grant execute on function public.rl_save_wallet(text, text, jsonb) to anon, authenticated;

drop function if exists public.rl_get_wallet(text, text);

create or replace function public.rl_get_wallet(
  p_id    text,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_w jsonb;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return null; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;

  select wallet into v_w
  from public.rl_players
  where player_id = p_id and token = p_token;

  return v_w;
end;
$$;

revoke all on function public.rl_get_wallet(text, text) from public;
grant execute on function public.rl_get_wallet(text, text) to anon, authenticated;

