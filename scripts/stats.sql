select (select count(*) from customers),(select count(*) from materials),
(select count(*) from sales_orders),(select count(*) from sales_order_items),
(select count(*) from order_status_history),
(select coalesce(sum(quantity*price),0) from sales_order_items),
(select count(*) from sales_orders o left join customers c on c.id=o.customer_id where c.id is null)
+ (select count(*) from sales_order_items i left join sales_orders o on o.id=i.order_id
left join materials m on m.id=i.material_id where o.id is null or m.id is null)
+ (select count(*) from order_status_history h left join sales_orders o on o.id=h.order_id where o.id is null);
