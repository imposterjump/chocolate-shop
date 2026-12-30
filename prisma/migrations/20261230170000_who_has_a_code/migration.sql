-- The page of a code names the clients who have it, whoever got it last first
CREATE INDEX "CustomerCode_discountCodeId_addedAt_idx" ON "CustomerCode"("discountCodeId", "addedAt");
