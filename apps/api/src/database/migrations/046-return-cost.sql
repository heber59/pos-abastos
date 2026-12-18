-- Las devoluciones aptas y las cancelaciones reincorporan el costo de origen.
-- No se reescriben las ventas. Para líneas anteriores a 044 conservamos el
-- promedio reconstruido al pasar por la venta dentro del mismo recorrido.
CREATE OR REPLACE FUNCTION sale_unit_cost(b text, product text, at_sale timestamptz)
RETURNS numeric LANGUAGE plpgsql STABLE AS $$
DECLARE
  movement record;
  stock numeric := 0;
  average_cost numeric;
  historical jsonb := '{}';
BEGIN
  FOR movement IN
    WITH lines AS (
      SELECT m.sale_id, m.sale_line, m.quantity, m.unit_cost,
        CASE WHEN NOT m.cost_captured THEN m.sale_id END AS legacy
      FROM sale_inventory_movements m WHERE m.business_id=b AND m.product_id=product
    ), returns AS (
      SELECT r.registered_at,r.quantity,r.replacement,r.restock,m.unit_cost,m.legacy
      FROM lines m JOIN sale_returns r USING(sale_id,sale_line) WHERE r.business_id=b
    )
    SELECT * FROM (
      SELECT coalesce(p.registered_at,p.purchase_date::timestamp AT TIME ZONE 'America/Bogota') AS instant,
        m.quantity AS delta, (p.lines->(m.purchase_line::int-1)->>'lineCost')::numeric AS cost,
        true AS incoming, NULL::text AS legacy
      FROM inventory_movements m JOIN purchases p USING(business_id,purchase_id)
      LEFT JOIN purchase_cancellations c USING(business_id,purchase_id)
      WHERE m.business_id=b AND m.product_id=product AND (c.registered_at IS NULL OR c.registered_at>=at_sale)
      UNION ALL
      SELECT s.registered_at,-m.quantity,NULL,false,m.legacy FROM lines m
        JOIN sales s USING(sale_id) WHERE s.business_id=b
      UNION ALL
      SELECT c.registered_at,m.quantity,m.quantity*m.unit_cost,true,m.legacy FROM lines m
        JOIN sale_cancellations c USING(sale_id) WHERE c.business_id=b
      UNION ALL
      SELECT registered_at,quantity,quantity*unit_cost,true,legacy FROM returns WHERE restock
      UNION ALL
      SELECT registered_at,-replacement,NULL,false,NULL FROM returns WHERE replacement>0
      UNION ALL
      SELECT registered_at,delta,NULL,delta>0,NULL FROM manual_stock_movements WHERE business_id=b AND product_id=product
      UNION ALL
      SELECT registered_at,-quantity,NULL,false,NULL FROM stock_transfers WHERE source_id=b AND source_product=product
      UNION ALL
      SELECT registered_at,quantity,NULL,true,NULL FROM stock_transfers WHERE destination_id=b AND destination_product=product
    ) events WHERE instant < at_sale ORDER BY instant, incoming DESC
  LOOP
    IF movement.legacy IS NOT NULL THEN
      IF movement.incoming THEN
        movement.cost := (historical->>movement.legacy)::numeric * movement.delta;
      ELSE
        historical := historical || jsonb_build_object(movement.legacy,average_cost);
      END IF;
    END IF;
    IF movement.incoming THEN
      average_cost := CASE WHEN stock<=0 THEN movement.cost/movement.delta
        ELSE round((average_cost*stock+movement.cost)/(stock+movement.delta),18) END;
    END IF;
    stock := stock + movement.delta;
  END LOOP;
  RETURN average_cost;
END;
$$;
