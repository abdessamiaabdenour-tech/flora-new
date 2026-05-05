-- =====================================================
-- ORDERS TRASH SYSTEM MIGRATION
-- Run this script in your Supabase SQL Editor
-- =====================================================

-- 1. Add deleted_at column to orders table for soft-delete
ALTER TABLE orders ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 2. Create an index for faster queries on non-deleted orders
CREATE INDEX IF NOT EXISTS idx_orders_deleted_at ON orders(deleted_at);

-- 3. Create a function to permanently delete orders older than 30 days
CREATE OR REPLACE FUNCTION cleanup_trashed_orders()
RETURNS void AS $$
BEGIN
  DELETE FROM orders
  WHERE deleted_at IS NOT NULL
    AND deleted_at < NOW() - INTERVAL '30 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. (OPTIONAL) Schedule the cleanup function to run daily using pg_cron
-- NOTE: pg_cron must be enabled in your Supabase project settings
-- Go to Database > Extensions > Enable pg_cron

-- Uncomment the following lines ONLY if pg_cron is enabled:
-- SELECT cron.schedule(
--   'cleanup-trashed-orders',  -- job name
--   '0 3 * * *',                -- run at 3:00 AM every day
--   'SELECT cleanup_trashed_orders();'
-- );

-- To manually run the cleanup (useful for testing):
-- SELECT cleanup_trashed_orders();

-- To view scheduled jobs:
-- SELECT * FROM cron.job;

-- To remove the scheduled job:
-- SELECT cron.unschedule('cleanup-trashed-orders');
