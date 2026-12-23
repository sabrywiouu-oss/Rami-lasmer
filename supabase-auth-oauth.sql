-- LASMER GAMING — تسجيل الدخول (اسم ومدباس) + الدخول والربط بـ Google و Facebook
-- آمن 100%: لا يمسح أي حساب أو بيانات قديمة ولا يلمس إعدادات الأدمن.
-- الصق هذا الملف في: Supabase > SQL Editor > New query، ثم اضغط Run.

-- 1) أعمدة الربط مع Google / Facebook (مقفولة بـ RLS ولا تظهر للعموم)
alter table public.rl_players
  add column if not exists auth_uid      uuid,
  add column if not exists auth_provider text,
  add column if not exists auth_email    text,
  add column if not exists auth_skey     text;

create unique index if not exists rl_players_auth_uid_uidx
  on public.rl_players (auth_uid)
  where auth_uid is not null;

-- 2) التحقق من تسجيل الدخول بالاسم والمدباس (يتحقق من تطابق المعرف والتوكن فقط)
drop function if exists public.rl_verify_login(text, text);

create or replace function public.rl_verify_login(
  p_id    text,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.rl_players%rowtype;
  v_ban boolean := false;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{16}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;

  select * into v_row
  from public.rl_players
  where player_id = p_id and token = p_token;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;

  v_ban := public.rl_is_banned(v_row.player_id);

  return jsonb_build_object(
    'ok', true,
    'name', v_row.name,
    'public_id', v_row.public_id,
    'avatar', v_row.avatar,
    'wallet', coalesce(v_row.wallet, '{}'::jsonb),
    'provider', coalesce(nullif(v_row.auth_provider, ''), 'local'),
    'email', coalesce(v_row.auth_email, ''),
    'banned', v_ban,
    'banned_until', case when v_ban then v_row.banned_until else null end,
    'banned_reason', case when v_ban then coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة') else '' end,
    'banned_by', case when v_ban then coalesce(v_row.banned_by, '') else '' end
  );
end;
$$;

revoke all on function public.rl_verify_login(text, text) from public;
grant execute on function public.rl_verify_login(text, text) to anon, authenticated;

-- 3) الدخول أو إنشاء حساب أو ربط حساب موجود بـ Google / Facebook
-- يعتمد على auth.uid() من توكن Supabase الموثق (لا يمكن تزويره من المتصفح)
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
  v_prov  text := 'google';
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

  -- قراءة المزود والإيميل من auth.users الموثق داخلياً
  begin
    select
      coalesce(nullif(raw_app_meta_data->>'provider', ''), 'google'),
      coalesce(email, '')
    into v_prov, v_email
    from auth.users
    where id = v_uid;
  exception when others then
    v_prov := 'google';
    v_email := '';
  end;

  if v_prov not in ('google', 'facebook') then
    v_prov := coalesce(nullif(left(v_prov, 20), ''), 'google');
  end if;
  v_email := left(btrim(coalesce(v_email, '')), 120);

  -- أ) إذا الحساب مربوط مسبقاً بهذا Google/Facebook -> نرجعولو بياناتو مباشرة
  select * into v_row
  from public.rl_players
  where auth_uid = v_uid;

  if found then
    -- إذا كان يحاول يربط حساب آخر بهاذ الـ Google/Facebook المربوط أصلاً
    if p_bind_id is not null and p_bind_id <> '' and p_bind_id <> v_row.player_id then
      return jsonb_build_object('ok', false, 'error', 'already_linked', 'existing_name', v_row.name);
    end if;

    v_ban := public.rl_is_banned(v_row.player_id);
    if v_ban then
      return jsonb_build_object(
        'ok', false,
        'error', 'account_banned',
        'banned_until', v_row.banned_until,
        'banned_reason', coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة'),
        'banned_by', coalesce(v_row.banned_by, '')
      );
    end if;

    -- نضمن وجود مفتاح استرجاع محفوظ
    v_skey := v_row.auth_skey;
    if v_skey is null or char_length(v_skey) < 32 then
      if p_bind_skey is not null and left(encode(digest(p_bind_skey, 'sha256'), 'hex'), 16) = v_row.player_id then
        v_skey := p_bind_skey;
        update public.rl_players set auth_skey = v_skey, auth_provider = v_prov, auth_email = v_email where player_id = v_row.player_id;
      end if;
    end if;

    return jsonb_build_object(
      'ok', true,
      'is_new', false,
      'linked', false,
      'skey', v_skey,
      'name', v_row.name,
      'public_id', v_row.public_id,
      'avatar', v_row.avatar,
      'wallet', coalesce(v_row.wallet, '{}'::jsonb),
      'provider', v_prov,
      'email', v_email
    );
  end if;

  -- ب) ربط حساب اسم ومدباس موجود حالياً بـ Google/Facebook (يبقى نفس الرصيد و ID!)
  if p_bind_id is not null and p_bind_token is not null and p_bind_skey is not null
     and p_bind_id ~ '^[0-9a-f]{16}$'
     and p_bind_token ~ '^[0-9a-f]{64}$'
     and char_length(p_bind_skey) between 32 and 128
     and left(encode(digest(p_bind_skey, 'sha256'), 'hex'), 16) = p_bind_id
     and encode(digest('rl:' || p_bind_skey, 'sha256'), 'hex') = p_bind_token then

    select * into v_row
    from public.rl_players
    where player_id = p_bind_id and token = p_bind_token;

    if found then
      if v_row.auth_uid is not null and v_row.auth_uid <> v_uid then
        return jsonb_build_object('ok', false, 'error', 'player_already_linked');
      end if;

      if public.rl_is_banned(v_row.player_id) then
        return jsonb_build_object(
          'ok', false,
          'error', 'account_banned',
          'banned_until', v_row.banned_until,
          'banned_reason', coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة'),
          'banned_by', coalesce(v_row.banned_by, '')
        );
      end if;

      update public.rl_players
        set auth_uid      = v_uid,
            auth_provider = v_prov,
            auth_email    = v_email,
            auth_skey     = p_bind_skey,
            updated_at    = now()
        where player_id = v_row.player_id
        returning * into v_row;

      return jsonb_build_object(
        'ok', true,
        'is_new', false,
        'linked', true,
        'skey', p_bind_skey,
        'name', v_row.name,
        'public_id', v_row.public_id,
        'avatar', v_row.avatar,
        'wallet', coalesce(v_row.wallet, '{}'::jsonb),
        'provider', v_prov,
        'email', v_email
      );
    end if;
  end if;

  -- ج) حساب جديد بـ Google / Facebook: نصنعلو مفتاح واسم فريد وID رقمي تلقائي
  v_skey := encode(gen_random_bytes(32), 'hex');
  v_pid  := left(encode(digest(v_skey, 'sha256'), 'hex'), 16);
  v_tok  := encode(digest('rl:' || v_skey, 'sha256'), 'hex');

  v_base := left(btrim(regexp_replace(regexp_replace(coalesce(p_name_hint, ''), '[<>&"'']', '', 'g'), '\s+', ' ', 'g')), 12);
  if v_base = '' then v_base := 'لاعب'; end if;
  v_name := v_base;

  loop
    begin
      insert into public.rl_players (player_id, token, name, auth_uid, auth_provider, auth_email, auth_skey)
      values (v_pid, v_tok, v_name, v_uid, v_prov, v_email, v_skey)
      returning * into v_row;
      exit;
    exception when unique_violation then
      v_i := v_i + 1;
      if v_i > 12 then
        return jsonb_build_object('ok', false, 'error', 'name_collision');
      end if;
      v_suf := (10 + floor(random() * 989)::int)::text;
      v_name := left(v_base, greatest(1, 12 - char_length(v_suf))) || v_suf;
    end;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'is_new', true,
    'linked', false,
    'skey', v_skey,
    'name', v_row.name,
    'public_id', v_row.public_id,
    'avatar', null,
    'wallet', '{}'::jsonb,
    'provider', v_prov,
    'email', v_email
  );
end;
$$;

revoke all on function public.rl_oauth_login(text, text, text, text) from public;
grant execute on function public.rl_oauth_login(text, text, text, text) to authenticated;
