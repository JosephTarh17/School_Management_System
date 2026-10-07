-- Migration: Add supabase_user_id mapping to user_account
-- Apply this once before enabling Supabase Auth sign-in.

ALTER TABLE user_account
  ADD COLUMN IF NOT EXISTS supabase_user_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS ux_user_account_supabase_user_id
  ON user_account(supabase_user_id)
  WHERE supabase_user_id IS NOT NULL;
