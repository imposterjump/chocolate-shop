-- The team sorts all orders by when they were delivered, and by their total
CREATE INDEX "Order_status_deliveredAt_idx" ON "Order"("status", "deliveredAt");
CREATE INDEX "Order_totalFils_idx" ON "Order"("totalFils");
