---
title: "JSON to CSV converter for nested data"
metaDescription: "Turn JSON into a CSV table for Excel or Google Sheets. Nested objects get their own columns, long numbers stay exact and mistakes are explained."
steps:
  - "Paste your JSON or open a file."
  - "Choose the separator and what to do with lists."
  - "Press “Convert to CSV”."
  - "Copy the result or download it."
features:
  - "A value inside another object gets its own column, such as address.city."
  - "Finds the list by itself when it is inside an object, as in many API answers."
  - "Tells you the line and column of a mistake in the JSON."
  - "Long ID numbers are not rounded."
limits:
  - "If an object holds one list of records, only that list is used. You are told when this happens."
  - "Lists of objects inside a record are kept as JSON in one cell."
  - "Files can be up to 50 MB."
faq:
  - q: "How are nested objects written?"
    a: "The names are joined with a dot. {\"address\": {\"city\": \"Dhaka\"}} becomes a column called address.city."
  - q: "What if some objects have fewer names than others?"
    a: "The table gets a column for every name that appears. Where a record doesn’t have it, the cell is empty."
  - q: "Excel changes my long numbers. What can I do?"
    a: "The CSV holds every digit, but Excel rounds long numbers when it opens a CSV. Convert the CSV with our CSV to Excel tool, which stores them as text."
---

## Example

```
[
  { "name": "Mina", "address": { "city": "Dhaka" }, "tags": ["a", "b"] },
  { "name": "Rahim", "age": 30 }
]
```

becomes:

| name | address.city | tags | age |
| --- | --- | --- | --- |
| Mina | Dhaka | a; b | |
| Rahim | | | 30 |
