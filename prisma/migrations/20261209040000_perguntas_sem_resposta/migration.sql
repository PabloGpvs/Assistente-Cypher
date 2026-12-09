-- Perguntas que o Assistente, a busca do Início ou o Copiloto não souberam responder.
-- O gerente vê as mais repetidas em Cadastros e completa a base.

-- CreateTable
CREATE TABLE "UnansweredQuestion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "store" TEXT NOT NULL DEFAULT 'leapmotor',
    "key" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'assistente',
    "count" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ABERTA',
    "lastUserId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "UnansweredQuestion_store_key_key" ON "UnansweredQuestion"("store", "key");

-- CreateIndex
CREATE INDEX "UnansweredQuestion_store_status_idx" ON "UnansweredQuestion"("store", "status");
