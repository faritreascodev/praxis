alter table notes add column blocks jsonb
check(blocks is null or (jsonb_typeof(blocks)='array' and jsonb_array_length(blocks) between 1 and 200));
