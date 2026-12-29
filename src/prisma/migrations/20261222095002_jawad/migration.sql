/*
  Warnings:

  - A unique constraint covering the columns `[userId]` on the table `Broadcast` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "one_active_broadcast_per_user";

-- CreateIndex
CREATE UNIQUE INDEX "one_active_broadcast_per_user" ON "Broadcast"("userId") WHERE (status IN ('RUNNING', 'PAUSED'));
