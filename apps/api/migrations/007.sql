create table graph_positions(
  space uuid not null,
  resource uuid not null,
  x double precision not null check(abs(x)<=10000000),
  y double precision not null check(abs(y)<=10000000),
  primary key(space,resource),
  foreign key(space,resource) references resources(space,id) on delete cascade
);
