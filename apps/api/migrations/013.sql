-- Dinero: cuentas, categorías con presupuesto, movimientos y recurrentes.
create table accounts(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  kind text not null check(kind in ('cash','bank','savings','investment','receivable','card','loan')),
  -- For cards and loans this is the amount owed.
  opening bigint not null default 0,
  target_cents bigint check(target_cents>0),
  due date, detail text not null default '',
  state text not null default 'active' check(state in ('active','archived')),
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id)
);
create table categories(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  kind text not null check(kind in ('expense','income')),
  budget_cents bigint check(budget_cents>0),
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), unique(space,kind,title), unique(space,id,kind)
);
create table plans(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  kind text not null check(kind in ('expense','income','transfer')),
  cents integer not null check(cents>0),
  account uuid not null, target uuid, category uuid, project uuid,
  day date not null,
  repeat text not null check(repeat in ('weekly','biweekly','semimonthly','monthly','quarterly','yearly')),
  until date, auto boolean not null default false,
  state text not null default 'active' check(state in ('active','paused')),
  -- Last occurrence already recorded or skipped.
  settled date, detail text not null default '',
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), check(until is null or until>=day),
  check((kind='transfer')=(target is not null)), check(target<>account),
  check(kind<>'transfer' or category is null),
  foreign key(space,account) references accounts(space,id),
  foreign key(space,target) references accounts(space,id),
  foreign key(space,category,kind) references categories(space,id,kind),
  foreign key(space,project) references projects(space,id)
);
create table movements(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  kind text not null check(kind in ('expense','income','transfer')),
  day date not null, cents integer not null check(cents>0),
  account uuid not null, target uuid, category uuid, project uuid,
  detail text not null default '',
  plan uuid, occurrence date,
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), unique(space,plan,occurrence),
  check((kind='transfer')=(target is not null)), check(target<>account),
  check(kind<>'transfer' or category is null),
  foreign key(space,account) references accounts(space,id),
  foreign key(space,target) references accounts(space,id),
  foreign key(space,category,kind) references categories(space,id,kind),
  foreign key(space,project) references projects(space,id),
  foreign key(space,plan) references plans(space,id)
);
create index on movements(space,day);

-- First date of the series after p_after. Always counted from the origin, so the 31st never drifts.
create function occurrence_after(p_origin date,p_rule text,p_after date) returns date
language plpgsql immutable as $$
declare base date := greatest(coalesce(p_after,p_origin-1),p_origin-1); d date; step int; n int := 0;
begin
  if p_rule='semimonthly' then
    d := base+1;
    if extract(day from d)<=15 then return date_trunc('month',d)::date+14; end if;
    return (date_trunc('month',d)+interval '1 month - 1 day')::date;
  end if;
  if p_rule in ('weekly','biweekly') then
    step := case p_rule when 'weekly' then 7 else 14 end;
    if base<p_origin then return p_origin; end if;
    return p_origin+step*((base-p_origin)/step+1);
  end if;
  step := case p_rule when 'monthly' then 1 when 'quarterly' then 3 else 12 end;
  loop
    d := (p_origin+make_interval(months=>n*step))::date;
    exit when d>base;
    n := n+1;
  end loop;
  return d;
end;
$$;

-- Dates missed while a series was paused are not recorded when it resumes.
create function resume_plan() returns trigger language plpgsql as $$
begin
  if old.state='paused' and new.state='active' then
    new.settled := greatest(new.settled,(now() at time zone 'America/Guayaquil')::date-1);
  end if;
  return new;
end;
$$;
create trigger resume_plan before update of state on plans for each row execute function resume_plan();

-- Records the automatic series that are due. Safe to call at any time and from several devices.
create function post_due(p_space uuid,p_today date) returns int language plpgsql as $$
declare p plans; d date; total int := 0;
begin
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

create function settle_plan(p_space uuid,p_id uuid,p_day date,p_cents int,p_skip boolean,p_op uuid) returns text
language plpgsql as $$
declare p plans; today date := (now() at time zone 'America/Guayaquil')::date;
begin
  select * into p from plans where space=p_space and id=p_id for update;
  if p.id is null then return 'missing'; end if;
  if p.settled>=p_day then return 'ok'; end if;
  if occurrence_after(p.day,p.repeat,p.settled)<>p_day or p_day>p.until then return 'conflict'; end if;
  if not p_skip then
    insert into movements(id,space,title,kind,day,cents,account,target,category,project,detail,plan,occurrence)
    values(p_op,p.space,p.title,p.kind,least(p_day,today),p_cents,p.account,p.target,p.category,p.project,p.detail,p.id,p_day)
    on conflict do nothing;
  end if;
  update plans set settled=p_day where space=p_space and id=p_id;
  return 'ok';
end;
$$;

-- The trash learns the new references.
create or replace function referrers(p_kind text) returns table(tbl text,col text) language sql immutable as $$
select t,c from (values
  ('tasks','project','projects'),('notes','project','projects'),('events','project','projects'),
  ('journal','project','projects'),('time_entries','project','projects'),
  ('tasks','note','notes'),
  ('tasks','goal','goals'),('projects','goal','goals'),('courses','goal','goals'),('time_entries','goal','goals'),
  ('time_entries','course','courses'),('evidence','course','courses'),
  ('movements','project','projects'),('plans','project','projects'),
  ('movements','category','categories'),('plans','category','categories'),('movements','plan','plans'),
  ('time_entries','skill','skills'),('time_entries','task','tasks')
) v(t,c,k) where k=p_kind $$;

create or replace function discard_resource(p_space uuid,p_kind text,p_id uuid,p_revision int) returns text
language plpgsql as $$
declare v_data jsonb; v_refs jsonb := '[]'; v_ids uuid[]; r record;
begin
  execute format('select to_jsonb(t) from %I t where space=$1 and id=$2 for update',p_kind)
    into v_data using p_space,p_id;
  if v_data is null then return 'missing'; end if;
  if p_revision is not null and (v_data->>'revision')::int<>p_revision then return 'conflict'; end if;
  -- Removing an account would silently change the history. It can be archived instead.
  if p_kind='accounts' and (exists(select 1 from movements where space=p_space and p_id in (account,target))
    or exists(select 1 from plans where space=p_space and p_id in (account,target))) then return 'used'; end if;
  for r in select * from referrers(p_kind) loop
    execute format('with u as (update %I set %I=null where space=$1 and %I=$2 returning id) select array_agg(id) from u',r.tbl,r.col,r.col)
      into v_ids using p_space,p_id;
    if v_ids is not null then
      v_refs := v_refs||jsonb_build_object('tbl',r.tbl,'col',r.col,'ids',to_jsonb(v_ids));
    end if;
  end loop;
  insert into trash(space,id,kind,title,data,children,refs) values(p_space,p_id,p_kind,
    coalesce(v_data->>'title',v_data->>'name',v_data->>'day'),v_data,
    jsonb_build_object(
      'connections',coalesce((select jsonb_agg(to_jsonb(c)) from connections c where space=p_space and p_id in (source,target)),'[]'),
      'graph_positions',coalesce((select jsonb_agg(to_jsonb(g)) from graph_positions g where space=p_space and resource=p_id),'[]'),
      'note_links',coalesce((select jsonb_agg(to_jsonb(l)) from note_links l where space=p_space and p_id in (source,target)),'[]'),
      'note_versions',coalesce((select jsonb_agg(to_jsonb(v)) from note_versions v where space=p_space and note=p_id),'[]'),
      'evidence',coalesce((select jsonb_agg(to_jsonb(e)) from evidence e where space=p_space and skill=p_id),'[]'),
      'habit_entries',coalesce((select jsonb_agg(to_jsonb(h)) from habit_entries h where space=p_space and habit=p_id),'[]')
    ),v_refs);
  delete from note_links where space=p_space and p_id in (source,target);
  execute format('delete from %I where space=$1 and id=$2',p_kind) using p_space,p_id;
  return 'ok';
end;
$$;

create or replace function restore_resource(p_space uuid,p_id uuid) returns text language plpgsql as $$
declare t trash; v jsonb; r record; found_ref boolean;
begin
  select * into t from trash where space=p_space and id=p_id for update;
  if t.id is null then return 'missing'; end if;
  v := t.data;
  -- A related record may have been removed in the meantime. Keep the item without that reference.
  for r in select * from (values ('project','projects'),('note','notes'),('goal','goals'),('course','courses'),('task','tasks'),('skill','skills'),
    ('account','accounts'),('target','accounts'),('category','categories'),('plan','plans')) x(col,tbl) loop
    if v->>r.col is null then continue; end if;
    execute format('select exists(select 1 from %I where space=$1 and id=$2)',r.tbl)
      into found_ref using p_space,(v->>r.col)::uuid;
    if not found_ref then
      if (t.kind='evidence' and r.col='skill') or r.col in ('account','target') then return 'orphan'; end if;
      v := jsonb_set(v,array[r.col],'null');
    end if;
  end loop;
  execute format('insert into %I select * from jsonb_populate_record(null::%I,$1)',t.kind,t.kind) using v;
  insert into note_versions select * from jsonb_populate_recordset(null::note_versions,t.children->'note_versions');
  insert into habit_entries select * from jsonb_populate_recordset(null::habit_entries,t.children->'habit_entries');
  insert into evidence select e.* from jsonb_populate_recordset(null::evidence,(
    select coalesce(jsonb_agg(case when exists(select 1 from courses where space=p_space and id=(x->>'course')::uuid) then x else x||'{"course":null}' end),'[]')
    from jsonb_array_elements(t.children->'evidence') x)) e on conflict do nothing;
  insert into graph_positions select * from jsonb_populate_recordset(null::graph_positions,t.children->'graph_positions');
  insert into note_links select l.* from jsonb_populate_recordset(null::note_links,t.children->'note_links') l
    where (select count(*) from notes n where n.space=p_space and n.id in (l.source,l.target))=2 on conflict do nothing;
  insert into connections select c.* from jsonb_populate_recordset(null::connections,t.children->'connections') c
    where (select count(*) from resources n where n.space=p_space and n.id in (c.source,c.target))=2 on conflict do nothing;
  for r in select * from jsonb_to_recordset(t.refs) x(tbl text,col text,ids uuid[]) loop
    execute format('update %I set %I=$1 where space=$2 and id=any($3) and %I is null',r.tbl,r.col,r.col)
      using p_id,p_space,r.ids;
  end loop;
  delete from trash where space=p_space and id=p_id;
  return t.kind;
end;
$$;
