alter table tasks add column revision integer not null default 1 check(revision>0), add column last_op uuid;
alter table events add column revision integer not null default 1 check(revision>0), add column last_op uuid;
alter table projects add column created_by_op uuid;
alter table journal add column created_by_op uuid;
alter table tasks add column created_by_op uuid;
alter table events add column created_by_op uuid;
