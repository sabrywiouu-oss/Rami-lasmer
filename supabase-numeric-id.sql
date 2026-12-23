-- LASMER GAMING — تفعيل معرّف رقمي فريد لكل لاعب (أرقام فقط بدون حروف)
-- آمن 100%: لا يمسح أي حساب أو بيانات قديمة ولا يغيّر كلمة سر الأدمن!
-- الصق هذا الملف في: Supabase > SQL Editor > New query، ثم اضغط Run.

-- 1) تسلسل أرقام يبدأ من 100001 (أرقام فقط)
create sequence if not exists public.rl_public_id_seq
  as bigint
  start with 100001
  increment by 1
  no cycle;

alter table public.rl_players
  add column if not exists public_id bigint;

-- ترقيم اللاعبين الموجودين مسبقاً (الأقدم/الأعلى XP ياخو الأرقام الأولى مثل 100001)
do $$
declare
  v_rec record;
begin
  for v_rec in (
    select player_id
    from public.rl_players
    where public_id is null
    order by xp desc, updated_at asc, player_id asc
  ) loop
    update public.rl_players
      set public_id = nextval('public.rl_public_id_seq')
      where player_id = v_rec.player_id;
  end loop;
end;
$$;

-- ضبط التسلسل ليكمل بعد أكبر رقم موجود + إجبار الترقيم التلقائي لكل لاعب جديد
do $$
declare
  v_max bigint;
begin
  select coalesce(max(public_id), 100000) into v_max from public.rl_players;
  perform setval('public.rl_public_id_seq', v_max, true);
end;
$$;

alter table public.rl_players
  alter column public_id set default nextval('public.rl_public_id_seq');

create unique index if not exists rl_players_public_id_uidx
  on public.rl_players (public_id);

-- 2) دالة للاعب: ترجع رقم الـ ID متاعو (ولو ما عندوش بعد، تصنعلو رقم تلقائياً)
drop function if exists public.rl_my_public_id(text, text);

create or replace function public.rl_my_public_id(
  p_id    text,
  p_token text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pub bigint;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return null; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;

  select public_id into v_pub
  from public.rl_players
  where player_id = p_id and token = p_token;

  if not found then return null; end if;

  if v_pub is null then
    update public.rl_players
      set public_id = nextval('public.rl_public_id_seq')
      where player_id = p_id and token = p_token
      returning public_id into v_pub;
  end if;

  return v_pub;
end;
$$;

revoke all on function public.rl_my_public_id(text, text) from public;
grant execute on function public.rl_my_public_id(text, text) to anon, authenticated;

-- 3) تحديث الترتيب والبحث لإرجاع public_id (والبحث يدعم الاسم أو الرقم!)
drop function if exists public.rl_board(text[], int);

create or replace function public.rl_board(
  p_ids   text[] default null,
  p_limit int    default 20
)
returns table (
  player_id    text,
  public_id    bigint,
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
    p.public_id,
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
  group by p.player_id, p.public_id, p.name, p.avatar, p.xp, p.rounds, p.play_seconds
  order by p.xp desc, wins desc, games desc, p.rounds desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke all on function public.rl_board(text[], int) from public;
grant execute on function public.rl_board(text[], int) to anon, authenticated;

drop function if exists public.rl_search(text, int);

create or replace function public.rl_search(
  p_q     text,
  p_limit int default 15
)
returns table (
  player_id    text,
  public_id    bigint,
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
    p.public_id,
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
    and (
      p.name ilike '%' || replace(replace(replace(btrim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
      or (btrim(p_q) ~ '^[0-9]+$' and p.public_id::text = btrim(p_q))
    )
  group by p.player_id, p.public_id, p.name, p.avatar, p.xp, p.rounds, p.play_seconds
  order by p.xp desc, wins desc, games desc
  limit greatest(1, least(coalesce(p_limit, 15), 30));
$$;

revoke all on function public.rl_search(text, int) from public;
grant execute on function public.rl_search(text, int) to anon, authenticated;

-- 4) تحديث دوال الأدمن لإرجاع والبحث والإرسال بالـ public_id الرقمي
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
      p.public_id,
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
       or p.public_id::text like '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
       or p.player_id ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
    group by p.player_id, p.public_id, p.name, p.avatar, p.xp, p.wallet, p.rounds, p.last_seen, p.updated_at
    order by p.updated_at desc, p.xp desc
    limit greatest(1, least(coalesce(p_limit, 100), 250))
  ) t;

  return jsonb_build_object('ok', true, 'data', v_rows);
end;
$$;

revoke all on function public.rl_admin_players(text, text, int) from public;
grant execute on function public.rl_admin_players(text, text, int) to anon, authenticated;

-- إرسال هدية بالـ ID الرقمي (مثل 100001) — ويقبل أيضاً الـ 16 حرف داخلياً إن لزم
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
  v_raw   text := btrim(coalesce(p_target_id, ''));
  v_pid   text;
  v_tname text;
  v_tpub  bigint;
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

  if v_item is not null and not (v_item = any(v_ok_items)) then
    return jsonb_build_object('ok', false, 'error', 'invalid_item');
  end if;
  if v_coins = 0 and v_item is null then
    return jsonb_build_object('ok', false, 'error', 'empty_gift');
  end if;

  if v_raw ~ '^[0-9]{1,12}$' then
    select player_id, name, public_id into v_pid, v_tname, v_tpub
    from public.rl_players
    where public_id = v_raw::bigint;
  elsif v_raw ~ '^[0-9a-f]{16}$' then
    select player_id, name, public_id into v_pid, v_tname, v_tpub
    from public.rl_players
    where player_id = v_raw;
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  if v_pid is null then
    return jsonb_build_object('ok', false, 'error', 'player_not_found');
  end if;

  insert into public.rl_gifts (target_id, target_name, coins, item_id, message)
  values (v_pid, v_tname, v_coins, v_item, v_msg);

  return jsonb_build_object('ok', true, 'data', jsonb_build_object('target_name', v_tname, 'public_id', v_tpub));
end;
$$;

revoke all on function public.rl_admin_send_gift(text, text, int, text, text) from public;
grant execute on function public.rl_admin_send_gift(text, text, int, text, text) to anon, authenticated;

-- الريبوردات مع الأرقام (reporter_public_id و target_public_id)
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
      rp.id,
      rp.reporter_id,
      rep.public_id as reporter_public_id,
      rp.reporter_name,
      rp.target_id,
      tgt.public_id as target_public_id,
      rp.target_name,
      rp.reason,
      rp.details,
      rp.status,
      rp.created_at,
      rp.resolved_at
    from public.rl_reports rp
    left join public.rl_players rep on rep.player_id = rp.reporter_id
    left join public.rl_players tgt on tgt.player_id = rp.target_id
    where p_status = 'all' or rp.status = p_status
    order by (rp.status = 'open') desc, rp.created_at desc
    limit 100
  ) t;

  return jsonb_build_object('ok', true, 'data', v_rows);
end;
$$;

revoke all on function public.rl_admin_reports(text, text) from public;
grant execute on function public.rl_admin_reports(text, text) to anon, authenticated;

-- سجل الهدايا مع الأرقام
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
      g.id,
      g.target_id,
      p.public_id as target_public_id,
      g.target_name,
      g.coins,
      g.item_id,
      g.message,
      g.claimed,
      g.created_at,
      g.claimed_at
    from public.rl_gifts g
    left join public.rl_players p on p.player_id = g.target_id
    order by g.created_at desc
    limit 100
  ) t;

  return jsonb_build_object('ok', true, 'data', v_rows);
end;
$$;

revoke all on function public.rl_admin_gifts(text) from public;
grant execute on function public.rl_admin_gifts(text) to anon, authenticated;
