---
title: "Excel to CSV converter with sheet selection"
metaDescription: "Convert an Excel file (.xlsx) to CSV. Choose one sheet or export all of them, see a preview first, and keep Bangla text readable. No upload."
steps:
  - "Choose an Excel file."
  - "Choose the sheet, or all sheets, and look at the preview."
  - "Choose the separator."
  - "Press “Make CSV” and download it."
features:
  - "Shows the first rows of a sheet before you convert it."
  - "Exports every sheet at once, one CSV for each."
  - "Writes dates in the clear form 2024-05-31."
  - "Saves results of formulas, not the formulas."
limits:
  - "Colours, charts, pictures and merged cells can’t be stored in a CSV file."
  - "Numbers are written without their format: 50% becomes 0.5 and ৳1,200 becomes 1200."
  - "Old .xls files and files with a password have to be saved as .xlsx first."
  - "Hidden sheets are left out."
faq:
  - q: "What does “Protect against formulas” do?"
    a: "If a cell of text starts with =, +, - or @, a spreadsheet program may run it as a formula when the CSV is opened. This option puts an apostrophe in front of it. Switch it off if another program needs the exact text."
  - q: "Which separator should I use?"
    a: "Comma is the usual choice. In countries where the comma is the decimal sign, Excel expects a semicolon."
  - q: "A formula shows an old or empty result. Why?"
    a: "Excel saves the last result of a formula in the file, and that is what we read. Open the file in Excel, let it calculate and save it again."
---
