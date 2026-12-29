-- Drawn, not counted: nobody can try the one before, or see from two numbers how much the shop sells (BR-23)
ALTER TABLE "Order" ALTER COLUMN "number" SET DEFAULT random(100000, 999999);
DROP SEQUENCE "Order_number_seq";
