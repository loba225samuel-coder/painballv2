# PAINTBALL 2D — Splat Arena

Arène de paintball vue de dessus, 100 % canvas + React. Un build, un seul fichier HTML autonome, prêt pour Netlify.

**Technique :** React 19 · Vite 7 · Tailwind 4 (`@theme`) · TypeScript strict · Canvas 2D (court pré-bavé, éclats de peinture en sprites mis en cache) · WebAudio synthétisé (zéro asset son) · `vite-plugin-singlefile`.

---

## Mettre en ligne

Deux chemins, selon que tu veux un site qui suit Git ou juste une URL tout de suite.

### ⏱ Le plus rapide — zip + API Netlify (2 min, sans Git)

```bash
npm run build
```

Rends-toi sur **<https://app.netlify.com/drop>** et glisse le dossier **`dist/`** dans la zone prévue.
L'URL `https://<hasard>.netlify.app` s'affiche tout de suite ; *Site settings → Change site name* pour un nom propre.

Équivalent en ligne de commande (aucune installation, `curl` + `zip` seulement) :

```bash
NETLIFY_AUTH_TOKEN=xxx ./scripts/deploy.sh
# puis, une fois le site créé :
NETLIFY_AUTH_TOKEN=xxx NETLIFY_SITE_ID=yyy ./scripts/deploy.sh
```

Le token se crée sur *app.netlify.com → User actions → Personal access tokens*. Le script build, zipe `dist/`, pousse sur l'API et renvoie l'URL.

### Méthode 1 — import depuis Git (recommandé)

Le dépôt est **déjà initialisé et committé** ici (`git log` le confirme) : il ne manque que le remote.

```bash
# sur GitHub : « New repository », aucun fichier, ni README ni .gitignore
git remote add origin git@github.com:<ton-compte>/paintball-2d.git
git push -u origin main
```

Ensuite, sur Netlify :

1. **Add new site → Import an existing project** → choisir le dépôt.
2. Vérifier (ils sont déjà pré-remplis par le `netlify.toml`) :
   - Build command : `npm run build`
   - Publish directory : `dist`
3. **Deploy**, puis *Domain management* pour brancher un nom de domaine.

Chaque push sur la branche par défaut relance un build : la prod suit Git toute seule.

### Méthode 2 — glisser-déposer détaillé

```bash
npm install
npm run build          # génère dist/index.html, autonome (JS + CSS inlinés)
```

L'alternative au bouton : `./scripts/deploy.sh` (voir plus haut).

### Méthode 3 — CLI

```bash
npm i -g netlify-cli
netlify login
netlify link                    # ou : netlify init
netlify deploy                  # préversion, dans .netlify/ (ignoré par Git)
netlify deploy --prod
netlify dev                     # dév local avec la config du netlify.toml
```

---

## Publier à chaque push (optionnel, mais confortable)

Le dépôt embarque `.github/workflows/netlify.yml` : build + types + déploiement automatiques.

1. Pousse le projet sur GitHub (voir Méthode 1).
2. Crée le site sur Netlify une première fois (glisser-déposer suffit), puis note :
   - **Site ID** → *Site configuration → Identification*
   - **Access token** → *User applications → Personal access tokens*
3. Sur GitHub : *Settings → Secrets and variables → Actions* → ajoute `NETLIFY_AUTH_TOKEN` et `NETLIFY_SITE_ID`.
4. `git push` → le site se met à jour, et chaque PR reçoit un aperçu jetable en commentaire.

Le workflow dépose aussi `dist/` en **artefact** (onglet Actions) : utile pour archiver ou redéployer à la main.

## Autres hébergeurs statiques

Le build ne produit qu'un `index.html` autonome : n'importe quel hébergeur statique convient.

| Hôte | Ce qu'il faut faire | Remarque |
| --- | --- | --- |
| **Cloudflare Pages** | Framework « Vite », build `npm run build`, dossier `dist` | Équivalent le plus proche de Netlify |
| **Vercel** | Détection Vite automatique | Rien à régler |
| **GitHub Pages** | Publier `dist/` sur la branche `gh-pages` | Sous-domaine `/<repo>/` : le manifeste et l'icône (`/manifest.webmanifest`, `/icons/…`) sont pointés en racine, donc l'installation « écran d'accueil » fonctionne moins bien — le jeu, lui, tourne |
| **N'importe quel serveur / S3 / OVH** | Copier le contenu de `dist/` à la racine | Aucun serveur applicatif nécessaire |

---

## Notes de déploiement

- **Cache** : `index.html` en `max-age=0, must-revalidate` (un déploiement est visible immédiatement) ; tout ce qui passerait par `/assets/*` est `immutable` un an.
- **En-têtes** : `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (le jeu ne demande ni géoloc, ni caméra, ni micro), `Cross-Origin-Opener-Policy`.
- **Mobile** : `viewport-fit=cover` + `env(safe-area-inset-*)` — le HUD et le pad DASH évitent l'encoche et la barre d'accueil, et les limites du terrain s'ajustent en conséquence. Favicon et icône tactile en SVG inline (aucun fichier externe, donc aucun 404 possible). « Ajouter à l'écran d'accueil » lance le jeu en plein écran.
- **Polices** : Bungee + Barlow servies par Google Fonts (`preconnect` inclus pour le LCP). Pour un site 100 % auto-hébergé : `npm i @fontsource/bungee @fontsource/barlow`, remplacer le `<link>` par des `@import` en tête de `src/index.css`, puis `npm run build`.
- **Scores** : classement stocké dans le `localStorage` du navigateur (top 8 local, clé `pb2d.scores.v1`). Aucun back-end, aucun compte : chaque appareil garde son tableau. Pour un classement mondial, une fonction Netlify + un stockage (Blobs ou Tables) suffit — le moteur expose déjà un `RunResult` complet (score, vague, éclats, tirs, précision, série, couverture, temps) à l'écran de game-over.

## Version mobile

Le jeu détecte `(pointer: coarse)` et bascule en **schéma pouces** : deux pads flottants + un cluster de boutons sous le pouce droit.

| Zone | Action |
| --- | --- |
| Moitié gauche (glisser) | Se déplacer — le pad apparaît sous le doigt |
| Moitié droite (glisser) | Viser **et** tirer automatiquement en poussant à fond |
| Bouton **FEU** (maintenir) | Tir avec auto-visée sur la cible la plus proche ; l'anneau montre le chargeur |
| Bouton **DASH** | Dash + i-frames, anneau de recharge |
| Bouton **CHARGE** | Rechargement manuel (auto à 0 bille) |

Adaptations mobiles :

- **Plein écran** demandé au premier `JOUER` (là où l'API existe), puis bouton dans le HUD et la pause. Sinon, « Ajouter à l'écran d'accueil » + `manifest.webmanifest` : lancement en `fullscreen`, `orientation: landscape`.
- **`viewport-fit=cover` + `env(safe-area-inset-*)`** : HUD, pads et bouton DASH évitent l'encoche ; les limites du terrain s'ajustent (max 20 px CSS par bord).
- **Paysage conseillé** : un encart tourné apparaît en portrait au premier lancement (dismissible, mémorisé). En portrait le moteur zoome aussi (court ≈ 520×1125 au lieu de 640×1385) pour garder le combat dense, et le nombre d'ennemis simultanis est plafonné à 9.
- **Haptique** : `navigator.vibrate` sur dash (14 ms), éclat encaissé, élimination et mort du boss. Bouton de coupure dans le HUD et la pause (`V` au clavier).
- **Assistance de visée** au stick droit (aimant à ±0,3 rad) et pied mort de 7 px : un pouce n'est pas une souris.
- **Budget FX** : particules plafonnées à 430 (760 sur desktop), pas de scanlines, DPR bridé sur grands écrans — 60 fps visé sur téléphone milieu de gamme.
- **Rotation = pause** automatique, pour ne pas mourir pendant le reflow.
- **Wake lock** : l'écran ne s'éteint pas pendant une partie (re-demandé au retour d'onglet).

## Jouer

| Clavier | Action | Tactile |
| --- | --- | --- |
| `W A S D` / flèches | Se déplacer | Glisser sur la moitié gauche |
| Souris | Viser | Glisser sur la moitié droite (tir auto en poussant) |
| `Clic G` / `Espace` | Arroser le terrain | — (automatique) |
| `Maj` | Dash + i-frames | Pad DASH |
| `R` | Recharger | — (auto à 0 bille) |
| `P` / `Échap` | Pause | Bouton pause en haut à droite |
| `M` / `V` / `F` | Son / vibration / plein écran | Boutons son, vibration, plein écran |

Le principe : éclabousser les vagues, enchaîner les splats pour le multiplicateur (jusqu'à x6) et **peindre le court** — chaque tir raté tache le sol, et la couverture de peinture est versée en bonus à la fin de la vague. Boss tous les 5 niveaux.

## Scripts

```bash
npm run dev       # Vite + HMR
npm run build     # → dist/ (index.html autonome ~321 Ko, ~97 Ko gzip + manifeste/icône)
npm run preview   # sert le build localement
npx tsc --noEmit  # typage strict
```

## Structure

```
index.html                  méta plein écran, manifeste, favicon SVG inline, polices
public/                     manifest.webmanifest (fullscreen + paysage) + icône d'installation
netlify.toml                build + publish + redirect + en-têtes + [dev]
.nvmrc / .gitignore         parité Node avec Netlify, exclusions
src/App.tsx                 monte le canvas, orchestre menu / jeu / pause / game-over
src/game/engine.ts          boucle 60 fps, IA, collisions, peinture du sol, particules, tremblements
src/game/audio.ts           kit de SFX synthétisé (WebAudio)
src/components/Hud.tsx      HUD in-game (jauge de peinture, vague, combo, couverture, munitions)
src/components/Screens.tsx  démarrage, pause, game-over + signature du tableau
src/lib/scores.ts           tableau des records local
```
