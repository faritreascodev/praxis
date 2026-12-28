-- Aprendizaje, tiempo, hábitos y revisiones.
create table courses(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  author text not null default '', platform text not null default '', url text not null default '',
  kind text not null default 'course' check(kind in ('course','book','video','docs','article','lab','certification')),
  ownership text not null default 'owned' check(ownership in ('wishlist','owned')),
  state text not null default 'pending' check(state in ('pending','planned','doing','paused','done','dropped')),
  progress smallint check(progress between 0 and 100),
  priority smallint not null default 0 check(priority between 0 and 2),
  goal uuid, detail text not null default '',
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), foreign key(space,goal) references goals(space,id)
);
create table skills(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  area text not null default '', detail text not null default '',
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id)
);
-- A skill has no level of its own. It comes from dated evidence.
create table evidence(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  skill uuid not null, course uuid,
  day date not null, level smallint not null check(level between 0 and 5),
  autonomy text not null check(autonomy in ('alone','docs','tutor','assisted','generated')),
  url text not null default '', detail text not null default '',
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id),
  foreign key(space,skill) references skills(space,id) on delete cascade,
  foreign key(space,course) references courses(space,id)
);
create index on evidence(space,skill,day);
create table time_entries(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  starts timestamptz not null, ends timestamptz,
  kind text not null default 'work' check(kind in ('work','theory','guided','practice','reading','review','project')),
  autonomy text check(autonomy in ('alone','docs','tutor','assisted','generated')),
  project uuid, task uuid, goal uuid, course uuid, skill uuid,
  detail text not null default '',
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), check(ends is null or ends>starts),
  foreign key(space,project) references projects(space,id),
  foreign key(space,task) references tasks(space,id),
  foreign key(space,goal) references goals(space,id),
  foreign key(space,course) references courses(space,id),
  foreign key(space,skill) references skills(space,id)
);
create index on time_entries(space,starts);
create unique index one_running_timer on time_entries(space) where ends is null;
create function reject_overlap() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.space::text,0));
  if exists(select 1 from time_entries t where t.space=new.space and t.id<>new.id
    and t.starts<coalesce(new.ends,'infinity') and new.starts<coalesce(t.ends,'infinity')) then
    raise exception 'overlapping interval' using errcode='23505';
  end if;
  return new;
end;
$$;
create trigger reject_overlap before insert or update of starts,ends on time_entries
for each row execute function reject_overlap();

create table habits(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  title text not null check(length(trim(title)) between 1 and 240),
  area text not null default '', detail text not null default '',
  per_week smallint not null default 7 check(per_week between 1 and 7),
  state text not null default 'active' check(state in ('active','paused')),
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id)
);
create table habit_entries(
  space uuid not null, habit uuid not null, day date not null,
  primary key(space,habit,day),
  foreign key(space,habit) references habits(space,id) on delete cascade
);
create table reviews(
  id uuid primary key default gen_random_uuid(),
  space uuid not null references spaces,
  kind text not null check(kind in ('day','week','month','quarter','year')),
  day date not null,
  wins text not null default '', lessons text not null default '', obstacles text not null default '',
  changes text not null default '', next text not null default '',
  created timestamptz not null default now(),
  revision integer not null default 1 check(revision>0), last_op uuid, created_by_op uuid,
  unique(space,id), unique(space,kind,day)
);
