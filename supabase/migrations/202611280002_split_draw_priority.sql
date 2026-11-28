-- PICK-007: expose both components in the existing company reads.
-- Keep the effective total available to clients still running the previous frontend.
create or replace view public.players_with_draw_priority
with (security_barrier = true)
as
with local_day as (
  select (now() at time zone 'Europe/Rome')::date as today
), played_today as (
  select distinct participant.player_id
  from local_day
  join public.matches as played
    on played.played_at >= (local_day.today::timestamp at time zone 'Europe/Rome')
    and played.played_at < ((local_day.today + 1)::timestamp at time zone 'Europe/Rome')
  join public.match_players as participant on participant.match_id = played.id
)
select player.*,
  priority.excluded_count + priority.daily_bonus as draw_priority,
  priority.excluded_count,
  priority.daily_bonus
from public.players as player
left join public.player_exclusion_counts as counts on counts.player_id = player.id
left join played_today on played_today.player_id = player.id
cross join lateral (
  select coalesce(counts.excluded_count, 0) as excluded_count,
    case when played_today.player_id is null then 1 else 0 end as daily_bonus
) as priority
where (select public.is_company_user());

create or replace view public.active_play_with_draw_priorities
with (security_barrier = true)
as
select play.*,
  coalesce((
    select json_agg(json_build_object(
      'id', player.id,
      'draw_priority', player.draw_priority,
      'excluded_count', player.excluded_count,
      'daily_bonus', player.daily_bonus
    ) order by player.id)
    from public.players_with_draw_priority as player
    where player.active
  ), '[]'::json) as draw_priorities
from public.active_play as play
where (select public.is_company_user());

notify pgrst, 'reload schema';
