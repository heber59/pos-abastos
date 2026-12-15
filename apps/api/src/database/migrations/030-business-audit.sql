CREATE TABLE business_audit (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_id text,
  kind text NOT NULL,
  entity_id text NOT NULL,
  detail text NOT NULL,
  product_id text,
  sale_id text,
  operator_login text
);

CREATE INDEX business_audit_page ON business_audit (business_id, event_id DESC);
CREATE INDEX business_audit_type ON business_audit (business_id, kind, event_id DESC);
CREATE INDEX business_audit_day ON business_audit (business_id, occurred_at);
CREATE INDEX business_audit_actor ON business_audit (business_id, actor_id, event_id DESC);
CREATE TRIGGER business_audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON business_audit
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_access_audit_rewrite();

-- Impide que una confirmación quede entre la carga inicial y la instalación de disparadores.
LOCK TABLE sales, purchases, access_audit, manual_stock_movements, sale_transfer_photos,
  business_loans, business_loan_repayments, sale_repayments IN SHARE ROW EXCLUSIVE MODE;
WITH prior_sales AS (
  SELECT s.business_id, s.registered_at, COALESCE(a.operation_actor_id, m.actor_id) AS actor_id, s.sale_id
  FROM sales s
  LEFT JOIN access_audit a ON a.business_id = s.business_id AND a.resource_id = s.sale_id
    AND a.action = 'confirm' AND a.resource = 'sale'
  LEFT JOIN sale_inventory_movements m ON m.business_id = s.business_id
    AND m.sale_id = s.sale_id AND m.sale_line = 1
)
INSERT INTO business_audit (business_id, occurred_at, actor_id, kind, entity_id, detail, sale_id, product_id)
SELECT business_id, registered_at, actor_id, 'venta', sale_id, 'Venta registrada', sale_id, NULL::text
  FROM prior_sales
UNION ALL
SELECT business_id, registered_at, actor_id, 'foto', sale_id, 'Guardó la foto del comprobante', sale_id, NULL
  FROM prior_sales JOIN sale_transfer_photos USING (business_id, sale_id)
UNION ALL
SELECT p.business_id, p.registered_at, COALESCE(a.operation_actor_id, m.actor_id),
       'compra', p.purchase_id, 'Compra por $' || p.total, NULL, NULL
  FROM purchases p
  LEFT JOIN access_audit a ON a.business_id = p.business_id AND a.resource_id = p.purchase_id
    AND a.action = 'confirm' AND a.resource = 'purchase'
  LEFT JOIN inventory_movements m ON m.business_id = p.business_id
    AND m.purchase_id = p.purchase_id AND m.purchase_line = 1
  WHERE p.registered_at IS NOT NULL
UNION ALL
SELECT business_id, registered_at, actor_id, 'stock', entry_id,
       format('%s · %s · %s × %s · variación %s %s%s', CASE WHEN revision = 1 THEN 'Entrada'
         ELSE 'Corrección ' || revision END, product_name, quantity, format_name, delta, base_unit,
         COALESCE(' · ' || reason, '')), NULL, product_id FROM manual_stock_movements
UNION ALL
SELECT business_id, registered_at, actor_id, 'prestamo', loan_id,
       CASE direction WHEN 'lent' THEN 'Prestó $' ELSE 'Recibió un préstamo de $' END || amount, NULL, NULL
  FROM business_loans
UNION ALL
SELECT business_id, registered_at, actor_id, 'abono', repayment_id,
       format('Abono de $%s al préstamo %s', amount, loan_id), NULL, NULL FROM business_loan_repayments
UNION ALL
SELECT business_id, registered_at, NULL, 'abono', repayment_id, 'Abono a venta por $' || amount, sale_id, NULL
  FROM sale_repayments
ORDER BY 2, 5, 4;

-- Solo se leen campos explícitos de cada tabla, nunca filas completas.
CREATE FUNCTION log_business_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  actor text := nullif(current_setting('pos.actor_id', true), '');
  operator_name text;
  kind text;
  entity text;
  detail text;
  product text;
  sale text;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'catalog_products' THEN
      product := NEW.product_id;
      entity := product;
      kind := 'producto';
      IF TG_OP = 'INSERT' THEN
        detail := format('Creó %s (%s), %s presentaciones', NEW.name, NEW.base_unit, jsonb_array_length(NEW.formats));
      ELSE
        detail := format('Editó %s (%s) → %s (%s)', OLD.name, OLD.base_unit, NEW.name, NEW.base_unit);
        IF OLD.formats IS DISTINCT FROM NEW.formats THEN
          IF (OLD.name, OLD.base_unit) IS DISTINCT FROM (NEW.name, NEW.base_unit) THEN
            INSERT INTO business_audit (business_id, actor_id, kind, entity_id, detail, product_id)
              VALUES (NEW.business_id, actor, kind, entity, detail, product);
          END IF;
          kind := 'formato';
          SELECT NEW.name || ' · ' || COALESCE(string_agg(
            CASE WHEN before_fmt IS NULL THEN 'Agregó ' || after_label
                 WHEN after_fmt IS NULL THEN 'Retiró ' || before_label
                 ELSE before_label || ' → ' || after_label END, ' · '), 'Reordenó las presentaciones')
          INTO detail
          FROM jsonb_array_elements(OLD.formats) before_fmt
          FULL JOIN jsonb_array_elements(NEW.formats) after_fmt
            ON before_fmt->>'id' = after_fmt->>'id'
          CROSS JOIN LATERAL (
            SELECT audit_format_label(before_fmt, OLD.base_unit) AS before_label,
                   audit_format_label(after_fmt, NEW.base_unit) AS after_label
          ) labels
          WHERE before_fmt IS DISTINCT FROM after_fmt;
        END IF;
      END IF;
    WHEN 'catalog_product_images' THEN
      kind := 'imagen'; entity := NEW.product_id; product := entity;
      detail := 'Guardó la imagen del producto (' || NEW.content_type || ')';
    WHEN 'customers' THEN
      kind := 'cliente'; entity := NEW.customer_id;
      IF TG_OP = 'INSERT' THEN detail := 'Creó la ficha de cliente';
      ELSIF OLD IS NOT DISTINCT FROM NEW THEN RETURN NULL;
      ELSIF NEW.archived_at IS NOT NULL THEN detail := 'Retiró al cliente del directorio';
      ELSE
        detail := 'Actualizó ' || concat_ws(', ',
          CASE WHEN OLD.name IS DISTINCT FROM NEW.name THEN 'nombre' END,
          CASE WHEN OLD.document_number IS DISTINCT FROM NEW.document_number THEN 'documento' END,
          CASE WHEN OLD.email IS DISTINCT FROM NEW.email THEN 'correo' END,
          CASE WHEN OLD.contact IS DISTINCT FROM NEW.contact THEN 'contacto' END);
      END IF;
    WHEN 'payment_settings' THEN
      kind := 'configuracion'; entity := NEW.business_id;
      detail := format('Medios de pago, revisión %s · %s destinos', NEW.revision, jsonb_array_length(NEW.destinations));
    WHEN 'business_branding' THEN
      kind := 'configuracion'; entity := NEW.business_id;
      detail := format('Identidad del negocio, revisión %s · tema %s', NEW.revision, NEW.palette);
    WHEN 'staff_creation_events' THEN
      kind := 'personal'; entity := NEW.staff_id;
      actor := CASE WHEN NEW.invitation_id IS NOT NULL THEN NEW.staff_id ELSE NEW.actor_staff_id END;
      IF NEW.database_operator IS NOT NULL THEN operator_name := 'sistema'; END IF;
      detail := CASE WHEN NEW.assigned_role = 'seller' THEN 'Creó un vendedor' ELSE 'Alta de administrador' END;
    WHEN 'staff_memberships' THEN
      kind := 'personal'; entity := NEW.staff_id;
      IF TG_OP = 'INSERT' THEN
        IF NEW.linked_by IS NULL THEN RETURN NULL; END IF;
        operator_name := NEW.linked_by;
        detail := 'Vinculó una cuenta como ' || CASE NEW.role WHEN 'seller' THEN 'vendedor' ELSE 'administrador' END;
      ELSE
        IF OLD IS NOT DISTINCT FROM NEW THEN RETURN NULL; END IF;
        detail := CASE WHEN NOT NEW.active THEN 'Desactivó al vendedor'
          ELSE 'Vendedor activo · permisos ' || CASE WHEN NEW.seller_permissions IS NULL THEN 'todos'
            ELSE COALESCE(NULLIF(array_to_string(NEW.seller_permissions, ', '), ''), 'ninguno') END END;
      END IF;
    WHEN 'access_audit' THEN
      actor := NEW.operation_actor_id; entity := NEW.resource_id;
      IF NEW.resource = 'sale' THEN
        kind := 'venta'; sale := entity; detail := 'Venta registrada';
      ELSE
        kind := 'compra';
        SELECT format('Compra de %s líneas por $%s', jsonb_array_length(lines), total)
          INTO detail FROM purchases WHERE business_id = NEW.business_id AND purchase_id = entity;
        detail := COALESCE(detail, 'Compra registrada');
      END IF;
    WHEN 'sale_transfer_photos' THEN
      kind := 'foto';
      IF TG_OP = 'DELETE' THEN
        INSERT INTO business_audit (business_id, kind, entity_id, detail, sale_id, operator_login)
          VALUES (OLD.business_id, kind, OLD.sale_id, 'Eliminó la foto vencida', OLD.sale_id, 'sistema');
        RETURN NULL;
      END IF;
      sale := NEW.sale_id; entity := sale;
      SELECT operation_actor_id INTO actor FROM access_audit
        WHERE business_id = NEW.business_id AND action = 'confirm' AND resource = 'sale' AND resource_id = sale;
      detail := 'Guardó la foto del comprobante de transferencia';
    WHEN 'manual_stock_movements' THEN
      kind := 'stock'; actor := NEW.actor_id; entity := NEW.entry_id; product := NEW.product_id;
      detail := format('%s · %s · %s × %s · variación %s %s%s',
        CASE WHEN NEW.revision = 1 THEN 'Entrada' ELSE 'Corrección ' || NEW.revision END,
        NEW.product_name, NEW.quantity, NEW.format_name, NEW.delta, NEW.base_unit,
        COALESCE(' · ' || NEW.reason, ''));
    WHEN 'business_loans' THEN
      kind := 'prestamo'; actor := NEW.actor_id; entity := NEW.loan_id;
      detail := CASE NEW.direction WHEN 'lent' THEN 'Prestó $' ELSE 'Recibió un préstamo de $' END || NEW.amount;
    WHEN 'business_loan_repayments' THEN
      kind := 'abono'; actor := NEW.actor_id; entity := NEW.repayment_id;
      detail := format('Abono de $%s al préstamo %s', NEW.amount, NEW.loan_id);
    WHEN 'sale_repayments' THEN
      kind := 'abono'; entity := NEW.repayment_id; sale := NEW.sale_id;
      detail := 'Abono a venta por $' || NEW.amount;
  END CASE;
  INSERT INTO business_audit (business_id, actor_id, kind, entity_id, detail, product_id, sale_id, operator_login)
    VALUES (NEW.business_id, actor, kind, entity, detail, product, sale, operator_name);
  RETURN NULL;
END;
$$;

CREATE FUNCTION audit_format_label(item jsonb, unit text) RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT format('%s (%s%s%s)', item->>'name', COALESCE((item->>'factorToBase') || ' ' || unit, 'peso variable'),
    CASE WHEN item->>'purchaseEnabled' = 'true' THEN ', compra' ELSE '' END,
    CASE WHEN item->>'saleEnabled' = 'true' THEN ', venta' ELSE '' END);
$$;

CREATE TRIGGER log_confirmation AFTER INSERT ON access_audit
  FOR EACH ROW WHEN (NEW.action = 'confirm') EXECUTE FUNCTION log_business_change();
CREATE TRIGGER log_photo AFTER INSERT OR DELETE ON sale_transfer_photos
  FOR EACH ROW EXECUTE FUNCTION log_business_change();
DO $$
DECLARE target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['catalog_products', 'catalog_product_images', 'customers', 'payment_settings',
    'business_branding', 'staff_creation_events', 'staff_memberships', 'manual_stock_movements',
    'business_loans', 'business_loan_repayments', 'sale_repayments'] LOOP
    EXECUTE format('CREATE TRIGGER log_change AFTER INSERT OR UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION log_business_change()', target);
  END LOOP;
END;
$$;
