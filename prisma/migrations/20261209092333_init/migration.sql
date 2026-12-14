-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "mainContactName" TEXT NOT NULL,
    "mainContactEmail" TEXT NOT NULL,
    "mainContactRole" TEXT NOT NULL DEFAULT '',
    "technicalSameAsMain" BOOLEAN NOT NULL DEFAULT false,
    "technicalContactName" TEXT NOT NULL DEFAULT '',
    "technicalContactEmail" TEXT NOT NULL DEFAULT '',
    "technicalContactRole" TEXT NOT NULL DEFAULT '',
    "approverSameAsMain" BOOLEAN NOT NULL DEFAULT false,
    "approverName" TEXT NOT NULL DEFAULT '',
    "approverEmail" TEXT NOT NULL DEFAULT '',
    "approverRole" TEXT NOT NULL DEFAULT '',
    "interactOwner" TEXT NOT NULL,
    "intakeStartDate" TEXT NOT NULL,
    "provisionalGoLive" TEXT NOT NULL,
    "intake" JSONB NOT NULL,
    "technical" JSONB NOT NULL,
    "intakeToken" TEXT NOT NULL,
    "technicalToken" TEXT NOT NULL,
    "previewToken" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "submittedBy" TEXT NOT NULL DEFAULT '',
    "scopeApprovedAt" TIMESTAMP(3),
    "scopeApprovedBy" TEXT NOT NULL DEFAULT '',
    "approvedScope" JSONB,
    "scopeStale" BOOLEAN NOT NULL DEFAULT false,
    "approvedForBuildAt" TIMESTAMP(3),
    "readyToLaunchAt" TIMESTAMP(3),
    "liveAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "ownerSide" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "originalDueDate" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "dependsOnKey" TEXT NOT NULL DEFAULT '',
    "fieldKey" TEXT NOT NULL DEFAULT '',
    "fieldLabel" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "applicable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DateChange" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "fromDate" TEXT NOT NULL,
    "toDate" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "changedBy" TEXT NOT NULL,
    "downstream" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DateChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewCheck" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "help" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "note" TEXT NOT NULL DEFAULT '',
    "checkedBy" TEXT NOT NULL DEFAULT '',
    "checkedAt" TIMESTAMP(3),

    CONSTRAINT "ReviewCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Approval" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "approver" TEXT NOT NULL,
    "snapshot" JSONB,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Approval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Client_intakeToken_key" ON "Client"("intakeToken");

-- CreateIndex
CREATE UNIQUE INDEX "Client_technicalToken_key" ON "Client"("technicalToken");

-- CreateIndex
CREATE UNIQUE INDEX "Client_previewToken_key" ON "Client"("previewToken");

-- CreateIndex
CREATE INDEX "Client_createdAt_idx" ON "Client"("createdAt");

-- CreateIndex
CREATE INDEX "Task_clientId_dueDate_idx" ON "Task"("clientId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Task_clientId_key_key" ON "Task"("clientId", "key");

-- CreateIndex
CREATE INDEX "DateChange_clientId_createdAt_idx" ON "DateChange"("clientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewCheck_clientId_key_key" ON "ReviewCheck"("clientId", "key");

-- CreateIndex
CREATE INDEX "Approval_clientId_createdAt_idx" ON "Approval"("clientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_clientId_key_key" ON "Asset"("clientId", "key");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DateChange" ADD CONSTRAINT "DateChange_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DateChange" ADD CONSTRAINT "DateChange_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewCheck" ADD CONSTRAINT "ReviewCheck_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Approval" ADD CONSTRAINT "Approval_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
