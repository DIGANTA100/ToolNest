---
title: "CSV to Excel converter that keeps every digit"
metaDescription: "Convert CSV files to Excel (.xlsx) in your browser. Keeps zeros at the start of phone numbers, long ID numbers and Bangla text. Nothing is uploaded."
steps:
  - "Choose one or more CSV files."
  - "Check the number of rows and columns shown for each file."
  - "Choose if several files go into one workbook."
  - "Press “Make Excel file” and download it."
features:
  - "Finds the separator by itself: comma, semicolon, tab or vertical bar."
  - "Phone numbers such as 01711000000 keep their first zero."
  - "Numbers with more than 15 digits, such as card or ID numbers, are not rounded."
  - "Puts several files into one workbook, with a sheet for each."
limits:
  - "An Excel sheet holds at most 1,048,576 rows and 16,384 columns."
  - "Only dates written like 2024-05-31 become Excel dates. Others stay text, because 03/04/2024 can mean two different days."
  - "A formula in a CSV file is stored as text and is not calculated."
faq:
  - q: "Why does Excel break my CSV when I open it directly?"
    a: "Excel guesses what each cell is. It removes zeros at the start, rounds long numbers and may show Bangla as strange signs. This tool decides cell by cell and keeps everything it isn’t sure about as text."
  - q: "My numbers are stored as text. Why?"
    a: "They probably contain a comma, a currency sign or a space, such as 1,250 or ৳500. They are kept as they are, because a comma means something different in different countries."
  - q: "Is my file sent to a server?"
    a: "No. It is converted on your own device."
---
