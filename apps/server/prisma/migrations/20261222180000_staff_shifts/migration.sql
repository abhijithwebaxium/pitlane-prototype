CREATE TABLE "StaffShift" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "shiftDate" DATE NOT NULL,
  "startTime" TEXT NOT NULL,
  "endTime" TEXT NOT NULL,
  "notes" TEXT,
  "checkedInAt" TIMESTAMP(3),
  "checkedOutAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StaffShift_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StaffShift_shopId_shiftDate_idx" ON "StaffShift"("shopId", "shiftDate");
CREATE INDEX "StaffShift_membershipId_shiftDate_idx" ON "StaffShift"("membershipId", "shiftDate");
ALTER TABLE "StaffShift" ADD CONSTRAINT "StaffShift_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffShift" ADD CONSTRAINT "StaffShift_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "ShopMembership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
