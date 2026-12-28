create table users(id uuid primary key default gen_random_uuid(), email text unique not null, secret text not null);
create table spaces(id uuid primary key default gen_random_uuid(), name text not null);
create table members(uid uuid references users, space uuid references spaces, primary key(uid,space));
create table sessions(token text primary key, uid uuid not null, space uuid not null, expires timestamptz not null, foreign key(uid,space) references members);
create table projects(id uuid primary key default gen_random_uuid(), space uuid not null references spaces, name text not null, unique(space,id),unique(space,name));
create table tasks(id uuid primary key default gen_random_uuid(), space uuid not null references spaces, title text not null check(length(trim(title)) between 1 and 240), state text not null check(state in ('inbox','todo','doing','done')), day date, project uuid, created timestamptz not null default now(), foreign key(space,project) references projects(space,id));
create index on tasks(space,day);
