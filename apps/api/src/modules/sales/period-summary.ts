export const periodSummary = `
WITH calendar AS (
  SELECT date_trunc($2::text, now() AT TIME ZONE 'America/Bogota')::date AS start_day
), bounds AS (
  SELECT start_day, (start_day + CASE $2 WHEN 'month' THEN interval '1 month'
    WHEN 'week' THEN interval '1 week' ELSE interval '1 day' END)::date AS end_day
  FROM calendar
), orders AS (
  SELECT s.business_id,s.sale_id,s.registered_at,s.lines,coalesce(c.name,'Consumidor final') AS customer,
    n.net_total,n.pending,n.written_off
  FROM sales s JOIN sale_net_totals n USING(business_id,sale_id)
  LEFT JOIN customers c USING(business_id,customer_id) CROSS JOIN bounds
  WHERE s.business_id=$1 AND NOT n.cancelled
    AND s.registered_at >= (start_day::timestamp AT TIME ZONE 'America/Bogota')
    AND s.registered_at < (end_day::timestamp AT TIME ZONE 'America/Bogota')
), items AS (
  SELECT o.sale_id,m.sale_line,m.product_id,m.base_unit,
    coalesce(o.lines->(m.sale_line::int-1)->>'productName',p.name) AS name,
    m.quantity-r.returned+r.replaced AS quantity,
    (o.lines->(m.sale_line::int-1)->>'lineTotal')::numeric-r.discount AS amount,
    (m.quantity-r.restock+r.replaced) * CASE WHEN m.cost_captured THEN m.unit_cost
      ELSE sale_unit_cost(o.business_id,m.product_id,o.registered_at) END AS cost
  FROM orders o JOIN sale_inventory_movements m USING(business_id,sale_id)
  JOIN catalog_products p USING(business_id,product_id)
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(quantity),0) AS returned, coalesce(sum(replacement),0) AS replaced,
      coalesce(sum(quantity) FILTER (WHERE restock),0) AS restock, coalesce(sum(discount),0) AS discount
    FROM sale_returns x WHERE x.business_id=m.business_id AND x.sale_id=m.sale_id AND x.sale_line=m.sale_line
  ) r
), products AS (
  SELECT product_id,base_unit,max(name) AS name,sum(quantity) AS quantity,sum(amount) AS amount
  FROM items GROUP BY product_id,base_unit
), details AS (
  SELECT sale_id,jsonb_agg(jsonb_build_object('name',name,'baseUnit',base_unit,
    'quantity',quantity::text,'amount',amount::text) ORDER BY sale_line) AS lines,
    CASE WHEN count(cost)=count(*) THEN round(sum(cost),2) END AS cost
  FROM items GROUP BY sale_id
), loans AS (
  SELECT coalesce(sum(remaining) FILTER (WHERE direction='received'),0) AS payable,
    coalesce(sum(remaining) FILTER (WHERE direction='lent'),0) AS lent,
    count(*) FILTER (WHERE direction='received' AND due_date>=start_day AND due_date<end_day) AS payments,
    count(*) FILTER (WHERE direction='lent' AND due_date>=start_day AND due_date<end_day) AS collections
  FROM loan_state CROSS JOIN bounds WHERE business_id=$1 AND remaining>0
), credits AS (
  SELECT coalesce(sum(n.pending),0) AS credit,
    count(*) FILTER (WHERE due_date>=start_day AND due_date<end_day) AS due
  FROM sales JOIN sale_net_totals n USING(business_id,sale_id) CROSS JOIN bounds
  WHERE business_id=$1 AND n.pending>0
), purchases_by_product AS (
  SELECT p.name,m.product_id,m.base_unit,sum(m.quantity) AS available,
    sum((b.lines->(m.purchase_line::int-1)#>>'{movement,normalizedQuantity}')::numeric) AS bought,
    coalesce(sum((b.lines->(m.purchase_line::int-1)#>>'{movement,normalizedQuantity}')::numeric-m.quantity)
      FILTER (WHERE b.lines->(m.purchase_line::int-1)#>>'{loss,destination}'='donate'),0) AS donated
  FROM inventory_movements m JOIN purchases b USING(business_id,purchase_id)
  JOIN catalog_products p USING(business_id,product_id)
  LEFT JOIN purchase_cancellations c USING(business_id,purchase_id) CROSS JOIN bounds
  WHERE m.business_id=$1 AND c.purchase_id IS NULL AND b.purchase_date>=start_day AND b.purchase_date<end_day
  GROUP BY m.product_id,p.name,m.base_unit
)
SELECT start_day::text AS start,(end_day-1)::text AS finish,
  payable::text,(lent+credit)::text AS receivable,payments::int AS "paymentsDue",
  (collections+due)::int AS "collectionsDue",
  (SELECT coalesce(sum(loss),0)::text FROM sale_returns WHERE business_id=$1
    AND registered_at >= (start_day::timestamp AT TIME ZONE 'America/Bogota')
    AND registered_at < (end_day::timestamp AT TIME ZONE 'America/Bogota')) AS waste,
  (SELECT jsonb_agg(jsonb_build_object('name',name,'baseUnit',base_unit,'quantity',bought::text,
    'lost',(bought-available-donated)::text,'donated',donated::text) ORDER BY name,product_id)
    FROM purchases_by_product) AS purchases,
  (SELECT jsonb_agg(jsonb_build_object('name',name,'baseUnit',base_unit,'quantity',quantity::text,
    'amount',amount::text) ORDER BY name,product_id) FROM products) AS products,
  summary.*
FROM bounds CROSS JOIN loans CROSS JOIN credits CROSS JOIN (
  SELECT count(*)::text AS count,coalesce(sum(net_total),0)::text AS total,
    coalesce(sum(written_off),0)::text AS losses,
    CASE WHEN count(cost)=count(*) THEN coalesce(sum(net_total-cost),0)::text END AS profit,
    jsonb_agg(jsonb_build_object('customer',o.customer,'date',o.registered_at,'lines',d.lines,
      'total',net_total::text,'paid',(net_total-pending)::text,'cost',cost::text,
      'profit',(net_total-cost)::text,'loss',written_off::text) ORDER BY registered_at,sale_id) AS sales
  FROM orders o LEFT JOIN details d USING(sale_id)
) summary`;
