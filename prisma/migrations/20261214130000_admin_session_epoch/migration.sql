-- CreateTable
CREATE TABLE "AdminState" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "sessionEpoch" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AdminState_pkey" PRIMARY KEY ("id")
);
