-- One name is typed in many ways: سارة أحمد is also ساره احمد, and José is also jose. This makes them one: no marks, small
-- letters, one digit for each number, and one letter for those that are typed for one another. The shop does the same with
-- what somebody looks for: `fold` in src/server/rules/search.ts. Whoever changes one changes both, a test compares them
CREATE FUNCTION fold(words text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
RETURN translate(
  regexp_replace(lower(normalize(words, NFKD) COLLATE pg_unicode_fast), '[\u0300-\u036f\u0640\u064b-\u0655]', '', 'g'),
  'ٱةىیک٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫٬',
  'اهييك01234567890123456789.'
);

-- Everything a search looks through. The database keeps it up to date by itself
ALTER TABLE "Order" ADD COLUMN "search" TEXT NOT NULL GENERATED ALWAYS AS (fold(
  "number"::text || ' ' || "contactName" || ' ' || "contactEmail" || ' ' || "contactPhone" || ' ' ||
  coalesce("recipientName", '') || ' ' || coalesce("recipientPhone", '') || ' ' ||
  coalesce("area", '') || ' ' || coalesce("addressLine", '')
)) STORED;
ALTER TABLE "Customer" ADD COLUMN "search" TEXT NOT NULL GENERATED ALWAYS AS (fold(
  "name" || ' ' || "email" || ' ' || coalesce("phone", '')
)) STORED;
