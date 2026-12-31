---
title: "Regex tester for JavaScript patterns"
metaDescription: "Test a regular expression on your own text. See matches marked, groups listed and replacements applied. Slow patterns are stopped safely."
steps:
  - "Type your pattern without slashes."
  - "Choose the flags."
  - "Paste the text to search."
  - "Add a replacement if you want to try one."
features:
  - "Marks every match in the text and lists positions and groups."
  - "Shows the text after replacing, with $1 and named groups."
  - "Stops patterns that would freeze your browser."
  - "Shows the exact error message for a broken pattern."
limits:
  - "It uses the regular expressions of JavaScript. Python, PHP and others differ in some details."
  - "A search is stopped after 2 seconds."
  - "At most 1,000 matches are listed."
faq:
  - q: "Why does my pattern find only one match?"
    a: "The g flag is off. It tells JavaScript to go on after the first match."
  - q: "Why was my search stopped?"
    a: "Some patterns, such as (a+)+$, have to try a huge number of combinations when the text doesn’t match. Remove a repeat inside a repeat."
  - q: "How do I match Bangla letters?"
    a: "Switch on the u flag and use \\p{Script=Bengali}. It matches letters and vowel signs of the Bangla script."
---
