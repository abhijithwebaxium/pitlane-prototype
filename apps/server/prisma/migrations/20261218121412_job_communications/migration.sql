-- CreateEnum
CREATE TYPE "CommunicationChannel" AS ENUM ('WHATSAPP', 'SMS', 'PHONE', 'EMAIL', 'INTERNAL');

-- CreateTable
CREATE TABLE "JobCommunication" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "recordedBy" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "direction" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobCommunication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobCommunication_jobId_sentAt_idx" ON "JobCommunication"("jobId", "sentAt");

-- AddForeignKey
ALTER TABLE "JobCommunication" ADD CONSTRAINT "JobCommunication_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCommunication" ADD CONSTRAINT "JobCommunication_recordedBy_fkey" FOREIGN KEY ("recordedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
