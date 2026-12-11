-- Do not alter existing status, balances, cycles or receipts.
ALTER TABLE subscriptions ADD COLUMN nonrenewal_status TEXT CHECK(nonrenewal_status IS NULL OR nonrenewal_status IN ('paused','cancelled'));
ALTER TABLE subscriptions ADD COLUMN nonrenewal_requested_at TEXT;
