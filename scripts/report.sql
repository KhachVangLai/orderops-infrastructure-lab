set time zone 'Asia/Ho_Chi_Minh';
select current_date-1 as sales_date, count(distinct h.order_id) as completed,
coalesce(sum(i.quantity*i.price),0) as revenue
from order_status_history h join sales_order_items i using(order_id)
where h.status='COMPLETED' and h.changed_at >= current_date-1 and h.changed_at < current_date;
