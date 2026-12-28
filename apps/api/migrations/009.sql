-- Objetivos y ampliación de tareas, proyectos y eventos.
create table goals(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  why text not null default '',
  area text not null default '',
  year smallint not null check(year between 2000 and 2200),
  starts date, due date,
  state text not null default 'active' check(state in ('active','paused','done','dropped')),
  priority smallint not null default 0 check(priority between 0 and 2),
  results jsonb not null default '[]' check(jsonb_typeof(results)='array' and jsonb_array_length(results)<=20),
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), check(starts is null or due is null or starts<=due)
);
create index on goals(space,year);

alter table projects
  add column created timestamptz not null default now(),
  add column detail text not null default '',
  add column goal uuid,
  add column due date,
  add column state text not null default 'active' check(state in ('active','paused','done')),
  add column revision integer not null default 1 check(revision>0),
  add column last_op uuid,
  add foreign key(space,goal) references goals(space,id);

alter table tasks
  add column detail text not null default '',
  add column due date,
  add column goal uuid,
  add column checks jsonb not null default '[]' check(jsonb_typeof(checks)='array' and jsonb_array_length(checks)<=100),
  add column repeat text check(repeat in ('daily','weekdays','weekly','monthly')),
  add column completed timestamptz,
  add foreign key(space,goal) references goals(space,id);
create index on tasks(space,due);

alter table events
  add column created timestamptz not null default now(),
  add column detail text not null default '',
  add column repeat text check(repeat in ('daily','weekdays','weekly','monthly')),
  add column until date,
  add check(until is null or until>=day);

create function next_day(origin date, rule text, today date) returns date
language plpgsql immutable as $$
declare d date := origin; n int := 0;
begin
  -- Skip missed dates. A late task must not leave a queue of overdue copies.
  if rule in ('daily','weekdays') and origin<today then d := today-1; end if;
  loop
    n := n+1;
    d := case rule when 'weekly' then origin+7*n
      when 'monthly' then (origin+make_interval(months=>n))::date
      else d+1 end;
    exit when d>=today and (rule<>'weekdays' or extract(isodow from d)<6);
  end loop;
  return d;
end;
$$;

-- Completing a recurring task closes this occurrence and opens an independent one.
create function complete_task() returns trigger language plpgsql as $$
declare today date := (now() at time zone 'America/Guayaquil')::date; planned date;
begin
  if new.state<>'done' then new.completed := null; return new; end if;
  if tg_op='INSERT' then new.completed := coalesce(new.completed,now()); return new; end if;
  if old.state='done' then return new; end if;
  new.completed := now();
  if new.repeat is not null then
    planned := next_day(coalesce(new.day,new.due,today),new.repeat,today);
    insert into tasks(space,title,state,day,due,project,note,goal,priority,detail,repeat,checks)
    values(new.space,new.title,'todo',planned,
      case when new.due is not null then new.due+(planned-coalesce(new.day,new.due)) end,
      new.project,new.note,new.goal,new.priority,new.detail,new.repeat,
      (select coalesce(jsonb_agg(c||'{"done":false}' order by n),'[]') from jsonb_array_elements(new.checks) with ordinality as t(c,n)));
    new.repeat := null;
  end if;
  return new;
end;
$$;
create trigger complete_task before insert or update of state on tasks
for each row execute function complete_task();
