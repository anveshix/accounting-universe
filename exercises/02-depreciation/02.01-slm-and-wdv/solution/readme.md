# SLM and WDV depreciation — solution

**SLM — 10% of cost = ₹10,000 every year:**

| Year | Opening | Depreciation | Closing |
|---|---|---|---|
| 1 | ₹1,00,000 | ₹10,000 | ₹90,000 |
| 2 | ₹90,000 | ₹10,000 | ₹80,000 |
| 3 | ₹80,000 | ₹10,000 | ₹70,000 |

**WDV — 10% of opening book value:**

| Year | Opening | Depreciation | Closing |
|---|---|---|---|
| 1 | ₹1,00,000 | ₹10,000 | ₹90,000 |
| 2 | ₹90,000 | ₹9,000 | ₹81,000 |
| 3 | ₹81,000 | ₹8,100 | ₹72,900 |

**Year 1 is equal (₹10,000)** because both methods start from the same cost. From year 2 onward WDV
charges less each year, because it applies the rate to a shrinking base while SLM holds the charge
fixed.

This solution is recomputed and asserted by `packages/curriculum/test/exercises.test.ts`.
