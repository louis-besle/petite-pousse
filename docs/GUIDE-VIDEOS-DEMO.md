# Guide — enregistrer les vidéos de démonstration en MP4

Ce guide explique comment enregistrer une vidéo de démonstration de Petite pousse avec Playwright, par exemple pour montrer le masquage des objectifs ou l’import Excel.

## Prérequis

- Node.js 24 et les dépendances installées (`npm install`).
- Le navigateur Chromium de Playwright (`npx playwright install chromium`).
- Un terminal ouvert à la racine du projet.

## 1. Lancer l’application

Dans un premier terminal, à la racine du projet :

```bash
npm run dev -- --port 4173
```

L’application est disponible sur `http://localhost:4173`. Garde ce terminal ouvert pendant l’enregistrement.

## 2. Enregistrer la vidéo du masquage

Crée un fichier `record-masquage-video.ts` à la racine du projet et colle le script ci-dessous. Il crée un contexte navigateur neuf (donc une base locale vide), ajoute Lina, sème une réussite, puis déroule le parcours de masquage/démasquage avec des légendes et un effet visuel au clic.

```ts
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from '@playwright/test'
import {
  addStudent,
  gotoRoute,
  openDossier,
  readDb,
  seedDraft,
  seedValidation,
} from './e2e/helpers'

const baseURL = 'http://localhost:4173'
const videoDir = mkdtempSync(path.join(os.tmpdir(), 'petite-pousse-video-'))
const outputPath = path.join(
  os.homedir(),
  'Desktop',
  'demo-masquage-objectifs.webm',
)

const browser = await chromium.launch()
const context = await browser.newContext({
  baseURL,
  viewport: { width: 390, height: 844 },
  locale: 'fr-FR',
  recordVideo: { dir: videoDir, size: { width: 390, height: 844 } },
})

// Effet visuel au clic pour rendre la vidéo plus lisible.
await context.addInitScript(() => {
  window.addEventListener('pointerdown', (event) => {
    const dot = document.createElement('div')
    dot.style.cssText = `position:fixed;left:${event.clientX - 14}px;top:${event.clientY - 14}px;width:28px;height:28px;border-radius:50%;background:rgba(220,38,38,.65);border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);z-index:2147483647;pointer-events:none;transition:opacity .45s ease-out,transform .45s ease-out;`
    document.body.appendChild(dot)
    requestAnimationFrame(() => {
      dot.style.transform = 'scale(1.8)'
      dot.style.opacity = '0'
    })
    window.setTimeout(() => dot.remove(), 650)
  })
})

const page = await context.newPage()
const video = page.video()
const pause = (ms = 1200) => page.waitForTimeout(ms)

const caption = async (text: string) => {
  await page.evaluate((message) => {
    let element = document.getElementById('demo-caption')
    if (!element) {
      element = document.createElement('div')
      element.id = 'demo-caption'
      element.style.cssText =
        'position:fixed;left:12px;right:12px;bottom:86px;z-index:2147483646;background:#1F3D2B;color:#fff;padding:10px 14px;border-radius:12px;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none;text-align:center;'
      document.body.appendChild(element)
    }
    element.textContent = message
  }, text)
  await pause(900)
}

await addStudent(page, 'Lina', 'MS')
const students = await readDb(page, 'students')
const studentId = String(students[0]?.id)
await seedValidation(page, {
  studentId,
  objectiveId: 'lang-geste-07',
  date: '2026-10-12',
})

await gotoRoute(page, '/programme')
await page.getByRole('heading', { level: 1, name: 'Programme' }).waitFor()
await caption('1. Dans Programme, rechercher « Tracer des lettres capitales »')
await page
  .getByLabel('Rechercher un objectif', { exact: true })
  .fill('Tracer des lettres capitales')
await pause(1200)

const row = page.getByRole('button', {
  name: /^Ouvrir l.objectif : Tracer des lettres capitales/,
})
await caption('2. Ouvrir la fiche de l’objectif')
await row.click()
await pause(1500)
const sheet = page.getByRole('dialog', { name: /Tracer des lettres capitales/ })
await sheet.waitFor()
await caption('3. Cliquer sur « Masquer l’objectif »')
await pause(1200)
await sheet.getByRole('button', { name: 'Masquer l’objectif', exact: true }).click()
await page.getByText('Objectif masqué.').waitFor()
await pause(1800)

await caption('4. L’objectif disparaît de Programme par défaut')
await pause(1600)

await seedDraft(page, studentId)
await gotoRoute(page, '/capture/objective')
await page.getByRole('heading', { level: 1, name: /Choisir l.objectif/ }).waitFor()
await caption('5. Dans Capture, il n’est plus proposé')
await page
  .getByLabel('Rechercher un objectif', { exact: true })
  .fill('Tracer des lettres capitales')
await pause(1800)

await gotoRoute(page, '/programme')
await page.getByRole('heading', { level: 1, name: 'Programme' }).waitFor()
await caption('6. « Afficher les masqués (1) » les fait réapparaître')
await page
  .getByLabel('Rechercher un objectif', { exact: true })
  .fill('Tracer des lettres capitales')
await pause(1000)
await page
  .getByRole('button', { name: 'Afficher les masqués (1)', exact: true })
  .click()
await pause(1500)
await page.getByText('Masqué', { exact: true }).waitFor()
await caption('7. L’objectif porte bien le repère « Masqué »')
await pause(1500)

await row.click()
await pause(1200)
const hiddenSheet = page.getByRole('dialog', { name: /Tracer des lettres capitales/ })
await hiddenSheet.waitFor()
await caption('8. La fiche reste consultable ; la validation est désactivée')
await pause(2300)
await caption('9. Cliquer sur « Démasquer l’objectif »')
await pause(1000)
await hiddenSheet
  .getByRole('button', { name: 'Démasquer l’objectif', exact: true })
  .click()
await page.getByText('Objectif démasqué.').waitFor()
await pause(1800)

await caption('10. La réussite de Lina est toujours dans son dossier')
await openDossier(page, 'Lina')
await page.getByText('Tracer des lettres capitales.').waitFor()
await pause(2300)

await context.close()
await browser.close()
const recordedPath = await video.path()
copyFileSync(recordedPath, outputPath)
rmSync(videoDir, { recursive: true, force: true })
console.log(`Vidéo enregistrée : ${outputPath}`)
```

Puis lance :

```bash
npx tsx --tsconfig tsconfig.app.json record-masquage-video.ts
```

La vidéo intermédiaire est écrite sur le Bureau dans `demo-masquage-objectifs.webm`. Modifie `outputPath` pour changer de nom ou de dossier.

Playwright produit un WebM ; pour obtenir le fichier final au format MP4 (H.264, compatible partout), convertis-le avec `ffmpeg` :

```bash
ffmpeg -y -i "$HOME/Desktop/demo-masquage-objectifs.webm" \
  -c:v libx264 -pix_fmt yuv420p -movflags +faststart -an \
  "$HOME/Desktop/demo-masquage-objectifs.mp4"
```

Si `ffmpeg` n’est pas installé, tu peux l’installer par exemple avec `winget install Gyan.FFmpeg` ou `choco install ffmpeg`.

## 3. Créer une autre vidéo du projet

Pour un autre parcours :

1. Copie le script ci-dessus dans un nouveau fichier, par exemple `record-import-video.ts`.
2. Remplace les étapes entre `addStudent(...)` et `context.close()` par le parcours à montrer.
3. Réutilise les helpers de `e2e/helpers.ts` pour préparer les données : `addStudent`, `seedValidation`, `seedDraft`, `gotoRoute`, `openDossier`, `readDb`.
4. Reprends les sélecteurs et les libellés exacts depuis les tests E2E existants dans `e2e/` (par exemple `e2e/programme.spec.ts`).
5. Garde le viewport `390 × 844` pour un rendu mobile cohérent avec l’application.
6. Ajoute des `pause(...)` après les actions importantes pour laisser le temps de lire.
7. Termine par `await context.close()`, `await browser.close()`, puis `video.path()` pour récupérer le fichier WebM, et convertis-le en MP4 avec la commande `ffmpeg` ci-dessus.

### Exemple de parcours pour l’import Excel

Le classeur de test versionné est `e2e/fixtures/import-objectifs.xlsx` (2 objectifs valides et 2 lignes ignorées). Un classeur d’essai plus complet peut aussi être préparé avec le modèle `public/modele-objectifs-petite-pousse.xlsx`.

Étapes à scénariser :

- Aller dans `Programme` et cliquer sur `Importer des objectifs`.
- Montrer le lien `Télécharger le modèle Excel`.
- Choisir un fichier `.xlsx` dans le champ `Fichier Excel à importer`.
- Montrer l’aperçu : le nombre d’objectifs prêts à être ajoutés et la liste des lignes ignorées.
- Cliquer sur le bouton `Importer N objectif(s)`, montrer le résultat, puis `Terminer`.
- Rechercher un objectif importé pour montrer qu’il est bien ajouté.

## 4. Conseils et nettoyage

- Chaque exécution crée un contexte Playwright neuf : la base IndexedDB de démonstration est vide au départ, sans toucher aux données du navigateur habituel.
- Playwright enregistre un WebM intermédiaire ; la vidéo finale est convertie en MP4 (H.264, `yuv420p`) avec `ffmpeg`.
- Exemple de conversion :

  ```bash
  ffmpeg -y -i "$HOME/Desktop/demo-masquage-objectifs.webm" \
    -c:v libx264 -pix_fmt yuv420p -movflags +faststart -an \
    "$HOME/Desktop/demo-masquage-objectifs.mp4"
  ```

- Supprime le WebM intermédiaire et le fichier `record-*.ts` après l’enregistrement pour ne pas les laisser dans le dépôt.
- Arrête le serveur de développement avec `Ctrl+C` dans le premier terminal.
