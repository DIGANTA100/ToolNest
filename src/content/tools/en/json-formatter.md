---
title: "JSON formatter and validator"
metaDescription: "Format, check and shrink JSON in your browser. Shows the line and column of every mistake in plain words and never changes long numbers. No upload."
steps:
  - "Paste your JSON or open a file."
  - "Choose the indent, and tick the box if you want names sorted."
  - "Press “Format and check”, or “Make compact” to remove all spaces."
  - "Copy or download the result."
features:
  - "Explains the first mistake in plain words, with the line, the column and a pointer."
  - "Keeps long numbers exactly as they are. Many formatters round 12345678901234567890."
  - "Warns when a name appears twice in the same object."
  - "Works offline once the page has loaded."
limits:
  - "It follows the JSON standard strictly, so comments, single quotes and trailing commas are reported as mistakes."
  - "Files can be up to 20 MB."
  - "It checks how the JSON is written. It does not check it against a schema."
faq:
  - q: "Is it safe to paste private data here?"
    a: "The JSON is handled by your browser and is not sent to us. It is still a good habit to remove passwords and keys before you paste data into any website."
  - q: "Why is a comma at the end an error?"
    a: "JavaScript allows it but JSON does not. Remove the comma after the last item in a list or object."
  - q: "Why did the order of names change?"
    a: "It only changes if “Sort names from A to Z” is ticked."
---
