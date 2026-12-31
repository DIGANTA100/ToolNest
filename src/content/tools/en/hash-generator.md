---
title: "SHA-256 hash generator for text and files"
metaDescription: "Get SHA-256, SHA-512, SHA-384 and SHA-1 hashes of a text or a file, and compare them with a given value. The file stays on your device."
steps:
  - "Type a text or choose a file."
  - "Read the hashes. They change as you type."
  - "Paste a hash you were given to see if it matches."
features:
  - "Makes four hashes at once with the functions built into your browser."
  - "Checks a download against the value on its website."
  - "Handles files of up to 500 MB."
limits:
  - "SHA-1 is no longer safe against forgery. Use it only to compare with old lists."
  - "Don’t store passwords as plain SHA hashes. They need a slow method such as Argon2 or bcrypt."
  - "MD5 is not included, because browsers don’t offer it and it is not safe."
faq:
  - q: "How do I check a download?"
    a: "Choose the file here and paste the SHA-256 value from the website into the compare box. If it matches, the file arrived complete and unchanged."
  - q: "Can I turn a hash back into the text?"
    a: "No. A hash works in one direction only. Short or common texts can still be guessed by trying many of them."
  - q: "Why is the hash different from the one my program makes?"
    a: "Often there is a line break at the end of the text, or the program used another character set. This page uses UTF-8 and adds nothing."
---
