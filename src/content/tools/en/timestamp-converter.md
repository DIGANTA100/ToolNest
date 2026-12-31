---
title: "Unix timestamp converter"
metaDescription: "Turn a Unix timestamp in seconds, milliseconds, microseconds or nanoseconds into a date, or a date into a timestamp. Shows local time and UTC."
steps:
  - "Paste a timestamp to see its date."
  - "Or choose a date and time further down to get its timestamp."
  - "Copy the form you need."
features:
  - "Finds out by itself whether the number is in seconds or something smaller."
  - "Shows your local time, UTC, ISO 8601 and the distance from now."
  - "Handles dates before 1970 as negative numbers."
limits:
  - "Your time zone is taken from your device."
  - "Anything smaller than a millisecond is left out of the date."
  - "Unix time does not count leap seconds."
faq:
  - q: "What is a Unix timestamp?"
    a: "The number of seconds since 1 January 1970 at 00:00 UTC. It is the same everywhere in the world, so programs like to store it."
  - q: "Why does my date show 1970?"
    a: "The number was probably in seconds but read as milliseconds. Set the unit yourself to check."
  - q: "What happens in 2038?"
    a: "Old systems that store the time in 32 bits run out of numbers on 19 January 2038. Browsers use larger numbers and are not affected."
---

## Example

The timestamp 1700000000 is 14 November 2023, 22:13:20 UTC. In milliseconds the same moment is 1700000000000.
