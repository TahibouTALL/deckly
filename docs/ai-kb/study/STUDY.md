# Human vs AI decks: measures

Human: 254 decks / 5476 slides (Zenodo10K, open licences, uploaded before 2022-11-30: human probable, mostly academic and research talks). AI: 30 decks / 300 slides (scraperai/awesome-presentations, all made by Prezka AI). Median (p25-p75). Sizes in px on a 1920 px wide slide.

| Measure | Human | AI |
|---|---|---|
| Slides per deck | 18.0 (11.0-28.0) | 10.0 (10.0-10.0) |
| Words per slide | 28.0 (10.0-54.0) | 0.0 (0.0-0.0) |
| Title words | 4.0 (2.0-5.0) | None (None-None) |
| Paragraphs per slide | 4.0 (1.0-7.0) | 0.0 (0.0-0.0) |
| Longest paragraph (words) | 9.0 (3.0-18.0) | 0.0 (0.0-0.0) |
| Body text size (px) | 48.0 (32.0-64.0) | None (None-None) |
| Title size (px) | 80.0 (64.0-96.0) | None (None-None) |
| Font sizes on a slide | 1.0 (0.0-2.0) | 0.0 (0.0-0.0) |
| Pictures per slide | 0.0 (0.0-1.0) | 0.0 (0.0-0.0) |
| Small icons per slide | 0.0 (0.0-0.0) | 0.0 (0.0-0.0) |
| Shapes per slide | 0.0 (0.0-0.0) | 0.0 (0.0-0.0) |
| Text boxes per slide | 3.0 (2.0-4.0) | 0.0 (0.0-0.0) |
| Picture share of the slide | 0.0 (0.0-0.28) | 0.0 (0.0-0.0) |
| Left margin (px) | 96.0 (50.95-132.0) | None (None-None) |
| Top margin (px) | 76.39 (48.0-154.67) | None (None-None) |
| Covered area (sum of boxes / slide) | 0.62 (0.39-0.75) | 0.0 (0.0-0.0) |
| Fonts per deck | 2.0 | 0.0 |
| Colours per deck | 3.0 | 0.0 |
| Slides with a picture | 0.482 | 0.0 |
| Slides with a full-slide picture | 0.033 | 1.0 |
| Slides with icons | 0.091 | 0.0 |
| Slides with a chart | 0.016 | 0.0 |
| Slides with a table | 0.037 | 0.0 |
| Text-only slides | 0.451 | 1.0 |
| Titles with a colon | 0.075 | 0.0 |
| Titles as questions | 0.049 | 0.0 |
| Slides with speaker notes | 0.137 | 0.0 |
| Em dashes / 1000 words | 0.24 | 0.0 |
| Exclamation marks / 1000 words | 2.01 | 0.0 |
| Emoji / 1000 words | 0.22 | 0.0 |

## Words far more frequent in the AI decks (z, AI count, human count)



## Words far more frequent in the human decks



## Reading (2026-12-16)

- The 30 AI decks of scraperai/awesome-presentations are pictures only: every slide is one full-slide PNG, with no text
  boxes. They tell nothing about AI wording or layout, so their columns above are empty. AI tics still come from our own
  list (humanize.mjs) until a text-based AI sample is found.
- The human sample is mostly academic and research talks (Zenodo): denser than a pitch or a lesson. It is used as a
  ceiling, not a target.
- Applied in KB 1.5.0: about 10 to 50 words per slide (human median 28, p75 54), point text 12 words max (was 14),
  image+text 30 words max, titles of 3 to 5 words (human median 4), at most one title in ten with a colon (human 7.5 %),
  body text +3 px in every style (human median 48 px on a 1920 px slide, Deckly was 33-38; the fit still shrinks long text).
- sample.csv lists every file used, with its licence and source. The files themselves were deleted after measuring.

## Second batch (2026-12-16): 270 more human decks, same criteria, none in common with the first

Files kept in C:\Users\22178\Deckly-data\zenodo\human (h300-h599). Measures in batch2/. Medians are the same as the
first batch: 28 words per slide, 4-word titles, 4 paragraphs, 48 px body, one text size per slide, ~49 % of slides with a
picture, ~45 % text only. Titles a little smaller (72 px vs 80 px), icons a little more frequent (14 % vs 9 % of slides).
The calibration of KB 1.5.0 holds on 524 decks / 10 819 slides; nothing to change.

## Layout families (batch 2, tools/deck-study/layouts.py)

5 336 slides, 36 families (k-means on where titles, text, pictures and data sit): batch2/layouts.png and layouts.json.
Title + text block ≈ 35 % of slides; picture-led slides with under 10 words ≈ 20 % (one photo under the title, two
side by side, a grid, a full photo); title + text + picture to one side ≈ 8 %; charts / tables ≈ 3 %. A thin footer
(deck name, page number) shows on a large share of content slides. Deckly 1.7.0 adds the "figure" and "gallery" roles
and a footer motif from these.

## First text-based AI sample (2026-12-17): 250 LLM-written decks

Sinabis 1k (huggingface.co/datasets/sinabis-group/sinabis-1k-synthetic-pptx, CC BY 4.0): 1,010 fictional business
decks whose text was written by an LLM (Gemma 4 26B-A4B) and drawn with python-pptx. 250 English decks taken at random
(seed 17), against the 270 human decks of batch 2. Files in ai-sinabis/ (measures, markers, n-grams, sample list).
Limits: one model, one domain (corporate, energy), a layout engine of its own: only the wording is used, not the layout.

- Wording: AI decks use 39 words per slide (human 28), 7 paragraphs (human 4), em dashes ×3, and speaker notes on every
  slide where people write them on one slide in eight.
- Markers found in most AI decks and almost never in human ones (AI decks / human decks): "isn't just X, it's Y"
  222/250 vs 7/299, signposting in notes ("We will begin by", "Now we move into", "Finally, we will conclude") 247/250
  vs 0, "this chart illustrates" 136 vs 0, "is designed to" 128 vs 0, rigorous 169 vs 2, massive 170 vs 4, seamless 167
  vs 2, comprehensive 128 vs 8, proactive 126 vs 4, deep dive 93 vs 1, "every single" 80 vs 0, non-negotiable 72 vs 0,
  "strict adherence to" 53 vs 0, "the 'why'" 104 vs 0. Full table: ai-sinabis/markers.md.
- Applied in KB 1.13.0 (humanize.mjs, knowledge.mjs). Not taken: real-time, ensure, critical (legitimate in human decks
  too, only the instructions discourage them), the domain words (logistics, telemetry, deployment...).

## First French AI sample (2026-12-20): 468 LLM-written French decks
- AI: OfficeSmith PPTX IR (huggingface.co/datasets/Benitoow/OfficeSmith-PPTX-IR, Apache-2.0), decks written by Qwen3.5-397B-A17B as JSON (titles + texts), 468 French, 490 English. Narrow corpus: every deck answers the same kind of business decision brief, so its frequent words (marge, options, mesurable, SYNTH) come from the briefs and were not taken as tics.
- Human: 38 French decks from Zenodo10K (CC BY / CC BY-SA / CC0, before 2022-11-30), kept when their text is French (French function words over English, Spanish, Portuguese and Italian ones).
- Measures in docs/ai-kb/study/ai-officesmith-fr/ (markers.md, summary.json, ngrams-top.txt).
- Title Case: 90 % of AI French titles ("Analyse de l'Écart de Marge et Contraintes"), 11 % of human ones. Humanize left 8.9 % of them: the small words (de, la, et) diluted its ratio and elided words (d'Écart) were not seen. Now 0.0 %; human titles changed: 115 of 564 (was 122).
- Decimal point before a unit ("5.5 M€"): AI 2 636 against 2 commas, human 1 against 2. Humanize now writes the comma in French decks (before %, €, M€, millions, points, ans...), never in versions, dates or English decks.
- Words in AI decks, almost never in human ones: significatif (53/468 decks, 0/38), impératif (141/468, 0/38), stricte (78/468, 1/38), levier (38/468, 0/38), "sous réserve" (222/468, 2/38). "Label : texte" lines: 51 per 1 000 words against 8.7. The classic French tics (au cœur de, incontournable, véritable, il est important de) do not appear in this sample: Qwen in business mode does not use them.
- Bug found by the human sample: the French elision used \b, which ignores accented letters: "Bibliothèque universitaire" became "Bibliothèqu’universitaire", and Spanish decks got "d’evaluación". Fixed (Unicode boundary, French decks only).

## Real AI products (2026-12-23): Gamma, Skywork, Kimi
- Slides-Align (huggingface.co/datasets/Yqy6/Slides-Align, MIT): PPTX exported from AI slide tools on 187 topics. 283 decks read (slide XML only); 170 are in English with enough text, the rest is Chinese or drawn as pictures. The markers use 169: Gamma 104, Skywork 44, Kimi 21; one Quark deck left out. Zhipu: 2 decks read, none kept.
- Human: 201 English decks of the 299 of batch 2 (same filter). They are mostly academic, the AI ones general or business: subject words (market, revenue, consumer) were not taken as tics.
- Strongest wording gaps, AI / human per 1 000 words: ", -ing" endings (", fostering trust") 3.58 / 0.13; lines opening with an -ing verb 13.8 / 2.9; enhance 3.77 / 0.16; diverse 1.96 / 0.06; "is crucial / essential / vital for" 1.26 / 0.03; utilize 0.81 / 0.02; vital 0.48 / 0.01. Titles "the evolution / rise / future / role / impact of": 83/169 decks, 7/201.
- The tools differ. Gamma: 7-word titles, no em dash, no "&", a "Thank you" slide in nearly every deck. Skywork: 88 words per slide, em dashes, "not just". Kimi: Title Case and "&" in titles.
- Em dashes, "not just" and exclamation marks are weak signs here (Gamma: 0 em dash). Human decks also end on "Thank you" (68/201).
- Text sizes: AI body 24 to 29 px on a 1920 px slide, human 43 px. Deckly's larger text stays.
- Applied in KB 1.16.0. Files: ai-slidesalign/ (markers.md, structure.json, sample.json); fetch script tools/deck-study/fetch_slidesalign.py.
