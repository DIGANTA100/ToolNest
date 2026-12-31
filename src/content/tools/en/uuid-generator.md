---
title: "UUID generator, version 4 and version 7"
metaDescription: "Make up to 1,000 UUIDs at once with the secure random generator of your browser. Choose version 4 or 7, capital letters and hyphens."
steps:
  - "Choose version 4 or 7."
  - "Enter how many you need."
  - "Copy them, one on each line."
features:
  - "Follows RFC 9562, the current standard."
  - "Uses the secure random generator of your browser."
  - "Makes up to 1,000 at once."
limits:
  - "Version 7 contains the time when it was made. Don’t use it where that should stay secret."
  - "A UUID is a name, not a password. Don’t use one to protect something."
faq:
  - q: "Which version should I choose?"
    a: "Version 4 for general use. Version 7 for keys in a database, because new rows then stay in order and the index works faster."
  - q: "Can two UUIDs be the same?"
    a: "In theory, yes. In practice, no: version 4 has 122 random bits. You would have to make billions every second for decades before a repeat became likely."
  - q: "Is a GUID the same thing?"
    a: "Yes. GUID is the name Microsoft uses. Some of its programs show them in capital letters or in curly brackets."
---
