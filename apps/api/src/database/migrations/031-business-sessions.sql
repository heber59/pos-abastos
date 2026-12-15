-- Cada negocio ve los accesos de su propio personal, sin el token ni el nombre de otra sucursal.
CREATE FUNCTION log_staff_session() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO business_audit (business_id, actor_id, kind, entity_id, detail)
    VALUES (NEW.business_id, COALESCE(NULLIF(current_setting('pos.actor_id', true), ''), NEW.staff_id),
      'sesion', NEW.staff_id,
      CASE WHEN TG_OP = 'INSERT' THEN 'Acceso al negocio' ELSE 'Sesión finalizada' END);
  RETURN NULL;
END;
$$;

CREATE TRIGGER log_session_open AFTER INSERT ON staff_sessions
  FOR EACH ROW EXECUTE FUNCTION log_staff_session();
CREATE TRIGGER log_session_end AFTER UPDATE OF revoked_at ON staff_sessions
  FOR EACH ROW WHEN (OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL)
  EXECUTE FUNCTION log_staff_session();
