---
title: "JavaScript and CSS minifier"
metaDescription: "Make JavaScript and CSS files smaller by removing spaces and comments and shortening names. Shows errors with line numbers. Nothing is uploaded."
steps:
  - "Choose JavaScript or CSS."
  - "Paste your code or open a file."
  - "Press “Minify”."
  - "Copy or download the result."
features:
  - "Uses Terser for JavaScript and CSSO for CSS, two tools that professionals use."
  - "Shows how much smaller the code became."
  - "Tells you the line and column of a mistake."
  - "Keeps licence comments that start with /*!."
limits:
  - "Keep the original. Small code is hard to read and can’t be turned back into the same source."
  - "It reads plain JavaScript. TypeScript and JSX must be built first."
  - "Test your page afterwards, above all if the code uses eval or looks up names as text."
faq:
  - q: "Will my script still work?"
    a: "Normally, yes. The names of global variables and of object properties are not changed. If something breaks, switch off “Shorten the names of local variables” and try again."
  - q: "How much does it save?"
    a: "JavaScript often shrinks by half and CSS by about a quarter. Servers also compress files on the way, so the real gain in loading time is smaller."
---
