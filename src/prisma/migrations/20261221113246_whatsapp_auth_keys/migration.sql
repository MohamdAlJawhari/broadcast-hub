-- CreateTable
CREATE TABLE "WhatsappAuthKey" (
    "userId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "WhatsappAuthKey_pkey" PRIMARY KEY ("userId","type","keyId")
);

-- AddForeignKey
ALTER TABLE "WhatsappAuthKey" ADD CONSTRAINT "WhatsappAuthKey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
