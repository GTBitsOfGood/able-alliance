-- CreateTable
CREATE TABLE "_FavoriteLocations" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_FavoriteLocations_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_FavoriteLocations_B_index" ON "_FavoriteLocations"("B");

-- AddForeignKey
ALTER TABLE "_FavoriteLocations" ADD CONSTRAINT "_FavoriteLocations_A_fkey" FOREIGN KEY ("A") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FavoriteLocations" ADD CONSTRAINT "_FavoriteLocations_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

