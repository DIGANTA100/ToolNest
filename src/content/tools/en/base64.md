---
title: "Base64 encoder and decoder for text and files"
metaDescription: "Turn text or a file into Base64, or decode Base64 back to text or a file. Handles Bangla and emoji, and never uploads what you enter."
steps:
  - "Choose the direction."
  - "Type or paste your text, or choose a file."
  - "Copy the result, or download the file that was decoded."
features:
  - "Encodes Bangla, emoji and every other character correctly as UTF-8."
  - "Has a version that is safe inside web addresses."
  - "Accepts data URLs, spaces and line breaks when it decodes."
  - "Notices when the result is a file and lets you download it."
limits:
  - "Base64 is not encryption. Anyone can decode it, so don’t use it to hide a password."
  - "Base64 text is about one third larger than the original."
  - "Files can be up to 10 MB."
faq:
  - q: "What is Base64 for?"
    a: "It writes any data with 64 plain characters, so it can travel through systems that only accept text, such as email, JSON and style sheets."
  - q: "Why does the text end with = signs?"
    a: "They fill the last group up to four characters. The version for web addresses leaves them out, and this page can decode both."
  - q: "Why do I see “not text” after decoding?"
    a: "The Base64 holds a picture, a PDF or another file. Press “Download the file” to save it."
---
