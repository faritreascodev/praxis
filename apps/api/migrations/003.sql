-- Resource identities mirror existing UUIDs. Each generated column enforces its own FK.
alter table tasks add unique(space,id);
alter table events add unique(space,id);
alter table journal add unique(space,id);
create table resources(
  space uuid not null,
  id uuid not null,
  kind text not null check(kind in ('projects','tasks','notes','events','journal')),
  primary key(space,id),
  projects_id uuid generated always as (case when kind='projects' then id end) stored,
  foreign key(space,projects_id) references projects(space,id) on delete cascade,
  tasks_id uuid generated always as (case when kind='tasks' then id end) stored,
  foreign key(space,tasks_id) references tasks(space,id) on delete cascade,
  notes_id uuid generated always as (case when kind='notes' then id end) stored,
  foreign key(space,notes_id) references notes(space,id) on delete cascade,
  events_id uuid generated always as (case when kind='events' then id end) stored,
  foreign key(space,events_id) references events(space,id) on delete cascade,
  journal_id uuid generated always as (case when kind='journal' then id end) stored,
  foreign key(space,journal_id) references journal(space,id) on delete cascade
);

create function register_resource() returns trigger language plpgsql as $$
begin
  insert into resources(space,id,kind) values(new.space,new.id,tg_table_name);
  return new;
end;
$$;

insert into resources(space,id,kind) select space,id,'projects' from projects;
create trigger register_projects after insert on projects
for each row execute function register_resource();
insert into resources(space,id,kind) select space,id,'tasks' from tasks;
create trigger register_tasks after insert on tasks
for each row execute function register_resource();
insert into resources(space,id,kind) select space,id,'notes' from notes;
create trigger register_notes after insert on notes
for each row execute function register_resource();
insert into resources(space,id,kind) select space,id,'events' from events;
create trigger register_events after insert on events
for each row execute function register_resource();
insert into resources(space,id,kind) select space,id,'journal' from journal;
create trigger register_journal after insert on journal
for each row execute function register_resource();

create table connections(
  space uuid not null,
  source uuid not null,
  target uuid not null,
  label text not null check(length(trim(label)) between 1 and 64),
  primary key(space,source,target),
  check(source<target),
  foreign key(space,source) references resources(space,id) on delete cascade,
  foreign key(space,target) references resources(space,id) on delete cascade
);
create index on connections(space,target);

