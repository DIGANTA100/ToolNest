---
title: "JWT decoder that keeps your token private"
metaDescription: "Read the header, payload and expiry time of a JSON Web Token. The token stays in your browser. The signature is not checked."
steps:
  - "Paste the token. “Bearer” in front of it is fine."
  - "Read the dates and the payload."
  - "Copy the part you need."
features:
  - "Shows the header and the payload as tidy JSON."
  - "Turns the issue and expiry times into dates."
  - "Says when a token has expired."
limits:
  - "It decodes only. It does not check the signature, so it can’t tell you if a token is real."
  - "Encrypted tokens (JWE, with five parts) can’t be read without their key."
  - "A valid token works like a password. Don’t share it, and don’t paste live tokens into sites you don’t trust."
faq:
  - q: "Is it safe to paste my token here?"
    a: "The token is decoded in your browser and is not sent anywhere. It is still best to use a test token or one that has expired."
  - q: "Is the content of a JWT secret?"
    a: "No. Anyone who has the token can read it, as you can here. Never put passwords or private data in the payload."
  - q: "Why don’t you check the signature?"
    a: "That needs the secret or public key of the server, and the check belongs on your server. A tool that says “valid” without the right key would be misleading."
---
