# Knowledge base: changes

The knowledge base sits between Deckly and the AI. Its rules come from human-made templates, and it lives in
`app/js/kb/knowledge.mjs` (rules) and `app/js/kb/compose.js` (layout). The AI only writes the content.
Every decision about positions, sizes, colours, fonts, icons, photos, animations and transitions is taken here.

## 1.18.0 — 2026-12-24 — the designer: the AI thinks, places, looks and corrects
- Corpus: 400 human decks (Zenodo10K, CC BY 4.0 / CC0), 6197 slides read, 2072 clean 16:9 layouts kept (geometry only):
  `app/assets/kb/human-layouts.json` + what they teach (margins, title height, text per box, picture share). Credits:
  `app/assets/kb/human-layouts-credits.csv`. Tools: `tools/corpus/` (fetch, extract, build).
- `app/js/designer.js`: for each slide, 5 close human layouts are retrieved; the AI picks one, says why, and places every
  element (`slide.design`); the slides are rendered and the AI looks at them, then fixes what it sees (2 rounds at most).
  Its reasoning is shown live in the Create with AI window.
- Server: `/api/ai` modes `design` and `look` (Claude or Gemini, images included); compose.js draws a designed slide
  (text keeps its size, pushed down under a grown title, blocks under text). Process, timeline, chart, table: old composer.
- Server AI: Gemini (gemini-3.5-flash) while the Anthropic credit is empty. 10 slides in ~100-115 s.

## 1.17.0 — 2026-12-24 — 144 more 3D objects (CC0) + two-word synonyms work
- Mint free 3D models (mint.gg, CC0 1.0, models generated with Mint's AI): 144 objects, 192 px WebP, 977 KB: server, solar panel, gavel, hard hat, wind turbine, tablet, microchip, forklift, drone, first aid kit, traffic light, shipping container... 139 from Mint's transparent pictures, 5 rendered from the GLB in Blender.
- Fix (iconwords.mjs): object synonyms of two words ("server rack", "town hall") were never read, the key was looked up with a hyphen.
- About 45 object synonyms added or corrected (pump, garden, roof, work... point to the right object; "target" and "goal" pointed to a missing file). Synonym file version 5.
- 3D objects found: 77 % → 95 % (1389 → 1718 of 1814); Energy 43 → 81 %, Industry 53 → 93 %, Construction 53 → 93 %, Transport 64 → 96 %. The fix alone, without the new pictures: 1421.

## 1.16.0 — 2026-12-23 — tics measured on real Gamma, Skywork and Kimi decks
- First sample of decks exported by commercial AI slide tools: Slides-Align (Hugging Face, MIT), 169 English decks (Gamma 104, Skywork 44, Kimi 21) against 201 human English decks (docs/ai-kb/study/ai-slidesalign/, STUDY.md).
- Anti-tic pass: enhance → improve ("enhanced" is kept: fixed terms such as enhanced geothermal systems); "is crucial / vital / pivotal for" → "matters for"; "plays a vital / essential / significant... role in" → "matters for" (also "play" and "played", which gave "matters for" or were missed); "&" → "and" / "et" in titles when the next word is lower case (Marks & Spencer stays).
- "Future outlook", "Future directions", "Challenges and future directions" count as generic titles (23/169 AI decks, 0/201 human): replaced by the slide's own text, else reported.
- New report "ing-tails" (", fostering trust" on more than 2 slides): 65/169 AI decks, 1/201 human. Reported only, the text is not cut.
- Rules: no line opening with an -ing verb (5× the human rate), no vague -ing ending (27×), no "The evolution / rise / future of" titles, words to avoid.

## 1.15.1 — 2026-12-22 — 7 more 3D objects (CC0) + 13 object synonyms
- Poly Haven renders (polyhaven.com, CC0), 192 px WebP: chalkboard, spray can, spotlight (searchlight), torch, metal rack, cement bag, multimeter. Kits of loose parts (flood lights, cables) and objects too thin to read (katana, gas mask) were left out.
- 13 object synonyms (blackboard, easel → chalkboard; rack; gauge, electricity meter → multimeter; paint can; sword; jersey; radar; market stall; wallet; cement; spotlight). Synonym file version 4.
- 3D objects found: 76 % → 77 % (1370 → 1389 of 1814); Industry 50 → 53 %, Construction 52 → 53 %.

## 1.15.0 — 2026-12-21 — 19 more 3D objects (CC0)
- Poly Haven model renders (polyhaven.com, CC0), 192 px WebP in app/assets/stickers3d/: watering can, plastic container, office desk, vase, Bunsen burner, binoculars, barrel, shelf rack, cash register, pillows, cannon, generator, sprinkler, bench, bookshelf, armchair, gas cylinder, pull-down screen, gantry crane. Realistic look, unlike the glossy emoji objects.
- 3D objects found: 73 % → 76 % (Energy 34 → 43 %, Industry 46 → 50 %, Construction 47 → 52 %).

## 1.14.0 — 2026-12-20 — French AI tics measured on 468 decks
- First French AI sample: OfficeSmith PPTX IR (Hugging Face, Apache-2.0, written by Qwen3.5), 468 French decks against 38 human French decks from Zenodo10K (docs/ai-kb/study/ai-officesmith-fr/, STUDY.md).
- French Title Case to sentence case: small words (de, la, et, of, the) and single letters no longer count, elided words (d'Écart) are lowered. AI French titles left in Title Case: 8.9 % → 0 %; fewer human titles touched (122 → 115 of 564).
- Decimal comma in French decks before a unit ("5.5 M€" → "5,5 M€"; AI 2 636 points / 2 commas, human 1 / 2). The deck's language is guessed when not given.
- "Il est impératif de" → "il faut". Rules: French sentence-case titles, decimal comma, avoid significatif, impératif, stricte, levier, "sous réserve de", not every line "Label : ...".
- Fix: the French elision cut words with an accent ("Bibliothèque universitaire" → "Bibliothèqu’universitaire") and ran on Spanish decks ("d’evaluación"); now a Unicode boundary, French decks only.

## 1.13.0 — 2026-12-17 — AI tics measured on 250 LLM-written decks
- First text-based AI sample: Sinabis 1k (Hugging Face, CC BY 4.0, written by Gemma 4), 250 English decks against 270 human decks (docs/ai-kb/study/ai-sinabis/, STUDY.md).
- Anti-tic pass: new rewrites for the markers found in most AI decks and almost never in human ones: "isn't just X, it's Y" (222/250 vs 7/299) becomes "is X and Y"; rigorous, massive, every single, non-negotiable, high-stakes, deep dive, comprehensive, strict adherence to, operational excellence, "we will dive into", "this chart illustrates".
- Speaker notes now go through the same pass (the notes held most tics: "isn't just" 17× the slide rate) and the rules ask notes without greeting or signposting ("We will begin by", "Finally, we will conclude": 247/250 AI decks, 0 human).
- Fix: six lines of knowledge.mjs were double-encoded (UTF-8 read as Windows-1252): the AI was told to avoid "rÃ©volutionner" and "au cÅ“ur de" instead of the French words, "â‰ˆ" for ≈, "â€”" in the style list.

## 1.12.1 — 2026-12-17 — Claude Opus 5.5 writes the decks
- The main AI is Claude Opus 5.5 at effort "high" (was Sonnet 5.5): the deck's content and design choices get more thought. Measured: 31 s for a 10-slide pitch instead of 14 s; $4 / $20 per million tokens instead of $2 / $10 (about $0.15 of AI per deck).
- The Test button prefers an Opus model when a member's own key lists one.

## 1.12.0 — 2026-12-16 — pictures like Gamma
- About half of the slides carry a picture (human decks: 49 %); statements may have one (new layout "photo": the sentence beside a large picture).
- A cover asked with a picture always shows it: styles whose cover has none take the full-picture cover (dark) or split (light). Full-picture cover rebuilt: gradient toward the bottom, title and subtitle stacked from the bottom (they overlapped).
- AI images two at a time with one retry, 25 s per try: four at once failed on a slow connection (QUIC errors) and the deck stayed stuck for minutes, then fell back to unrelated library photos.
- Big number: 110 px clear of its picture; no stand-in library photo when the AI gave none (circle layout instead).
- Small 3D objects (192 px) drawn at 1.6× at most: they blurred.
- Test, Lagos meal pitch: cover, statement and imagetext all show Lagos scenes; composing 11 s.

## 1.11.0 — 2026-12-16 — global review ("Gamma beats it")
- Review of 3 decks generated by Claude (Guet Ndar fish market, Lagos meal startup, water cycle), seen large. Text size was fine (38–84 px); the gap is elsewhere.
- Process chain: a step title on 2 lines covered its text → columnsText, all texts start under the tallest title.
- Icons: last-resort icons now count as fallen (their row switches to one look); a check mark instead of a bare dot; accented titles (é) kept for icon words.
- Subject colour: dark colours and text keep the style's hue when the tint would be orange / yellow (it gave brown pages).
- Pictures, the main gap: large slots (cover, full-page, picture + text) get a realistic image made for the slide (FLUX.1 schnell, credited "AI image") unless CLIP saw that the web photo really shows the subject (≥ 0.28); 6 per deck. Empty slots too.
- Photo words name the place ("wooden pirogues on a beach in Senegal"): the cover of Saint-Louis was a harbour in California.

## 1.10.0 — 2026-12-16 — Hugging Face models
- transformers.js rebuilt with pipelines (vendor/transformers/transformers.mjs, 506 KB); models list and licences in vendor/transformers/MODELS.txt.
- Remove background: U²-Net always, MODNet (Xenova/modnet, Apache-2.0, 7 MB) kept when both cut-outs match (IoU ≥ 0.75: people 0.81–0.91, a dish 0.54): finer hair.
- "Enlarge a small photo (×2)": Swin2SR lightweight x2 (Apache-2.0, 7 MB), photos up to 480 px (about 20 s on one core).
- Dictate in the AI window: /api/transcribe, Whisper large-v3-turbo (MIT) on Workers AI.
- Alt text for every photo of a new deck, in its language: /api/describe (Mistral Small 3.1 vision); shown to screen readers and kept in the PowerPoint export.
- Not taken: multilingual-e5 (118 MB for little gain: photo and icon words are already English, CLIP ranks photos), BiRefNet (needs a WebGPU build), Florence-2 (215 MB; the server's vision model does it), Kokoro (eSpeak NG is GPL-3.0).

## 1.9.0 — 2026-12-16 — every subject its own deck
- The same template came out whatever the subject (user's report; confirmed: 2 subjects → same style, same plan, same role sequence).
- Plans are now ingredients, not sequences to copy; agenda only for 10+ slides with distinct parts.
- Each request gets a random design brief: an angle (story, figures first, visual, question, problem → answer, before / after, one big idea) and 3 styles to consider first, ranked by the request's words.
- The AI gives the subject's own colour ("color"); the composer tints the style with it (lightness and contrast kept, accent takes the subject's vividness). Not when the person picked a style.
- One closing slide, always last (the open model sometimes ended twice).
- Test, 4 subjects with the open model: finance/teal, serif/burgundy, geo/navy, fresh/orange, 4 different role sequences.
- Reviewer (/api/judge, Mistral Small 3.1 vision, idea from PPTAgent's PPTEval): scores each slide at 960×540; a slide at design ≤ 3 or with a clear fault gets another layout of its role, kept only if it scores better. Finds text over text; misses low contrast (left to the composer). Lenient: most slides get 5.
- Open model: false "cut off" signal fixed (code fences).

## 1.8.0 — 2026-12-16 — open-source models
- CLIP (transformers.js, Xenova/clip-vit-base-patch32 q8, in the browser): web photos ranked by what they show, cut-off 0.255; drawings and engravings pushed down; simpler searches judged against the full request.
- OCR of scanned PDF pages (Tesseract.js, French + English, 20 pages max), progress shown in the AI window.
- Open model on Cloudflare Workers AI (Mistral Small 3.1, Apache-2.0): used when no key is set, as fallback when the main AI fails, or on request (engine: 'open').
- /api/illustrate: FLUX.1 schnell illustration for slots no photo fits (3 per deck max, 30 per visitor per hour).
- CSP: thumb.wikimedia.org (fixes Wikimedia thumbnails), Hugging Face.

## KB 1.7.1 — 2026-12-16

- Test réel (marché de Guet Ndar, style organic) : l'IA place d'elle-même une « figure » et une « gallery » de 4 photos.
- Les décors (soleils, feuilles, taches, points) ne se posent plus sur les diapos photo.
- Typographie française : espace fine insécable avant ! ? ; : (« mois-ci ! »), jamais dans une heure ou une adresse web.

## KB 1.7.0 — 2026-12-16 · Mises en page apprises sur 270 decks humains + Brave Images

- Étude des mises en page (tools/deck-study/layouts.py) : 5 336 diapos humaines regroupées en 36 familles par la place
  du titre, du texte, des images, des données (docs/ai-kb/study/batch2/layouts.png). Constat : environ une diapo sur
  cinq est surtout une image avec très peu de mots (une grande photo sous le titre, deux photos côte à côte, une grille),
  ce que Deckly ne savait pas faire ; beaucoup de decks portent un pied de page (nom + numéro).
- Nouveau rôle « figure » : une photo qui parle, 3 mises en page (large sous le titre, décalée avec blanc à gauche,
  plein cadre avec bandeau). Nouveau rôle « gallery » : 2 à 4 photos avec légende (rangée, mosaïque 1 + 2).
  L'IA est invitée à en mettre environ une diapo sur six quand le sujet a des choses à montrer.
- Pied de page (filet, nom du deck, numéro) sur les styles poster, report et glow.
- Brave Images : source de photos optionnelle (clé de l'utilisateur), au même rang que Pexels / Unsplash / Pixabay,
  via le relais /api/brave ; crédit « rights not checked » car ce sont des images de tout le web.
- Contrôle : 12 styles, 0 chevauchement.

## KB 1.6.3 — 2026-12-16

- La date de l'en-tête courant (style éditorial) suit la langue du deck : « décembre 2026 », plus « December 2026 ».
- Les nombres à milliers (« 2 000 », « 22 000 FCFA ») ne se coupent plus en fin de ligne.
- Icônes : risque / danger / alerte → triangle d'alerte (avant : un simple point), fidélité → flèches de répétition,
  satisfaction, confiance, rétention ajoutés.

## KB 1.6.2 — 2026-12-16

- « Créer » est grisé pendant la lecture du document joint (avant, un clic trop tôt générait sans le document).
- Photos de la bibliothèque : choisies après la recherche web, jamais deux fois la même dans un deck ; à défaut de ciel
  neutre, nature / océan / montagne (plus jamais la première photo de la liste répétée).

## KB 1.6.1 — 2026-12-16 · Tests réels sur le site (rapport PDF + sujet écrit)

- Photos : seulement des photographies (Openverse « photograph », Commons en JPEG) ; refus des scans, dessins, cartes,
  menus, archives et photos anciennes ; une photo doit contenir au moins la moitié des mots demandés ; sinon une
  recherche plus simple (« stainless steel ladle » → « steel ladle » → « ladle ») ; sans rien de pertinent, la
  bibliothèque intégrée donne un ciel neutre plutôt qu'un sujet faux.
- Objets 3D : le nom entier d'abord dans toutes les collections ; un mot partiel seulement à l'identique
  (« magnifying glass » ne donne plus un verre à pied, « cooking pot » plus un pot de miel). Couverture 3D 81 → 73 %
  (les correspondances fausses sont retirées).
- Mise en page : la barre sous le titre suit le titre quand le bloc est recentré (elle barrait des lettres) ; puces
  image+texte, cartes et frise placées selon la hauteur réelle du texte ; frise de 5 étapes sur une rangée ;
  chiffres avec unité (« 22 000 FCFA HT ») : nombre en grand, unité dessous ; couverture « blocks » : sous-titre sous le
  titre. Contrôle sur 12 styles : 0 chevauchement.
- « 2,800 mots » s'écrit « 2 800 mots » en français.

## KB 1.6.0 — 2026-12-16 · Corrections après « TerangaKitchen » (import d'un rapport PDF)

- Langue : celle du document est détectée (français, anglais, espagnol, portugais, allemand, italien) et imposée à l'IA.
  Le rapport français avait donné des diapos en anglais.
- Plus de mot coupé au milieu (« TERANGAKI / TCHEN ») : le titre rétrécit jusqu'à ce que son plus long mot tienne ;
  un mot à trait d'union (CS-LR) ne se coupe plus au tiret ; une fourchette (2 000–4 000) reste sur une ligne.
- Chiffres d'une même diapo à la même taille ; titres et textes des colonnes alignés et de même taille ;
  5 points ou plus ne vont plus en colonnes ; tableaux courts en plus grand ; libellés de graphique plus lisibles.
- Pastilles : texte qui ne déborde plus ; plus de 5 mots = simple étiquette.
- Variété : chaque style peut utiliser toutes les mises en page d'un rôle, avec un départ qui change d'un deck à
  l'autre ; les formes décoratives (blobs) changent de place et de forme selon la diapo et disparaissent sur les
  diapos chargées (tableau, graphique).
- Tics : règle et détection des titres-slogans (« X, pas Y », « De X à Y », « Quatre X, une Y », listes de verbes).
- Lignes « titre + texte » (icônes, flèches, panneau) : une taille de titre et une de texte pour toutes les lignes, le
  texte sous son titre et dans sa ligne ; comparaison : chaque point sous le précédent ; couverture photo pleine : titre
  au-dessus du sous-titre. Sur 12 styles, le contrôle de mise en page ne signale plus aucun chevauchement (avant : 8 à 17).
- Styles en minuscules : les sigles (CS-LR) et les noms à majuscule interne (TerangaKitchen) gardent leur casse.
- Photo de la dernière diapo : cherchée avec les mots de la photo de couverture, plus avec le titre.

## KB 1.5.0 — 2026-12-16 · Calage sur 254 présentations humaines

- Étude (tools/deck-study, docs/ai-kb/study) : 254 présentations humaines (5 476 diapos, Zenodo10K, licences ouvertes,
  avant fin 2022) mesurées puis supprimées. Les 30 présentations IA de l'échantillon ne sont que des images : inutilisables.
- 10 à 50 mots par diapo, points de 12 mots max, image+texte de 30 mots max, titres de 3 à 5 mots, un titre sur dix au plus
  avec deux-points, texte courant +3 px dans tous les styles.

## App — 2026-12-16 · « Créer avec l'IA » à partir d'un document

- Bouton « Ajouter un document » (ou glisser-déposer) : PDF, Word (.docx), PowerPoint (.pptx), texte, Markdown, CSV, RTF.
  Le fichier est lu dans le navigateur ou l'app (pdf.js 4.10, Apache 2.0, dans app/vendor/pdfjs) ; seul son texte
  part à l'IA (60 000 caractères au plus, environ 10 000 mots). La consigne devient facultative.
- L'IA garde les faits, chiffres, noms et l'ordre du document, sans inventer ; la consigne l'emporte sur le document.

## 1.4.0 — 2026-12-16 · objets 3D en 4 looks (3dicons, CC0)

- 476 objets 3D ajoutés (3dicons de Vijay Verma, CC0) : 119 objets × 4 looks (couleur, argile, dégradé, premium),
  dans la bibliothèque 3D (noms « rocket-dyn-clay ») ; la bibliothèque 3D passe à 2 064 objets.
- Chaque style a son look : editorial et report en argile, glass et glow en dégradé, finance et serif en premium ;
  les autres gardent Fluent 3D, avec la version couleur de 3dicons quand Fluent n'a pas l'objet.
- Couverture des objets 3D sur les 240 sujets : 80 % → 81 % (les 3dicons doublent surtout des objets déjà là ;
  leur apport est le style). Reste : docs/ai-kb/icon-coverage/objects-to-source.txt.

## 1.3.0 — 2026-12-16 · couverture des icônes sur 240 sujets, présentations longues

Retour sur la 2e génération de « The Invisible Engine » : coupée à 30 diapos (parties 5 et 6 et conclusion absentes),
icônes de secours identiques (TOEFL Listening), rangées mélangeant deux styles d'icônes (5S).

- Présentations longues : jusqu'à 80 diapos et 6 appels de suite ; sans nombre demandé, environ une diapo par minute
  de parole (40 min = 35 à 45 diapos), une section par partie, jamais d'arrêt avant la conclusion.
- Icônes : si le mot de l'icône ne donne rien, les mots du titre du point sont essayés ; une rangée garde un seul style.
- Base de mots partagée (app/assets/kb/iconwords.json + app/js/kb/iconwords.mjs), utilisée par le composeur et l'outil.
- Outil tools/icon-coverage.mjs + agents : 240 sujets dans 25 domaines (6 094 icônes, 1 814 objets 3D demandés).
  Les agents ont relié les mots manquants aux icônes existantes et corrigé les sens erronés (272 corrections).
  Couverture : icônes 88 % → 98 % (89 % en couleur), objets 3D 70 % → 80 %.
  Reste à ajouter : docs/ai-kb/icon-coverage/objects-to-source.txt (serveur, marteau de juge, grue, drone...).

## 1.2.0 — 2026-12-16 · icônes et visuels (comparaison avec « The Invisible Engine » fait dans Canva)

Constat : la version Canva illustre presque chaque diapo (objets, personnages, icônes en couleur dans des pastilles),
pose des quiz A/B/C/D pour les activités et met les étiquettes dans des pilules. La version Deckly 1.1.0 avait
11 diapos sans aucun visuel, une étoile de secours sur 5 diapos et des icônes hors sujet (avion → « send-plane »).

- Objets 3D (Fluent 3D, 1 587 objets) : champ `visual` demandé à l'IA ; variantes `object` pour statement et bignumber
  (disque doux + anneau, animation pop). Sans `visual`, un mot concret du titre peut en donner un. Jamais deux fois le même.
- Icônes : recherche par le sens d'abord (synonymes métier : avion, grue, usine, lecture, écoute…), mots entiers avant
  les sous-chaînes (plane ≠ planet), plus jamais d'étoile de secours ; un mot répété prend le dessin suivant.
- Jeux d'icônes en couleur pour corporate, geo, ember (Fluent Color), fresh (Plump), report (IconPark), chacun dans
  une pastille teintée de la couleur de l'élément ; illustrations en Streamline Plump.
- Nouveau rôle `quiz` (2 à 4 options, bonne réponse révélée au clic, en vert) ; ajouté au plan « formation ».
- Étiquettes en pilule (corporate, geo, report, fresh) ; titre d'élément en gras + texte au lieu de « titre — texte ».
- Variante colonnes : icône quand le point en a une.

## 1.1.0 — 2026-12-16
- Anti-tic pass (`app/js/kb/humanize.mjs`). It runs on every deck, after the AI and before the layout, without a second
  AI call.
  - Words, in English and French: overused AI vocabulary becomes plain wording, with the verb kept in the same form
    (delve, leverage, unlock, seamless, crucial... / véritable, incontournable, booster, levier...). Em dashes, emoji,
    extra exclamation marks and trailing ellipses are removed.
    - "Title: Subtitle" becomes kicker + title, and Title Case becomes sentence case, with names kept.
    - "Label: text" written on one line becomes title + text.
    - French elision is fixed after a replacement.
  - Plan:
    - no agenda under 8 slides, and no section slides under 10;
    - "Thank you" / "Questions?" slides are removed or replaced by the call to action;
    - generic titles (Introduction, Conclusion...) are replaced by the slide's first real sentence.
  - Pictures: the same icon never appears twice in a deck, a cliché icon at most once, and cliché photos (handshake,
    puzzle, light bulb...) are replaced by the subject itself.
  - What cannot be fixed without inventing content (three points on every slide, a generic closing slide) is
    recorded in `doc.ai.tics`.
- The AI gets the same rules up front (`TIC_RULES`).

## 1.0.0 — 2026-12-16
- 12 styles measured on 14 human-made templates (about 190 slides): corporate, glass, poster, fresh, report,
  editorial, organic, geo, finance, glow, serif, ember. Each style sets its palette, fonts, title pattern, recurring
  motifs, background rhythm, photo treatment, cards, numbers, icon set and choreography.
- 16 slide roles: cover, agenda, section, statement, points, cards, process, timeline, comparison, stats, bignumber,
  quote, imagetext, chart, table, closing.
  - Variants rotate, so a deck never repeats the same layout twice in a row.
  - 9 deck plans: pitch, school, report, proposal, training, company, marketing, thesis, event.
- Writing rules:
  - No "AI phrases" (EN + FR).
  - No invented figures or quotes.
  - Speaker notes.
  - One noun per icon, concrete photo words.
- Icons come from each style's own rich open-licence set (Solar bold, Hugeicons, Phosphor, Streamline Freehand,
  MingCute, Carbon...), never one thin generic set. Colour illustrations (Fluent colour, Streamline Plump, IconPark)
  appear on every other card slide.
- Photos come from several sources:
  - Openverse (Flickr, Wikimedia, museums...) and Wikimedia Commons, without a key.
  - Pexels, Unsplash and Pixabay, with a free key.
  - They are matched on title and tags plus the shape of the slot, never the same photo twice, and are downloaded
    into the design with their credit.
- Layout checks:
  - Text is measured with the real fonts and shrinks before it overflows.
  - The content block is centred in the free space.
  - Overlap, overflow and font-size checks give a report in `doc.ai.issues`.
- Motion follows the decor, then the photo, the title, then cards, icons and text in a stagger of 0.14 s. Each deck
  uses one transition, the style's own.
