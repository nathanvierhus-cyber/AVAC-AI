-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('FREE_TRIAL', 'STARTER', 'GROWTH', 'AGENCY');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('NONE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED');

-- CreateEnum
CREATE TYPE "KnowledgeCategory" AS ENUM ('SERVICE', 'PRICING', 'FAQ', 'POLICY', 'HOURS', 'OTHER');

-- CreateEnum
CREATE TYPE "KnowledgeSource" AS ENUM ('WEBSITE', 'FILE', 'MANUAL');

-- CreateEnum
CREATE TYPE "SmsTrigger" AS ENUM ('APPOINTMENT_BOOKED', 'TRANSFERRED_TO_OPERATOR', 'CALLER_HUNG_UP_EARLY');

-- CreateEnum
CREATE TYPE "SmsStatus" AS ENUM ('SIMULATED', 'SENT', 'FAILED');

-- AlterEnum
ALTER TYPE "CallOutcome" ADD VALUE 'HUNG_UP';

-- AlterTable
ALTER TABLE "Workspace" ADD COLUMN     "currentPeriodStart" TIMESTAMP(3),
ADD COLUMN     "minutesIncluded" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "minutesUsed" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "ownerEmail" TEXT,
ADD COLUMN     "planTier" "PlanTier" NOT NULL DEFAULT 'FREE_TRIAL',
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT,
ADD COLUMN     "subscriptionStatus" "SubscriptionStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "userId" TEXT;

-- AlterTable
ALTER TABLE "AgentConfig" ADD COLUMN     "assignedPhoneNumber" TEXT,
ADD COLUMN     "calendarLink" TEXT,
ADD COLUMN     "roiAdminMinutesPerBooking" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "roiCustomerLtvCents" INTEGER NOT NULL DEFAULT 45000,
ADD COLUMN     "roiHourlyRateCents" INTEGER NOT NULL DEFAULT 2200,
ADD COLUMN     "vapiAssistantId" TEXT,
ADD COLUMN     "vapiPhoneNumberId" TEXT;

-- CreateTable
CREATE TABLE "KnowledgeItem" (
    "id" TEXT NOT NULL,
    "agentConfigId" TEXT NOT NULL,
    "category" "KnowledgeCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source" "KnowledgeSource" NOT NULL,
    "sourceRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SmsTemplate" (
    "id" TEXT NOT NULL,
    "agentConfigId" TEXT NOT NULL,
    "trigger" "SmsTrigger" NOT NULL,
    "body" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SmsTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SmsLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "callLogId" TEXT NOT NULL,
    "trigger" "SmsTrigger" NOT NULL,
    "toNumber" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "SmsStatus" NOT NULL DEFAULT 'SIMULATED',
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KnowledgeItem_agentConfigId_category_idx" ON "KnowledgeItem"("agentConfigId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "SmsTemplate_agentConfigId_trigger_key" ON "SmsTemplate"("agentConfigId", "trigger");

-- CreateIndex
CREATE INDEX "SmsLog_workspaceId_sentAt_idx" ON "SmsLog"("workspaceId", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "SmsLog_callLogId_trigger_key" ON "SmsLog"("callLogId", "trigger");

-- CreateIndex
CREATE UNIQUE INDEX "Workspace_userId_key" ON "Workspace"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Workspace_stripeCustomerId_key" ON "Workspace"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Workspace_stripeSubscriptionId_key" ON "Workspace"("stripeSubscriptionId");

-- AddForeignKey
ALTER TABLE "KnowledgeItem" ADD CONSTRAINT "KnowledgeItem_agentConfigId_fkey" FOREIGN KEY ("agentConfigId") REFERENCES "AgentConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SmsTemplate" ADD CONSTRAINT "SmsTemplate_agentConfigId_fkey" FOREIGN KEY ("agentConfigId") REFERENCES "AgentConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SmsLog" ADD CONSTRAINT "SmsLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SmsLog" ADD CONSTRAINT "SmsLog_callLogId_fkey" FOREIGN KEY ("callLogId") REFERENCES "CallLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

