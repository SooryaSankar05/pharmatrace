-- Patients gain an owner. Existing rows are assigned to the first admin (or the first user if there is none);
-- reassign them afterwards if needed.
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pseudoId" TEXT NOT NULL,
    "ageYears" INTEGER NOT NULL,
    "sex" TEXT NOT NULL,
    "weightKg" REAL,
    "heightCm" REAL,
    "egfrOverride" REAL,
    "egfrOverrideReason" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Patient_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Patient" ("ageYears", "createdAt", "egfrOverride", "egfrOverrideReason", "heightCm", "id", "pseudoId", "sex", "updatedAt", "weightKg", "createdById") SELECT "ageYears", "createdAt", "egfrOverride", "egfrOverrideReason", "heightCm", "id", "pseudoId", "sex", "updatedAt", "weightKg", (SELECT "id" FROM "User" ORDER BY ("role" = 'ADMIN') DESC, "createdAt" ASC LIMIT 1) FROM "Patient";
DROP TABLE "Patient";
ALTER TABLE "new_Patient" RENAME TO "Patient";
CREATE UNIQUE INDEX "Patient_pseudoId_key" ON "Patient"("pseudoId");
CREATE INDEX "Patient_createdById_idx" ON "Patient"("createdById");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
