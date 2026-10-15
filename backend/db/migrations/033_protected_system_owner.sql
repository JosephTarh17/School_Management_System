-- Adds a single protected system-owner account without exposing owner creation
-- through the application's normal account-management endpoints.
BEGIN;

ALTER TABLE user_account
  ADD COLUMN is_owner boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT user_account_owner_must_be_administrator
    CHECK (NOT is_owner OR role = 'administrator');

CREATE UNIQUE INDEX user_account_single_owner
  ON user_account (is_owner)
  WHERE is_owner;

CREATE OR REPLACE FUNCTION create_initial_owner_account(
  p_email text,
  p_password_hash text,
  p_full_name text
)
RETURNS TABLE (user_id uuid, administrator_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_user_id uuid;
  new_administrator_id uuid;
  normalized_email text := lower(btrim(p_email));
  normalized_name text := btrim(p_full_name);
BEGIN
  IF EXISTS (SELECT 1 FROM user_account WHERE is_owner) THEN
    RAISE EXCEPTION 'The system owner has already been provisioned' USING ERRCODE = 'P0001';
  END IF;
  IF normalized_email IS NULL OR char_length(normalized_email) > 320 OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'A valid email is required' USING ERRCODE = '22023';
  END IF;
  IF p_password_hash IS NULL OR char_length(p_password_hash) = 0 THEN
    RAISE EXCEPTION 'Password hash is required' USING ERRCODE = '22023';
  END IF;
  IF normalized_name IS NULL OR char_length(normalized_name) = 0 OR char_length(normalized_name) > 160 THEN
    RAISE EXCEPTION 'Full name is required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO user_account (
    email,
    password_hash,
    password_algorithm,
    role,
    is_owner,
    must_change_password,
    mfa_reset_required
  )
  VALUES (normalized_email, p_password_hash, 'argon2id', 'administrator', true, true, true)
  RETURNING user_account.user_id INTO new_user_id;

  INSERT INTO administrator (user_id, full_name)
  VALUES (new_user_id, normalized_name)
  RETURNING administrator.administrator_id INTO new_administrator_id;

  INSERT INTO security_audit_log (
    actor_user_id,
    action,
    resource_type,
    resource_id,
    request_path,
    status_code,
    correlation_id,
    metadata
  )
  VALUES (
    NULL,
    'SYSTEM_OWNER_PROVISIONED',
    'user_account',
    new_user_id::text,
    'backend/scripts/create-owner.js',
    201,
    gen_random_uuid(),
    jsonb_build_object('created_role', 'administrator', 'provisioning_method', 'one_time_cli')
  );

  RETURN QUERY SELECT new_user_id, new_administrator_id;
END;
$$;

REVOKE ALL ON FUNCTION create_initial_owner_account(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_initial_owner_account(text, text, text) TO service_role;
COMMENT ON FUNCTION create_initial_owner_account(text, text, text)
IS 'Creates the one protected system-owner administrator. Backend service-role only and for initial provisioning, not general account creation.';

COMMIT;
