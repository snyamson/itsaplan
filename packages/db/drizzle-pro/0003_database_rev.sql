-- One change marker per project for its databases, moved by a write to any of their tables.
-- See docs/dev/revision-engine.md.
CREATE FUNCTION rev_doc_database() RETURNS trigger AS $$
DECLARE
  p integer;
BEGIN
  IF TG_OP = 'DELETE' THEN p := OLD.project_id; ELSE p := NEW.project_id; END IF;
  PERFORM bump_rev('databases:' || p, p);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE FUNCTION rev_doc_database_child() RETURNS trigger AS $$
DECLARE
  target integer;
  p integer;
BEGIN
  IF TG_OP = 'DELETE' THEN target := OLD.database_id; ELSE target := NEW.database_id; END IF;
  SELECT project_id INTO p FROM doc_database WHERE id = target;
  -- The database is already gone when its rows cascade away; its own delete moved the marker.
  IF p IS NULL THEN RETURN NULL; END IF;
  PERFORM bump_rev('databases:' || p, p);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER doc_database_rev AFTER INSERT OR UPDATE OR DELETE ON doc_database
  FOR EACH ROW EXECUTE FUNCTION rev_doc_database();
--> statement-breakpoint
CREATE TRIGGER doc_database_field_rev AFTER INSERT OR UPDATE OR DELETE ON doc_database_field
  FOR EACH ROW EXECUTE FUNCTION rev_doc_database_child();
--> statement-breakpoint
CREATE TRIGGER doc_database_row_rev AFTER INSERT OR UPDATE OR DELETE ON doc_database_row
  FOR EACH ROW EXECUTE FUNCTION rev_doc_database_child();
--> statement-breakpoint
CREATE TRIGGER doc_database_share_rev AFTER INSERT OR UPDATE OR DELETE ON doc_database_share
  FOR EACH ROW EXECUTE FUNCTION rev_doc_database_child();
