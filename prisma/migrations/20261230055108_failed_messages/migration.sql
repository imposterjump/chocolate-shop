-- The dashboard asks for them each time it is opened. Prisma has no words for an index over a part of a table
CREATE INDEX "OrderEvent_failed_idx" ON "OrderEvent"("createdAt") WHERE "failed";
