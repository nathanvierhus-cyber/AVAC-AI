-- Day of month (1-31) a workspace's minutes renew on. Kept apart from currentPeriodStart so a
-- window clamped to a short month can return to the real day.
ALTER TABLE "Workspace" ADD COLUMN "billingAnchorDay" INTEGER;
