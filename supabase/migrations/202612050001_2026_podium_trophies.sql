create table public.podium_trophies_2026 (
  player_id uuid primary key references public.players (id),
  position smallint not null check (position between 1 and 3)
);

alter table public.podium_trophies_2026 enable row level security;
revoke all on table public.podium_trophies_2026 from public, anon, authenticated;
grant select on table public.podium_trophies_2026 to anon, authenticated;
create policy "Everyone reads the 2026 podium"
on public.podium_trophies_2026 for select to anon, authenticated using (true);

alter publication supabase_realtime add table public.podium_trophies_2026;

-- Run on the UTC hour (midnight in Rome is 23:00 UTC). If the scheduler
-- misses that run, the next one still uses the same exclusive cutoff.
select cron.schedule('award-2026-podium', '0 * * * *', $cron$
  do $job$
  declare
    cutoff constant timestamptz := timestamp '2027-01-01 00:00' at time zone 'Europe/Rome';
  begin
    if now() < cutoff then
      return;
    end if;

    insert into public.podium_trophies_2026 (player_id, position)
    with standings as (
      select mp.player_id, 1000 + sum(mp.elo_delta) as elo, count(*) as games
      from public.match_players mp
      join public.matches m on m.id = mp.match_id
      where m.played_at < cutoff
      group by mp.player_id
      having count(*) >= 10
    ), podium as (
      select player_id, rank() over (order by elo desc, games desc) as position
      from standings
    )
    select player_id, position::smallint
    from podium
    where position <= 3;

    -- Keep award and unschedule atomic, including when nobody qualifies.
    perform cron.unschedule('award-2026-podium');
  end;
  $job$;
$cron$);
