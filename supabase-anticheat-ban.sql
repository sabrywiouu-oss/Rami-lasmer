-- LASMER GAMING — نظام الحظر (Ban) ومكافحة الغش التلقائي (Anti-Cheat)
-- آمن 100%: لا يمسح أي حساب أو بيانات قديمة ولا يغيّر كلمة سر الأدمن!
-- الصق هذا الملف في: Supabase > SQL Editor > New query، ثم اضغط Run.

-- 1) إضافة أعمدة الحظر وسجل المخالفات في جدول اللاعبين
alter table public.rl_players
  add column if not exists banned        boolean not null default false,
  add column if not exists banned_at     timestamptz,
  add column if not exists banned_until  timestamptz,
  add column if not exists banned_reason text not null default '',
  add column if not exists banned_by     text not null default '',
  add column if not exists cheat_strikes int not null default 0;

create index if not exists rl_players_banned_idx on public.rl_players (banned);

-- 2) جدول سجل كشف الغش التلقائي (مغلق على العامة)
create table if not exists public.rl_anticheat_logs (
  id          uuid primary key default gen_random_uuid(),
  player_id   text not null references public.rl_players(player_id) on delete cascade,
  player_name text not null default '',
  cheat_type  text not null,
  severity    text not null default 'high' check (severity in ('warn','high','critical')),
  details     text not null default '' check (char_length(details) <= 300),
  auto_banned boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists rl_ac_created_idx on public.rl_anticheat_logs (created_at desc);
create index if not exists rl_ac_player_idx  on public.rl_anticheat_logs (player_id, created_at desc);

alter table public.rl_anticheat_logs enable row level security;
revoke all on public.rl_anticheat_logs from anon, authenticated;

-- 3) دالة داخلية للتحقق من حالة الحظر (وتفك الحظر المؤقت المنتهي تلقائياً)
create or replace function public.rl_is_banned(p_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_banned boolean;
  v_until  timestamptz;
begin
  select banned, banned_until into v_banned, v_until
  from public.rl_players
  where player_id = p_id;

  if not found or not coalesce(v_banned, false) then
    return false;
  end if;

  if v_until is not null and v_until <= now() then
    update public.rl_players
      set banned = false, banned_at = null, banned_until = null, banned_reason = '', banned_by = ''
      where player_id = p_id;
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.rl_is_banned(text) from public, anon, authenticated;

-- 4) دالة للاعب: فحص هل حسابو محظور (تُظهر لو شاشة الحظر بالسبب والمدة)
drop function if exists public.rl_my_status(text, text);

create or replace function public.rl_my_status(
  p_id    text,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.rl_players%rowtype;
  v_b   boolean;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return null; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;

  select * into v_row
  from public.rl_players
  where player_id = p_id and token = p_token;

  if not found then return null; end if;

  v_b := public.rl_is_banned(p_id);
  if not v_b then
    return jsonb_build_object('banned', false);
  end if;

  return jsonb_build_object(
    'banned', true,
    'banned_until', v_row.banned_until,
    'banned_reason', coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة'),
    'banned_by', v_row.banned_by
  );
end;
$$;

revoke all on function public.rl_my_status(text, text) from public;
grant execute on function public.rl_my_status(text, text) to anon, authenticated;

-- 5) تحديث rl_save_wallet: منع المحظورين + كشف هاكر زيادة المال وتبانيه تلقائياً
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
  v_row          public.rl_players%rowtype;
  v_old_coins    int := 0;
  v_new_coins    int := 0;
  v_old_xp       int := 0;
  v_new_xp       int := 0;
  v_recent_gifts int := 0;
  v_delta        int := 0;
  v_strikes      int := 0;
  v_auto_ban     boolean := false;
  v_coins_raw    text;
  v_xp_raw       text;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return false; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  if p_wallet is null or jsonb_typeof(p_wallet) <> 'object' then return false; end if;
  if octet_length(p_wallet::text) > 16000 then return false; end if;

  select * into v_row
  from public.rl_players
  where player_id = p_id and token = p_token
  for update;

  if not found then return false; end if;
  if public.rl_is_banned(p_id) then return false; end if;

  v_coins_raw := coalesce(p_wallet->>'coins', '0');
  v_xp_raw    := coalesce(p_wallet->>'xp', '0');

  -- فحص قيم متلاعب بها (سالبة، نصوص غريبة، أرقام خيالية)
  if v_coins_raw !~ '^[0-9]{1,8}$' or v_coins_raw::bigint > 5000000 then
    v_strikes := coalesce(v_row.cheat_strikes, 0) + 1;
    v_auto_ban := true;
    update public.rl_players
      set cheat_strikes = v_strikes,
          banned        = true,
          banned_at     = now(),
          banned_until  = null,
          banned_reason = 'حظر تلقائي: تلاعب بالرصيد (هاكر زيادة مال)',
          banned_by     = 'anticheat'
      where player_id = p_id;
    insert into public.rl_anticheat_logs (player_id, player_name, cheat_type, severity, details, auto_banned)
    values (p_id, v_row.name, 'coin_tamper', 'critical', left('قيمة رصيد غير شرعية: ' || v_coins_raw, 280), true);
    insert into public.rl_reports (reporter_id, reporter_name, target_id, target_name, reason, details, status)
    values (p_id, 'نظام الحماية', p_id, v_row.name, 'هاكر زيادة مال (تلقائي)', left('تم الحظر التلقائي — قيمة رصيد متلاعب بها: ' || v_coins_raw, 380), 'open');
    return false;
  end if;

  v_new_coins := v_coins_raw::int;
  if v_xp_raw ~ '^[0-9]{1,8}$' then v_new_xp := v_xp_raw::int; end if;

  if v_row.wallet is not null and jsonb_typeof(v_row.wallet) = 'object' then
    if (v_row.wallet->>'coins') ~ '^[0-9]+$' then
      v_old_coins := (v_row.wallet->>'coins')::int;
    end if;
    if (v_row.wallet->>'xp') ~ '^[0-9]+$' then
      v_old_xp := (v_row.wallet->>'xp')::int;
    end if;

    -- احتساب الهدايا والتحويلات المستلمة آخر 15 دقيقة حتى لا يُحظر لاعب شرعي
    select coalesce(sum(coins), 0) into v_recent_gifts
    from public.rl_gifts
    where target_id = p_id
      and claimed = true
      and claimed_at > now() - interval '15 minutes';

    v_delta := (v_new_coins - v_old_coins) - v_recent_gifts;

    -- قفزة غير طبيعية في الرصيد في حفظ واحد
    if v_delta > 25000 then
      v_strikes := coalesce(v_row.cheat_strikes, 0) + 1;
      v_auto_ban := (v_delta > 50000 or v_strikes >= 2);

      update public.rl_players
        set cheat_strikes = v_strikes,
            banned        = case when v_auto_ban then true else banned end,
            banned_at     = case when v_auto_ban then now() else banned_at end,
            banned_until  = case when v_auto_ban then null else banned_until end,
            banned_reason = case when v_auto_ban then 'حظر تلقائي: قفزة مشبوهة في الرصيد (هاكر زيادة مال)' else banned_reason end,
            banned_by     = case when v_auto_ban then 'anticheat' else banned_by end
        where player_id = p_id;

      insert into public.rl_anticheat_logs (player_id, player_name, cheat_type, severity, details, auto_banned)
      values (
        p_id, v_row.name, 'coin_hack',
        case when v_auto_ban then 'critical' else 'high' end,
        'قفزة رصيد مشبوهة: من ' || v_old_coins || ' إلى ' || v_new_coins || ' (بدون هدايا: +' || v_delta || ') — مخالفة #' || v_strikes,
        v_auto_ban
      );

      insert into public.rl_reports (reporter_id, reporter_name, target_id, target_name, reason, details, status)
      values (
        p_id, 'نظام الحماية', p_id, v_row.name,
        case when v_auto_ban then 'هاكر زيادة مال (حظر تلقائي)' else 'اشتباه زيادة مال (مراجعة)' end,
        'قفزة رصيد: من ' || v_old_coins || ' إلى ' || v_new_coins || ' (فرق مشبوه +' || v_delta || ')',
        'open'
      );
      return false;
    end if;

    -- فحص قفزة XP غير طبيعية في حفظ واحد
    if (v_new_xp - v_old_xp) > 5000 then
      insert into public.rl_anticheat_logs (player_id, player_name, cheat_type, severity, details, auto_banned)
      values (p_id, v_row.name, 'xp_tamper', 'warn', 'قفزة XP مشبوهة: من ' || v_old_xp || ' إلى ' || v_new_xp, false);
      return false;
    end if;
  end if;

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

-- 6) تحديث rl_claim_gifts لمنع المحظورين من استلام هدايا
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

  select 1 into v_ok from public.rl_players where player_id = p_id and token = p_token;
  if v_ok is distinct from 1 then return '[]'::jsonb; end if;
  if public.rl_is_banned(p_id) then return '[]'::jsonb; end if;

  with claimed as (
    update public.rl_gifts
      set claimed = true, claimed_at = now()
      where target_id = p_id and claimed = false
      returning id, coins, item_id, message, created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'coins', coins, 'item_id', item_id, 'message', message, 'created_at', created_at
  ) order by created_at asc), '[]'::jsonb)
  into v_out from claimed;

  return coalesce(v_out, '[]'::jsonb);
end;
$$;

revoke all on function public.rl_claim_gifts(text, text) from public;
grant execute on function public.rl_claim_gifts(text, text) to anon, authenticated;

-- 7) تحديث rl_submit_report لمنع المحظورين من السبام بالبلاغات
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

  select name into v_name from public.rl_players where player_id = p_id and token = p_token;
  if not found then return false; end if;
  if public.rl_is_banned(p_id) then return false; end if;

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

-- 8) تحديث rl_send_coins (لو موجودة) لمنع المحظورين من الإرسال أو الاستقبال
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rl_send_coins') then
    execute $fn$
    create or replace function public.rl_send_coins(
      p_id      text,
      p_token   text,
      p_target  text,
      p_amount  int,
      p_message text default ''
    )
    returns jsonb
    language plpgsql
    security definer
    set search_path = ''
    as $body$
    declare
      v_sender       public.rl_players%rowtype;
      v_target_id    text;
      v_target_name  text;
      v_target_pub   bigint;
      v_has_pub      boolean := false;
      v_raw_target   text := btrim(coalesce(p_target, ''));
      v_msg          text := left(btrim(coalesce(p_message, '')), 120);
      v_bal          int  := 0;
      v_new_bal      int  := 0;
      v_sent_hour    int  := 0;
      v_sent_day     int  := 0;
      v_last_sent    timestamptz;
      v_gift_msg     text;
    begin
      if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
      if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
      if p_amount is null or p_amount < 10 then return jsonb_build_object('ok', false, 'error', 'amount_too_small'); end if;
      if p_amount > 5000 then return jsonb_build_object('ok', false, 'error', 'amount_too_large'); end if;

      select * into v_sender from public.rl_players where player_id = p_id and token = p_token for update;
      if not found then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
      if public.rl_is_banned(p_id) then return jsonb_build_object('ok', false, 'error', 'account_banned'); end if;

      select exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'rl_players' and column_name = 'public_id'
      ) into v_has_pub;

      if v_raw_target ~ '^[0-9]{1,12}$' then
        if not v_has_pub then return jsonb_build_object('ok', false, 'error', 'numeric_id_not_ready'); end if;
        execute 'select player_id, name, public_id from public.rl_players where public_id = $1'
          into v_target_id, v_target_name, v_target_pub using v_raw_target::bigint;
      elsif v_raw_target ~ '^[0-9a-f]{16}$' then
        if v_has_pub then
          execute 'select player_id, name, public_id from public.rl_players where player_id = $1'
            into v_target_id, v_target_name, v_target_pub using v_raw_target;
        else
          select player_id, name, null::bigint into v_target_id, v_target_name, v_target_pub
          from public.rl_players where player_id = v_raw_target;
        end if;
      else
        return jsonb_build_object('ok', false, 'error', 'invalid_target');
      end if;

      if v_target_id is null then return jsonb_build_object('ok', false, 'error', 'player_not_found'); end if;
      if v_target_id = v_sender.player_id then return jsonb_build_object('ok', false, 'error', 'self_transfer'); end if;
      if public.rl_is_banned(v_target_id) then return jsonb_build_object('ok', false, 'error', 'target_banned'); end if;

      select
        count(*) filter (where created_at > now() - interval '1 hour'),
        coalesce(sum(amount) filter (where created_at > now() - interval '24 hours'), 0),
        max(created_at)
      into v_sent_hour, v_sent_day, v_last_sent
      from public.rl_transfers where sender_id = v_sender.player_id;

      if v_last_sent is not null and v_last_sent > now() - interval '10 seconds' then return jsonb_build_object('ok', false, 'error', 'cooldown'); end if;
      if v_sent_hour >= 10 then return jsonb_build_object('ok', false, 'error', 'hourly_limit'); end if;
      if v_sent_day + p_amount > 10000 then return jsonb_build_object('ok', false, 'error', 'daily_limit', 'remaining', greatest(0, 10000 - v_sent_day)); end if;

      if v_sender.wallet is not null and jsonb_typeof(v_sender.wallet) = 'object'
         and (v_sender.wallet->>'coins') ~ '^[0-9]+$' then
        v_bal := (v_sender.wallet->>'coins')::int;
      end if;
      if v_bal < p_amount then return jsonb_build_object('ok', false, 'error', 'insufficient_funds', 'balance', v_bal); end if;

      v_new_bal := v_bal - p_amount;

      update public.rl_players
        set wallet = jsonb_set(jsonb_set(coalesce(wallet, '{}'::jsonb), '{coins}', to_jsonb(v_new_bal), true), '{updatedAt}', to_jsonb((extract(epoch from now()) * 1000)::bigint), true),
            wallet_updated_at = now(), updated_at = now()
        where player_id = v_sender.player_id;

      insert into public.rl_transfers (sender_id, sender_name, target_id, target_name, amount, message)
      values (v_sender.player_id, v_sender.name, v_target_id, v_target_name, p_amount, v_msg);

      v_gift_msg := left(case when v_msg <> '' then 'تحويل من ' || v_sender.name || ': ' || v_msg else 'تحويل من ' || v_sender.name end, 180);
      insert into public.rl_gifts (target_id, target_name, coins, item_id, message)
      values (v_target_id, v_target_name, p_amount, null, v_gift_msg);

      return jsonb_build_object('ok', true, 'new_balance', v_new_bal, 'amount', p_amount, 'target_name', v_target_name, 'target_public_id', v_target_pub);
    end;
    $body$;
    revoke all on function public.rl_send_coins(text, text, text, int, text) from public;
    grant execute on function public.rl_send_coins(text, text, text, int, text) to anon, authenticated;
    $fn$;
  end if;
end;
$$;

-- 9) تحديث rl_ping لمنع المحظورين من الظهور متصلين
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
  if public.rl_is_banned(p_id) then return; end if;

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
      coalesce(f.last_seen > now() - interval '75 seconds' and not f.banned, false),
      case
        when not f.banned
         and f.last_seen > now() - interval '75 seconds'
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

-- 10) دوال الأدمن: حظر / فك حظر / سجل مكافحة الغش
drop function if exists public.rl_admin_ban_player(text, text, text, int);

create or replace function public.rl_admin_ban_player(
  p_key       text,
  p_target_id text,
  p_reason    text default 'مخالفة قوانين اللعبة',
  p_hours     int  default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth    text;
  v_raw     text := btrim(coalesce(p_target_id, ''));
  v_reason  text := left(btrim(coalesce(nullif(p_reason, ''), 'مخالفة قوانين اللعبة')), 160);
  v_pid     text;
  v_tname   text;
  v_has_pub boolean := false;
  v_until   timestamptz := null;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then return jsonb_build_object('ok', false, 'error', v_auth); end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rl_players' and column_name = 'public_id'
  ) into v_has_pub;

  if v_raw ~ '^[0-9]{1,12}$' and v_has_pub then
    execute 'select player_id, name from public.rl_players where public_id = $1'
      into v_pid, v_tname using v_raw::bigint;
  elsif v_raw ~ '^[0-9a-f]{16}$' then
    select player_id, name into v_pid, v_tname from public.rl_players where player_id = v_raw;
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  if v_pid is null then return jsonb_build_object('ok', false, 'error', 'player_not_found'); end if;

  if p_hours is not null and p_hours > 0 then
    v_until := now() + make_interval(hours => least(p_hours, 8760));
  end if;

  update public.rl_players
    set banned        = true,
        banned_at     = now(),
        banned_until  = v_until,
        banned_reason = v_reason,
        banned_by     = 'admin',
        room          = null
    where player_id = v_pid;

  return jsonb_build_object('ok', true, 'data', jsonb_build_object('player_id', v_pid, 'name', v_tname, 'banned_until', v_until));
end;
$$;

revoke all on function public.rl_admin_ban_player(text, text, text, int) from public;
grant execute on function public.rl_admin_ban_player(text, text, text, int) to anon, authenticated;

drop function if exists public.rl_admin_unban_player(text, text);

create or replace function public.rl_admin_unban_player(
  p_key       text,
  p_target_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth    text;
  v_raw     text := btrim(coalesce(p_target_id, ''));
  v_pid     text;
  v_tname   text;
  v_has_pub boolean := false;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then return jsonb_build_object('ok', false, 'error', v_auth); end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rl_players' and column_name = 'public_id'
  ) into v_has_pub;

  if v_raw ~ '^[0-9]{1,12}$' and v_has_pub then
    execute 'select player_id, name from public.rl_players where public_id = $1'
      into v_pid, v_tname using v_raw::bigint;
  elsif v_raw ~ '^[0-9a-f]{16}$' then
    select player_id, name into v_pid, v_tname from public.rl_players where player_id = v_raw;
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  if v_pid is null then return jsonb_build_object('ok', false, 'error', 'player_not_found'); end if;

  update public.rl_players
    set banned        = false,
        banned_at     = null,
        banned_until  = null,
        banned_reason = '',
        banned_by     = '',
        cheat_strikes = 0
    where player_id = v_pid;

  return jsonb_build_object('ok', true, 'data', jsonb_build_object('player_id', v_pid, 'name', v_tname));
end;
$$;

revoke all on function public.rl_admin_unban_player(text, text) from public;
grant execute on function public.rl_admin_unban_player(text, text) to anon, authenticated;

drop function if exists public.rl_admin_anticheat_logs(text);

create or replace function public.rl_admin_anticheat_logs(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth    text;
  v_has_pub boolean := false;
  v_rows    jsonb;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then return jsonb_build_object('ok', false, 'error', v_auth); end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rl_players' and column_name = 'public_id'
  ) into v_has_pub;

  if v_has_pub then
    execute $q$
      select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
      from (
        select
          l.id, l.player_id, p.public_id, l.player_name, l.cheat_type, l.severity,
          l.details, l.auto_banned, l.created_at,
          coalesce(p.banned, false) as is_banned
        from public.rl_anticheat_logs l
        left join public.rl_players p on p.player_id = l.player_id
        order by l.created_at desc
        limit 100
      ) t
    $q$ into v_rows;
  else
    select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
    into v_rows
    from (
      select
        l.id, l.player_id, null::bigint as public_id, l.player_name, l.cheat_type, l.severity,
        l.details, l.auto_banned, l.created_at,
        coalesce(p.banned, false) as is_banned
      from public.rl_anticheat_logs l
      left join public.rl_players p on p.player_id = l.player_id
      order by l.created_at desc
      limit 100
    ) t;
  end if;

  return jsonb_build_object('ok', true, 'data', coalesce(v_rows, '[]'::jsonb));
end;
$$;

revoke all on function public.rl_admin_anticheat_logs(text) from public;
grant execute on function public.rl_admin_anticheat_logs(text) to anon, authenticated;

-- 11) تحديث دوال الأدمن للعرض: overview + players + reports (تُظهر المحظورين ومؤشرات الغش)
create or replace function public.rl_admin_overview(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth  text;
  v_res   jsonb;
  v_tp    int := 0; v_a24 int := 0; v_on int := 0; v_tc bigint := 0;
  v_tg    bigint := 0; v_tw bigint := 0; v_tr bigint := 0;
  v_bp    int := 0; v_ac int := 0;
  v_or    int := 0; v_ar int := 0; v_pg int := 0; v_cg int := 0;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then return jsonb_build_object('ok', false, 'error', v_auth); end if;

  select
    count(*),
    count(*) filter (where last_seen > now() - interval '24 hours' or updated_at > now() - interval '24 hours'),
    count(*) filter (where last_seen > now() - interval '75 seconds' and not banned),
    coalesce(sum(case when (wallet->>'coins') ~ '^[0-9]+$' then (wallet->>'coins')::bigint else 0 end), 0),
    coalesce(sum(rounds), 0),
    count(*) filter (where banned = true and (banned_until is null or banned_until > now()))
  into v_tp, v_a24, v_on, v_tc, v_tr, v_bp
  from public.rl_players;

  select count(*) filter (where mode = 'room'), count(*) filter (where mode = 'room' and won)
  into v_tg, v_tw from public.rl_results;

  select count(*) filter (where status = 'open'), count(*) into v_or, v_ar from public.rl_reports;
  select count(*) filter (where not claimed), count(*) filter (where claimed) into v_pg, v_cg from public.rl_gifts;
  select count(*) into v_ac from public.rl_anticheat_logs;

  v_res := jsonb_build_object(
    'total_players', v_tp, 'active_24h', v_a24, 'online_now', v_on,
    'total_coins', v_tc, 'total_games', v_tg, 'total_wins', v_tw, 'total_rounds', v_tr,
    'open_reports', v_or, 'all_reports', v_ar, 'pending_gifts', v_pg, 'claimed_gifts', v_cg,
    'banned_players', v_bp, 'anticheat_count', v_ac
  );
  return jsonb_build_object('ok', true, 'data', v_res);
end;
$$;

revoke all on function public.rl_admin_overview(text) from public;
grant execute on function public.rl_admin_overview(text) to anon, authenticated;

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
  v_auth    text;
  v_q       text := btrim(coalesce(p_q, ''));
  v_like    text := '%' || replace(replace(replace(btrim(coalesce(p_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_lim     int  := greatest(1, least(coalesce(p_limit, 100), 250));
  v_has_pub boolean := false;
  v_rows    jsonb;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then return jsonb_build_object('ok', false, 'error', v_auth); end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rl_players' and column_name = 'public_id'
  ) into v_has_pub;

  if v_has_pub then
    execute $q$
      select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
      from (
        select
          p.player_id, p.public_id, p.name, p.avatar, p.xp,
          (floor(p.xp / 100.0)::int + 1) as level,
          (case when (p.wallet->>'coins') ~ '^[0-9]+$' then (p.wallet->>'coins')::int else 0 end) as coins,
          count(r.id) filter (where r.mode = 'room') as games,
          count(r.id) filter (where r.mode = 'room' and r.won) as wins,
          p.rounds,
          (case when (p.wallet->>'frasha') ~ '^[0-9]+$' then (p.wallet->>'frasha')::int else 0 end) as frasha,
          case when jsonb_typeof(p.wallet->'owned') = 'array' then jsonb_array_length(p.wallet->'owned') else 2 end as owned_count,
          coalesce(p.wallet->>'frame', 'default') as frame,
          coalesce(p.wallet->>'cardBack', 'cb-default') as card_back,
          coalesce(p.last_seen > now() - interval '75 seconds' and not p.banned, false) as online,
          coalesce(p.banned and (p.banned_until is null or p.banned_until > now()), false) as banned,
          p.banned_until, p.banned_reason, p.banned_by, coalesce(p.cheat_strikes, 0) as cheat_strikes,
          p.last_seen, p.updated_at
        from public.rl_players p
        left join public.rl_results r on r.player_id = p.player_id
        where $1 = ''
           or p.name ilike $2 escape '\'
           or p.public_id::text like $2 escape '\'
           or p.player_id ilike $2 escape '\'
        group by p.player_id, p.public_id, p.name, p.avatar, p.xp, p.wallet, p.rounds,
                 p.banned, p.banned_until, p.banned_reason, p.banned_by, p.cheat_strikes, p.last_seen, p.updated_at
        order by p.banned desc, p.updated_at desc, p.xp desc
        limit $3
      ) t
    $q$ into v_rows using v_q, v_like, v_lim;
  else
    select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
    into v_rows
    from (
      select
        p.player_id, null::bigint as public_id, p.name, p.avatar, p.xp,
        (floor(p.xp / 100.0)::int + 1) as level,
        (case when (p.wallet->>'coins') ~ '^[0-9]+$' then (p.wallet->>'coins')::int else 0 end) as coins,
        count(r.id) filter (where r.mode = 'room') as games,
        count(r.id) filter (where r.mode = 'room' and r.won) as wins,
        p.rounds,
        (case when (p.wallet->>'frasha') ~ '^[0-9]+$' then (p.wallet->>'frasha')::int else 0 end) as frasha,
        case when jsonb_typeof(p.wallet->'owned') = 'array' then jsonb_array_length(p.wallet->'owned') else 2 end as owned_count,
        coalesce(p.wallet->>'frame', 'default') as frame,
        coalesce(p.wallet->>'cardBack', 'cb-default') as card_back,
        coalesce(p.last_seen > now() - interval '75 seconds' and not p.banned, false) as online,
        coalesce(p.banned and (p.banned_until is null or p.banned_until > now()), false) as banned,
        p.banned_until, p.banned_reason, p.banned_by, coalesce(p.cheat_strikes, 0) as cheat_strikes,
        p.last_seen, p.updated_at
      from public.rl_players p
      left join public.rl_results r on r.player_id = p.player_id
      where v_q = '' or p.name ilike v_like escape '\' or p.player_id ilike v_like escape '\'
      group by p.player_id, p.name, p.avatar, p.xp, p.wallet, p.rounds,
               p.banned, p.banned_until, p.banned_reason, p.banned_by, p.cheat_strikes, p.last_seen, p.updated_at
      order by p.banned desc, p.updated_at desc, p.xp desc
      limit v_lim
    ) t;
  end if;

  return jsonb_build_object('ok', true, 'data', coalesce(v_rows, '[]'::jsonb));
end;
$$;

revoke all on function public.rl_admin_players(text, text, int) from public;
grant execute on function public.rl_admin_players(text, text, int) to anon, authenticated;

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
  v_auth    text;
  v_has_pub boolean := false;
  v_rows    jsonb;
begin
  v_auth := public.rl_admin_auth_status(p_key);
  if v_auth <> 'ok' then return jsonb_build_object('ok', false, 'error', v_auth); end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rl_players' and column_name = 'public_id'
  ) into v_has_pub;

  if v_has_pub then
    execute $q$
      select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
      from (
        select
          rp.id, rp.reporter_id, rep.public_id as reporter_public_id, rp.reporter_name,
          rp.target_id, tgt.public_id as target_public_id, rp.target_name,
          coalesce(tgt.banned and (tgt.banned_until is null or tgt.banned_until > now()), false) as target_banned,
          rp.reason, rp.details, rp.status, rp.created_at, rp.resolved_at
        from public.rl_reports rp
        left join public.rl_players rep on rep.player_id = rp.reporter_id
        left join public.rl_players tgt on tgt.player_id = rp.target_id
        where $1 = 'all' or rp.status = $1
        order by (rp.status = 'open') desc, rp.created_at desc
        limit 100
      ) t
    $q$ into v_rows using p_status;
  else
    select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
    into v_rows
    from (
      select
        rp.id, rp.reporter_id, null::bigint as reporter_public_id, rp.reporter_name,
        rp.target_id, null::bigint as target_public_id, rp.target_name,
        coalesce(tgt.banned and (tgt.banned_until is null or tgt.banned_until > now()), false) as target_banned,
        rp.reason, rp.details, rp.status, rp.created_at, rp.resolved_at
      from public.rl_reports rp
      left join public.rl_players tgt on tgt.player_id = rp.target_id
      where p_status = 'all' or rp.status = p_status
      order by (rp.status = 'open') desc, rp.created_at desc
      limit 100
    ) t;
  end if;

  return jsonb_build_object('ok', true, 'data', coalesce(v_rows, '[]'::jsonb));
end;
$$;

revoke all on function public.rl_admin_reports(text, text) from public;
grant execute on function public.rl_admin_reports(text, text) to anon, authenticated;
