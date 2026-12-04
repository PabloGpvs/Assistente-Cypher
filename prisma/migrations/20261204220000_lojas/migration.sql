-- Lojas do grupo (shared/lojas.js): Leapmotor e Omoda | Jaecoo.
-- Tudo o que já existe fica na loja Leapmotor.

-- AlterTable
ALTER TABLE "Brand" ADD COLUMN "store" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "store" TEXT;

-- AlterTable
ALTER TABLE "SalesArgument" ADD COLUMN "store" TEXT;

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "store" TEXT NOT NULL DEFAULT 'leapmotor';

-- AlterTable
ALTER TABLE "Opportunity" ADD COLUMN "store" TEXT NOT NULL DEFAULT 'leapmotor';

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "store" TEXT NOT NULL DEFAULT 'leapmotor';

-- AlterTable
ALTER TABLE "Proposal" ADD COLUMN "store" TEXT NOT NULL DEFAULT 'leapmotor';

-- AlterTable
ALTER TABLE "QuizAttempt" ADD COLUMN "store" TEXT NOT NULL DEFAULT 'leapmotor';

-- CreateIndex
CREATE INDEX "Customer_store_idx" ON "Customer"("store");

-- CreateIndex
CREATE INDEX "Opportunity_store_idx" ON "Opportunity"("store");

-- CreateIndex
CREATE INDEX "Task_store_idx" ON "Task"("store");

-- CreateIndex
CREATE INDEX "Proposal_store_idx" ON "Proposal"("store");

-- CreateIndex
CREATE INDEX "QuizAttempt_store_idx" ON "QuizAttempt"("store");

-- Dados: a equipe e a marca atuais são da loja Leapmotor
UPDATE "User" SET "store" = 'leapmotor' WHERE "role" <> 'ADMIN';
UPDATE "Brand" SET "store" = 'leapmotor' WHERE "slug" = 'leapmotor';
UPDATE "SalesArgument" SET "store" = 'leapmotor' WHERE "modelId" IS NULL;
