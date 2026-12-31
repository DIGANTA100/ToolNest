---
title: "Barcode generator: EAN, UPC, Code 128 and more"
metaDescription: "Make a barcode for products, stock or labels and download it as PNG or SVG. Adds and checks the check digit for EAN, UPC and ITF-14 numbers."
steps:
  - "Choose the kind of barcode."
  - "Type your text or number."
  - "Change the height if you need to."
  - "Download it as PNG or SVG and scan a test print."
features:
  - "Makes Code 128, EAN-13, EAN-8, UPC-A, Code 39 and ITF-14."
  - "Works out the check digit and tells you if yours is wrong."
  - "Saves a sharp PNG, or an SVG for any size."
limits:
  - "It draws the barcode, but it can’t give you an official product number. Those are sold by GS1."
  - "Bangla and other scripts don’t fit into barcodes. Use a QR code for them."
  - "Always scan a printed sample before you print many."
faq:
  - q: "Which barcode do I need?"
    a: "EAN-13 for products in shops, UPC-A in North America. Code 128 for your own stock, tickets and labels. ITF-14 for cartons."
  - q: "Can I make up an EAN number for my product?"
    a: "You can for use inside your own shop. To sell through other shops you need a number from GS1, or it may clash with another product."
  - q: "Why won’t my scanner read it?"
    a: "The white space on both sides may be cut off, the print may be too small, or the scanner may not support that kind. Print it at its original shape and don’t stretch it."
---

## How the check digit works

Take the digits without the check digit. From the right, multiply them by 3, 1, 3, 1 and so on, and add everything up. The check digit is what is missing to the next multiple of ten.

**Example:** for 400638133393 the sum is 89. The next multiple of ten is 90, so the check digit is 1 and the full EAN-13 is 4006381333931.
