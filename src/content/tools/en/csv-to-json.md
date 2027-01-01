---
title: "CSV to JSON converter"
metaDescription: "Paste a CSV table or open a file and get clean JSON. Finds the separator, handles quotes and line breaks in cells, and keeps long numbers exact."
steps:
  - "Paste your CSV or open a file."
  - "Say if the first row holds the names."
  - "Press “Convert to JSON”."
  - "Copy the result or download it."
features:
  - "Every row becomes an object with the column names, or a plain list."
  - "Handles commas, quote marks and line breaks inside cells."
  - "Numbers are copied digit by digit, never rounded."
limits:
  - "Numbers with a leading zero or more than 15 digits stay text in quote marks, because many programs would change them."
  - "Repeated column names get a number: name, name_2."
  - "Files can be up to 50 MB."
faq:
  - q: "What happens to empty cells?"
    a: "They become null. If you switch off the option for values, they become empty text (\"\")."
  - q: "Can it make nested JSON?"
    a: "No. A table is flat, so each row becomes one flat object. A column called address.city stays one name with a dot."
---

## Example

This CSV:

```
id,name,member
1,Mina,true
2,Rahim,
```

becomes:

```
[
  { "id": 1, "name": "Mina", "member": true },
  { "id": 2, "name": "Rahim", "member": null }
]
```
