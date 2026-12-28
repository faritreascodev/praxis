-- Conciliación de recurrentes con movimientos importados.
create or replace function post_due(p_space uuid,p_today date) returns int language plpgsql as $$
declare p plans; d date; total int := 0;
begin
  -- A payment imported from a bank statement already covers its date.
  for p in select * from plans where space=p_space and exists(select 1 from movements m
    where m.space=p_space and m.plan=plans.id and m.occurrence=occurrence_after(plans.day,plans.repeat,plans.settled)) for update loop
    d := occurrence_after(p.day,p.repeat,p.settled);
    while exists(select 1 from movements where space=p_space and plan=p.id and occurrence=d) loop
      update plans set settled=d where space=p_space and id=p.id;
      d := occurrence_after(p.day,p.repeat,d);
    end loop;
  end loop;
  for p in select * from plans where space=p_space and auto and state='active' and day<=p_today
    and occurrence_after(day,repeat,settled)<=least(p_today,coalesce(until,p_today)) for update loop
    d := occurrence_after(p.day,p.repeat,p.settled);
    while d<=least(p_today,coalesce(p.until,p_today)) loop
      insert into movements(space,title,kind,day,cents,account,target,category,project,detail,plan,occurrence)
      values(p.space,p.title,p.kind,d,p.cents,p.account,p.target,p.category,p.project,p.detail,p.id,d)
      on conflict do nothing;
      update plans set settled=d where space=p_space and id=p.id;
      total := total+1;
      d := occurrence_after(p.day,p.repeat,d);
    end loop;
  end loop;
  return total;
end;
$$;
