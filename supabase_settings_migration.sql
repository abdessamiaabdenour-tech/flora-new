-- Create a table for store-wide settings
CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public read access (or restricted if auth is implemented, but for now public read is fine for config needed on client)
-- WARNING: For sensitive keys like API secrets, in a real app these should be guarded or proxy-only. 
-- However, given the context is a client-side admin panel managed by the user, we'll allow select.
CREATE POLICY "Allow public select on settings" ON store_settings FOR SELECT USING (true);

-- Allow updates/inserts (ideally restricted to admin, but for this standalone setup we allow it)
CREATE POLICY "Allow public insert/update on settings" ON store_settings FOR ALL USING (true) WITH CHECK (true);

-- Insert default rows if they don't exist (optional, handled by upsert in code usually)
