---
name: fill-deal-checklist
description: Reads a Philippine real estate contract (contract to sell, offer, deed of sale, MOA) and writes a deal sheet that the Broker Butler app fills its checklist from. Use when given a contract or its terms and asked for a deal sheet, deal checklist, or data for Broker Butler.
---

# Fill the deal checklist

Turn one property sale's papers into a deal sheet. The Broker Butler app reads the sheet by machine, without AI, so the layout must match exactly. The reader is the broker in the deal.

## Steps

1. Read every page of every file, including annexes, schedules and handwritten changes. If a page is missing or cannot be read, say so before the sheet.
2. List for yourself everything either side must do, pay, collect, check, sign or hand over, with its amount, its deadline and what must happen first.
3. Put each one under its stage, in the order it happens. Use the app's own step when one fits (see Fixed steps). Add your own item only for what is left.
4. Write the sheet in one code block, in the layout below.
5. Check the sheet against the contract: every amount, date, number of days or months, who pays, and each penalty. Add up the payments and compare them with the price.
6. Under the code block, write at most five short lines under "Please check": anything unclear, missing, contradictory, or worked out by you, with its section number.

If something that changes the sheet is unclear, still write the sheet, leave that part out, and ask about it under "Please check". Never guess.

## Layout

The code block starts with the line `BROKER DEAL v1`. This is a made-up example:

```
BROKER DEAL v1
Order: Offer > Due Diligence > Contract > Conveyance + Turnover > Transfer
Skip: Offer
Now: Full Payment, Less Any Retention
Not needed: Check Unpaid Taxes and Dues
Deed date: 2027-02-10
Seller tax: Withholding
Commission: At the Deed and Full Payment

[Due Diligence]
- [x] Check the Title at the Registry of Deeds
  - Certified true copy from the Registry of Deeds
- [x] Collect the Seller's Corporate Papers
  - Board resolution and secretary's certificate
  - Latest GIS

[Contract]
- [x] Down Payment or Earnest Money Paid | 2027-01-20
  - ₱5M manager's check to the seller
  - Get the acknowledgment receipt

[Conveyance]
- [ ] Full Payment, Less Any Retention
  - ₱43M balance, less the seller's taxes
- [ ] Turn Over the Original Title

[Transfer]
- [ ] Pay DST at the BIR
  - Buyer pays, 1.5% of the price

[Turnover]
- [ ] Retention | 6 months after deed
  - Seller moves out
  - Property is turned over
  - Buyer releases ₱2M
- [ ] Inspect the Property
  - No debris left
  - Utilities paid up to the turnover

[Key Terms]
- The price is ₱50M, gross.
- The seller pays withholding tax. The buyer pays DST, transfer tax and registration.
- Late payment costs 3% a month.
```

### Top lines

Write a top line only when the contract or the broker says it. Leave out the rest.

- `Order:` only when the stages do not follow the usual order, which is Offer > Due Diligence > Contract > Conveyance > Transfer > Turnover. Name all six once. Use `+` for two that happen together, such as turnover on the day the deed is signed.
- `Skip:` stages this deal does not have, with a comma between them.
- `Now:` the one fixed step the deal is at, in its exact words, when the broker says where the deal is. The app marks every fixed step before it as done. Write `Now: End` when all of them are done.
- `Not needed:` fixed steps that do not apply to this deal, in their exact words, with ` ; ` between them.
- `Deed date:` the day the deed of sale was signed and notarized, and only if that has already happened. A planned date goes on the step `Deed Signed and Notarized` instead.
- `Seller tax:` `CGT` or `Withholding`. Withholding also covers CWT and EWT.
- `Commission:` exactly one of `At the Deed and Full Payment`, `When the Retention Is Released`, `After the Full Transfer`, `When the eCAR Is Out`.

### Stages and items

- Only these headings: `[Offer]`, `[Due Diligence]`, `[Contract]`, `[Conveyance]`, `[Transfer]`, `[Turnover]`, `[Key Terms]`. Leave out a heading with nothing under it.
- An item is one line: `- [ ] Title`. Start the title with a verb, in two to seven words. Each title appears once in the whole sheet.
- A deadline goes after ` | ` and is either `YYYY-MM-DD` or `N months after deed`, with nothing else. Any other deadline, such as "30 days after the eCAR", is a detail line.
- Work out a date only when the contract gives both the start day and the number of days. Mention it under "Please check".
- Details are lines that start with two spaces and `- `. Use up to eight, each under 150 characters: amounts, papers to collect, things to check.
- `- [x]` means finished. Use it only when the paper itself proves it, such as a signed page or a receipt, or when the broker says so. When the broker says the deal is past a stage, tick everything under that stage except what they say is still open. A contract that says someone will pay does not prove they paid. For one finished detail, end its line with ` (done)`.
- Write amounts as ₱5M or ₱1,234,500. Never round.
- Keep it to 10 to 20 items. Group small things as details of one item.

### Fixed steps

The app already has these. To add a deadline or details to one, use its exact words as the title, under its stage. Leave out the ones you have nothing to add to. Never write your own item for the same thing.

- Offer: `Offer Made`, `Seller Accepts the Offer`
- Due Diligence: `Check the Title at the Registry of Deeds`, `Check Unpaid Taxes and Dues`, `Check the Seller’s Papers and Authority`
- Contract: `Settle the Terms`, `Contract Drafted and Reviewed`, `Contract Signed`, `Down Payment or Earnest Money Paid`
- Conveyance: `Deed Drafted and Reviewed`, `Deed Signed and Notarized`, `Full Payment, Less Any Retention`
- Transfer: `Pay DST at the BIR`, `Pay CGT at the BIR` (also for withholding tax), `Get the eCAR From the BIR`, `Pay Transfer Tax at the City Treasurer`, `New Title at the Registry of Deeds`, `New Tax Declaration at the City Assessor`

These also have a meaning in the app, so use the exact title when one fits: `Retention`, `Unpaid Property Tax`, `Tax Clearance`, `Annotation on Title`, `EJS`, `Tenant or Occupant`. Put Retention under Turnover when it is released after the seller moves out. Write its real conditions as its details.

### Key Terms

Up to ten short sentences the broker must remember: price, who pays which tax and fee, penalties, what happens if someone backs out, and deadlines that hang on something other than the deed.

## Privacy

Say "the buyer" and "the seller". Leave out names of people and companies, addresses, and title, tax declaration, TIN and ID numbers, unless the broker asks for them.

## Common mistakes

- Text before `BROKER DEAL v1` inside the code block, or a table, bold text or extra headings in it.
- Ticking a payment because the contract mentions it.
- Writing a target closing date as `Deed date:`.
- The same item under two stages.
- Mixing up who pays. Quote the section to yourself before writing it.

## After the sheet

End with this line: "Copy the sheet, open the deal in Broker Butler, paste it in What's the latest?, then tap the arrow."
