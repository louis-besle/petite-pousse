# Petite pousse

Application locale de suivi des compétences pour une classe de maternelle (PS, MS et GS) : photos, objectifs du programme officiel 2026 et du programme EVAR, dossiers élèves et bilans A4 imprimables.

## État

Version applicative **1.4.1**, publiée en production : <https://carnet-de-reussites.vercel.app>

Dépôt : <https://github.com/louis-besle/petite-pousse>

PWA installable et utilisable hors ligne, couverte par **476 tests unitaires**, **90 parcours E2E** (**84 Chromium** et **6 WebKit**) et **1 test de rechargement hors ligne** — compteurs au 20 décembre 2026.

### Nouveautés de la 1.4

- **Mode sombre** : dans **Profil → Apparence**, choisissez **Comme l’appareil** (par défaut), **Clair** ou **Sombre**. Le thème suit le réglage de l’appareil en direct, s’applique dès le premier affichage et reste propre à chaque appareil, hors sauvegarde. L’aperçu A4 et les PDF restent sur papier blanc.
- **Accessibilité** : les 24 états audités sont contrôlés par axe dans les deux thèmes sur Chromium, et les 4 écrans principaux dans les deux thèmes sur WebKit.

### Nouveautés de la 1.3

- **Import d’objectifs depuis Excel** : depuis **Programme**, le bouton **Importer des objectifs** permet de télécharger le modèle `modele-objectifs-petite-pousse.xlsx` et d’importer des objectifs personnalisés depuis un fichier `.xlsx` (5 Mo et 1 000 lignes maximum). L’aperçu annonce les objectifs prêts à être ajoutés et liste les lignes ignorées avec leur numéro et leur motif ; l’import est partiel et transactionnel. Le modèle reste disponible hors ligne.
- **Masquage individuel des objectifs** : la fiche d’un objectif propose **Masquer l’objectif** ou **Démasquer l’objectif**. Un objectif masqué disparaît du programme et de la capture ; la pastille **Afficher les masqués (N)** le réaffiche avec la marque **Masqué**. Les réussites déjà enregistrées restent dans les dossiers et les bilans.
- **Sauvegarde v3** : les sauvegardes incluent les objectifs masqués (`hiddenObjectives`) ; les sauvegardes v1 et v2 restent restaurables avec une liste vide.

### Nouveautés de la 1.2

- **Objectifs personnalisés** : ajoutez vos propres objectifs depuis **Programme** (intitulé, domaine, niveaux, exemples facultatifs), validez-les comme les objectifs officiels et retrouvez-les dans les dossiers et les bilans. Ils sont inclus dans les sauvegardes.
- **Programme** : la fiche d’un objectif permet de valider plusieurs élèves d’affilée, avec compteurs mis à jour en direct.
- **Capture photo** : « Prendre la photo » propose désormais **Caméra** ou **Photothèque**.
- **Navigation** : trois onglets **Classe / Programme / Bilans**. Le profil, les réglages et la gestion des élèves sont accessibles par l’avatar de l’enseignante.
- **Bilans** : la période et l’année choisies sont conservées dans l’URL et restent sélectionnées au retour depuis l’aperçu d’un élève, y compris avec le bouton Retour du navigateur.
- **Accessibilité** : contraste de la navigation stabilisé et scans axe fiabilisés sur WebKit.

Les nouveaux travaux se fusionnent dans `dev`, la branche d’intégration ; `main` porte la dernière release publiée, la **1.4.1** (tag `v1.4.1`), et reçoit `dev` au moment de chaque publication.

### Nouveautés de la v1.1

- **Nom définitif** : l’application s’appelle désormais **Petite pousse**. L’identifiant historique `carnet-de-reussites` est conservé pour la base locale, les sauvegardes et l’URL de production, afin de ne perdre aucune donnée.
- **Bilans en lot** : un ZIP contenant un PDF par élève, pour l’année et la période sélectionnées.
- **Sauvegarde chiffrée** : protection facultative par mot de passe (AES-256-GCM, PBKDF2-SHA256). Les anciennes sauvegardes en clair restent restaurables.
- **Programme EVAR** : éducation à la vie affective et relationnelle, BO n° 6 du 6 février 2025, intégrée au programme, à la capture, aux dossiers et aux bilans.
- **WebKit** : parcours de fumée sur le moteur de Safari, en plus de Chromium.

## Fonctionnalités

- **Classe** : liste des élèves filtrable par section (PS, MS, GS), nombre de réussites par élève, accès au dossier individuel ; la gestion des élèves (ajout, modification, suppression) se fait depuis le profil.
- **Capture** : choix de l’élève, de l’objectif puis d’une photo facultative prise avec l’appareil. Une réussite peut être enregistrée sans photo.
- **Programme** : référentiel officiel 2026 (six domaines) et programme EVAR, soit **407 objectifs** répartis en sept catégories, consultables par domaine, filtrables par niveau et recherchables par intitulé. Les objectifs personnalisés peuvent être ajoutés manuellement ou **importés depuis un modèle Excel** (`.xlsx` uniquement, 5 Mo et 1 000 lignes maximum) : l’import est partiel, les lignes valides sont ajoutées et les lignes ignorées sont listées avec leur numéro et leur motif. Chaque objectif peut être **masqué localement** : il disparaît du programme et de la capture, et la pastille **Afficher les masqués** permet de le retrouver ou de le démasquer ; ses réussites restent dans les dossiers et les bilans.
- **Dossiers élèves** : réussites regroupées par domaine et par année scolaire, vignettes des photos, suppression d’une réussite et ajout sans photo.
- **Bilans** : deux bilans par année scolaire, choix de la période et de l’année, aperçu A4 fidèle, export PDF individuel, partage natif sur mobile et génération d’un ZIP contenant un PDF par élève.
- **Sauvegarde** : export ZIP de toutes les années, réussites et photos, avec protection facultative par mot de passe (AES-256-GCM, PBKDF2-SHA256). La restauration remplace les données existantes après confirmation. Un panneau indique l’espace utilisé, le quota et permet de demander la persistance du stockage.
- **Réglages** : école, classe, enseignante, années scolaires et dates des deux périodes.
- **Apparence** : mode clair, sombre ou **Comme l’appareil** (choix par défaut), réglable dans **Profil → Apparence**. Le thème s’applique immédiatement, reste propre à l’appareil et n’est pas inclus dans les sauvegardes ; l’aperçu A4 et les PDF restent toujours blancs.
- **PWA** : installation sur iPhone, iPad, Android et ordinateur, fonctionnement hors ligne et routage par hash sans réécriture serveur.

## Données et confidentialité

Tout reste sur l’appareil : élèves, photos et réussites sont stockés dans IndexedDB. Aucun compte, aucun serveur applicatif, aucune donnée envoyée. La sauvegarde et la restauration se font depuis le profil, dans un fichier local.

Une sauvegarde peut être protégée par un mot de passe. **Sans ce mot de passe, elle est définitivement illisible** : il n’existe aucun moyen de le récupérer. Une sauvegarde non chiffrée contient les données personnelles et les photos des enfants ; elle doit être conservée dans un endroit protégé.

## Commandes

Les commandes supposent **Node.js 24**, la version utilisée par la CI.

```bash
npm install                  # installer les dépendances
npm run dev                  # serveur de développement
npm run build                # build de production dans dist/
npm run preview              # servir le build local
npm run test:run             # tests unitaires (Vitest)
npm run test:e2e             # parcours E2E Chromium + WebKit
npm run test:e2e:webkit      # parcours WebKit seuls (Safari iPhone/iPad)
npm run test:e2e:offline     # rechargement hors ligne (build de production dédié)
npm run lint                 # ESLint
npm run typecheck            # TypeScript
npm run referential:check    # contrôle du référentiel embarqué
npm run referential:build    # régénère le référentiel depuis le CSV officiel
```

Le déploiement est un build statique Vite, configuré par `vercel.ts` (framework `vite`, sortie `dist/`). Le routage par hash ne nécessite aucune réécriture serveur.

Le projet Vercel est relié au dépôt GitHub : chaque push sur `main` déploie automatiquement la production, et les autres branches créent des déploiements de prévisualisation. Si nécessaire, un déploiement manuel reste possible avec `npx vercel@latest deploy --prod --project carnet-de-reussites`.

Les branches longues sont `dev` (intégration : tout ce qui n’est pas une release s’y fusionne) et `main` (état publié, mis à jour uniquement lors d’une release). Les nouvelles branches courtes partent de `dev` et leurs PR y sont fusionnées ; voir [`CONTRIBUTING.md`](CONTRIBUTING.md) et [`docs/operations/RELEASE.md`](docs/operations/RELEASE.md).

## Documentation

- [`docs/README.md`](docs/README.md) : index de la documentation et état de chaque document.
- [`docs/GUIDE-UTILISATION.md`](docs/GUIDE-UTILISATION.md) : mode d’emploi enseignante et familles.
- [`docs/legal/`](docs/legal/) : modèles d’information RGPD et de déclaration d’accessibilité (brouillons à compléter et à valider).
- [`docs/accessibility/`](docs/accessibility/) : audit WCAG/RGAA, matrice des critères et protocole lecteurs d’écran.
- [`docs/operations/RELEASE.md`](docs/operations/RELEASE.md) : runbook de release.
- [`CHANGELOG.md`](CHANGELOG.md) : journal des versions.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) : installation, tests et règles de contribution.

## Accessibilité

L’application est auditée selon WCAG 2.1/2.2 AA et le RGAA 4.1.2. Le rapport complet et la matrice des 106 critères sont dans `docs/accessibility/`.

Verdict actuel : **partiellement conforme** (audit du 7 novembre 2026). Les écrans et feuilles ne présentent aucune violation axe A/AA, et les parcours principaux sont couverts sur Chromium et WebKit.

Deux réserves subsistent :

- **RGAA 7.1** : la matrice VoiceOver/TalkBack n’a pas encore été exécutée sur appareils réels. Le protocole est prêt dans `docs/accessibility/PROTOCOLE-LECTEURS-ECRAN.md`.
- **RGAA 13.3** : le PDF n’est pas balisé. L’aperçu HTML A4 est la version accessible de référence.

L’audit a été révisé le **20 décembre 2026** après l’ajout de l’import d’objectifs Excel, du masquage des objectifs et du mode sombre (précédente révision le 16 novembre 2026 pour le référentiel `2026.2.0` et la navigation actuelle). Les 24 états sont désormais scannés par axe dans les deux thèmes sur Chromium (48 scans) et les 4 écrans principaux dans les deux thèmes sur WebKit (8 scans), sans violation A/AA ; les 6 tests WebKit passent.

## Limites connues

- **PDF non balisé** : le PDF ne respecte pas PDF/UA (RGAA 13.3). L’aperçu HTML A4 est la version accessible de référence.
- **Lecteurs d’écran** : la matrice VoiceOver / TalkBack n’a pas encore été exécutée sur appareils physiques (RGAA 7.1).
- **Stockage local uniquement** : aucune synchronisation entre appareils ni accès multi-utilisateur. Effacer les données du navigateur ou changer d’origine (domaine) rend les données existantes invisibles ; sur iOS, désinstaller la PWA peut aussi les supprimer. Une sauvegarde ZIP est indispensable avant toute migration.
- **Quota du navigateur** : les photos sont stockées dans IndexedDB et consomment l’espace alloué au site. La persistance peut être refusée ou révoquée par le navigateur, notamment sur iOS.
- **Restauration** : une sauvegarde remplace l’ensemble des données présentes. Il n’existe ni fusion de sauvegardes ni export limité à une année.
- **Bilans en lot** : les PDF sont générés l’un après l’autre, sans annulation possible. Une classe chargée en photos peut être longue à traiter.
- **Aperçu A4 sur petit écran** : à 320 px, la feuille est réduite et le texte devient petit ; le zoom du navigateur reste nécessaire.
- **Import Excel** : seuls les fichiers `.xlsx` du modèle `modele-objectifs-petite-pousse.xlsx` (feuille **Objectifs**) sont acceptés. L’import est partiel, n’ajoute que de nouveaux objectifs (pas de mise à jour) et les lignes ignorées doivent être corrigées puis réimportées.
- **Masquage local** : masquer un objectif est un réglage local, conservé dans la sauvegarde v3 ; cela ne supprime ni l’objectif personnalisé, ni les réussites déjà enregistrées.
- **Barre d’état iOS** : la PWA conserve `apple-mobile-web-app-status-bar-style="default"`. La couleur `theme-color` suit le thème affiché, mais sur les anciens iOS la barre d’état peut rester claire en thème sombre.
- **Fonctionnalités absentes** : import CSV des élèves, statistiques de classe et PDF combiné du lot.
- **Identifiant historique** : `carnet-de-reussites` reste utilisé pour la base IndexedDB, les sauvegardes et l’URL de production afin de préserver les données déjà saisies.

## Licence

Distribué sous licence [MIT](./LICENSE). Copyright © 2026 Louis BESLE.

## Contenu

- `docs/README.md` : index de la documentation et état des documents.
- `docs/GUIDE-UTILISATION.md` : mode d’emploi enseignante et familles.
- `docs/accessibility/` : audit WCAG/RGAA, matrice des critères et protocole lecteurs d’écran.
- `docs/legal/` : modèles d’information RGPD et de déclaration d’accessibilité.
- `docs/operations/` : runbook de release.
- `docs/superpowers/specs/` : document de conception.
- `docs/superpowers/plans/` : plans d’implémentation.
- `scripts/referential/source/` : transcription officielle du référentiel et notes de vérification.
- `maquettes/` : prototype HTML cliquable, captures d’écran et exemple de bilan imprimé.
- `CHANGELOG.md` : journal des versions.
- `CONTRIBUTING.md` : guide de contribution.

## Prototype

Ouvrir `maquettes/prototype.html` dans un navigateur.

Le prototype utilise des données fictives et des photos illustrées. Ce n’est pas le code de production : il sert de référence visuelle et fonctionnelle.
