-- "Qual combina?": perfil de uso salvo na ficha do cliente.
-- Condições especiais de venda por público (PCD, táxi e aplicativo, empresa...).
-- Os exemplos iniciais da loja Leapmotor entram pelo preparar-banco.js, junto com esta migration.

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "usageProfile" JSONB;

-- CreateTable
CREATE TABLE "SpecialCondition" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "store" TEXT NOT NULL DEFAULT 'leapmotor',
    "audience" TEXT NOT NULL,
    "title" TEXT,
    "modelSlug" TEXT,
    "versionName" TEXT,
    "price" REAL,
    "financing" TEXT,
    "eligibility" TEXT,
    "documents" TEXT,
    "notes" TEXT,
    "source" TEXT,
    "validUntil" DATETIME,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "SpecialCondition_store_idx" ON "SpecialCondition"("store");
