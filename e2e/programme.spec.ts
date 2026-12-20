import { expect, test } from '@playwright/test'
import {
  IMPORT_FIXTURE,
  addStudent,
  captureWithPhoto,
  countStored,
  gotoRoute,
  openDossier,
  readDb,
  seedDraft,
  seedValidation,
} from './helpers'

test.describe('programme', () => {
  test('filtrer par niveau puis rechercher un objectif met la liste à jour', async ({
    page,
  }) => {
    await addStudent(page, 'Lina', 'PS')

    await page.getByRole('link', { name: 'Programme', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Programme' })).toBeVisible()

    const levelGroup = page.getByRole('group', { name: 'Filtrer par niveau' })
    await page.getByLabel('Rechercher un objectif', { exact: true }).fill('syllabes')

    const scander = page.getByRole('button', {
      name: /^Ouvrir l.objectif : Scander les syllabes/,
    })
    const manipuler = page.getByRole('button', {
      name: /^Ouvrir l.objectif : Manipuler les syllabes/,
    })

    await expect(scander).toBeVisible()
    await expect(manipuler).toBeVisible()

    // PS ne garde que les objectifs de la tranche « avant 4 ans ».
    await levelGroup.getByRole('button', { name: 'PS', exact: true }).click()

    await expect(manipuler).toHaveCount(0)
    await expect(scander).toBeVisible()
  })

  test('valider plusieurs élèves d’affilée met à jour le compteur et désactive les élèves déjà validés', async ({
    page,
  }) => {
    await addStudent(page, 'Noah', 'MS')
    await addStudent(page, 'Mila', 'MS')

    await page.getByRole('link', { name: 'Programme', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Programme' })).toBeVisible()

    await page.getByLabel('Rechercher un objectif', { exact: true }).fill('lettres capitales')

    const objectiveRow = page.getByRole('button', {
      name: /^Ouvrir l.objectif : Tracer des lettres capitales/,
    })
    await expect(objectiveRow).toBeVisible()
    await objectiveRow.click()

    const sheet = page.getByRole('dialog', { name: 'Tracer des lettres capitales.' })
    await expect(sheet).toBeVisible()
    await expect(
      sheet.getByText(/Aucun élève n.a encore validé cet objectif/),
    ).toBeVisible()

    const rowItem = page.getByRole('listitem').filter({ has: objectiveRow })
    const progress = rowItem.getByRole('progressbar')

    await sheet.getByRole('button', { name: 'Noah, section MS', exact: true }).click()

    await expect(page.getByText('Réussite ajoutée à Noah.')).toBeVisible()
    // La fiche reste ouverte : on enchaîne sur Mila.
    await expect(sheet).toBeVisible()
    await expect(sheet.getByText('Déjà validé par 1 élève')).toBeVisible()
    await expect(
      sheet.getByRole('button', { name: 'Noah, section MS, déjà validé', exact: true }),
    ).toBeDisabled()
    await expect(rowItem.getByText('1 élève', { exact: true })).toBeVisible()
    await expect(progress).toHaveAttribute('aria-valuenow', '1')
    await expect(progress).toHaveAttribute('aria-valuemax', '2')

    await sheet.getByRole('button', { name: 'Mila, section MS', exact: true }).click()

    await expect(page.getByText('Réussite ajoutée à Mila.')).toBeVisible()
    await expect(sheet).toBeVisible()
    await expect(sheet.getByText('Déjà validé par 2 élèves')).toBeVisible()

    await expect(rowItem.getByText('2 élèves', { exact: true })).toBeVisible()
    await expect(progress).toHaveAttribute('aria-valuenow', '2')

    await sheet.getByRole('button', { name: 'Terminer' }).click()
    await expect(sheet).toBeHidden()
  })

  test('ajoute un objectif, le valide, le retrouve au dossier puis le supprime', async ({
    page,
  }) => {
    await addStudent(page, 'Lina', 'MS')

    await page.getByRole('link', { name: 'Programme', exact: true }).click()
    await page.getByRole('button', { name: 'Ajouter un objectif', exact: true }).click()

    const form = page.getByRole('dialog', { name: 'Ajouter un objectif' })
    await expect(form).toBeVisible()
    await form.getByLabel('Intitulé', { exact: true }).fill('Compter jusqu’à douze')
    await form
      .getByRole('group', { name: 'Domaine', exact: true })
      .getByRole('button', { name: 'Maths', exact: true })
      .click()
    await form
      .getByRole('group', { name: 'Niveaux', exact: true })
      .getByRole('button', { name: 'MS', exact: true })
      .click()
    await form
      .getByLabel('Exemple en MS', { exact: true })
      .fill('Réciter la comptine jusqu’à douze.')
    await form.getByRole('button', { name: 'Ajouter l’objectif', exact: true }).click()

    await expect(page.getByText('Objectif ajouté.')).toBeVisible()
    // La recherche ouvre le domaine Maths, fermé par défaut. Elle vise
    // l'intitulé complet : « douze » seul trouve aussi un objectif du référentiel.
    await page.getByLabel('Rechercher un objectif', { exact: true }).fill('Compter jusqu')
    const row = page.getByRole('button', {
      name: /^Ouvrir l.objectif : Compter jusqu.à douze/,
    })
    await expect(row).toBeVisible()
    await expect(page.getByText('Ajouté', { exact: true })).toBeVisible()

    // La réussite est validée depuis la capture.
    await captureWithPhoto(page, 'Lina', 'Compter jusqu’à douze')
    await openDossier(page, 'Lina')
    await expect(page.getByText('Compter jusqu’à douze')).toBeVisible()

    // Suppression : la ligne disparaît, la réussite reste au dossier.
    await page.getByRole('link', { name: 'Programme', exact: true }).click()
    await page.getByLabel('Rechercher un objectif', { exact: true }).fill('Compter jusqu')
    await row.click()
    const sheet = page.getByRole('dialog', { name: /Compter jusqu.à douze/ })
    await sheet.getByRole('button', { name: 'Supprimer l’objectif', exact: true }).click()
    await page.getByRole('button', { name: 'Supprimer définitivement', exact: true }).click()

    await expect(row).toHaveCount(0)
    await expect(page.getByText('Aucun objectif ne correspond.')).toBeVisible()
    await openDossier(page, 'Lina')
    await expect(page.getByText('Compter jusqu’à douze')).toBeVisible()
  })

  test('importe les objectifs d’un fichier Excel et signale les lignes ignorées', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-11-07T10:00:00'))
    await addStudent(page, 'Lina', 'MS')
    await page.getByRole('link', { name: 'Programme', exact: true }).click()
    await page.getByRole('button', { name: 'Importer des objectifs', exact: true }).click()

    const sheet = page.getByRole('dialog', { name: 'Importer des objectifs' })
    await expect(sheet).toBeVisible()
    await expect(
      sheet.getByRole('link', { name: 'Télécharger le modèle Excel' }),
    ).toHaveAttribute('href', '/modele-objectifs-petite-pousse.xlsx')
    await sheet.getByLabel('Fichier Excel à importer').setInputFiles(IMPORT_FIXTURE)

    await expect(sheet.getByText('2 objectifs prêts à être ajoutés')).toBeVisible()
    const ignored = sheet.getByRole('list', { name: 'Lignes ignorées' })
    await expect(ignored.getByText(/Ligne 4/)).toContainText(
      'Déjà présent dans l’application.',
    )
    await expect(ignored.getByText(/Ligne 5/)).toContainText('Domaine inconnu')

    await sheet.getByRole('button', { name: 'Importer 2 objectifs', exact: true }).click()
    await expect(sheet.getByText('2 objectifs importés.')).toBeVisible()
    await sheet.getByRole('button', { name: 'Terminer', exact: true }).click()
    await expect(sheet).toBeHidden()

    await page.getByLabel('Rechercher un objectif', { exact: true }).fill('Compter jusqu')
    await expect(
      page.getByRole('button', { name: /^Ouvrir l.objectif : Compter jusqu.à douze/ }),
    ).toBeVisible()
    expect(await countStored(page, 'customObjectives')).toBe(2)
  })

  test('masque un objectif, le réaffiche, le démasque et conserve la réussite au dossier', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-11-07T10:00:00'))
    await addStudent(page, 'Lina', 'MS')
    const students = await readDb(page, 'students')
    const studentId = String(students[0]?.id)
    await seedValidation(page, {
      studentId,
      objectiveId: 'lang-geste-07',
      date: '2026-10-12',
    })

    await page.getByRole('link', { name: 'Programme', exact: true }).click()
    await page
      .getByLabel('Rechercher un objectif', { exact: true })
      .fill('Tracer des lettres capitales')
    const row = page.getByRole('button', {
      name: /^Ouvrir l.objectif : Tracer des lettres capitales/,
    })
    await row.click()
    const sheet = page.getByRole('dialog', { name: /Tracer des lettres capitales/ })
    await sheet.getByRole('button', { name: 'Masquer l’objectif', exact: true }).click()
    await expect(page.getByText('Objectif masqué.')).toBeVisible()
    await expect(row).toHaveCount(0)

    await page
      .getByRole('button', { name: 'Afficher les masqués (1)', exact: true })
      .click()
    await expect(row).toBeVisible()
    await expect(page.getByText('Masqué', { exact: true })).toBeVisible()

    await seedDraft(page, studentId)
    await gotoRoute(page, '/capture/objective')
    await expect(
      page.getByRole('button', { name: /Tracer des lettres capitales/ }),
    ).toHaveCount(0)

    await gotoRoute(page, '/programme')
    await page
      .getByLabel('Rechercher un objectif', { exact: true })
      .fill('Tracer des lettres capitales')
    await page
      .getByRole('button', { name: 'Afficher les masqués (1)', exact: true })
      .click()
    await page
      .getByRole('button', { name: /^Ouvrir l.objectif : Tracer des lettres capitales/ })
      .click()
    const hiddenSheet = page.getByRole('dialog', {
      name: /Tracer des lettres capitales/,
    })
    await expect(hiddenSheet.getByText(/Cet objectif est masqué/)).toBeVisible()
    await hiddenSheet
      .getByRole('button', { name: 'Démasquer l’objectif', exact: true })
      .click()
    await expect(page.getByText('Objectif démasqué.')).toBeVisible()

    await openDossier(page, 'Lina')
    await expect(page.getByText('Tracer des lettres capitales.')).toBeVisible()
  })
})
