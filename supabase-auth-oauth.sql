-- LASMER GAMING — تسجيل الدخول (اسم ومدباس) + الدخول والربط النهائي 1-لـ-1 بـ Google و Facebook
-- آمن 100%: لا يمسح أي حساب أو بيانات قديمة ولا يلمس إعدادات الأدمن.
-- الصق هذا الملف كامل في: Supabase > SQL Editor > New query، ثم اضغط Run.

create extension if not exists pgcrypto with schema extensions;

-- 1) أعمدة الربط مع Google / Facebook (مقفولة بـ RLS ولا تظهر للعموم)
alter table public.rl_players
  add column if not exists auth_uid      uuid,
  add column if not exists auth_provider text,
  add column if not exists auth_email    text,
  add column if not exists auth_skey     text;

-- توحيد الإيميلات المحفوظة مسبقاً (حروف صغيرة بدون مسافات)
update public.rl_players
  set auth_email = lower(btrim(auth_email))
  where auth_email is not null and auth_email <> lower(btrim(auth_email));

-- منع ربط نفس حساب Google/Facebook (auth_uid) بأكثر من لاعب
create unique index if not exists rl_players_auth_uid_uidx
  on public.rl_players (auth_uid)
  where auth_uid is not null;

-- منع ربط نفس الإيميل (Gmail/Email) بأكثر من لاعب (حتى لو اختلف auth_uid)
do $$
declare
  v_dups int := 0;
begin
  select count(*) into v_dups from (
    select lower(btrim(auth_email))
    from public.rl_players
    where auth_email is not null and btrim(auth_email) <> ''
    group by lower(btrim(auth_email))
    having count(*) > 1
  ) d;

  if v_dups > 0 then
    raise notice 'تحذير: يوجد % إيميل مكرر مسبقاً في rl_players. نظّف التكرارات ثم أعد تشغيل هذا الملف لتفعيل فهرس الإيميل الفريد.', v_dups;
  else
    execute 'create unique index if not exists rl_players_auth_email_uidx on public.rl_players (lower(btrim(auth_email))) where auth_email is not null and btrim(auth_email) <> ''''';
  end if;
end;
$$;

-- التأكد من وجود فهرس الاسم الفريد (غير حساس لحالة الحروف أو المسافات الزائدة)
do $$
declare
  v_name_dups int := 0;
begin
  select count(*) into v_name_dups from (
    select lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))
    from public.rl_players
    group by lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))
    having count(*) > 1
  ) d;

  if v_name_dups > 0 then
    raise notice 'تحذير: يوجد % اسم مكرر مسبقاً في rl_players. شغّل supabase-full.sql أو نظّف الأسماء المكررة لتفعيل فهرس الاسم الفريد.', v_name_dups;
  else
    execute 'create unique index if not exists rl_players_name_unique_idx on public.rl_players (lower(regexp_replace(btrim(name), ''\s+'', '' '', ''g'')))';
  end if;
end;
$$;

-- 2) قفل الربط النهائي (Trigger): بعد ما يتربط الحساب بـ Gmail/Facebook يستحيل تبديلو أو فكّو
create or replace function public.rl_players_lock_oauth()
returns trigger
language plpgsql
as $$
begin
  if current_setting('rl.allow_oauth_change', true) = '1' then
    return new;
  end if;

  if old.auth_uid is not null then
    if new.auth_uid is null or new.auth_uid <> old.auth_uid then
      raise exception 'oauth_immutable' using errcode = '23514';
    end if;
  end if;

  if old.auth_email is not null and btrim(old.auth_email) <> '' then
    if new.auth_email is null or lower(btrim(new.auth_email)) <> lower(btrim(old.auth_email)) then
      raise exception 'oauth_email_immutable' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists rl_players_lock_oauth_trg on public.rl_players;
create trigger rl_players_lock_oauth_trg
  before update on public.rl_players
  for each row
  execute function public.rl_players_lock_oauth();

-- 3) التحقق من تسجيل الدخول بالاسم والمدباس + حالة الربط النهائي من السيرفر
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
  v_row    public.rl_players%rowtype;
  v_ban    boolean := false;
  v_linked boolean := false;
  v_prov   text;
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
  v_linked := (v_row.auth_uid is not null) or (coalesce(btrim(v_row.auth_email), '') <> '');
  v_prov := case
    when v_linked then coalesce(nullif(v_row.auth_provider, ''), 'google')
    else 'local'
  end;

  return jsonb_build_object(
    'ok', true,
    'name', v_row.name,
    'public_id', v_row.public_id,
    'avatar', v_row.avatar,
    'wallet', coalesce(v_row.wallet, '{}'::jsonb),
    'linked', v_linked,
    'provider', v_prov,
    'email', coalesce(lower(btrim(v_row.auth_email)), ''),
    'banned', v_ban,
    'banned_until', case when v_ban then v_row.banned_until else null end,
    'banned_reason', case when v_ban then coalesce(nullif(v_row.banned_reason, ''), 'مخالفة قوانين اللعبة') else '' end,
    'banned_by', case when v_ban then coalesce(v_row.banned_by, '') else '' end
  );
end;
$$;

revoke all on function public.rl_verify_login(text, text) from public;
grant execute on function public.rl_verify_login(text, text) to anon, authenticated;

-- 4) الدخول أو إنشاء حساب أو ربط حساب موجود بـ Google / Facebook (1 حساب ↔ 1 إيميل نهائياً)
-- يعتمد على auth.uid() و email من auth.users الموثق داخلياً (لا يمكن تزويرهما من المتصفح)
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
  v_uid        uuid := auth.uid();
  v_prov       text := 'google';
  v_email      text := '';
  v_row        public.rl_players%rowtype;
  v_by_uid     public.rl_players%rowtype;
  v_has_uid    boolean := false;
  v_by_email   public.rl_players%rowtype;
  v_has_email  boolean := false;
  v_is_bind    boolean := false;
  v_skey       text;
  v_pid        text;
  v_tok        text;
  v_base       text;
  v_name       text;
  v_suf        text;
  v_i          int := 0;
  v_ban        boolean := false;
  v_cname      text := '';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  -- قراءة المزود والإيميل من auth.users الموثق داخلياً
  begin
    select
      coalesce(nullif(raw_app_meta_data->>'provider', ''), 'google'),
      lower(btrim(coalesce(email, '')))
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
  v_email := lower(left(btrim(coalesce(v_email, '')), 120));

  v_is_bind := (p_bind_id is not null and btrim(p_bind_id) <> '');

  -- البحث المسبق بالـ auth_uid
  select * into v_by_uid
  from public.rl_players
  where auth_uid = v_uid
  limit 1;
  v_has_uid := found;

  -- البحث المسبق بالإيميل (لمنع استعمال نفس الجيميل في أكثر من حساب)
  if v_email <> '' then
    select * into v_by_email
    from public.rl_players
    where auth_email is not null and lower(btrim(auth_email)) = v_email
    limit 1;
    v_has_email := found;
  end if;

  -- أ) وضع ربط حساب موجود بـ Google / Facebook (لا يُسمح إطلاقاً بإنشاء حساب جديد بالخطأ!)
  if v_is_bind then
    if p_bind_id !~ '^[0-9a-f]{16}$'
       or p_bind_token is null or p_bind_token !~ '^[0-9a-f]{64}$'
       or p_bind_skey is null or char_length(p_bind_skey) not between 32 and 128
       or left(encode(digest(p_bind_skey, 'sha256'), 'hex'), 16) <> p_bind_id
       or encode(digest('rl:' || p_bind_skey, 'sha256'), 'hex') <> p_bind_token then
      return jsonb_build_object('ok', false, 'error', 'bind_invalid');
    end if;

    -- التحقق أن هذا الـ Google/Facebook غير مربوط بحساب آخر
    if v_has_uid and v_by_uid.player_id <> p_bind_id then
      return jsonb_build_object('ok', false, 'error', 'already_linked', 'existing_name', v_by_uid.name);
    end if;

    -- التحقق أن هذا الإيميل غير مربوط بحساب آخر
    if v_has_email and v_by_email.player_id <> p_bind_id then
      return jsonb_build_object('ok', false, 'error', 'email_already_linked', 'existing_name', v_by_email.name);
    end if;

    select * into v_row
    from public.rl_players
    where player_id = p_bind_id and token = p_bind_token;

    if not found then
      return jsonb_build_object('ok', false, 'error', 'bind_account_not_found');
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

    -- إذا الحساب مربوط مسبقاً بنفس هذا Google/Facebook
    if v_row.auth_uid = v_uid then
      return jsonb_build_object(
        'ok', true,
        'is_new', false,
        'linked', false,
        'skey', coalesce(nullif(v_row.auth_skey, ''), p_bind_skey),
        'name', v_row.name,
        'public_id', v_row.public_id,
        'avatar', v_row.avatar,
        'wallet', coalesce(v_row.wallet, '{}'::jsonb),
        'provider', coalesce(nullif(v_row.auth_provider, ''), v_prov),
        'email', coalesce(nullif(lower(btrim(v_row.auth_email)), ''), v_email)
      );
    end if;

    -- إذا الحساب مربوط مسبقاً بحساب Google/Facebook أو إيميل آخر -> منع التبديل نهائياً!
    if v_row.auth_uid is not null then
      return jsonb_build_object('ok', false, 'error', 'player_already_linked');
    end if;

    if v_row.auth_email is not null and btrim(v_row.auth_email) <> '' and lower(btrim(v_row.auth_email)) <> v_email then
      return jsonb_build_object('ok', false, 'error', 'player_already_linked');
    end if;

    begin
      update public.rl_players
        set auth_uid      = v_uid,
            auth_provider = v_prov,
            auth_email    = nullif(v_email, ''),
            auth_skey     = p_bind_skey,
            updated_at    = now()
        where player_id = v_row.player_id
          and token = p_bind_token
          and auth_uid is null
        returning * into v_row;

      if not found then
        return jsonb_build_object('ok', false, 'error', 'player_already_linked');
      end if;
    exception when unique_violation then
      get stacked diagnostics v_cname = constraint_name;
      if v_cname = 'rl_players_auth_email_uidx' then
        return jsonb_build_object('ok', false, 'error', 'email_already_linked');
      end if;
      return jsonb_build_object('ok', false, 'error', 'already_linked');
    when check_violation then
      return jsonb_build_object('ok', false, 'error', 'player_already_linked');
    end;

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

  -- ب) تسجيل دخول عادي بـ Google / Facebook: إذا الحساب مربوط مسبقاً بهذا auth_uid -> رجّع بياناتو
  if v_has_uid then
    v_row := v_by_uid;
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

    v_skey := v_row.auth_skey;
    if v_skey is null or char_length(v_skey) < 32 then
      if p_bind_skey is not null and left(encode(digest(p_bind_skey, 'sha256'), 'hex'), 16) = v_row.player_id then
        v_skey := p_bind_skey;
        update public.rl_players
          set auth_skey = v_skey,
              auth_provider = coalesce(nullif(auth_provider, ''), v_prov)
          where player_id = v_row.player_id;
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
      'provider', coalesce(nullif(v_row.auth_provider, ''), v_prov),
      'email', coalesce(nullif(lower(btrim(v_row.auth_email)), ''), v_email)
    );
  end if;

  -- إذا نفس الإيميل مستعمل مسبقاً في حساب آخر (حتى لو اختلف auth_uid) -> ممنوع إنشاء حساب جديد!
  if v_has_email then
    return jsonb_build_object('ok', false, 'error', 'email_already_linked', 'existing_name', v_by_email.name);
  end if;

  -- ج) حساب جديد بـ Google / Facebook: نصنعلو مفتاح واسم فريد وID رقمي تلقائي
  v_skey := encode(gen_random_bytes(32), 'hex');
  v_pid  := left(encode(digest(v_skey, 'sha256'), 'hex'), 16);
  v_tok  := encode(digest('rl:' || v_skey, 'sha256'), 'hex');

  v_base := left(btrim(regexp_replace(regexp_replace(coalesce(p_name_hint, ''), '[<>&"'']', '', 'g'), '\s+', ' ', 'g')), 12);
  if v_base = '' then v_base := 'لاعب'; end if;
  v_name := v_base;

  loop
    -- اختيار اسم متاح مباشرة لتجنب تضارب الأسماء
    if exists (
      select 1 from public.rl_players p
      where lower(regexp_replace(btrim(p.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim(v_name), '\s+', ' ', 'g'))
    ) then
      v_i := v_i + 1;
      if v_i > 20 then
        return jsonb_build_object('ok', false, 'error', 'name_collision');
      end if;
      v_suf := (10 + floor(random() * 989)::int)::text;
      v_name := left(v_base, greatest(1, 12 - char_length(v_suf))) || v_suf;
      continue;
    end if;

    begin
      insert into public.rl_players (player_id, token, name, auth_uid, auth_provider, auth_email, auth_skey)
      values (v_pid, v_tok, v_name, v_uid, v_prov, nullif(v_email, ''), v_skey)
      returning * into v_row;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_cname = constraint_name;
      if v_cname = 'rl_players_auth_uid_uidx' then
        return jsonb_build_object('ok', false, 'error', 'already_linked');
      elsif v_cname = 'rl_players_auth_email_uidx' then
        return jsonb_build_object('ok', false, 'error', 'email_already_linked');
      elsif v_cname = 'rl_players_name_unique_idx' then
        v_i := v_i + 1;
        if v_i > 20 then
          return jsonb_build_object('ok', false, 'error', 'name_collision');
        end if;
        v_suf := (10 + floor(random() * 989)::int)::text;
        v_name := left(v_base, greatest(1, 12 - char_length(v_suf))) || v_suf;
      else
        return jsonb_build_object('ok', false, 'error', 'create_failed');
      end if;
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
