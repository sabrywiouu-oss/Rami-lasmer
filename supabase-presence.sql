-- LASMER: الأصحاب المتصلين + الانضمام لغرفة صاحبك (شغّلو مرة وحدة في SQL Editor)
alter table public.rl_players
  add column if not exists last_seen timestamptz,
  add column if not exists room text,
  add column if not exists room_for text[];

create or replace function public.rl_ping(p_id text, p_token text, p_room text, p_friends text[])
returns table(player_id text, name text, online boolean, room text)
language plpgsql security definer set search_path = public as $$
begin
  update rl_players p set last_seen = now(),
    room = case when p_room ~ '^[0-9]{4}$' then p_room end,
    room_for = p_friends[1:100]
  where p.player_id = p_id and p.token = p_token;
  if not found then return; end if;
  return query
    select f.player_id, f.name,
      coalesce(f.last_seen > now() - interval '75 seconds', false),
      case when f.last_seen > now() - interval '75 seconds' and p_id = any(f.room_for) then f.room end
    from rl_players f where f.player_id = any(p_friends[1:100]) and f.player_id <> p_id;
end $$;
revoke all on function public.rl_ping(text,text,text,text[]) from public;
grant execute on function public.rl_ping(text,text,text,text[]) to anon, authenticated;
