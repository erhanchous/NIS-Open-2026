begin;
-- Serialize admissions with save_tournament_draw on the same tournament row.
create function public.guard_draw_roster() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    perform 1 from public.tournaments where id = old.tournament_id for update;
    if exists(select 1 from public.matches where tournament_id=old.tournament_id and category=old.category) then
      raise exception 'Roster locked';
    end if;
    if tg_op = 'DELETE' then return old; end if;
  end if;
  perform 1 from public.tournaments where id=new.tournament_id for update;
  if exists(select 1 from public.matches where tournament_id=new.tournament_id and category=new.category) then
    raise exception 'Roster locked';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_draw_roster() from public, anon, authenticated;
create trigger freeze_draw_players before insert or delete or update of tournament_id,category,registration_id,id
on public.players for each row execute function public.guard_draw_roster();
create trigger freeze_draw_entries before insert or update of tournament_id,category,status
on public.registrations for each row execute function public.guard_draw_roster();

CREATE OR REPLACE FUNCTION public.save_tournament_draw(p_tournament_id bigint, p_category text, p_slots bigint[])
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_size INTEGER;
  v_round INTEGER;
  v_count INTEGER;
  v_expected BIGINT[];
  v_received BIGINT[];
  v_current BIGINT[];
  v_next BIGINT[];
  v_first BIGINT;
  v_second BIGINT;
  v_winner BIGINT;
  v_status TEXT;
  v_open BOOLEAN;
  i INTEGER;
BEGIN

  -- Проверка владельца
  IF public.is_owner() IS NOT TRUE THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Проверка категории
  IF p_category IS NULL OR
     p_category NOT IN ('boys', 'girls') THEN
    RAISE EXCEPTION 'Invalid category';
  END IF;

  -- Блокировка турнира на время сохранения
  SELECT registration_open
  INTO v_open
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  IF v_open IS NOT FALSE THEN
    RAISE EXCEPTION 'Close registration first';
  END IF;

  -- Защита от повторной жеребьёвки
  IF EXISTS (
    SELECT 1
    FROM public.matches
    WHERE tournament_id = p_tournament_id
      AND category = p_category
  ) THEN
    RAISE EXCEPTION 'Draw already exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registrations
    WHERE tournament_id = p_tournament_id AND category = p_category AND status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Pending registrations';
  END IF;

  -- Проверка размера сетки
  v_size := cardinality(p_slots);

  IF v_size IS NULL
     OR v_size NOT IN (2, 4, 8, 16, 32, 64)
     OR array_ndims(p_slots) <> 1
     OR array_lower(p_slots, 1) <> 1 THEN
    RAISE EXCEPTION 'Invalid bracket size';
  END IF;

  -- Получение подтверждённых игроков
  SELECT array_agg(id ORDER BY id)
  INTO v_expected
  FROM public.players
  WHERE tournament_id = p_tournament_id
    AND category = p_category;

  v_count := COALESCE(cardinality(v_expected), 0);

  IF v_count < 2 OR
     v_count > v_size OR
     v_count <= v_size / 2 THEN
    RAISE EXCEPTION 'Invalid player count';
  END IF;

  -- Проверка состава и дубликатов
  SELECT array_agg(x ORDER BY x)
  INTO v_received
  FROM unnest(p_slots) AS u(x)
  WHERE x IS NOT NULL;

  IF v_received IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'Player list mismatch';
  END IF;

  v_current := p_slots;
  v_round := v_size;

  -- Создание всех раундов
  WHILE v_round >= 2 LOOP

    v_next := ARRAY[]::BIGINT[];

    FOR i IN 1..(v_round / 2) LOOP

      v_first := v_current[i * 2 - 1];
      v_second := v_current[i * 2];

      v_winner := NULL;
      v_status := 'scheduled';

      -- Обработка первого круга
      IF v_round = v_size THEN

        IF v_first IS NULL THEN
          RAISE EXCEPTION 'Invalid first-round pair';
        END IF;

        IF v_second IS NULL THEN
          v_winner := v_first;
          v_status := 'bye';
        END IF;

      END IF;

      INSERT INTO public.matches (
        tournament_id,
        category,
        round_size,
        match_number,
        player1_id,
        player2_id,
        winner_id,
        status,
        is_published
      )
      VALUES (
        p_tournament_id,
        p_category,
        v_round,
        i,
        v_first,
        v_second,
        v_winner,
        v_status,
        FALSE
      );

      v_next := array_append(v_next, v_winner);

    END LOOP;

    v_current := v_next;
    v_round := v_round / 2;

  END LOOP;

END;
$function$;
commit;
