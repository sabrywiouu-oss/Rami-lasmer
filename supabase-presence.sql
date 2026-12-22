-- LASMER / Rami-lasmer — الأصحاب المتصلين + الانضمام لغرفة صاحبك (متطابق مع supabase-full.sql)
-- الصق هذا الملف في: Supabase > SQL Editor > New query، ثم اضغط Run.
-- آمن للتشغيل أكثر من مرة (idempotent) ولا يمسح أي بيانات قديمة.

alter table public.rl_players
  add column if not exists last_seen timestamptz,
  add column if not exists room      text,
  add column if not exists room_for  text[];

create index if not exists rl_players_last_seen_idx on public.rl_players (last_seen desc);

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
