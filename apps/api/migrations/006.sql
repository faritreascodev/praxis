alter table notes add column revision integer not null default 1 check(revision>0);
create table note_versions(
  space uuid not null,
  note uuid not null,
  revision integer not null,
  saved timestamptz not null,
  title text not null,
  snapshot jsonb not null,
  restored integer,
  request_id uuid not null default gen_random_uuid(),
  primary key(space,note,revision),
  unique(space,request_id),
  foreign key(space,note) references notes(space,id) on delete cascade
);
insert into note_versions(space,note,revision,saved,title,snapshot)
select space,id,revision,updated,title,
  (to_jsonb(n)-'space') || jsonb_build_object('links',array(
    select target from note_links l where l.space=n.space and source=n.id
  ))
from notes n;
