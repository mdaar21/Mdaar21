---
name: mdaar-brand-guidelines
description: Applies Mdaar's (مدار) brand identity — black, warm gold and ivory, Arabic RTL — to designs, slides, social visuals and video frames. Use when making or reviewing anything that should look like Mdaar. Adapted from anthropics/skills brand-guidelines (Apache-2.0).
license: Complete terms in LICENSE.txt (adapted from anthropics/skills brand-guidelines)
---

# Mdaar Brand Styling (هوية مدار)

Source of truth: the Mdaar21 repository (public/assets/styles.css, public/discover/assets/discover.css, docs/book/book.css) and MDAAR_HUB.md. If a value here disagrees with those files, the repository wins.

## Identity rules
- Palette: black, warm gold and ivory. No new accent hues.
- Arabic first, right-to-left (dir="rtl", lang="ar"). Latin numerals/terms are fine inside Arabic text.
- Keep the original logos and book covers (docs/book/identity/) unchanged; never redraw or recolor them.
- No fabricated reviews, medical claims or guaranteed results in any visual copy.

## Colors
Dark (app, promotional site, video frames):
- Ink / background: `#0f0f12` (range in use: #0b0a09–#111310)
- Gold / accent: `#e0c89e` (variants in use: #e2c589, #d9bc84, #dec48c)
- Deep gold / secondary: `#a8946f`
- Soft gold: `#f1dfb6`
- Ivory / text on dark: `#f2ede4`

Light (book pages, print):
- Ink text: `#151517`
- Gold: `#ad823d` (darker gold for contrast on paper)
- Warm: `#dec79e`
- Paper / ivory background: `#faf7ef`
- Soft surface: `#ece6da`
- Muted text: `#625a4e`

Use gold for one job per view (primary action, key number, or headline accent). Neutrals (ink and ivory) carry the rest. Check contrast: gold text on ivory needs the darker `#ad823d`, never the light gold.

## Typography
- Arabic: the project's "Mdaar Arabic" face where available; fallbacks Noto (NotoArabic), Cairo, Tahoma, "Segoe UI", sans-serif.
- One family, two to three weights. Hierarchy comes from size and space, not many weights.

## Applying it
- Slides/visuals: ink background, ivory text, gold for a single emphasis element.
- Video frames (9:16): keep text inside safe margins, right-aligned for Arabic, gold underline or number as the one accent.
- Python/PPTX: use RGB values from the lists above; do not substitute Anthropic colors or Poppins/Lora.
