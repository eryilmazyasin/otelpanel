DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otelpanel_app') THEN
    CREATE ROLE otelpanel_app LOGIN PASSWORD 'otelpanel_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;

GRANT CONNECT ON DATABASE otelpanel TO otelpanel_app;
