CREATE TRIGGER doc_database_view_rev AFTER INSERT OR UPDATE OR DELETE ON doc_database_view
  FOR EACH ROW EXECUTE FUNCTION rev_doc_database_child();
