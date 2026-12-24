-- LASMER GAMING — دخول Google فقط + ربط الحسابات القديمة + قفل 1 Gmail لكل حساب
-- آمن: ما يفسّخ حتى حساب ولا يمسّ فلوس ولا مشتريات ولا إعدادات الأدمن.
-- الصق هذا الملف في: Supabase > SQL Editor > New query، ثم Run.

alter table public.rl_players
  add column if not exists auth_uid        uuid,
  add column if not exists auth_provider   text,
  add column if not exists auth_email      text,
  add column if not exists auth_skey       text,
  add column if not exists onboarding_done boolean not null default true;

create unique index if not exists rl_players_auth_uid_uidx
  on public.rl_players (auth_uid)
  where auth_uid is not null;

create unique index if not exists rl_players_auth_email_uidx
  on public.rl_players (lower(btrim(auth_email)))
  where auth_email is not null and btrim(auth_email) <> '';

-- قفل نهائي داخل قاعدة البيانات: بعد ما يتربط حساب بـ Google، ما يتبدّلش لا auth_uid لا الإيميل ولا المزوّد
create or replace function public.rl_lock_google_binding()
returns trigger
language plpgsql
as $$
begin
  if old.auth_provider = 'google' and old.auth_uid is not null then
    if new.auth_uid is distinct from old.auth_uid then
      raise exception 'google_binding_locked';
    end if;
    if new.auth_provider is distinct from 'google' then
      raise exception 'google_binding_locked';
    end if;
    if old.auth_email is not null and btrim(old.auth_email) <> ''
       and lower(btrim(coalesce(new.auth_email, ''))) <> lower(btrim(old.auth_email)) then
      raise exception 'google_binding_locked';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_rl_lock_google_binding on public.rl_players;
create trigger trg_rl_lock_google_binding
  before update on public.rl_players
  for each row execute function public.rl_lock_google_binding();

-- 1) التحقّق من حساب قديم (اسم ومدباس) باش يتربط بـ Google — ما يرجّعش الإيميل أبداً
drop function if exists public.rl_verify_login(text, text);
create or replace function public.rl_verify_login(p_id text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.rl_players%rowtype;
  v_ban boolean := false;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' or p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;

  select * into v_row from public.rl_players where player_id = p_id and token = p_token;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;

  v_ban := public.rl_is_banned(v_row.player_id);
  if v_ban then
    return jsonb_build_object(
      'ok', false, 'error', 'account_banned',
      'banned_until', v_row.banned_until,
      'banned_reason', coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة'),
      'banned_by', coalesce(v_row.banned_by, '')
    );
  end if;

  if v_row.auth_provider = 'google' and v_row.auth_uid is not null then
    return jsonb_build_object('ok', false, 'error', 'already_linked_google', 'name', v_row.name);
  end if;

  return jsonb_build_object(
    'ok', true,
    'must_link_google', true,
    'name', v_row.name,
    'public_id', v_row.public_id,
    'avatar', v_row.avatar,
    'wallet', coalesce(v_row.wallet, '{}'::jsonb),
    'provider', coalesce(nullif(v_row.auth_provider, ''), 'local')
  );
end;
$$;
revoke all on function public.rl_verify_login(text, text) from public;
grant execute on function public.rl_verify_login(text, text) to anon, authenticated;

-- 2) الدخول / إنشاء حساب / ربط حساب قديم بـ Google فقط (بلا إرجاع الإيميل)
drop function if exists public.rl_oauth_login(text, text, text, text);
create or replace function public.rl_oauth_login(
  p_bind_id    text default null,
  p_bind_token text default null,
  p_bind_skey  text default null,
  p_name_hint  text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid   uuid := auth.uid();
  v_prov  text := '';
  v_email text := '';
  v_row   public.rl_players%rowtype;
  v_skey  text;
  v_pid   text;
  v_tok   text;
  v_base  text;
  v_name  text;
  v_suf   text;
  v_i     int := 0;
  v_ban   boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  select lower(coalesce(raw_app_meta_data->>'provider', '')),
         lower(left(btrim(coalesce(email, '')), 120))
    into v_prov, v_email
    from auth.users where id = v_uid;

  -- أ) حساب مربوط أصلاً بهذا المستخدم
  select * into v_row from public.rl_players where auth_uid = v_uid;
  if found then
    v_ban := public.rl_is_banned(v_row.player_id);
    if v_ban then
      return jsonb_build_object(
        'ok', false, 'error', 'account_banned',
        'banned_until', v_row.banned_until,
        'banned_reason', coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة'),
        'banned_by', coalesce(v_row.banned_by, '')
      );
    end if;

    -- حساب قديم بـ Facebook -> نرجّعو بياناتو باش يربطو بـ Google فوراً
    if v_prov = 'facebook' and v_row.auth_provider is distinct from 'google' then
      return jsonb_build_object(
        'ok', true, 'legacy_must_link', true, 'provider', 'facebook',
        'skey', v_row.auth_skey, 'name', v_row.name, 'public_id', v_row.public_id,
        'avatar', v_row.avatar, 'wallet', coalesce(v_row.wallet, '{}'::jsonb)
      );
    end if;

    if v_prov <> 'google' then
      return jsonb_build_object('ok', false, 'error', 'google_only');
    end if;

    if p_bind_id is not null and p_bind_id <> '' and p_bind_id <> v_row.player_id then
      return jsonb_build_object('ok', false, 'error', 'already_linked');
    end if;

    v_skey := v_row.auth_skey;
    if (v_skey is null or char_length(v_skey) < 32)
       and p_bind_skey is not null
       and left(encode(digest(p_bind_skey, 'sha256'), 'hex'), 16) = v_row.player_id then
      v_skey := p_bind_skey;
      update public.rl_players set auth_skey = v_skey where player_id = v_row.player_id;
    end if;

    return jsonb_build_object(
      'ok', true, 'is_new', false, 'linked', false,
      'onboarding_done', coalesce(v_row.onboarding_done, true),
      'skey', v_skey, 'name', v_row.name, 'public_id', v_row.public_id,
      'avatar', v_row.avatar, 'wallet', coalesce(v_row.wallet, '{}'::jsonb),
      'provider', 'google'
    );
  end if;

  -- من هنا لازم يكون الدخول بـ Google فقط (منع إنشاء أي حساب Facebook أو غيرو جديد)
  if v_prov <> 'google' then
    return jsonb_build_object('ok', false, 'error', 'google_only');
  end if;

  if v_email <> '' and exists (
    select 1 from public.rl_players where lower(btrim(auth_email)) = v_email
  ) then
    return jsonb_build_object('ok', false, 'error', 'email_already_used');
  end if;

  -- ب) ربط حساب قديم موثّق بهذا Gmail نهائياً
  if p_bind_id is not null and p_bind_token is not null and p_bind_skey is not null
     and p_bind_id ~ '^[0-9a-f]{16}$' and p_bind_token ~ '^[0-9a-f]{64}$'
     and char_length(p_bind_skey) between 32 and 128
     and left(encode(digest(p_bind_skey, 'sha256'), 'hex'), 16) = p_bind_id
     and encode(digest('rl:' || p_bind_skey, 'sha256'), 'hex') = p_bind_token then
    select * into v_row from public.rl_players where player_id = p_bind_id and token = p_bind_token;
    if found then
      if v_row.auth_provider = 'google' and v_row.auth_uid is not null and v_row.auth_uid <> v_uid then
        return jsonb_build_object('ok', false, 'error', 'player_already_linked');
      end if;
      if public.rl_is_banned(v_row.player_id) then
        return jsonb_build_object(
          'ok', false, 'error', 'account_banned',
          'banned_until', v_row.banned_until,
          'banned_reason', coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة'),
          'banned_by', coalesce(v_row.banned_by, '')
        );
      end if;

      update public.rl_players
        set auth_uid = v_uid, auth_provider = 'google', auth_email = nullif(v_email, ''),
            auth_skey = p_bind_skey, onboarding_done = true, updated_at = now()
        where player_id = v_row.player_id
        returning * into v_row;

      return jsonb_build_object(
        'ok', true, 'is_new', false, 'linked', true, 'onboarding_done', true,
        'skey', p_bind_skey, 'name', v_row.name, 'public_id', v_row.public_id,
        'avatar', v_row.avatar, 'wallet', coalesce(v_row.wallet, '{}'::jsonb),
        'provider', 'google'
      );
    end if;
  end if;

  -- ج) حساب Google جديد -> onboarding_done = false باش يختار اسمو وصورتو
  v_skey := encode(gen_random_bytes(32), 'hex');
  v_pid  := left(encode(digest(v_skey, 'sha256'), 'hex'), 16);
  v_tok  := encode(digest('rl:' || v_skey, 'sha256'), 'hex');
  v_base := left(btrim(regexp_replace(regexp_replace(coalesce(p_name_hint, ''), '[<>&"'']', '', 'g'), '\s+', ' ', 'g')), 10);
  if v_base = '' then v_base := 'لاعب'; end if;
  v_name := v_base;

  loop
    begin
      insert into public.rl_players (player_id, token, name, auth_uid, auth_provider, auth_email, auth_skey, onboarding_done)
      values (v_pid, v_tok, v_name, v_uid, 'google', nullif(v_email, ''), v_skey, false)
      returning * into v_row;
      exit;
    exception when unique_violation then
      v_i := v_i + 1;
      if v_i > 12 then return jsonb_build_object('ok', false, 'error', 'name_collision'); end if;
      v_suf := (10 + floor(random() * 989)::int)::text;
      v_name := left(v_base, greatest(1, 12 - char_length(v_suf))) || v_suf;
    end;
  end loop;

  return jsonb_build_object(
    'ok', true, 'is_new', true, 'linked', false, 'onboarding_done', false,
    'skey', v_skey, 'name', v_row.name, 'public_id', v_row.public_id,
    'avatar', null, 'wallet', '{}'::jsonb, 'provider', 'google'
  );
end;
$$;
revoke all on function public.rl_oauth_login(text, text, text, text) from public;
grant execute on function public.rl_oauth_login(text, text, text, text) to authenticated;

-- 3) حفظ الاسم والصورة الدائرية الاختيارية بعد أول دخول بـ Google
drop function if exists public.rl_complete_onboarding(text, text);
create or replace function public.rl_complete_onboarding(p_name text, p_avatar text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid  uuid := auth.uid();
  v_row  public.rl_players%rowtype;
  v_name text;
  v_av   text := null;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  select * into v_row from public.rl_players where auth_uid = v_uid and auth_provider = 'google';
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;

  v_name := left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[<>&"'']', '', 'g'), '\s+', ' ', 'g')), 12);
  if char_length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  if exists (
    select 1 from public.rl_players
    where lower(btrim(name)) = lower(btrim(v_name)) and player_id <> v_row.player_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end if;

  if p_avatar is not null and p_avatar <> '' then
    if char_length(p_avatar) > 160000 or p_avatar !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then
      return jsonb_build_object('ok', false, 'error', 'invalid_avatar');
    end if;
    v_av := p_avatar;
  end if;

  update public.rl_players
    set name = v_name, avatar = coalesce(v_av, avatar), onboarding_done = true, updated_at = now()
    where player_id = v_row.player_id
    returning * into v_row;

  return jsonb_build_object('ok', true, 'name', v_row.name, 'avatar', v_row.avatar);
end;
$$;
revoke all on function public.rl_complete_onboarding(text, text) from public;
grant execute on function public.rl_complete_onboarding(text, text) to authenticated;
