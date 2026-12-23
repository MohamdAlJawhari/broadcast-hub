/*
Warnings:

- A unique constraint covering the columns `[userId]` on the table `Broadcast` will be added. If there are existing duplicate values, this will fail.

 */
-- Data fix: keep only each user's newest active broadcast, stop the others
UPDATE "Broadcast"
SET
  "status" = 'STOPPED',
  "endedAt" = COALESCE("endedAt", NOW ())
WHERE
  "status" IN ('RUNNING', 'PAUSED')
  AND "id" NOT IN (
    SELECT DISTINCT
      ON ("userId") "id"
    FROM
      "Broadcast"
    WHERE
      "status" IN ('RUNNING', 'PAUSED')
    ORDER BY
      "userId",
      "startedAt" DESC
  );

-- Stopped broadcasts don't send: their pending recipients become skipped
UPDATE "BroadcastRecipient" r
SET
  "status" = 'SKIPPED'
FROM
  "Broadcast" b
WHERE
  r."broadcastId" = b."id"
  AND b."status" = 'STOPPED'
  AND r."status" = 'PENDING';

-- CreateIndex
CREATE UNIQUE INDEX "one_active_broadcast_per_user" ON "Broadcast" ("userId")
WHERE
  (status IN ('RUNNING', 'PAUSED'));