-- Custom SQL migration file, put your code below! --
WITH departed_folio_balances AS (
  SELECT
    f."id",
    COALESCE(SUM(
      CASE
        WHEN fe."type" IN ('payment', 'discount', 'reversal') THEN -fe."amount_minor"
        ELSE fe."amount_minor"
      END
    ), 0) AS "balance_minor"
  FROM "folios" f
  INNER JOIN "bookings" b ON b."id" = f."booking_id"
  LEFT JOIN "folio_entries" fe ON fe."folio_id" = f."id"
  WHERE b."status" = 'checked_out' AND f."is_closed" = true
  GROUP BY f."id"
)
UPDATE "folios" f
SET "is_closed" = false, "updated_at" = now()
FROM departed_folio_balances balance
WHERE f."id" = balance."id" AND balance."balance_minor" <> 0;
