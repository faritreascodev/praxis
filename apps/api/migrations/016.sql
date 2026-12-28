-- Sincronización: versión del espacio y sesiones por dispositivo.
alter table spaces add version integer not null default 1;
create function bump_space() returns trigger language plpgsql as $$
begin
  update spaces set version=version+1 where id in (select space from changed);
  return null;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['goals','projects','tasks','notes','note_links','connections','events','journal','courses',
    'skills','evidence','time_entries','habits','habit_entries','reviews','accounts','categories','plans','movements'] loop
    execute format('create trigger bump_insert after insert on %I referencing new table as changed for each statement execute function bump_space()',t);
    execute format('create trigger bump_update after update on %I referencing new table as changed for each statement execute function bump_space()',t);
    execute format('create trigger bump_delete after delete on %I referencing old table as changed for each statement execute function bump_space()',t);
  end loop;
end;
$$;
alter table sessions add id uuid not null default gen_random_uuid() unique,
  add label text not null default '', add lasting boolean not null default false,
  add created timestamptz not null default now(), add seen timestamptz not null default now();
create index on sessions(uid);
