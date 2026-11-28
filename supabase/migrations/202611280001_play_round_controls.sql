-- PLAY-007, PLAY-008: return to selection after saving; allow team changes at 0–0.
create or replace function public.mutate_play(
  p_round_id uuid,
  p_expected_revision bigint,
  p_action text,
  p_team public.team_color default null
)
returns public.active_play
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_play public.active_play;
  v_red uuid[];
  v_blue uuid[];
  v_match_id uuid;
begin
  if not public.is_company_user() then
    raise exception 'Account condiviso richiesto' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('goal', 'undo', 'correct', 'cancel', 'finish', 'swap', 'redraw') then
    raise exception 'Azione non valida' using errcode = '22023';
  end if;
  if (p_action in ('goal', 'undo') and p_team is null)
    or (p_action not in ('goal', 'undo') and p_team is not null) then
    raise exception 'Squadra non valida per questa azione' using errcode = '22023';
  end if;

  select * into strict v_play from public.active_play where id = true for update;

  -- A retried finish observes the current slot, even after another round has begun.
  -- This check must precede round/revision checks and runs under the same slot lock.
  if p_action = 'finish' and exists (
    select 1 from public.matches where source_round_id = p_round_id
  ) then
    return v_play;
  end if;
  if p_round_id is null or p_round_id is distinct from v_play.round_id
    or p_expected_revision is distinct from v_play.revision then
    raise exception 'La partita è cambiata. Riprova con lo stato aggiornato.' using errcode = 'PT409';
  end if;
  if v_play.phase = 'selection' then
    raise exception 'Non è in corso alcuna partita' using errcode = '22023';
  end if;
  if p_action in ('swap', 'redraw') and (
    v_play.phase not in ('playing', 'correcting') or v_play.red_score <> 0 or v_play.blue_score <> 0
  ) then
    raise exception 'Puoi cambiare le squadre solo sullo 0–0' using errcode = '22023';
  end if;

  case p_action
    when 'goal' then
      if v_play.phase not in ('playing', 'correcting') then
        raise exception 'Conferma il risultato o correggi il punteggio' using errcode = '22023';
      end if;
      if p_team = 'red' then
        v_play.red_score := v_play.red_score + 1;
      else
        v_play.blue_score := v_play.blue_score + 1;
      end if;
      if v_play.red_score > 6 or v_play.blue_score > 6
        or (v_play.red_score = 6 and v_play.blue_score = 6) then
        raise exception 'La partita termina a sei goal, senza scarto' using errcode = '22023';
      end if;
      if v_play.red_score = 6 or v_play.blue_score = 6 then
        v_play.phase := 'confirming';
      end if;
    when 'undo' then
      if (p_team = 'red' and v_play.red_score = 0)
        or (p_team = 'blue' and v_play.blue_score = 0) then
        raise exception 'Il punteggio non può essere negativo' using errcode = '22023';
      end if;
      if p_team = 'red' then
        v_play.red_score := v_play.red_score - 1;
      else
        v_play.blue_score := v_play.blue_score - 1;
      end if;
      if v_play.phase = 'confirming' and v_play.red_score < 6 and v_play.blue_score < 6 then
        v_play.phase := 'correcting';
      end if;
    when 'correct' then
      if v_play.phase <> 'confirming' then
        raise exception 'Il risultato non è in attesa di conferma' using errcode = '22023';
      end if;
      v_play.phase := 'correcting';
    when 'cancel', 'finish' then
      if p_action = 'finish' then
        if v_play.phase <> 'confirming'
          or not ((v_play.red_score = 6 and v_play.blue_score between 0 and 5)
            or (v_play.blue_score = 6 and v_play.red_score between 0 and 5)) then
          raise exception 'Conferma un risultato finale valido' using errcode = '22023';
        end if;

        -- Reuse the authoritative ELO, exclusion and win-streak implementation.
        v_match_id := public.record_match(v_play.candidates, v_play.red_players,
          v_play.blue_players, v_play.red_score::smallint, v_play.blue_score::smallint);
        update public.matches set source_round_id = v_play.round_id where id = v_match_id;
      end if;

      v_play.phase := 'selection';
      v_play.round_id := null;
      v_play.red_players := '{}';
      v_play.blue_players := '{}';
      v_play.red_score := 0;
      v_play.blue_score := 0;
    when 'swap' then
      v_red := v_play.red_players;
      v_play.red_players := v_play.blue_players;
      v_play.blue_players := v_red;
    when 'redraw' then
      -- Match start_play's lock order and keep candidate status stable through the draw.
      perform player.id from public.players player
      where player.id = any(v_play.candidates) order by player.id for update;
      if (select count(*) from public.players where id = any(v_play.candidates) and active) <> cardinality(v_play.candidates) then
        raise exception 'I candidati devono essere giocatori esistenti e attivi' using errcode = '22023';
      end if;

      select array_agg(picked.player_id order by picked.player_id) filter (where picked.team = 'red'),
        array_agg(picked.player_id order by picked.player_id) filter (where picked.team = 'blue')
      into v_red, v_blue
      from public.pick_teams(v_play.candidates, v_play.red_preferences,
        v_play.blue_preferences, v_play.balance_by_elo) picked;
      v_play.round_id := gen_random_uuid();
      v_play.phase := 'playing';
      v_play.red_players := v_red;
      v_play.blue_players := v_blue;
  end case;

  update public.active_play
  set round_id = v_play.round_id, revision = revision + 1, phase = v_play.phase,
    red_players = v_play.red_players, blue_players = v_play.blue_players,
    red_score = v_play.red_score, blue_score = v_play.blue_score, updated_at = now()
  where id = true
  returning * into v_play;
  return v_play;
end;
$$;

-- PICK-006: match pick_teams' PICK-002 priority on the company roster read.
-- The owner view can read the private counts; the barrier keeps caller filters behind the company check.
create view public.players_with_draw_priority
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
  coalesce(counts.excluded_count, 0) + case when played_today.player_id is null then 1 else 0 end as draw_priority
from public.players as player
left join public.player_exclusion_counts as counts on counts.player_id = player.id
left join played_today on played_today.player_id = player.id
where (select public.is_company_user());

revoke all on public.players_with_draw_priority from public, anon, authenticated, service_role;
grant select on public.players_with_draw_priority to authenticated;

-- PICK-006: reuse the same priority calculation on the private play snapshot.
create view public.active_play_with_draw_priorities
with (security_barrier = true)
as
select play.*,
  coalesce((
    select json_agg(json_build_object('id', player.id, 'draw_priority', player.draw_priority) order by player.id)
    from public.players_with_draw_priority as player
    where player.active
  ), '[]'::json) as draw_priorities
from public.active_play as play
where (select public.is_company_user());

revoke all on public.active_play_with_draw_priorities from public, anon, authenticated, service_role;
grant select on public.active_play_with_draw_priorities to authenticated;
