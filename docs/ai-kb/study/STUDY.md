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
