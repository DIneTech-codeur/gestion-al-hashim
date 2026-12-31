-- Initialisation réservée au service PostgreSQL Docker. Requiert psql 15+.
-- Le serveur web n'utilise ni le compte postgres ni ses privilèges globaux.
\set ON_ERROR_STOP on
\getenv web_password ALHASHIM_DB_PASSWORD
BEGIN;
CREATE ROLE alhashim_web LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD :'web_password';
GRANT CONNECT ON DATABASE alhashim TO alhashim_web;
GRANT USAGE ON SCHEMA public TO alhashim_web;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO alhashim_web;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO alhashim_web;
REVOKE DELETE, UPDATE ON TABLE audit_logs, login_logs, cancelled_receipts FROM alhashim_web;
COMMIT;
\unset web_password
