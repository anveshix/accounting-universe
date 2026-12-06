# Accounting Universe — Domain Glossary

The bounded context of a CBSE Class XI–XII Accountancy learning app: the books a student keeps, the
exact money behind every figure, and the corrections and divisions that follow from them. This glossary
pins down the words the app uses so that code, lessons and review all mean the same thing.

## The books

**Chart of accounts**:
The registered set of accounts a student may post to; an account that is not in it cannot be used.
_Avoid_: account list, ledger of accounts.

**Journal entry**:
A dated, balanced record of one transaction as a set of debit and credit lines.
_Avoid_: voucher, transaction, posting.

**Debit (Dr)**:
The left side. Increases assets, expenses and drawings; decreases liabilities, capital and revenue.

**Credit (Cr)**:
The right side. Increases liabilities, capital and revenue; decreases assets, expenses and drawings.

**Ledger**:
The per-account history of every posted **journal entry**, kept with a running balance.

**Trial balance**:
The list of every account's closing balance on its normal side, proving that total debits equal total credits.

## Account classes

**Asset**: A resource the business owns; carries a debit balance.
**Liability**: What the business owes; carries a credit balance.
**Capital**: The owner's stake in the business; carries a credit balance.
**Revenue**: Income earned; carries a credit balance.
**Expense**: Cost of earning revenue; carries a debit balance.
**Drawings**: Money or goods the owner takes for personal use; a debit balance that reduces capital, not an expense.

## Money

**Paise**:
The exact unit of money. Every amount is an integer number of paise (₹1 = 100 paise); there is no floating point.
_Avoid_: decimal, float, rupee amount.

**Exact money**:
Amounts held as integer paise so that sums, splits and roundings never drift; the basis of every figure the app shows.

## Corrections

**Reversal**:
A single, equal-and-opposite **journal entry** that cancels a posted entry. The only way to correct a mistake: posted entries are frozen and never edited or deleted.
_Avoid_: adjustment, edit, deletion, correction entry.

**Suspense A/c**:
A temporary account that parks the difference when a **trial balance** does not agree, until the error is found and rectified.

## Errors

**Error of omission**: A transaction left out of the books entirely, or recorded on only one side.
**Error of commission**: A correct-kind account posted to the wrong account of that kind.
**Error of principle**: A capital item posted as revenue, or a personal item posted as a business expense.
**Compensating error**: Two or more errors of equal amount that cancel out, so the trial balance still agrees.

## Depreciation

**Depreciation**:
The systematic fall in a fixed asset's book value over time.

**SLM (straight-line method)**:
Depreciation at a fixed amount each year — cost × rate, or (cost − scrap) ÷ life.

**WDV (written-down value method)**:
Depreciation at a rate applied to the opening book value each year.

**Scrap value**: The residual value of an asset at the end of its life.

## Partnership

**Partnership**: A business carried on by two or more partners who share its profits.

**Profit-sharing ratio**:
The agreed division of profits among partners, held as exact fractions that sum to 1 so the parts always total the profit.

**Sacrificing ratio**:
Old share − new share: the share a partner gives up, and what they are compensated for.
