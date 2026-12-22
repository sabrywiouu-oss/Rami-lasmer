-- LASMER GAMING — لوحة الإدارة السرية (Admin Panel) لـ Supabase
-- الصق هذا الملف كامل في: Supabase > SQL Editor > New query، ثم غيّر كلمة السر تحت واضغط Run.
--
-- مهم جداً: قبل ما تضغط Run، بدّل كلمة السر هذي بكلمة سر قوية تخصّك وحدك (8 حروف على الأقل):
--   دور على السطر:  v_initial_pass text := 'REPLACE_WITH_YOUR_STRONG_SECRET_PASSCODE';
--   وغيّرها مثلاً إلى كلمة سر خاصة بك ما يعرفها حد.
--
-- ملاحظة: الملف آمن للتشغيل أكثر من مرة (idempotent) ولا يمسح بيانات اللاعبين القديمة.

create extension if not exists pgcrypto;

-- 1) جدول إعدادات الأدمن (مغلق 100% — كلمة السر مخزّنة مشفّرة فقط)
create table if not exists public.rl_admin_config (
  id           int primary key check (id = 1),
  pass_hash    text not null,
  fail_count   int not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);

alter table public.rl_admin_config enable row level security;
revoke all on public.rl_admin_config from anon, authenticated;

-- تهيئة كلمة السر أول مرة فقط (ما يبدّلهاش إذا كانت موجودة من قبل)
do $$
declare
  v_initial_pass text := 'REPLACE_WITH_YOUR_STRONG_SECRET_PASSCODE';
begin
  if not exists (select 1 from public.rl_admin_config where id = 1) then
    if v_initial_pass = 'REPLACE_WITH_YOUR_STRONG_SECRET_PASSCODE' or char_length(v_initial_pass) < 8 then
      raise exception 'يرجى تغيير كلمة سر الأدمن داخل الملف (v_initial_pass) بكلمة قوية (8 حروف على الأقل) قبل الضغط على Run';
    end if;
    insert into public.rl_admin_config (id, pass_hash)
    values (1, extensions.crypt(v_initial_pass, extensions.gen_salt('bf', 10)));
  end if;
end;
$$;

-- 2) جدول الريبوردات (بلاغات اللاعبين)
create table if not exists public.rl_reports (
  id            uuid primary key default gen_random_uuid(),
  reporter_id   text not null references public.rl_players(player_id) on delete cascade,
  reporter_name text not null check (char_length(reporter_name) between 1 and 20),
  target_id     text check (target_id is null or target_id ~ '^[0-9a-f]{16}$'),
  target_name   text check (target_name is null or char_length(target_name) <= 20),
  reason        text not null check (char_length(reason) between 1 and 60),
  details       text check (details is null or char_length(details) <= 400),
  status        text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz
);

create index if not exists rl_reports_status_idx  on public.rl_reports (status, created_at desc);
create index if not exists rl_reports_created_idx on public.rl_reports (created_at desc);

alter table public.rl_reports enable row level security;
revoke all on public.rl_reports from anon, authenticated;

-- 3) جدول الهدايا والفلوس المرسلة من الأدمن
create table if not exists public.rl_gifts (
  id          uuid primary key default gen_random_uuid(),
  target_id   text not null references public.rl_players(player_id) on delete cascade,
  target_name text not null default '',
  coins       int  not null default 0 check (coins between 0 and 100000),
  item_id     text check (item_id is null or char_length(item_id) <= 24),
  message     text not null default '' check (char_length(message) <= 180),
  claimed     boolean not null default false,
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz
);

create index if not exists rl_gifts_target_idx  on public.rl_gifts (target_id, claimed);
create index if not exists rl_gifts_created_idx on public.rl_gifts (created_at desc);

alter table public.rl_gifts enable row level security;
revoke all on public.rl_gifts from anon, authenticated;

-- 4) دالة التحقق الخاصة بالأدمن (مغلقة على العامة — ترجع نص حتى يتسجّل عدّاد المحاولات الخاطئة ولا ينعكس بالـ rollback)
drop function if exists public.rl_admin_check(text);
create or replace function public.rl_admin_auth_status(p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.rl_admin_config%rowtype;
begin
  select * into v_row from public.rl_admin_config where id = 1 for update;
  if not found then
    return 'admin_not_configured';
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return 'admin_locked';
  end if;

  if p_key is null or char_length(p_key) < 4
     or extensions.crypt(p_key, v_row.pass_hash) <> v_row.pass_hash then
    update public.rl_admin_config
      set fail_count   = case when locked_until is not null and locked_until <= now() then 1 else fail_count + 1 end,
          locked_until = case
            when (case when locked_until is not null and locked_until <= now() then 1 else fail_count + 1 end) >= 6
            then now() + interval '15 minutes'
            else null
          end
      where id = 1;
    return 'unauthorized';
  end if;

  if v_row.fail_count > 0 or v_row.locked_until is not null then
    update public.rl_admin_config
      set fail_count = 0, locked_until = null
      where id = 1;
  end if;

  return 'ok';
end;
$$;

revoke all on function public.rl_admin_auth_status(text) from public, anon, authenticated;

-- 5) دالة اللاعب: إرسال ريبورد / بلاغ
drop function if exists public.rl_submit_report(text, text, text, text, text, text);

create or replace function public.rl_submit_report(
  p_id          text,
  p_token       text,
  p_target_id   text default null,
  p_target_name text default null,
  p_reason      text default 'مشكلة',
  p_details     text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name    text;
  v_target  text := nullif(btrim(coalesce(p_target_id, '')), '');
  v_tname   text := nullif(left(btrim(coalesce(p_target_name, '')), 20), '');
  v_reason  text := left(btrim(coalesce(p_reason, 'مشكلة')), 60);
  v_details text := nullif(left(btrim(coalesce(p_details, '')), 400), '');
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return false; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  if char_length(v_reason) < 1 then v_reason := 'مشكلة'; end if;
  if v_target is not null and v_target !~ '^[0-9a-f]{16}$' then v_target := null; end if;

  select name into v_name
  from public.rl_players
  where player_id = p_id and token = p_token;

  if not found then return false; end if;

  -- حماية ضد السبام: أقصى 5 بلاغات كل ساعة من نفس اللاعب
  if (select count(*) from public.rl_reports
      where reporter_id = p_id and created_at > now() - interval '1 hour') >= 5 then
    return false;
  end if;

  insert into public.rl_reports (reporter_id, reporter_name, target_id, target_name, reason, details)
  values (p_id, v_name, v_target, v_tname, v_reason, v_details);

  return true;
end;
$$;

revoke all on function public.rl_submit_report(text, text, text, text, text, text) from public;
grant execute on function public.rl_submit_report(text, text, text, text, text, text) to anon, authenticated;

-- 6) دالة اللاعب: استلام الفلوس والهدايا المرسلة من الأدمن
drop function if exists public.rl_claim_gifts(text, text);

create or replace function public.rl_claim_gifts(
  p_id    text,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok  int := 0;
  v_out jsonb;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return '[]'::jsonb; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return '[]'::jsonb; end if;

  select 1 into v_ok
  from public.rl_players
  where player_id = p_id and token = p_token;

  if v_ok is distinct from 1 then return '[]'::jsonb; end if;

  with claimed as (
    update public.rl_gifts
      set claimed = true, claimed_at = now()
      where target_id = p_id and claimed = false
      returning id, coins, item_id, message, created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id,
    'coins', coins,
    'item_id', item_id,
    'message', message,
    'created_at', created_at
  ) order by created_at asc), '[]'::jsonb)
  into v_out
  from claimed;

  return coalesce(v_out, '[]'::jsonb);
end;
$$;

revoke all on function public.rl_claim_gifts(text, text) from public;
grant execute on function public.rl_claim_gifts(text, text) to anon, authenticated;

-- 7) أدمن: نظرة عامة شاملة على اللعبة
drop function if exists public.rl_admin_overview(text);

create or replace function public.rl_admin_overview(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth          text;
  v_total_players int;
  v_active_24h    int;
  v_online_now    int;
  v_total_coins   bigint;
  v_total_xp      bigint;
  v_total_games   bigint;
  v_total_wins    bigint;
  v_open_reports  int;
  v_pending_gifts int;
  v_claimed_gifts int;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;

  select
    count(*),
    count(*) filter (where greatest(updated_at, coalesce(last_seen, updated_at)) > now() - interval '24 hours'),
    count(*) filter (where last_seen > now() - interval '75 seconds'),
    coalesce(sum(case when (wallet->>'coins') ~ '^[0-9]+$' then (wallet->>'coins')::bigint else 0 end), 0),
    coalesce(sum(xp), 0)
  into v_total_players, v_active_24h, v_online_now, v_total_coins, v_total_xp
  from public.rl_players;

  select
    count(*) filter (where mode = 'room'),
    count(*) filter (where mode = 'room' and won)
  into v_total_games, v_total_wins
  from public.rl_results;

  select count(*) into v_open_reports from public.rl_reports where status = 'open';
  select
    count(*) filter (where claimed = false),
    count(*) filter (where claimed = true)
  into v_pending_gifts, v_claimed_gifts
  from public.rl_gifts;

  return jsonb_build_object(
    'ok', true,
    'data', jsonb_build_object(
      'total_players', v_total_players,
      'active_24h', v_active_24h,
      'online_now', v_online_now,
      'total_coins', v_total_coins,
      'total_xp', v_total_xp,
      'total_games', v_total_games,
      'total_wins', v_total_wins,
      'open_reports', v_open_reports,
      'pending_gifts', v_pending_gifts,
      'claimed_gifts', v_claimed_gifts
    )
  );
end;
$$;

revoke all on function public.rl_admin_overview(text) from public;
grant execute on function public.rl_admin_overview(text) to anon, authenticated;

-- 8) أدمن: قائمة كل الأعضاء مع الفلوس واللفل والإحصائيات
drop function if exists public.rl_admin_players(text, text, int);

create or replace function public.rl_admin_players(
  p_key   text,
  p_q     text default '',
  p_limit int  default 100
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth text;
  v_q    text := btrim(coalesce(p_q, ''));
  v_rows jsonb;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
  into v_rows
  from (
    select
      p.player_id,
      p.name,
      p.avatar,
      p.xp,
      (floor(p.xp / 100.0)::int + 1) as level,
      (case when (p.wallet->>'coins') ~ '^[0-9]+$' then (p.wallet->>'coins')::int else 0 end) as coins,
      count(r.id) filter (where r.mode = 'room') as games,
      count(r.id) filter (where r.mode = 'room' and r.won) as wins,
      p.rounds,
      (case when (p.wallet->>'frasha') ~ '^[0-9]+$' then (p.wallet->>'frasha')::int else 0 end) as frasha,
      case when jsonb_typeof(p.wallet->'owned') = 'array' then jsonb_array_length(p.wallet->'owned') else 2 end as owned_count,
      coalesce(p.wallet->>'frame', 'default') as frame,
      coalesce(p.wallet->>'cardBack', 'cb-default') as card_back,
      coalesce(p.last_seen > now() - interval '75 seconds', false) as online,
      p.last_seen,
      p.updated_at
    from public.rl_players p
    left join public.rl_results r on r.player_id = p.player_id
    where v_q = ''
       or p.name ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
       or p.player_id ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
    group by p.player_id, p.name, p.avatar, p.xp, p.wallet, p.rounds, p.last_seen, p.updated_at
    order by p.updated_at desc, p.xp desc
    limit greatest(1, least(coalesce(p_limit, 100), 250))
  ) t;

  return jsonb_build_object('ok', true, 'data', v_rows);
end;
$$;

revoke all on function public.rl_admin_players(text, text, int) from public;
grant execute on function public.rl_admin_players(text, text, int) to anon, authenticated;

-- 9) أدمن: إرسال فلوس و/أو هدية (إطار، ظهر كوارط، أفاتار) للاعب
drop function if exists public.rl_admin_send_gift(text, text, int, text, text);

create or replace function public.rl_admin_send_gift(
  p_key       text,
  p_target_id text,
  p_coins     int  default 0,
  p_item_id   text default null,
  p_message   text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth  text;
  v_tname text;
  v_coins int  := greatest(0, least(coalesce(p_coins, 0), 100000));
  v_item  text := nullif(btrim(coalesce(p_item_id, '')), '');
  v_msg   text := left(btrim(coalesce(p_message, '')), 180);
  v_ok_items text[] := array[
    'gold','cyan','rose','emerald','phoenix','vip',
    'cb-navy','cb-crimson','cb-emerald','cb-phoenix','cb-cosmic','cb-noir',
    'av-king','av-star','av-joker','av-lion','av-fire','av-diamond'
  ];
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;

  if p_target_id is null or p_target_id !~ '^[0-9a-f]{16}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;
  if v_item is not null and not (v_item = any(v_ok_items)) then
    return jsonb_build_object('ok', false, 'error', 'invalid_item');
  end if;
  if v_coins = 0 and v_item is null then
    return jsonb_build_object('ok', false, 'error', 'empty_gift');
  end if;

  select name into v_tname from public.rl_players where player_id = p_target_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'player_not_found');
  end if;

  insert into public.rl_gifts (target_id, target_name, coins, item_id, message)
  values (p_target_id, v_tname, v_coins, v_item, v_msg);

  return jsonb_build_object('ok', true, 'data', jsonb_build_object('target_name', v_tname));
end;
$$;

revoke all on function public.rl_admin_send_gift(text, text, int, text, text) from public;
grant execute on function public.rl_admin_send_gift(text, text, int, text, text) to anon, authenticated;

-- 10) أدمن: إرسال هدية كوينز لكل الأعضاء دفعة وحدة
drop function if exists public.rl_admin_broadcast_coins(text, int, text);

create or replace function public.rl_admin_broadcast_coins(
  p_key     text,
  p_coins   int,
  p_message text default 'هدية من إدارة LASMER'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth  text;
  v_coins int  := greatest(1, least(coalesce(p_coins, 0), 50000));
  v_msg   text := left(btrim(coalesce(p_message, 'هدية من إدارة LASMER')), 180);
  v_cnt   int  := 0;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;

  insert into public.rl_gifts (target_id, target_name, coins, item_id, message)
  select p.player_id, p.name, v_coins, null, v_msg
  from public.rl_players p;

  get diagnostics v_cnt = row_count;
  return jsonb_build_object('ok', true, 'data', jsonb_build_object('count', v_cnt));
end;
$$;

revoke all on function public.rl_admin_broadcast_coins(text, int, text) from public;
grant execute on function public.rl_admin_broadcast_coins(text, int, text) to anon, authenticated;

-- 11) أدمن: عرض الريبوردات
drop function if exists public.rl_admin_reports(text, text);

create or replace function public.rl_admin_reports(
  p_key    text,
  p_status text default 'all'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth text;
  v_rows jsonb;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
  into v_rows
  from (
    select
      rp.id, rp.reporter_id, rp.reporter_name, rp.target_id, rp.target_name,
      rp.reason, rp.details, rp.status, rp.created_at, rp.resolved_at
    from public.rl_reports rp
    where p_status = 'all' or rp.status = p_status
    order by (rp.status = 'open') desc, rp.created_at desc
    limit 100
  ) t;

  return jsonb_build_object('ok', true, 'data', v_rows);
end;
$$;

revoke all on function public.rl_admin_reports(text, text) from public;
grant execute on function public.rl_admin_reports(text, text) to anon, authenticated;

-- 12) أدمن: تحديث حالة ريبورد (مفتوح / محلول / مرفوض)
drop function if exists public.rl_admin_resolve_report(text, uuid, text);

create or replace function public.rl_admin_resolve_report(
  p_key       text,
  p_report_id uuid,
  p_status    text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth text;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;
  if p_status not in ('open', 'resolved', 'dismissed') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status');
  end if;

  update public.rl_reports
    set status      = p_status,
        resolved_at = case when p_status = 'open' then null else now() end
    where id = p_report_id;

  return jsonb_build_object('ok', found, 'error', case when found then null else 'not_found' end);
end;
$$;

revoke all on function public.rl_admin_resolve_report(text, uuid, text) from public;
grant execute on function public.rl_admin_resolve_report(text, uuid, text) to anon, authenticated;

-- 13) أدمن: سجل الهدايا المرسلة
drop function if exists public.rl_admin_gifts(text);

create or replace function public.rl_admin_gifts(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth text;
  v_rows jsonb;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
  into v_rows
  from (
    select
      g.id, g.target_id, g.target_name, g.coins, g.item_id,
      g.message, g.claimed, g.created_at, g.claimed_at
    from public.rl_gifts g
    order by g.created_at desc
    limit 100
  ) t;

  return jsonb_build_object('ok', true, 'data', v_rows);
end;
$$;

revoke all on function public.rl_admin_gifts(text) from public;
grant execute on function public.rl_admin_gifts(text) to anon, authenticated;

-- 14) أدمن: تغيير كلمة سر الأدمن من داخل لوحة الإدارة
drop function if exists public.rl_admin_change_key(text, text);

create or replace function public.rl_admin_change_key(
  p_old_key text,
  p_new_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth text;
begin
  v_auth := public.rl_admin_auth_status(p_old_key);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', v_auth);
  end if;
  if p_new_key is null or char_length(btrim(p_new_key)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'new_key_too_short');
  end if;

  update public.rl_admin_config
    set pass_hash = extensions.crypt(p_new_key, extensions.gen_salt('bf', 10)),
        fail_count = 0,
        locked_until = null,
        updated_at = now()
    where id = 1;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rl_admin_change_key(text, text) from public;
grant execute on function public.rl_admin_change_key(text, text) to anon, authenticated;

-- 15) منع تكرار الأسماء (حتى بحرف كبير/صغير أو مسافات زائدة)
-- أولاً: إذا فما أسماء مكررة قديمة في الجدول، نرقّمو المكررين تلقائياً (_2, _3) باش ما يفشلش الفهرس الفريد
do $$
declare
  v_rec record;
  v_base text;
  v_suf  text;
  v_new  text;
begin
  for v_rec in (
    select player_id, name, rn
    from (
      select
        player_id,
        name,
        row_number() over (
          partition by lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))
          order by xp desc, updated_at asc
        ) as rn
      from public.rl_players
    ) d
    where rn > 1
  ) loop
    v_suf  := '_' || v_rec.rn;
    v_base := left(regexp_replace(btrim(v_rec.name), '\s+', ' ', 'g'), 20 - char_length(v_suf));
    v_new  := v_base || v_suf;
    update public.rl_players set name = v_new where player_id = v_rec.player_id;
  end loop;
end;
$$;

create unique index if not exists rl_players_name_unique_idx
  on public.rl_players (lower(regexp_replace(btrim(name), '\s+', ' ', 'g')));

-- دالة فحص توفر الاسم قبل التسجيل أو تغيير الاسم (ترجع true إذا متاح و false إذا مستعمل)
drop function if exists public.rl_check_name(text, text);

create or replace function public.rl_check_name(
  p_name       text,
  p_exclude_id text default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_norm text := lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
  v_excl text := nullif(btrim(coalesce(p_exclude_id, '')), '');
begin
  if char_length(v_norm) < 1 then return false; end if;
  if v_excl is not null and v_excl !~ '^[0-9a-f]{16}$' then v_excl := null; end if;

  return not exists (
    select 1
    from public.rl_players p
    where lower(regexp_replace(btrim(p.name), '\s+', ' ', 'g')) = v_norm
      and (v_excl is null or p.player_id <> v_excl)
  );
end;
$$;

revoke all on function public.rl_check_name(text, text) from public;
grant execute on function public.rl_check_name(text, text) to anon, authenticated;

-- تحديث دالة حفظ الملف الشخصي باش ترفض أي اسم مستعمل من لاعب آخر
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
    select 1
    from public.rl_players p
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

-- تحديث دالة حفظ النتائج باش ما تفشلش بسبب قيد الاسم الفريد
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
  v_name   text    := left(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'), 20);
  v_safe   text;
  v_won    boolean := (p_rank = 1);
  v_xp_add int     := 0;
  v_ok     int     := 0;
begin
  if p_rid is null then raise exception 'missing result id'; end if;
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then raise exception 'invalid player id'; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'invalid token'; end if;
  if char_length(v_name) < 1 then v_name := 'لاعب'; end if;
  if p_mode not in ('room', 'bot') then raise exception 'invalid mode'; end if;
  if p_players is null or p_players < 2 or p_players > 4 then raise exception 'invalid players count'; end if;
  if p_rank is null or p_rank < 1 or p_rank > p_players then raise exception 'invalid rank'; end if;
  if p_score is null or p_score < -500 or p_score > 10000 then raise exception 'invalid score'; end if;
  if p_target is not null and p_target not in (201, 501, 701, 1001) then raise exception 'invalid target'; end if;

  if not exists (select 1 from public.rl_players where player_id = p_id) then
    v_safe := case
      when exists (select 1 from public.rl_players where lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) = lower(v_name))
      then left(v_name, 14) || '_' || left(p_id, 5)
      else v_name
    end;
    insert into public.rl_players (player_id, token, name, updated_at)
    values (p_id, p_token, v_safe, now())
    on conflict do nothing;
  end if;

  select 1 into v_ok
  from public.rl_players
  where player_id = p_id and token = p_token;

  if v_ok is distinct from 1 then raise exception 'unauthorized'; end if;

  insert into public.rl_results (
    id, player_id, player_name, mode, players_count, final_score, rank, won, target
  )
  values (
    p_rid, p_id, v_name, p_mode, p_players, p_score, p_rank, v_won, p_target
  )
  on conflict (id) do nothing;

  if found then
    if p_mode = 'room' then
      v_xp_add := 20 + case when v_won then 30 else 0 end;
    else
      v_xp_add := 5 + case when v_won then 10 else 0 end;
    end if;

    update public.rl_players
      set xp         = least(10000000, xp + v_xp_add),
          name       = case
                         when not exists (
                           select 1 from public.rl_players o
                           where lower(regexp_replace(btrim(o.name), '\s+', ' ', 'g')) = lower(v_name)
                             and o.player_id <> p_id
                         ) then v_name
                         else name
                       end,
          updated_at = now()
      where player_id = p_id and token = p_token;
  end if;
end;
$$;

revoke all on function public.rl_submit_result(uuid, text, text, text, text, int, int, int, int) from public;
grant execute on function public.rl_submit_result(uuid, text, text, text, text, int, int, int, int) to anon, authenticated;

