-- Additive migration. Existing cycles, receipts, links, quotes and visits remain unchanged.
ALTER TABLE subscriptions ADD COLUMN contract_json TEXT;
ALTER TABLE subscriptions ADD COLUMN contract_review INTEGER NOT NULL DEFAULT 1 CHECK(contract_review IN (0,1));
ALTER TABLE cycles ADD COLUMN contract_version TEXT;
ALTER TABLE cycles ADD COLUMN paid_cycle_number INTEGER;
ALTER TABLE cycles ADD COLUMN renewal_operation TEXT;
CREATE UNIQUE INDEX cycles_renewal_operation ON cycles(subscription_id,renewal_operation) WHERE renewal_operation IS NOT NULL;
CREATE UNIQUE INDEX cycles_paid_cycle_number ON cycles(subscription_id,paid_cycle_number) WHERE paid_cycle_number IS NOT NULL;
-- Only automatically freeze consistent paid terms. Ambiguous/missing evidence stays in review.
UPDATE subscriptions AS s SET contract_json=(SELECT json_object('key','legacy:'||s.plan_id,'vehicle',s.vehicle,'priceCents',c.price_cents,'essential',c.essential_quota,'premium',c.premium_quota,'moto',c.moto_quota,'premiumScope','legacy') FROM cycles c WHERE c.subscription_id=s.id AND c.paid=1 ORDER BY c.starts_on DESC LIMIT 1), contract_review=0
WHERE ((s.vehicle='car' AND s.plan_id IN ('careEssential','careFrequent')) OR (s.vehicle='moto' AND s.plan_id='careMoto'))
AND EXISTS(SELECT 1 FROM cycles c WHERE c.subscription_id=s.id AND c.paid=1 AND c.price_cents>0 AND c.essential_quota>=0 AND c.premium_quota>=0 AND c.moto_quota>=0 AND ((s.vehicle='car' AND c.moto_quota=0 AND c.essential_quota+c.premium_quota>0) OR (s.vehicle='moto' AND c.essential_quota=0 AND c.premium_quota=0 AND c.moto_quota>0)))
AND NOT EXISTS(SELECT 1 FROM cycles a JOIN cycles b ON b.subscription_id=a.subscription_id AND b.paid=1 WHERE a.subscription_id=s.id AND a.paid=1 AND (a.price_cents<>b.price_cents OR a.essential_quota<>b.essential_quota OR a.premium_quota<>b.premium_quota OR a.moto_quota<>b.moto_quota))
AND NOT EXISTS(SELECT 1 FROM quotes q JOIN cycles c ON c.subscription_id=s.id AND c.paid=1 WHERE q.id=s.origin_quote_id AND (CASE WHEN json_valid(q.budget_json) THEN COALESCE(CAST(ROUND(json_extract(q.budget_json,'$.recurring')*100) AS INTEGER),-1) ELSE -1 END)<>c.price_cents);
CREATE TRIGGER care_contract_immutable BEFORE UPDATE OF contract_json ON subscriptions WHEN OLD.contract_json IS NOT NULL AND NEW.contract_json IS NOT OLD.contract_json BEGIN SELECT RAISE(ABORT,'Care contract snapshot is immutable'); END;
