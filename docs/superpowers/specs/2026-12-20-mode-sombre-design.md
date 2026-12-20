# Mode sombre — document de conception

**Date** : 20 décembre 2026
**Statut** : proposition à valider
**Périmètre** : application Petite pousse (PWA locale, React + CSS Modules)

---

## 1. Intention

L’application est utilisée le soir et dans des salles parfois peu lumineuses ; un
affichage sombre est plus confortable pour les yeux et cohérent avec le réglage
de l’appareil. L’enseignante veut que Petite pousse suive par défaut le choix de
l’appareil (clair ou sombre), tout en pouvant forcer un thème dans **Profil**
lorsque le réglage du système ne lui convient pas sur un appareil donné.

Le mode sombre ne change ni les données, ni les parcours, ni les documents
imprimés : il s’agit uniquement de l’apparence de l’interface.

## 2. Objectifs

- Suivre automatiquement le thème clair/sombre de l’appareil par défaut, y
  compris quand le réglage système change pendant que l’application est ouverte.
- Permettre de choisir dans **Profil → Apparence** entre **Comme l’appareil**,
  **Clair** et **Sombre** ; le choix s’applique immédiatement et persiste au
  rechargement sur cet appareil.
- Mémoriser le choix localement, sur l’appareil, sans le mêler aux données
  sauvegardées ni aux sauvegardes ZIP.
- Appliquer le thème avant le premier affichage de page, sans éclair clair.
- Fournir une palette sombre chaude cohérente avec l’identité papier/encre de
  Petite pousse, avec des contrastes WCAG AA vérifiés sur tous les écrans.
- Laisser l’aperçu A4 et les PDF sur papier blanc, quel que soit le thème de
  l’interface.
- Faire suivre la couleur de barre du navigateur/PWA (`theme-color`) au thème
  affiché.

## 3. Non-objectifs

- Thème personnalisable (couleurs au choix, thèmes multiples, contraste élevé
  dédié ou variante OLED noire).
- Synchronisation du choix de thème entre appareils ou inclusion dans la
  sauvegarde ZIP.
- Bascules automatiques par heure, par position ou par état de batterie.
- Version sombre des bilans A4, des PDF ou des photos.
- Modification des icônes PWA, de l’écran de démarrage, des polices, de la mise
  en page ou des libellés métier.
- Refonte de la palette claire actuelle.

## 4. Anti-objectifs

- Un éclair de thème clair au chargement quand le thème sombre est attendu.
- Un aperçu A4 ou un PDF assombri ou teinté.
- Une violation de contraste axe en thème clair ou en thème sombre.
- Un choix manuel ignoré au rechargement ou écrasé par un changement du système.
- Un choix de thème qui fuiterait dans les données, les sauvegardes ou les
  réglages Dexie.
- Des ombres, bordures ou fonds codés en dur qui resteraient clairs ou
  illisibles en mode sombre.
- Des contrôles natifs (champs, sélecteurs, barres de défilement) restés clairs
  sur fond sombre.

## 5. Contraintes

- PWA locale et hors ligne : React 19, Vite, CSS Modules, aucune ressource
  réseau supplémentaire.
- Palette actuelle centralisée dans `src/styles/tokens.css` ; la plupart des CSS
  Modules consomment ces variables, mais des `rgba(...)` et quelques couleurs
  sont codés en dur (ombres, voile des feuilles, bordures, dégradés).
- `localStorage` est déjà utilisé pour des préférences locales d’appareil
  (`privacy-ack` dans `SettingsScreen.tsx`) ; la base IndexedDB/Dexie et les
  sauvegardes ne sont pas concernées.
- Accessibilité WCAG 2.1/2.2 AA et RGAA 4.1.2 : contrastes texte ≥ 4,5:1,
  éléments d’interface ≥ 3:1, cibles tactiles de 44 px, focus visible, libellés
  explicites, pas d’information portée par la seule couleur.
- Tests Vitest (jsdom), Playwright Chromium + WebKit + rechargement hors ligne,
  scans axe ; CI verte avant fusion.
- Interface et libellés en français (apostrophes typographiques) ; code et
  commentaires techniques en anglais si le fichier existant suit cette règle.
- Respect de `prefers-reduced-motion` : le changement de thème est instantané,
  sans transition animée ajoutée.
- `index.html` est servi statiquement sans CSP : un petit script inline dans le
  `<head>` est possible.

## 6. Approches

| Approche | Ce qu’elle donne | Ce qu’elle coûte |
|---|---|---|
| **A. Variables CSS redéfinies sous `html[data-theme="dark"]` (retenue)** | `tokens.css` reste la source unique ; les CSS Modules ne changent presque pas ; le choix manuel et le système coexistent ; `data-theme="light"` peut ré-établir localement la palette claire pour la feuille A4 | Reprendre les couleurs codées en dur dans une dizaine de CSS Modules ; définir et vérifier une palette sombre complète |
| B. `light-dark()` et `color-scheme` uniquement | Moins de variables, fonction native | Réécriture de chaque déclaration de couleur dans tous les modules ; support navigateur plus récent, risqué pour la PWA sur d’anciens iPad |
| C. Media queries `prefers-color-scheme` dupliquées par composant | Aucun changement de stockage pour le mode système | Ne permet pas le choix manuel sans attribut supplémentaire ; double le CSS et les risques de divergence |

L’approche A a été validée avec l’utilisateur.

## 7. Décisions

Décisions prises avec l’utilisateur :

| Sujet | Décision |
|---|---|
| Défaut | Suivre le choix de l’appareil (clair ou sombre). |
| Réglage manuel | Choix dans **Profil**, entre trois options : **Comme l’appareil**, **Clair**, **Sombre**. |
| Portée | Le choix est propre à l’appareil et n’est pas inclus dans les sauvegardes. |
| Bilans | L’aperçu A4 et les PDF restent toujours sur papier blanc. |

Appels du concepteur (à vérifier à la lecture) :

| Sujet | Appel |
|---|---|
| Emplacement dans Profil | Carte **Apparence** placée juste après **Les élèves**, avant le formulaire **École et classe**. |
| Libellés | Titre **Apparence**, phrase « Choisis comment l’application s’affiche sur cet appareil. », options **Comme l’appareil**, **Clair**, **Sombre**. |
| Contrôle | Groupe de trois boutons radio natifs dans un `fieldset` avec `legend` **Apparence** ; application immédiate, sans bouton Enregistrer ni toast de succès. |
| Stockage | Clé `localStorage` `theme-preference`, valeurs `'system' | 'light' | 'dark'` ; absence ou valeur invalide = `'system'`. Aucune écriture Dexie, aucune nouvelle version de sauvegarde. |
| Échec d’écriture locale | Le thème choisi s’applique quand même pour la session en cours ; toast d’avertissement « Le thème n’a pas pu être enregistré sur cet appareil. » ; au rechargement, l’application revient au choix précédent ou au mode système. |
| Application au document | Attribut `data-theme="light"` ou `data-theme="dark"` sur `<html>`, toujours résolu (jamais `system`), posé par un script inline dans `index.html` avant le premier rendu puis maintenu par l’application. |
| Portée CSS | Palette claire dans `:root, [data-theme="light"]`, palette sombre dans `:root[data-theme="dark"]` ; `color-scheme` inclus dans chaque bloc. |
| Feuille A4 | L’article `.sheet` de `BilanSheet` reçoit `data-theme="light"` : il retrouve localement toute la palette claire et `color-scheme: light`, sans toucher aux styles de la feuille. |
| `theme-color` | Un seul `<meta name="theme-color">` ; sa couleur est mise à jour par l’application à partir de la valeur calculée de `--paper` du thème résolu. Le manifest PWA garde ses couleurs claires d’identité (écran de démarrage et installation). |
| Manifest PWA | Inchangé (`theme_color` et `background_color` restent `#FBF6EC`). |
| Synchronisation du système | `matchMedia('(prefers-color-scheme: dark)')` écouté en direct : le thème résolu change sans rechargement quand le choix est **Comme l’appareil** ; les choix **Clair** / **Sombre** ignorent les changements système. |
| Autres onglets | L’événement `storage` sur la clé `theme-preference` met à jour les autres onglets ouverts. |
| Transition | Aucune animation ajoutée au changement de thème. |
| Contraste | La palette sombre suit les mêmes rôles sémantiques que la palette claire ; chaque paire texte/fond et chaque bordure interactive utilisée est vérifiée par un test de contraste et par les scans axe dans les deux thèmes. |
| `--faint` | Rôle d’icône/décor non textuel (jamais utilisé pour du texte) : seuil 3:1 sur les fonds, comme les autres éléments d’interface. Il n’y a donc pas lieu de modifier la palette claire, qui reste hors périmètre. |
| Couverture axe en thème sombre | Chromium : les 24 états déjà audités (14 écrans + 10 feuilles), en complément des scans clairs existants. WebKit : les 4 écrans déjà scannés par `e2e/webkit.spec.ts` (Classe, Programme, Dossier, Bilans), pour ne pas doubler la durée du contrôle WebKit. |
| RGPD | Mise à jour factuelle de la liste du stockage local dans le brouillon `docs/legal/INFORMATION-RGPD-FAMILLES.md` pour mentionner la préférence d’affichage (`theme-preference`), sans engager sa validation légale. La notice intégrée ne détaille pas les clés locales et n’est pas modifiée. |
| Barre d’état iOS | Décision utilisateur : conserver `apple-mobile-web-app-status-bar-style="default"` et s’appuyer sur `theme-color` mis à jour dynamiquement. Toujours lisible ; sur les iOS anciens, la barre peut rester claire en thème sombre (limite connue documentée, pas de changement de meta). |

## 8. Modèle de thème et stockage

Nouveau module `src/lib/theme.ts` (logique testable sans DOM autant que
possible) :

```ts
export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'theme-preference'

/** Valeur stockée → préférence ; une valeur absente ou inconnue vaut 'system'. */
export function parseThemePreference(value: string | null): ThemePreference

/** 'system' suit `systemDark`, sinon force le thème demandé. */
export function resolveTheme(
  preference: ThemePreference,
  systemDark: boolean,
): ResolvedTheme

/** Lecture tolérante : stockage indisponible ou valeur invalide → 'system'. */
export function readThemePreference(): ThemePreference

/** Écrit la préférence ; renvoie false si le stockage local est indisponible. */
export function writeThemePreference(preference: ThemePreference): boolean
```

Un état réactif partagé (petit store externe + `useSyncExternalStore`, ou
équivalent) expose la préférence, le thème résolu et une action
`setThemePreference` :

- il lit la préférence depuis `localStorage` au démarrage ;
- il écoute les changements de `matchMedia('(prefers-color-scheme: dark)')` ;
- il écoute l’événement `storage` (clé `theme-preference`) pour les autres
  onglets ;
- à chaque changement de thème résolu, il pose `data-theme` sur
  `document.documentElement` et met à jour la couleur du `meta[name="theme-color"]`
  avec la valeur calculée de `--paper` (propriété personnalisée lue sur
  `document.documentElement`) ;
- `setThemePreference` met à jour l’état et l’affichage immédiatement, puis
  tente `writeThemePreference` ; en cas d’échec, le thème reste appliqué pour la
  session et Profile affiche le toast d’avertissement défini ci-dessus.

Un composant sans rendu (`ThemeController` ou équivalent) monté dans `App`
sous `ToastProvider` active cet état sur toutes les routes, y compris quand
Profil n’est pas affiché.

### 8.1 Script de démarrage sans éclair

Dans `index.html`, dans le `<head>`, avant les scripts de l’application, un
script inline minimal lit `localStorage['theme-preference']` :

1. si la valeur est `'light'` ou `'dark'`, elle est retenue ;
2. sinon (valeur absente, invalide, stockage inaccessible), le script lit
   `matchMedia('(prefers-color-scheme: dark)').matches` et choisit `'light'` ou
   `'dark'` ;
3. il pose `document.documentElement.dataset.theme` avec le thème résolu.

Le script est entouré d’un `try/catch` qui retombe sur le choix système, ne
contient aucune autre logique et n’écrit jamais dans le stockage. La logique de
résolution doit rester identique à `resolveTheme` ; les tests E2E de
rechargement couvrent les deux thèmes et le mode système.

### 8.2 Thème système et autres onglets

- Un changement de `prefers-color-scheme` pendant que l’application est ouverte
  met à jour `data-theme`, la couleur du `meta[name="theme-color"]` et l’aperçu
  si le choix est **Comme l’appareil**. En mode **Clair** ou **Sombre**, rien ne
  change.
- Un changement enregistré dans un autre onglet est répercuté par l’événement
  `storage` ; le groupe de radios de **Profil** reflète la nouvelle préférence
  s’il est affiché.
- Sans `matchMedia` disponible, le thème système est considéré clair.

## 9. Palettes et tokens

### 9.1 Structure de `tokens.css`

- Le bloc clair actuel devient `:root, [data-theme="light"] { color-scheme: light; ... }`.
- Un bloc `:root[data-theme="dark"] { color-scheme: dark; ... }` redéfinit
  toutes les variables de couleur nécessaires : papier, crème, carte, encre,
  texte atténué, lignes, accents (terre cuite, sauge, moutarde, ciel, rose),
  paires `-soft` / `-ink` et couleurs de domaine (`--d-*`, `--d-*-soft`,
  `--d-*-ink`).
- Les polices, rayons, ombres génériques et cibles tactiles restent des tokens
  communs ou sont adaptés par thème sans changer les noms consommés par les CSS
  Modules.
- Les tokens dédiés ajoutés pour les couleurs aujourd’hui codées en dur
  (voile de fond des feuilles, ombres de boutons/toasts, teintes translucides,
  bordure pointillée des emplacements photo, halo terre cuite) ont une valeur
  par thème. Le voile des feuilles et les ombres restent sombres dans les deux
  thèmes ; les teintes translucides suivent l’encre du thème.

### 9.2 Direction de la palette sombre

- Papier sombre chaud (brun/gris très foncé) décliné en `--paper`, `--cream`
  et `--card` avec des écarts suffisants pour distinguer fond, carte et
  surface surélevée (feuilles, barre de navigation).
- Encre claire chaude (crème) pour le texte principal ; textes atténués et
  discrets assez clairs pour rester lisibles sur les trois fonds.
- Accents et domaines : mêmes familles de teintes que le thème clair,
  légèrement désaturées ou éclaircies pour les fonds `-soft` sombres, avec des
  encres `-ink` claires conservant au moins 4,5:1 sur leur `-soft` et sur
  `--card`.
- Les rôles sémantiques existants sont conservés : `--ink` sur `--terra` pour
  le bouton principal, `--cream` sur `--ink` pour le bouton encre, la
  navigation active et les toasts, `color-mix(...)` des survols et des textes
  de section doit donner un résultat lisible dans les deux thèmes. Si une paire
  ne peut pas tenir ses contrastes avec les mêmes rôles, c’est la valeur de la
  palette sombre qui est ajustée, pas le composant.
- `--line-strong` garde au moins 3:1 sur `--card` (bordure des composants
  interactifs).
- Les photos et miniatures ne reçoivent aucun filtre ni voile.

### 9.3 Couleurs codées en dur à reprendre

Au minimum les occurrences relevées dans les CSS Modules :

- `src/ui/Sheet.module.css` : voile du fond (`rgba(47, 42, 36, 0.42)`) ;
- `src/ui/Button.module.css`, `src/ui/Toast.module.css`,
  `src/features/settings/settings.module.css`,
  `src/features/bilans/preview.module.css` et autres `box-shadow` en `rgba` ;
- `src/features/dossier/dossier.module.css` : fond translucide de la barre
  d’actions, teintes translucides, bordure pointillée `#d8c7ad`, halo terre
  cuite ;
- `src/features/programme/programme.module.css` et
  `src/features/capture/capture.module.css` : teintes translucides, pointillés
  et cadres de la zone photo ;
- `src/ui/ui.module.css` : vérifier les `color-mix` et dégradés.

Chaque remplacement utilise un token de thème ou un `color-mix` sur des tokens
de thème ; aucun `rgba` ou hexadécimal fixe ne doit rester dans les CSS Modules
en dehors des valeurs déclarées dans `tokens.css` (hors styles de la feuille A4
qui restent couverts par la portée claire).

### 9.4 Aperçu A4 et PDF

- `BilanSheet` ajoute `data-theme="light"` sur l’article `.sheet`. Toutes les
  variables consommées par la feuille (`--card`, `--line`, `--ink`, `--muted`,
  domaines, `--font-*`) sont alors les valeurs claires ; la feuille reste blanc
  papier même sur un écran en thème sombre.
- Les boutons et le reste de l’écran d’aperçu suivent le thème de
  l’application ; seule la feuille est forcée en clair.
- `src/features/bilans/pdf.ts` n’est pas modifié : le PDF garde ses couleurs
  papier et encre fixées en dur.

## 10. Interface Profil

Nouvelle carte dans `SettingsScreen`, juste après la carte **Les élèves** :

```
┌──────────────────────────────────────────┐
│ Apparence                                │
│ Choisis comment l’application s’affiche  │
│ sur cet appareil.                        │
│                                          │
│  ◉  Comme l’appareil                     │
│  ○  Clair                                │
│  ○  Sombre                               │
└──────────────────────────────────────────┘
```

- `fieldset` avec `legend` visuellement présenté comme le titre de section
  (**Apparence**), trois `<label>` associés à des `<input type="radio"
  name="theme-preference">`.
- Chaque ligne est une cible tactile d’au moins 44 px, sur toute la largeur ;
  l’état coché est visible par le bouton radio natif stylé et le libellé.
- La sélection reflète la préférence stockée (`system` par défaut) et se met à
  jour si un autre onglet ou le script de démarrage a changé la valeur.
- Choisir une option applique le thème immédiatement, met à jour
  `localStorage` et le `meta[name="theme-color"]`, sans toast de succès. En cas
  d’échec d’écriture, le thème reste appliqué pour la session et le toast
  d’avertissement est affiché.
- La carte n’apparaît pas conditionnellement au chargement de la base : elle
  est toujours disponible dans Profil, même si les réglages Dexie échouent.

## 11. Cas limites

- **Premier lancement, aucun choix stocké** : `Comme l’appareil` ; thème sombre
  si l’appareil est sombre, sinon clair.
- **Valeur stockée inconnue ou corrompue** : traitée comme `Comme l’appareil`
  par le script de démarrage et par le module de thème.
- **Stockage local inaccessible ou plein** : lecture → `Comme l’appareil` ;
  écriture → thème appliqué pour la session, toast d’avertissement, retour au
  choix précédent ou au système au rechargement.
- **Changement du thème système pendant l’ouverture** : suit en direct en mode
  **Comme l’appareil** ; aucun effet en mode **Clair** ou **Sombre**.
- **Changement dans un autre onglet** : les autres onglets ouverts se mettent à
  jour via `storage`, y compris le groupe de radios de Profil.
- **Rechargement en thème sombre** : `data-theme="dark"` est posé avant le
  premier rendu ; pas de fond clair bref.
- **Bascule vers Profil ou retour depuis l’aperçu A4 en thème sombre** : le
  reste de l’écran est sombre, la feuille A4 reste blanche avec son texte encre
  et ses couleurs de domaine claires.
- **Bouton principal, bouton encre, bouton danger, navigation active, toasts,
  puces, champs, feuilles et barre de navigation** : chaque variante reste
  lisible et identifiable dans les deux thèmes (contraste texte ≥ 4,5:1,
  bordures/icônes utiles ≥ 3:1).
- **Photos et aperçus photo** : aucune altération de couleur.
- **Impression navigateur ou PDF** : la génération PDF est inchangée ; la
  feuille A4 reste claire.
- **Mode hors ligne** : le thème ne dépend d’aucune ressource réseau ; le
  service worker met en cache le nouveau `index.html` et les nouveaux styles
  comme le reste du build.
- **iPhone/iPad installé** : la barre d’état conserve son style `default`
  (lisible dans les deux thèmes) ; sur les versions d’iOS qui ne suivent pas
  `theme-color`, elle peut rester claire en thème sombre.
- **Sauvegarde/restauration** : la préférence de thème n’apparaît ni dans
  l’export, ni dans la restauration ; le format de sauvegarde reste en v3.

## 12. Accessibilité

- Groupe de radios natif dans un `fieldset` avec `legend` : navigation aux
  flèches, annonce du nom du groupe et de l’option cochée par les lecteurs
  d’écran.
- Chaque radio a un libellé explicite ; l’état n’est pas porté par la seule
  couleur.
- La sélection est annoncée et appliquée immédiatement ; le toast d’échec
  d’écriture utilise le système de toast existant.
- Le focus visible utilise les tokens du thème (`--ink`) et reste contrasté sur
  les fonds sombres.
- `color-scheme` adapte les contrôles natifs (champs, sélecteurs, barres de
  défilement) ; les champs personnalisés gardent leurs bordures
  `--line-strong` contrastées.
- Le changement de thème est instantané, sans animation, donc compatible avec
  `prefers-reduced-motion`.
- Les scans axe doivent passer dans les deux thèmes sur les 24 états audités
  sur Chromium (écrans et feuilles) et les 4 écrans couverts sur WebKit.

## 13. Tests attendus

Unitaires (`src/lib/theme.test.ts`) :

- `parseThemePreference` : valeurs valides, absence, valeur inconnue.
- `resolveTheme` : `system` avec système clair/sombre, `light` et `dark`
  forcés quel que soit le système.
- `readThemePreference` : lecture normale, stockage inaccessible, valeur
  invalide.
- `writeThemePreference` : écriture, échec de stockage (retourne `false`).
- État réactif : changement de préférence, changement système en mode
  `system`, changement système ignoré en mode forcé, événement `storage`.

Contraste des tokens :

- Test lisant `src/styles/tokens.css` et calculant les ratios WCAG pour les
  paires utilisées dans les deux thèmes (textes sur papier/carte/crème,
  encres d’accent et de domaine sur leur `-soft` et sur `--card`, `--cream` sur
  `--ink`, `--ink` sur `--terra`, bouton danger, bordures `--line-strong` sur
  `--card`, textes de section mélangés). Seuils : 4,5:1 pour le texte,
  3:1 pour les éléments d’interface et `--faint` (icônes/décor). La palette
  claire n’est pas modifiée.

Composants (`SettingsScreen.test.tsx` ou test dédié) :

- La carte **Apparence** est présente dans Profil avec les trois options et
  **Comme l’appareil** cochée par défaut.
- Choisir **Sombre** écrit `'dark'` dans `localStorage`, pose
  `data-theme="dark"` sur `<html>` et coche l’option.
- Choisir **Clair** alors que le système est sombre force `data-theme="light"`.
- Revenir à **Comme l’appareil** suit immédiatement le thème système.
- Échec d’écriture : le thème s’applique quand même et le toast d’avertissement
  apparaît.
- Nettoyage de `localStorage` et de `data-theme` entre les tests.

Bout en bout (Playwright) :

- Avec `colorScheme: 'dark'` émulé, l’application démarre en sombre sans
  choix stocké ; avec `colorScheme: 'light'`, en clair.
- Choisir **Clair** dans Profil puis recharger conserve le thème clair ;
  choisir **Sombre** puis recharger conserve le thème sombre.
- Changer l’émulation système pendant que l’application est ouverte met à jour
  le thème en mode **Comme l’appareil** et ne le change pas après un choix
  forcé.
- En thème sombre, l’aperçu A4 garde une feuille claire (fond calculé de
  `.sheet` blanc papier et texte encre).
- Scans axe des 24 états audités (14 écrans et 10 feuilles) en thème sombre
  sur Chromium, et des 4 écrans déjà scannés sur WebKit (Classe, Programme,
  Dossier, Bilans) en thème sombre, en plus des scans clairs existants.
- Le test hors ligne vérifie que le thème choisi reste appliqué après
  rechargement hors ligne.

Documentation :

- Mettre à jour `README.md`, `CHANGELOG.md` (`[Unreleased]`),
  `docs/GUIDE-UTILISATION.md` (section Profil / Apparence),
  `docs/accessibility/AUDIT-WCAG-RGAA.md` (scans des deux thèmes),
  `docs/legal/INFORMATION-RGPD-FAMILLES.md` (mention factuelle de
  `theme-preference` dans le stockage local),
  `docs/README.md` si l’index référence ce document, et les compteurs de tests.

## 14. Ce qui reste à l’implémenteur

- Les valeurs exactes de la palette sombre, tant que les rôles sémantiques, la
  direction chaude et les seuils de contraste sont respectés.
- Le découpage exact du store réactif et du composant sans rendu, ainsi que
  l’emplacement des styles de la carte **Apparence**.
- Le style précis du groupe de radios (disposition, bouton natif ou personnalisé
  accessible) et de sa carte, dans le langage visuel existant.
- Le nom exact et la liste finale des tokens ajoutés pour remplacer les
  couleurs codées en dur.
- La décision de détailler ou non le test de contraste par paire ; la liste des
  paires minimales ci-dessus doit être couverte.
- La mise à jour des compteurs de tests et des captures/documentations
  d’accessibilité après implémentation.
