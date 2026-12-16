# Knowledge base: changes

The knowledge base sits between Deckly and the AI. Its rules come from human-made templates, and it lives in
`app/js/kb/knowledge.mjs` (rules) and `app/js/kb/compose.js` (layout). The AI only writes the content.
Every decision about positions, sizes, colours, fonts, icons, photos, animations and transitions is taken here.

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
