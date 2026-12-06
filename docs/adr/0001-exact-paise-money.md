# Exact paise money, never floating point

Every amount in the engine is an integer number of **paise** held in a `bigint`, with an explicit rounding mode for anything that is not a whole number of paise. This is an architectural choice: the app teaches accounting, so every figure a student sees must be exactly the figure the rules produce, with no binary-float drift (0.1 + 0.2 is exactly 0.30, and values beyond 2^53 are safe).

## Considered Options

- *Decimal / `number`*: simpler to write and read, but binary floating point silently corrupts money (0.1 + 0.2 ≠ 0.3) and breaks above 2^53 — unacceptable for a subject built on exact totals.
- *A decimal library (e.g. `decimal.js`)*: avoids float drift but adds a dependency and still needs explicit rounding policy; the integer-paise model with `bigint` is dependency-free and makes rounding an explicit, visible decision.

## Consequences

Money cannot be passed through `number`; anything non-integer (a rate, a ratio, a share of profit) must go through `mulRatio` / `Fraction` with a named rounding mode. A source-scanning test and an ESLint rule forbid `parseFloat` / `toFixed` / `Math.round` in money paths.
