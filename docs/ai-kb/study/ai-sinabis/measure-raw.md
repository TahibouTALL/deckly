# Human vs AI decks: measures

Human: 270 decks / 5343 slides (Zenodo10K, open licences, uploaded before 2022-11-30: human probable, mostly academic and research talks). AI: 250 decks / 4462 slides (Sinabis 1k, huggingface.co/datasets/sinabis-group/sinabis-1k-synthetic-pptx, CC BY 4.0: English decks written by Gemma 4 26B-A4B, drawn by python-pptx; title rows empty because its titles are plain text boxes). Median (p25-p75). Sizes in px on a 1920 px wide slide.

| Measure | Human | AI |
|---|---|---|
| Slides per deck | 17.0 (11.0-23.75) | 14.0 (10.0-24.0) |
| Words per slide | 28.0 (9.0-57.0) | 39.0 (16.0-55.0) |
| Title words | 4.0 (2.0-6.0) | None (None-None) |
| Paragraphs per slide | 4.0 (1.0-7.0) | 7.0 (3.0-14.0) |
| Longest paragraph (words) | 9.0 (3.0-18.0) | 9.0 (7.0-12.0) |
| Body text size (px) | 48.0 (34.0-58.05) | None (None-None) |
| Title size (px) | 72.0 (64.0-88.0) | None (None-None) |
| Font sizes on a slide | 1.0 (0.0-2.0) | 0.0 (0.0-0.0) |
| Pictures per slide | 0.0 (0.0-1.0) | 1.0 (0.0-1.0) |
| Small icons per slide | 0.0 (0.0-0.0) | 0.0 (0.0-0.0) |
| Shapes per slide | 0.0 (0.0-0.0) | 2.0 (1.0-4.0) |
| Text boxes per slide | 3.0 (2.0-4.0) | 4.0 (2.0-6.0) |
| Picture share of the slide | 0.0 (0.0-0.27) | 0.01 (0.0-0.01) |
| Left margin (px) | 96.0 (50.59-132.0) | 86.4 (86.4-129.6) |
| Top margin (px) | 62.08 (40.0-138.33) | 60.48 (50.4-316.81) |
| Covered area (sum of boxes / slide) | 0.61 (0.41-0.75) | 0.61 (0.37-0.7) |
| Fonts per deck | 2.0 | 0.0 |
| Colours per deck | 2.0 | 5.0 |
| Slides with a picture | 0.491 | 0.554 |
| Slides with a full-slide picture | 0.035 | 0.0 |
| Slides with icons | 0.137 | 0.104 |
| Slides with a chart | 0.01 | 0.058 |
| Slides with a table | 0.026 | 0.061 |
| Text-only slides | 0.441 | 0.317 |
| Titles with a colon | 0.07 | 0.0 |
| Titles as questions | 0.041 | 0.0 |
| Slides with speaker notes | 0.126 | 1.0 |
| Em dashes / 1000 words | 0.28 | 0.83 |
| Exclamation marks / 1000 words | 2.04 | 0.13 |
| Emoji / 1000 words | 0.53 | 5.02 |

## Words far more frequent in the AI decks (z, AI count, human count)

sinabis (31.62, 4552/0), integration (20.36, 838/52), technical (19.81, 756/79), compliance (19.21, 788/37), risk (18.61, 732/36), phase (18.58, 719/38), slide (17.78, 611/58), operational (17.07, 718/19), safety (17.05, 669/23), via (16.74, 542/64), current (15.87, 491/64), internal (15.67, 475/55), site (14.68, 419/36), energy (14.55, 409/41), units (14.32, 396/41), automated (14.32, 442/20), deployment (14.16, 727/4), financial (13.93, 389/61), cloud (13.88, 433/96), target (13.74, 373/54), strategic (13.67, 411/17), hardware (13.53, 408/16), integrity (13.26, 387/16), full (13.12, 342/51), logistics (13.11, 686/2), critical (13.01, 327/36), llc (12.97, 341/21), protocols (12.66, 419/9), roadmap (12.64, 356/14), high (12.53, 370/90), sensor (12.45, 304/24), components (12.41, 302/24), during (12.37, 332/68), monitoring (12.25, 290/31), audit (12.12, 493/4), primary (12.1, 284/26), solar (12.03, 328/12), final (12.01, 290/46), transition (11.95, 278/24), through (11.91, 419/138), standard (11.85, 357/98), legacy (11.85, 336/10), testing (11.8, 301/61), maintenance (11.68, 274/18), stability (11.63, 269/19), immediate (11.62, 331/9), protocol (11.55, 258/29), supply (11.5, 270/16), lead (11.46, 262/40), reporting (11.39, 251/28), environmental (11.36, 252/21), performance (11.35, 288/63), implementation (11.27, 310/80), total (11.22, 268/52), capital (11.17, 270/12), reduction (11.09, 239/21), ltd (11.05, 359/5), infrastructure (11.04, 349/111), ensure (11.01, 254/47), certification (10.91, 234/18)

## Words far more frequent in the human decks

scientific (-7.6), may (-7.71), available (-7.81), repository (-7.98), introduction (-8.03), content (-8.06), online (-8.13), code (-8.35), file (-8.39), resources (-8.42), national (-8.43), need (-8.66), should (-8.67), different (-8.9), community (-8.96), using (-9.25), results (-9.32), rights (-9.33), knowledge (-9.53), used (-9.93), work (-11.74), information (-11.96), learning (-12.32), metadata (-12.85), science (-12.9), use (-12.99), com (-13.86), open (-16.66), research (-19.11), data (-25.03)
