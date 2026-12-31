\set ON_ERROR_STOP on
begin;
set local role orderops;
do $$ begin
if exists(select from customers) or exists(select from materials) then
 raise exception 'Seed only an empty lab';
end if;
end $$;
insert into customers(name) select 'Customer '||i from generate_series(1,1000) i;
insert into materials(name,price) select 'SKU '||i,i*100 from generate_series(1,500) i;
with c as (select id,row_number() over(order by id) n from customers)
insert into sales_orders(customer_id,status,created_at)
select c.id,'COMPLETED',now()-interval '1 day' from c cross join generate_series(1,10);
with m as (select *,row_number() over(order by id) n from materials)
insert into sales_order_items(order_id,material_id,quantity,price)
select o.id,m.id,j,m.price from sales_orders o cross join generate_series(1,4) j
join m on m.n=((o.id+j)%500)+1;
insert into order_status_history(order_id,status,changed_at)
select o.id,s,o.created_at+n*interval '1 minute' from sales_orders o,
unnest(array['DRAFT','CONFIRMED','DELIVERED','COMPLETED']) with ordinality t(s,n)
order by o.id,n;
commit;
