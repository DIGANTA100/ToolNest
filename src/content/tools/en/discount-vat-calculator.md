---
title: "Discount and VAT calculator"
metaDescription: "Find the final price after a discount, add VAT or sales tax at any rate, or see how much VAT is already inside a price. Shows the working."
steps:
  - "Enter the price."
  - "Enter the discount and the tax rate. Use 0 if there is none."
  - "Choose whether the price already includes VAT."
  - "Read what you pay, what you save and how much is VAT."
features:
  - "Handles a discount and VAT together or on their own."
  - "Takes VAT out of a price that already includes it."
  - "Lets you type any tax rate, so it also works for GST and sales tax."
limits:
  - "The tax rate is an example that you can change. Check the current rate for your product and country."
  - "The discount is taken off before VAT is added, which is the usual way. Your shop or tax office may have other rules."
  - "Amounts are rounded to two decimals at the end."
faq:
  - q: "Why can’t I take 15% off a price to remove 15% VAT?"
    a: "Because the 15% was added to the smaller price. From 1,150 you must divide by 1.15, which gives 1,000. Taking off 15% would give 977.50, which is wrong."
  - q: "What about two discounts, such as 20% and then 10%?"
    a: "They don’t add up to 30%. Work out the first one here, then enter the result as the new price for the second. 20% and then 10% is 28% in total."
---

## The formulas

- Discount: **price × discount ÷ 100**
- VAT added: **price after discount × rate ÷ 100**
- VAT inside a price: **price − price ÷ (1 + rate ÷ 100)**

**Example:** 1,000 with 10% off is 900. With 15% VAT added, 900 × 0.15 = 135, so you pay 1,035.
