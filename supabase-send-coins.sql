-- LASMER GAMING — تحويل الكوينز بين الأصحاب (آمن 100% ومقيّد من السيرفر)
-- آمن: لا يمسح أي حساب أو بيانات قديمة ولا يغيّر كلمة سر الأدمن!
-- الصق هذا الملف في: Supabase > SQL Editor > New query، ثم اضغط Run.

-- 1) جدول سجل التحويلات (مغلق على العامة — لا يقرؤه ولا يكتبه إلا السيرفر عبر الدوال)
create table if not exists public.rl_transfers (
  id          uuid primary key default gen_random_uuid(),
  sender_id   text not null references public.rl_players(player_id) on delete cascade,
  sender_name text not null default '',
  target_id   text not null references public.rl_players(player_id) on delete cascade,
  target_name text not null default '',
  amount      int  not null check (amount between 10 and 5000),
  message     text not null default '' check (char_length(message) <= 120),
  created_at  timestamptz not null default now()
);

create index if not exists rl_transfers_sender_idx on public.rl_transfers (sender_id, created_at desc);
create index if not exists rl_transfers_target_idx on public.rl_transfers (target_id, created_at desc);

alter table public.rl_transfers enable row level security;
revoke all on public.rl_transfers from anon, authenticated;

-- 2) دالة إرسال الكوينز لصديق (معرّف رقمي مثل 100002 أو معرّف الصديق الداخلي 16 hex)
-- التحقق من الهوية والرصيد والخصم وإضافة الهدية كلّها داخل عملية وحدة آمنة (transaction)
drop function if exists public.rl_send_coins(text, text, text, int, text);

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
as $$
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
  -- التحقق من المدخلات
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_amount is null or p_amount < 10 then
    return jsonb_build_object('ok', false, 'error', 'amount_too_small');
  end if;
  if p_amount > 5000 then
    return jsonb_build_object('ok', false, 'error', 'amount_too_large');
  end if;

  -- قفل صف المرسل لمنع الإرسال المزدوج بنفس اللحظة
  select * into v_sender
  from public.rl_players
  where player_id = p_id and token = p_token
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  -- التحقق هل عمود public_id موجود (يعمل سواءً شغّلت ملف المعرّف الرقمي أم لا)
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rl_players'
      and column_name = 'public_id'
  ) into v_has_pub;

  -- البحث عن المستلم بالرقم فقط (100002) أو بالمعرّف الداخلي (16 hex)
  if v_raw_target ~ '^[0-9]{1,12}$' then
    if not v_has_pub then
      return jsonb_build_object('ok', false, 'error', 'numeric_id_not_ready');
    end if;
    execute 'select player_id, name, public_id from public.rl_players where public_id = $1'
      into v_target_id, v_target_name, v_target_pub
      using v_raw_target::bigint;
  elsif v_raw_target ~ '^[0-9a-f]{16}$' then
    if v_has_pub then
      execute 'select player_id, name, public_id from public.rl_players where player_id = $1'
        into v_target_id, v_target_name, v_target_pub
        using v_raw_target;
    else
      select player_id, name, null::bigint
        into v_target_id, v_target_name, v_target_pub
        from public.rl_players
        where player_id = v_raw_target;
    end if;
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  if v_target_id is null then
    return jsonb_build_object('ok', false, 'error', 'player_not_found');
  end if;

  if v_target_id = v_sender.player_id then
    return jsonb_build_object('ok', false, 'error', 'self_transfer');
  end if;

  -- حدود الحماية ضد السبام والاستغلال
  select
    count(*) filter (where created_at > now() - interval '1 hour'),
    coalesce(sum(amount) filter (where created_at > now() - interval '24 hours'), 0),
    max(created_at)
  into v_sent_hour, v_sent_day, v_last_sent
  from public.rl_transfers
  where sender_id = v_sender.player_id;

  if v_last_sent is not null and v_last_sent > now() - interval '10 seconds' then
    return jsonb_build_object('ok', false, 'error', 'cooldown');
  end if;
  if v_sent_hour >= 10 then
    return jsonb_build_object('ok', false, 'error', 'hourly_limit');
  end if;
  if v_sent_day + p_amount > 10000 then
    return jsonb_build_object('ok', false, 'error', 'daily_limit', 'remaining', greatest(0, 10000 - v_sent_day));
  end if;

  -- فحص الرصيد الفعلي في السيرفر وخصم المبلغ
  if v_sender.wallet is not null and jsonb_typeof(v_sender.wallet) = 'object'
     and (v_sender.wallet->>'coins') ~ '^[0-9]+$' then
    v_bal := (v_sender.wallet->>'coins')::int;
  else
    v_bal := 0;
  end if;

  if v_bal < p_amount then
    return jsonb_build_object('ok', false, 'error', 'insufficient_funds', 'balance', v_bal);
  end if;

  v_new_bal := v_bal - p_amount;

  update public.rl_players
    set wallet = jsonb_set(
                   jsonb_set(
                     coalesce(wallet, '{}'::jsonb),
                     '{coins}',
                     to_jsonb(v_new_bal),
                     true
                   ),
                   '{updatedAt}',
                   to_jsonb((extract(epoch from now()) * 1000)::bigint),
                   true
                 ),
        wallet_updated_at = now(),
        updated_at        = now()
    where player_id = v_sender.player_id;

  -- تسجيل التحويل في السجل
  insert into public.rl_transfers (sender_id, sender_name, target_id, target_name, amount, message)
  values (v_sender.player_id, v_sender.name, v_target_id, v_target_name, p_amount, v_msg);

  -- إضافة المبلغ كهدية للمستلم (يوصلو تلقائياً وقت يفتح اللعبة أو بعد ثواني إن كان فاتحها)
  v_gift_msg := left(
    case
      when v_msg <> '' then 'تحويل من ' || v_sender.name || ': ' || v_msg
      else 'تحويل من ' || v_sender.name
    end,
    180
  );

  insert into public.rl_gifts (target_id, target_name, coins, item_id, message)
  values (v_target_id, v_target_name, p_amount, null, v_gift_msg);

  return jsonb_build_object(
    'ok', true,
    'new_balance', v_new_bal,
    'amount', p_amount,
    'target_name', v_target_name,
    'target_public_id', v_target_pub,
    'daily_remaining', greatest(0, 10000 - (v_sent_day + p_amount))
  );
end;
$$;

revoke all on function public.rl_send_coins(text, text, text, int, text) from public;
grant execute on function public.rl_send_coins(text, text, text, int, text) to anon, authenticated;

-- 3) دالة سجل تحويلات اللاعب (اللي بعثها واللي وصلتو)
drop function if exists public.rl_my_transfers(text, text);

create or replace function public.rl_my_transfers(
  p_id    text,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok   int := 0;
  v_rows jsonb;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then return '[]'::jsonb; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return '[]'::jsonb; end if;

  select 1 into v_ok
  from public.rl_players
  where player_id = p_id and token = p_token;

  if v_ok is distinct from 1 then return '[]'::jsonb; end if;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb)
  into v_rows
  from (
    select
      tr.id,
      case when tr.sender_id = p_id then 'out' else 'in' end as dir,
      case when tr.sender_id = p_id then tr.target_name else tr.sender_name end as peer_name,
      tr.amount,
      tr.message,
      tr.created_at
    from public.rl_transfers tr
    where tr.sender_id = p_id or tr.target_id = p_id
    order by tr.created_at desc
    limit 25
  ) t;

  return coalesce(v_rows, '[]'::jsonb);
end;
$$;

revoke all on function public.rl_my_transfers(text, text) from public;
grant execute on function public.rl_my_transfers(text, text) to anon, authenticated;
