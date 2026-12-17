# Deckly en ligne : rapide, très grand catalogue d'éléments, presque gratuit

## Le principe : « local d'abord »
Deckly en ligne reste un site **statique**, servi par un CDN, sans serveur pour l'éditeur.
- Les créations sont enregistrées dans le navigateur (IndexedDB), comme aujourd'hui.
- Le seul code serveur est `/api/ai`, une fonction de quelques lignes.
- Résultat : héberger 10 ou 100 000 utilisateurs coûte presque pareil, car le CDN fait tout le travail.

## Hébergement conseillé (gratuit)

| Rôle | Service | Pourquoi |
|---|---|---|
| Site (`app/`) | **Cloudflare Pages** | bande passante illimitée en gratuit, usage commercial autorisé, 2 268 fichiers (limite 20 000), aucun fichier au-delà de 25 Mo |
| `/api/ai` | **Pages Functions** (`functions/api/ai.js`, déjà prêt) | même code que Vercel ; l'appel à l'IA attend surtout le réseau, ce qui consomme peu de CPU |
| Gros catalogues (photos, packs) | **Cloudflare R2** (plus tard) | sortie de données gratuite ; à prévoir quand le catalogue dépassera quelques centaines de Mo |
| Comptes et synchronisation (plus tard) | **Supabase** gratuit, ou Cloudflare D1 + R2 | uniquement si on veut retrouver ses créations sur un autre appareil ou les partager |

Vercel fonctionne aussi : `vercel.json` est prêt. Mais l'offre gratuite Hobby est réservée à un usage **non commercial**.
Pour un Deckly payant, choisir Cloudflare ou l'offre Pro de Vercel.
Les limites ci-dessus sont celles connues à ce jour ; vérifie-les au moment de choisir.

Le seul vrai coût, c'est l'IA. Trois façons de le maîtriser, toutes déjà en place :
1. chacun utilise sa propre clé ;
2. ta clé sur le serveur, avec code d'accès et limite par heure ;
3. un modèle peu cher par défaut (Gemini Flash).

## Rester rapide avec des centaines de milliers d'éléments

Déjà fait :
- les packs d'icônes (environ 85 000) ne se chargent qu'à l'ouverture ;
- l'index de recherche n'est chargé qu'à la première recherche ;
- les photos sont chargées en différé, et les grilles sont paresseuses.

À faire, par ordre d'impact :
1. **Cache long et fichiers versionnés.**
   - `_headers` et `vercel.json` posent déjà 30 jours de cache sur `assets/`.
   - Étape suivante : un nom de fichier avec empreinte (`pack.3f2a.json`), puis `immutable` sur un an.
   - Après la première visite, rien n'est retéléchargé.
2. **Service Worker.**
   - L'interface et les packs déjà vus fonctionnent hors ligne et s'ouvrent instantanément.
   - L'application devient installable (PWA), comme Canva.
3. **Recherche dans un Web Worker, avec index inversé précalculé.**
   - Index découpé par première lettre, chargé à la demande.
   - La saisie ne bloque jamais l'interface, même avec 1 million de noms.
4. **Packs découpés en morceaux** (par catégorie ou par 500 icônes), au lieu d'un fichier de 1 à 7 Mo par pack.
5. **Photos stockées en Blob plutôt qu'en data-URL** dans IndexedDB.
   - Environ 33 % plus léger, plus rapide à ouvrir et à enregistrer.
   - Les grandes présentations restent fluides.
6. **Miniatures des diapos mises en cache** : une image WebP par diapo, indexée par empreinte du contenu, au lieu de redessiner le DOM.
7. **Rendu de l'éditeur** :
   - ne redessiner que les éléments modifiés (diff par `id`) ;
   - `contain: layout paint` sur chaque diapo ;
   - `content-visibility: auto` sur la pellicule des diapos.
8. **Photos en plusieurs tailles** (AVIF/WebP et `srcset`), avec des vignettes de 320 px dans les grilles.

Avec les points 1 à 5, le catalogue peut grandir d'un facteur 10 sans ralentir l'ouverture.
Chaque utilisateur ne télécharge que ce qu'il regarde.
