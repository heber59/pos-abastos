-- Reproducir cronológicamente el costo promedio por unidad base.
-- Una entrada sin costo conocido impide informar utilidad hasta agotar ese stock.
CREATE FUNCTION sale_unit_cost(b text, product text, at_sale timestamptz)
RETURNS numeric LANGUAGE plpgsql STABLE AS $$
DECLARE
  movement record;
  stock numeric := 0;
  average_cost numeric;
BEGIN
  FOR movement IN
    SELECT * FROM (
      SELECT coalesce(p.registered_at,p.purchase_date::timestamp AT TIME ZONE 'America/Bogota') AS instant,
        m.quantity AS delta, (p.lines->(m.purchase_line::int-1)->>'lineCost')::numeric AS cost, true AS incoming
        FROM inventory_movements m JOIN purchases p USING(business_id,purchase_id)
        LEFT JOIN purchase_cancellations c USING(business_id,purchase_id)
        WHERE m.business_id=b AND m.product_id=product AND (c.registered_at IS NULL OR c.registered_at>=at_sale)
      UNION ALL
      SELECT s.registered_at,-m.quantity,NULL,false FROM sale_inventory_movements m
        JOIN sales s USING(business_id,sale_id) WHERE m.business_id=b AND m.product_id=product
      UNION ALL
      SELECT c.registered_at,m.quantity,NULL,false FROM sale_inventory_movements m
        JOIN sale_cancellations c USING(business_id,sale_id) WHERE m.business_id=b AND m.product_id=product
      UNION ALL
      SELECT r.registered_at,(CASE WHEN r.restock THEN r.quantity ELSE 0 END)-r.replacement,NULL,false
        FROM sale_inventory_movements m JOIN sale_returns r USING(business_id,sale_id,sale_line)
        WHERE m.business_id=b AND m.product_id=product
      UNION ALL
      SELECT registered_at,delta,NULL,delta>0 FROM manual_stock_movements WHERE business_id=b AND product_id=product
      UNION ALL
      SELECT registered_at,-quantity,NULL,false FROM stock_transfers WHERE source_id=b AND source_product=product
      UNION ALL
      SELECT registered_at,quantity,NULL,true FROM stock_transfers WHERE destination_id=b AND destination_product=product
    ) events WHERE instant < at_sale ORDER BY instant, incoming DESC
  LOOP
    IF movement.incoming THEN
      average_cost := CASE WHEN stock<=0 THEN movement.cost/movement.delta
        ELSE round((average_cost*stock+movement.cost)/(stock+movement.delta),18) END;
    END IF;
    stock := stock + movement.delta;
  END LOOP;
  RETURN average_cost;
END;
$$;

ALTER TABLE sale_inventory_movements ADD COLUMN unit_cost numeric, ADD COLUMN cost_captured boolean NOT NULL DEFAULT false;
CREATE FUNCTION capture_unit_cost() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  SELECT sale_unit_cost(NEW.business_id,NEW.product_id,s.registered_at) INTO NEW.unit_cost
    FROM sales s WHERE s.business_id=NEW.business_id AND s.sale_id=NEW.sale_id;
  NEW.cost_captured := true;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sale_cost BEFORE INSERT ON sale_inventory_movements
FOR EACH ROW EXECUTE FUNCTION capture_unit_cost();
