-- Papelera reversible e importación atómica.
create table trash(
  space uuid not null references spaces,
  id uuid not null,
  kind text not null, title text not null,
  deleted timestamptz not null default now(),
  data jsonb not null, children jsonb not null, refs jsonb not null default '[]',
  primary key(space,id)
);

create function referrers(p_kind text) returns table(tbl text,col text) language sql immutable as $$
select t,c from (values
  ('tasks','project','projects'),('notes','project','projects'),('events','project','projects'),
  ('journal','project','projects'),('time_entries','project','projects'),
  ('tasks','note','notes'),
  ('tasks','goal','goals'),('projects','goal','goals'),('courses','goal','goals'),('time_entries','goal','goals'),
  ('time_entries','course','courses'),('evidence','course','courses'),
  ('time_entries','skill','skills'),('time_entries','task','tasks')
) v(t,c,k) where k=p_kind $$;

create function discard_resource(p_space uuid,p_kind text,p_id uuid,p_revision int) returns text
language plpgsql as $$
declare v_data jsonb; v_refs jsonb := '[]'; v_ids uuid[]; r record;
begin
  execute format('select to_jsonb(t) from %I t where space=$1 and id=$2 for update',p_kind)
    into v_data using p_space,p_id;
  if v_data is null then return 'missing'; end if;
  if p_revision is not null and (v_data->>'revision')::int<>p_revision then return 'conflict'; end if;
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

create function restore_resource(p_space uuid,p_id uuid) returns text language plpgsql as $$
declare t trash; v jsonb; r record; found_ref boolean;
begin
  select * into t from trash where space=p_space and id=p_id for update;
  if t.id is null then return 'missing'; end if;
  v := t.data;
  -- A related record may have been removed in the meantime. Keep the item without that reference.
  for r in select * from (values ('project','projects'),('note','notes'),('goal','goals'),('course','courses'),('task','tasks'),('skill','skills')) x(col,tbl) loop
    if v->>r.col is null then continue; end if;
    execute format('select exists(select 1 from %I where space=$1 and id=$2)',r.tbl)
      into found_ref using p_space,(v->>r.col)::uuid;
    if not found_ref then
      if t.kind='evidence' and r.col='skill' then return 'orphan'; end if;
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

-- The API validates every row and supplies table and column names from constants.
create function import_rows(p_space uuid,payload jsonb) returns int language plpgsql as $$
declare t record; cols text; inserted int; total int := 0;
begin
  for t in select x->>'table' tbl,x->'columns' columns,x->'rows' rows
    from jsonb_array_elements(payload) with ordinality as p(x,i) order by i loop
    select string_agg(format('%I',c),',') into cols from jsonb_array_elements_text(t.columns) c;
    execute format('insert into %I(space,%s) select $1,%s from jsonb_populate_recordset(null::%I,$2) on conflict do nothing',t.tbl,cols,cols,t.tbl)
      using p_space,t.rows;
    get diagnostics inserted = row_count;
    if t.tbl not in ('note_links','note_versions','graph_positions','connections','habit_entries') then total := total+inserted; end if;
  end loop;
  insert into note_versions(space,note,revision,saved,title,snapshot)
  select space,id,revision,updated,title,(to_jsonb(n)-'space')||jsonb_build_object('links',array(
    select target from note_links l where l.space=n.space and source=n.id))
  from notes n where space=p_space
    and not exists(select 1 from note_versions v where v.space=n.space and v.note=n.id and v.revision=n.revision);
  return total;
end;
$$;
