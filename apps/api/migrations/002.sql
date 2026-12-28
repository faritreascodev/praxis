create table notes(
 id uuid primary key default gen_random_uuid(), space uuid not null references spaces,
 title text not null, body text not null, notebook text not null, pinned boolean not null,
 project uuid, updated timestamptz not null default now(),
 unique(space,id), foreign key(space,project) references projects(space,id)
);
create index on notes(space,pinned,updated);
create table note_links(
 space uuid not null, source uuid not null, target uuid not null,
 primary key(space,source,target), check(source<>target),
 foreign key(space,source) references notes(space,id),
 foreign key(space,target) references notes(space,id)
);
create index on note_links(space,target);
alter table tasks add column note uuid, add column priority smallint not null default 0 check(priority between 0 and 2),
 add foreign key(space,note) references notes(space,id);
create table events(
 id uuid primary key default gen_random_uuid(), space uuid not null references spaces,
 title text not null, day date not null, starts time not null, ends time not null,
 check(ends>starts), project uuid, foreign key(space,project) references projects(space,id)
);
create index on events(space,day);
create table journal(
 id uuid primary key default gen_random_uuid(), space uuid not null references spaces,
 title text not null, day date not null, debit text not null, credit text not null,
 cents integer not null check(cents>0), check(debit<>credit),
 project uuid, foreign key(space,project) references projects(space,id),
 created timestamptz not null default now()
);
create index on journal(space,day);
