grant select (is_published) on public.players to authenticated;

create function public.director_result(
 p_id bigint, p_a bigint, p_b bigint, p_status text, p_old1 integer, p_old2 integer,
 p_previous bigint, p_kind text, p_score1 integer, p_score2 integer, p_winner bigint
) returns void language plpgsql security invoker set search_path='' as $$
declare m public.matches%rowtype; w bigint;
begin
 if public.is_owner() is not true then raise exception 'Owner required'; end if;
 select * into strict m from public.matches where id=p_id for update;
 if m.status not in ('scheduled','live','finished','walkover','postponed')
    or m.player1_id is null or m.player2_id is null
    or (m.player1_id,m.player2_id,m.status,m.player1_score,m.player2_score,m.winner_id)
       is distinct from (p_a,p_b,p_status,p_old1,p_old2,p_previous)
 then raise exception 'Reload match'; end if;
 if p_kind='finished' and p_score1 between 0 and 99 and p_score2 between 0 and 99 and p_score1<>p_score2 then
   w:=case when p_score1>p_score2 then p_a else p_b end;
 elsif p_kind='walkover' and p_winner in (p_a,p_b) then
   w:=p_winner; p_score1:=0; p_score2:=0;
 else raise exception 'Invalid result'; end if;
 if m.round_size>2 and w is distinct from m.winner_id then
   update public.matches set
    player1_id=case when m.match_number%2=1 then w else player1_id end,
    player2_id=case when m.match_number%2=0 then w else player2_id end
   where tournament_id=m.tournament_id and category=m.category and round_size=m.round_size/2
    and match_number=(m.match_number+1)/2 and status in ('scheduled','postponed')
    and player1_score=0 and player2_score=0
    and (case when m.match_number%2=1 then player1_id else player2_id end) is not distinct from m.winner_id;
   if not found then raise exception 'Next match locked'; end if;
 end if;
 update public.matches set player1_score=p_score1,player2_score=p_score2,winner_id=w,status=p_kind where id=p_id;
 if not found then raise exception 'Result unavailable'; end if;
end $$;
revoke all on function public.director_result(bigint,bigint,bigint,text,integer,integer,bigint,text,integer,integer,bigint) from public,anon;
grant execute on function public.director_result(bigint,bigint,bigint,text,integer,integer,bigint,text,integer,integer,bigint) to authenticated;
