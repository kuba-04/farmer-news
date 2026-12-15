-- Draft-then-publish: items are created as drafts and published once allowed
-- (straight away for now; after payment once paid posting arrives).
CREATE TYPE "ItemStatus" AS ENUM ('DRAFT', 'PUBLISHED');

ALTER TABLE "items" ADD COLUMN "status" "ItemStatus" NOT NULL DEFAULT 'PUBLISHED';

CREATE INDEX "items_status_parentId_created_at_idx" ON "items"("status", "parentId", "created_at");
