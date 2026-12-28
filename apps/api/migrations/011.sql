-- Los objetivos, recursos y competencias participan en el grafo y la búsqueda.
alter table resources drop constraint resources_kind_check;
alter table resources
  add check(kind in ('projects','tasks','notes','events','journal','goals','courses','skills')),
  add column goals_id uuid generated always as (case when kind='goals' then id end) stored,
  add column courses_id uuid generated always as (case when kind='courses' then id end) stored,
  add column skills_id uuid generated always as (case when kind='skills' then id end) stored,
  add foreign key(space,goals_id) references goals(space,id) on delete cascade,
  add foreign key(space,courses_id) references courses(space,id) on delete cascade,
  add foreign key(space,skills_id) references skills(space,id) on delete cascade;
create trigger register_goals after insert on goals for each row execute function register_resource();
create trigger register_courses after insert on courses for each row execute function register_resource();
create trigger register_skills after insert on skills for each row execute function register_resource();

drop view search_documents;
create view search_documents as
select space,id,'notes'::text kind,title,body||' '||notebook detail,project,
       (updated at time zone 'UTC')::date as day,notebook,null::text state,pinned
from notes
union all select space,id,'tasks',title,detail||' '||coalesce((select string_agg(c->>'text',' ') from jsonb_array_elements(checks) c),'')||' '||state,project,coalesce(day,due),null,state,false from tasks
union all select space,id,'projects',name,detail,id,due,null,null,false from projects
union all select space,id,'events',title,starts::text||' '||ends::text||' '||detail,project,day,null,null,false from events
union all select space,id,'journal',title,debit||' '||credit||' '||(cents/100.0)::text,project,day,null,null,false from journal
union all select space,id,'goals',title,why||' '||area||' '||coalesce((select string_agg(r->>'title',' ') from jsonb_array_elements(results) r),''),null,due,null,null,false from goals
union all select space,id,'courses',title,author||' '||platform||' '||detail,null,null,null,null,false from courses
union all select space,id,'skills',title,area||' '||detail,null,null,null,null,false from skills;
