create function fold_text(value text) returns text language sql immutable parallel safe
as $$ select translate(lower(value),'áéíóúüÁÉÍÓÚÜ','aeiouuaeiouu') $$;

create view search_documents as
select space,id,'notes'::text kind,title,body||' '||notebook detail,project,
       (updated at time zone 'UTC')::date as day,notebook,null::text state,pinned
from notes
union all select space,id,'tasks',title,state,project,day,null,state,false from tasks
union all select space,id,'projects',name,'',id,null,null,null,false from projects
union all select space,id,'events',title,starts::text||' '||ends::text,project,day,null,null,false from events
union all select space,id,'journal',title,debit||' '||credit||' '||(cents/100.0)::text,project,day,null,null,false from journal;

create index notes_document on notes using gin
(to_tsvector('simple',fold_text(title||' '||body||' '||notebook)));

