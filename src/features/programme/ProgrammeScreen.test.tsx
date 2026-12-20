import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createCustomObjective } from '@/db/customObjectives'
import { db } from '@/db/db'
import { hideObjective } from '@/db/hiddenObjectives'
import { ensureSeed } from '@/db/seed'
import { updateSettings } from '@/db/settings'
import { createValidation } from '@/db/validations'
import { REFERENTIAL_VERSION, referential } from '@/domain/referential'
import type { AgeBand, Objective, Section } from '@/domain/types'
import { schoolYearIdForDate } from '@/domain/schoolYear'
import { todayIso } from '@/lib/date'
import { makeSchoolYear, makeStudent } from '@/test/fixtures'
import { renderApp } from '@/test/render'
import {
  ObjectiveImportFileError,
  analyzeObjectiveWorkbook,
} from './importObjectives'

vi.mock('./importObjectives', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./importObjectives')>()
  return { ...actual, analyzeObjectiveWorkbook: vi.fn() }
})

// Le rendu complet de Programme est lourd sous charge parallèle : 15 s par test.
vi.setConfig({ testTimeout: 15_000 })

const LANGAGE_1 = objective('lang-vocabulaire-01')
const LANGAGE_2 = objective('lang-vocabulaire-02')
const LANGAGE_3 = objective('lang-vocabulaire-03')
const MATHS_5 = objective('maths-nombres-05')

function objective(id: string): Objective {
  const found = referential.objectives.find((candidate) => candidate.id === id)
  if (found === undefined) {
    throw new Error(`Objectif de test introuvable : ${id}`)
  }
  return found
}

async function addStudent(
  firstName: string,
  section: Section,
  lastNameInitial?: string,
) {
  const student = makeStudent({
    firstName,
    section,
    ...(lastNameInitial === undefined ? {} : { lastNameInitial }),
  })
  await db.students.add(student)
  return student
}

async function addValidation(
  studentId: string,
  objectiveId: string,
  date: string,
  ageBand?: AgeBand,
) {
  const found = objective(objectiveId)

  return createValidation({
    studentId,
    objective: found,
    ageBand: ageBand ?? found.ageBands[0],
    date,
    referentialVersion: REFERENTIAL_VERSION,
  })
}

/** Ligne d'objectif : le `li` qui porte le bouton d'ouverture et la barre. */
function objectiveItem(label: string): HTMLElement {
  const node = screen.getByText(label)
  const item = node.closest('li')
  if (!(item instanceof HTMLElement)) {
    throw new Error(`Ligne d’objectif introuvable : ${label}`)
  }
  return item
}

/** Toute la ligne est cliquable via le bouton qui la recouvre. */
async function openObjective(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
): Promise<void> {
  await user.click(within(objectiveItem(label)).getByRole('button'))
}

function levelFilters(): HTMLElement {
  return screen.getByRole('group', { name: 'Filtrer par niveau' })
}

/** Réduit le nombre de lignes rendues avant d'ouvrir une fiche précise. */
async function searchObjective(term: string): Promise<void> {
  const search = await screen.findByRole('searchbox', {
    name: 'Rechercher un objectif',
  })
  fireEvent.change(search, { target: { value: term } })
}

beforeEach(async () => {
  await ensureSeed()
})

describe('ProgrammeScreen', () => {
  it('filtre les objectifs par niveau et par recherche plein texte', async () => {
    await addStudent('Léa', 'MS')
    await addStudent('Adam', 'PS')
    await addStudent('Zoé', 'GS')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Programme' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Les six domaines du programme 2026 et le programme EVAR, objectif par objectif',
      ),
    ).toBeInTheDocument()

    // Le premier domaine officiel est déplié par défaut.
    const langage = await screen.findByRole('region', { name: 'Langage' })
    expect(within(langage).getByText(LANGAGE_1.label)).toBeInTheDocument()
    expect(within(langage).getByText(LANGAGE_3.label)).toBeInTheDocument()

    // PS/MS : l'objectif « à partir de 5 ans » disparaît.
    await user.click(within(levelFilters()).getByRole('button', { name: 'MS' }))
    expect(within(langage).queryByText(LANGAGE_3.label)).not.toBeInTheDocument()
    expect(within(langage).getByText(LANGAGE_1.label)).toBeInTheDocument()

    // GS : inversement.
    await user.click(within(levelFilters()).getByRole('button', { name: 'GS' }))
    await waitFor(() =>
      expect(within(langage).getByText(LANGAGE_3.label)).toBeInTheDocument(),
    )
    expect(within(langage).queryByText(LANGAGE_1.label)).not.toBeInTheDocument()

    // Recherche insensible aux accents, sur l'intitulé.
    const search = screen.getByRole('searchbox', { name: 'Rechercher un objectif' })
    fireEvent.change(search, { target: { value: 'memoriser' } })
    expect(await screen.findByText(LANGAGE_3.label)).toBeInTheDocument()

    // Recherche sur le nom du domaine : le domaine correspondant s'ouvre.
    await user.click(within(levelFilters()).getByRole('button', { name: 'Tous' }))
    fireEvent.change(search, { target: { value: 'maths' } })
    expect(await screen.findByText(MATHS_5.label)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Maths' })).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'zzzz' } })
    expect(await screen.findByText('Aucun objectif ne correspond.')).toBeInTheDocument()
  })

  it('ouvre un objectif et montre les élèves qui l’ont validé, toutes années confondues', async () => {
    const lea = await addStudent('Léa', 'MS', 'M')
    const adam = await addStudent('Adam', 'PS')
    await addValidation(lea.id, 'lang-vocabulaire-01', '2026-10-12')
    await addValidation(adam.id, 'lang-vocabulaire-01', '2025-10-12')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective('memoriser')
    await screen.findByText(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)

    const sheet = await screen.findByRole('dialog')
    expect(
      within(sheet).getByRole('heading', { name: LANGAGE_1.label }),
    ).toBeInTheDocument()
    expect(
      within(sheet).getByText(
        'Le développement et la structuration du langage oral et écrit',
      ),
    ).toBeInTheDocument()
    expect(within(sheet).getByText('PS · MS')).toBeInTheDocument()
    // Tous les exemples déclarés, avec leur tranche d'âge.
    expect(within(sheet).getByText('Avant 4 ans')).toBeInTheDocument()
    expect(within(sheet).getByText('À partir de 4 ans')).toBeInTheDocument()
    expect(
      within(sheet).getByText(LANGAGE_1.examples.before4 ?? ''),
    ).toBeInTheDocument()
    // La liste est globale : une validation de l'année précédente compte aussi.
    expect(within(sheet).getByText('Déjà validé par 2 élèves')).toBeInTheDocument()

    const validated = within(sheet).getByRole('list', {
      name: 'Élèves ayant validé cet objectif',
    })
    expect(within(validated).getByText('LM')).toBeInTheDocument()
    expect(within(validated).getByText('A')).toBeInTheDocument()
    // Noms complets accessibles.
    expect(within(validated).getByText('Léa M.')).toBeInTheDocument()
    expect(within(validated).getByText('Adam')).toBeInTheDocument()
  })

  it('valide une réussite sans photo et met à jour le compteur', async () => {
    const lea = await addStudent('Léa', 'MS')
    await addStudent('Adam', 'PS')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective('memoriser')
    await screen.findByText(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)

    const sheet = await screen.findByRole('dialog')
    expect(
      within(sheet).queryByRole('list', { name: 'Élèves ayant validé cet objectif' }),
    ).not.toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: /^Léa/ }))
    expect(await screen.findByText('Réussite ajoutée à Léa.')).toBeInTheDocument()

    // La fiche reste ouverte : on la ferme quand on a fini.
    await user.click(within(sheet).getByRole('button', { name: 'Terminer' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    const stored = await db.validations.toArray()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      studentId: lea.id,
      objectiveId: 'lang-vocabulaire-01',
      date: todayIso(),
      schoolYearId: schoolYearIdForDate(todayIso()),
    })
    expect(stored[0]?.snapshot.ageBand).toBe('from4')
    expect(stored[0]?.photoId).toBeUndefined()
    expect(await db.photos.count()).toBe(0)

    const updatedLangage = screen.getByRole('region', { name: 'Langage' })
    await waitFor(() =>
      expect(within(updatedLangage).getByText('1 élève')).toBeInTheDocument(),
    )
  })

  it('reste ouverte pour valider plusieurs élèves d’affilée', async () => {
    const lea = await addStudent('Léa', 'MS')
    const adam = await addStudent('Adam', 'PS')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective('memoriser')
    await screen.findByText(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)

    const sheet = await screen.findByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: /^Léa/ }))

    // Le focus passe au prochain élève, pour enchaîner sans revenir en haut.
    await waitFor(() =>
      expect(within(sheet).getByRole('button', { name: /^Adam/ })).toHaveFocus(),
    )

    // La fiche ne se ferme pas : on enchaîne sur un autre élève.
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      await within(sheet).findByText('Déjà validé par 1 élève'),
    ).toBeInTheDocument()
    expect(
      within(sheet).getByRole('button', { name: 'Léa, section MS, déjà validé' }),
    ).toBeDisabled()

    await user.click(within(sheet).getByRole('button', { name: /^Adam/ }))

    expect(
      await within(sheet).findByText('Déjà validé par 2 élèves'),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // Dernier élève : le focus va au bouton qui referme la fiche.
    await waitFor(() =>
      expect(within(sheet).getByRole('button', { name: 'Terminer' })).toHaveFocus(),
    )

    const stored = await db.validations.toArray()
    expect(stored.map((validation) => validation.studentId).sort()).toEqual(
      [lea.id, adam.id].sort(),
    )

    await user.click(within(sheet).getByRole('button', { name: 'Terminer' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(
      within(objectiveItem(LANGAGE_1.label)).getByText('2 élèves'),
    ).toBeInTheDocument()
  })

  it('désactive un élève qui a déjà validé l’objectif, même une autre année', async () => {
    const lea = await addStudent('Léa', 'MS')
    await addStudent('Adam', 'PS')
    await addValidation(lea.id, 'lang-vocabulaire-02', '2025-10-12')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective('organiser')
    await screen.findByText(LANGAGE_2.label)
    await openObjective(user, LANGAGE_2.label)

    const sheet = await screen.findByRole('dialog')

    const leaButton = within(sheet).getByRole('button', { name: /^Léa/ })
    expect(leaButton).toBeDisabled()
    expect(leaButton).toHaveAccessibleName('Léa, section MS, déjà validé')

    expect(within(sheet).getByRole('button', { name: /^Adam/ })).toBeEnabled()
  })

  it('rapporte la barre d’avancement à l’effectif du niveau filtré', async () => {
    const ps1 = await addStudent('Ana', 'PS')
    await addStudent('Basile', 'PS')
    const ms1 = await addStudent('Cléo', 'MS')
    await addStudent('Dina', 'MS')
    await addStudent('Eli', 'MS')
    const gs1 = await addStudent('Félix', 'GS')

    await addValidation(ps1.id, 'maths-nombres-05', '2026-10-12')
    await addValidation(ms1.id, 'maths-nombres-05', '2026-10-12')
    await addValidation(gs1.id, 'maths-nombres-05', '2026-10-12')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective('comparer des quantités')
    await screen.findByText(MATHS_5.label)
    expect(screen.getByRole('region', { name: 'Maths' })).toBeInTheDocument()

    const bar = within(objectiveItem(MATHS_5.label)).getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '6')
    expect(bar).toHaveAttribute('aria-valuenow', '3')

    await user.click(within(levelFilters()).getByRole('button', { name: 'MS' }))

    await waitFor(() =>
      expect(
        within(objectiveItem(MATHS_5.label)).getByRole('progressbar'),
      ).toHaveAttribute('aria-valuemax', '3'),
    )
    const filteredBar = within(objectiveItem(MATHS_5.label)).getByRole('progressbar')
    expect(filteredBar).toHaveAttribute('aria-valuenow', '1')
    expect(filteredBar).toHaveAccessibleName(/1 élève sur 3/)
  })

  it('bascule sur l’année de la validation après une validation rapide hors année courante', async () => {
    await db.schoolYears.add(
      makeSchoolYear({
        id: '2025-2026',
        start: '2025-09-01',
        period1End: '2026-01-31',
        period2End: '2026-06-30',
      }),
    )
    await addStudent('Léa', 'MS')
    const adam = await addStudent('Adam', 'PS')
    await addValidation(adam.id, 'lang-vocabulaire-02', '2025-10-12')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    const yearSelect = await screen.findByRole('combobox', { name: 'Année scolaire' })
    await user.selectOptions(yearSelect, '2025-2026')
    await waitFor(() => expect(yearSelect).toHaveValue('2025-2026'))

    await searchObjective('2 par période')
    await screen.findByText(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)
    const sheet = await screen.findByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: /^Léa/ }))
    expect(await screen.findByText('Réussite ajoutée à Léa.')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Terminer' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    // La validation est datée d'aujourd'hui : le sélecteur bascule sur l'année
    // de la validation pour que le compteur mis à jour soit visible.
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Année scolaire' })).toHaveValue(
        schoolYearIdForDate(todayIso()),
      ),
    )
  })

  it('conserve « Toutes les années » et compte les validations de deux années', async () => {
    await addStudent('Léa', 'MS')
    const adam = await addStudent('Adam', 'PS')
    const zoe = await addStudent('Zoé', 'GS')
    await addValidation(adam.id, 'lang-vocabulaire-02', '2025-10-12', 'before4')
    await addValidation(zoe.id, 'lang-vocabulaire-02', '2026-10-12', 'from5')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    const yearSelect = await screen.findByRole('combobox', { name: 'Année scolaire' })
    await user.selectOptions(yearSelect, 'all')
    await waitFor(() => expect(yearSelect).toHaveValue('all'))

    await searchObjective('organiser')
    await screen.findByText(LANGAGE_2.label)
    expect(within(objectiveItem(LANGAGE_2.label)).getByText('2 élèves')).toBeInTheDocument()

    await openObjective(user, LANGAGE_2.label)
    const sheet = await screen.findByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: /^Léa/ }))
    expect(await screen.findByText('Réussite ajoutée à Léa.')).toBeInTheDocument()

    // La fiche reste ouverte : on la ferme quand on a fini.
    await user.click(within(sheet).getByRole('button', { name: 'Terminer' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    // « Toutes les années » reste le filtre choisi : la nouvelle ligne y est déjà.
    expect(screen.getByRole('combobox', { name: 'Année scolaire' })).toHaveValue('all')
    await waitFor(() =>
      expect(within(objectiveItem(LANGAGE_2.label)).getByText('3 élèves')).toBeInTheDocument(),
    )
  })

  it('bascule sur l’année de la validation quand les réglages sont restés sur une année antérieure', async () => {
    // Simule un septembre avant la bascule explicite : `ensureSeed` ne fait
    // jamais avancer les réglages tout seul.
    await updateSettings({ currentSchoolYearId: '2025-2026' })
    await addStudent('Léa', 'MS')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    const yearSelect = await screen.findByRole('combobox', { name: 'Année scolaire' })
    await waitFor(() => expect(yearSelect).toHaveValue('2025-2026'))

    await searchObjective('2 par période')
    await screen.findByText(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)
    const sheet = await screen.findByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: /^Léa/ }))
    expect(await screen.findByText('Réussite ajoutée à Léa.')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Terminer' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    // La validation appartient à l'année de sa date, pas à l'année des réglages.
    const validationYear = schoolYearIdForDate(todayIso())
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Année scolaire' })).toHaveValue(
        validationYear,
      ),
    )
    await waitFor(() =>
      expect(within(objectiveItem(LANGAGE_1.label)).getByText('1 élève')).toBeInTheDocument(),
    )
  })

  it('affiche le programme EVAR après les six domaines, objectif par objectif', async () => {
    await addStudent('Léa', 'MS')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    // Le groupe EVAR est le dernier des sept domaines.
    const domainToggles = await screen.findAllByRole('button', { name: /objectifs ·/ })
    expect(domainToggles.at(-1)).toHaveAccessibleName(/^EVAR/)

    await user.click(within(levelFilters()).getByRole('button', { name: 'MS' }))
    await user.click(screen.getByRole('button', { name: /^EVAR/ }))

    const evar = await screen.findByRole('region', { name: 'EVAR' })
    expect(within(evar).getAllByRole('listitem')).toHaveLength(3)

    const evarLabels = referential.objectives
      .filter(
        (objective) =>
          objective.domainId === 'evar' && objective.ageBands.includes('from4'),
      )
      .map((objective) => objective.label)
    for (const label of evarLabels) {
      expect(within(evar).getByText(label)).toBeInTheDocument()
    }

    // Les objectifs des autres tranches d'âge ne s'affichent pas.
    const before4Label = objective('evar-corps-avant4').label
    expect(within(evar).queryByText(before4Label)).not.toBeInTheDocument()
  })

  it('affiche le nombre d’objectifs filtrés et de validations par domaine', async () => {
    const lea = await addStudent('Léa', 'MS')
    const adam = await addStudent('Adam', 'PS')
    await addValidation(lea.id, 'lang-vocabulaire-01', '2026-10-12')
    await addValidation(adam.id, 'lang-vocabulaire-02', '2026-10-12')

    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    const langageToggle = await screen.findByRole('button', { name: /^Langage/ })
    const langageObjectives = referential.objectives.filter(
      (objective) => objective.domainId === 'langage',
    )
    expect(langageToggle).toHaveTextContent(
      `${langageObjectives.length} objectifs · 2 validations`,
    )

    await user.click(within(levelFilters()).getByRole('button', { name: 'PS' }))
    const psObjectives = langageObjectives.filter((objective) =>
      objective.ageBands.includes('before4'),
    )
    await waitFor(() =>
      expect(langageToggle).toHaveTextContent(
        `${psObjectives.length} objectifs · 2 validations`,
      ),
    )
  })
})

describe('objectifs personnalisés', () => {
  async function addCustomObjectiveFromUi(user: ReturnType<typeof userEvent.setup>) {
    await user.click(
      await screen.findByRole('button', { name: 'Ajouter un objectif' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un objectif' })

    await user.type(within(dialog).getByLabelText('Intitulé'), 'Compter jusqu’à douze')
    await user.click(
      within(within(dialog).getByRole('group', { name: 'Domaine' })).getByRole('button', { name: 'Maths' }),
    )
    await user.click(
      within(within(dialog).getByRole('group', { name: 'Niveaux' })).getByRole('button', { name: 'MS' }),
    )
    await user.type(
      within(dialog).getByLabelText('Exemple en MS'),
      'Réciter la comptine jusqu’à douze.',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter l’objectif' }))

    return dialog
  }

  it('ajoute un objectif, le range en fin de domaine et le marque « Ajouté »', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    const dialog = await addCustomObjectiveFromUi(user)
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(await screen.findByText('Objectif ajouté.')).toBeInTheDocument()

    // La recherche ouvre le domaine Maths, fermé par défaut.
    await searchObjective('douze')
    const maths = await screen.findByRole('region', { name: 'Maths' })
    const row = within(maths).getByText('Compter jusqu’à douze').closest('li')!
    expect(within(row).getByText('Ajouté')).toBeInTheDocument()
    expect(within(row).getByText('MS')).toBeInTheDocument()

    const stored = await db.customObjectives.toArray()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      label: 'Compter jusqu’à douze',
      domainId: 'maths',
      ageBands: ['from4'],
    })
  })

  it('affiche des exemples de saisie et accepte un objectif sans exemple', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/programme' })
    await user.click(
      await screen.findByRole('button', { name: 'Ajouter un objectif' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un objectif' })

    expect(within(dialog).getByLabelText('Intitulé')).toHaveAttribute(
      'placeholder',
      'Objectif',
    )

    const levels = within(dialog).getByRole('group', { name: 'Niveaux' })
    for (const section of ['PS', 'MS', 'GS'] as const) {
      await user.click(within(levels).getByRole('button', { name: section }))
      expect(within(dialog).getByLabelText(`Exemple en ${section}`)).toHaveAttribute(
        'placeholder',
        section,
      )
    }

    await user.type(
      within(dialog).getByLabelText('Intitulé'),
      'Compter jusqu’à douze',
    )
    await user.click(
      within(within(dialog).getByRole('group', { name: 'Domaine' })).getByRole('button', { name: 'Maths' }),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter l’objectif' }))

    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(await screen.findByText('Objectif ajouté.')).toBeInTheDocument()

    await searchObjective('douze')
    const maths = await screen.findByRole('region', { name: 'Maths' })
    expect(within(maths).getByText('Compter jusqu’à douze')).toBeInTheDocument()

    const stored = await db.customObjectives.toArray()
    expect(stored).toHaveLength(1)
    expect(stored[0]!.examples).toEqual({})
  })

  it('refuse un intitulé déjà pris et annonce l’erreur', async () => {
    const official = referential.objectives.find(
      (objective) => objective.domainId === 'maths',
    )!

    const user = userEvent.setup()
    renderApp({ route: '/programme' })
    await user.click(
      await screen.findByRole('button', { name: 'Ajouter un objectif' }),
    )

    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un objectif' })
    await user.type(within(dialog).getByLabelText('Intitulé'), official.label)
    await user.click(
      within(within(dialog).getByRole('group', { name: 'Domaine' })).getByRole('button', { name: 'Maths' }),
    )
    await user.click(
      within(within(dialog).getByRole('group', { name: 'Niveaux' })).getByRole('button', { name: 'MS' }),
    )
    await user.type(within(dialog).getByLabelText('Exemple en MS'), 'Un exemple.')
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter l’objectif' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Un objectif porte déjà cet intitulé dans ce domaine.',
    )
    expect(await db.customObjectives.count()).toBe(0)
  })

  it('modifie un objectif ajouté depuis sa fiche', async () => {
    const created = await createCustomObjective({
      label: 'Compter jusqu’à douze',
      domainId: 'maths',
      ageBands: ['from4'],
      examples: { from4: 'Réciter la comptine.' },
    })
    await db.students.add(makeStudent({ firstName: 'Léa', section: 'MS' }))

    const user = userEvent.setup()
    renderApp({ route: '/programme' })
    await searchObjective('douze')
    await screen.findByText(created.label)
    await openObjective(user, created.label)

    const sheet = await screen.findByRole('dialog')
    const mathsDomain = referential.domains.find((domain) => domain.id === 'maths')!
    expect(within(sheet).getByText(mathsDomain.longLabel)).toBeInTheDocument()
    expect(within(sheet).getByText('Objectif ajouté')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Modifier l’objectif' }))

    const form = await screen.findByRole('dialog', { name: 'Modifier l’objectif' })
    const label = within(form).getByLabelText('Intitulé')
    await user.clear(label)
    await user.type(label, 'Compter jusqu’à vingt')
    await user.click(within(form).getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Modifier l’objectif' }))
        .not.toBeInTheDocument(),
    )
    expect(await screen.findByText('Compter jusqu’à vingt')).toBeInTheDocument()
    expect((await db.customObjectives.get(created.id))?.label).toBe(
      'Compter jusqu’à vingt',
    )
  })

  it('supprime après confirmation et laisse la réussite dans le dossier', async () => {
    const created = await createCustomObjective({
      label: 'Compter jusqu’à douze',
      domainId: 'maths',
      ageBands: ['from4'],
      examples: { from4: 'Réciter la comptine.' },
    })
    const student = await addStudent('Léa', 'MS')
    await createValidation({
      studentId: student.id,
      objective: created,
      ageBand: 'from4',
      date: '2026-11-10',
      referentialVersion: REFERENTIAL_VERSION,
    })

    const user = userEvent.setup()
    renderApp({ route: '/programme' })
    await searchObjective('douze')
    await screen.findByText(created.label)
    await openObjective(user, created.label)
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Supprimer l’objectif',
      }),
    )

    const confirm = await screen.findByRole('dialog', {
      name: /Supprimer « Compter jusqu’à douze »/,
    })
    await user.click(within(confirm).getByRole('button', { name: 'Supprimer définitivement' }))

    await waitFor(() => expect(screen.queryByText(created.label)).not.toBeInTheDocument())
    expect(await db.customObjectives.count()).toBe(0)
    expect(await db.validations.count()).toBe(1)
  })

  it('signale un objectif supprimé entre-temps au moment d’enregistrer', async () => {
    const created = await createCustomObjective({
      label: 'Compter jusqu’à douze',
      domainId: 'maths',
      ageBands: ['from4'],
      examples: { from4: 'Réciter la comptine.' },
    })

    const user = userEvent.setup()
    renderApp({ route: '/programme' })
    await searchObjective('douze')
    await screen.findByText(created.label)
    await openObjective(user, created.label)
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Modifier l’objectif',
      }),
    )

    const form = await screen.findByRole('dialog', { name: 'Modifier l’objectif' })
    await act(async () => {
      await db.customObjectives.delete(created.id)
    })
    await user.click(within(form).getByRole('button', { name: 'Enregistrer' }))

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'Objectif introuvable.',
    )
  })

  it('ne propose ni modification ni suppression sur un objectif officiel', async () => {
    await db.students.add(makeStudent({ firstName: 'Léa', section: 'MS' }))
    const user = userEvent.setup()
    renderApp({ route: '/programme' })
    await searchObjective('memoriser')
    await screen.findByText(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)

    const sheet = await screen.findByRole('dialog')
    expect(
      within(sheet).queryByRole('button', { name: 'Modifier l’objectif' }),
    ).not.toBeInTheDocument()
    expect(
      within(sheet).queryByRole('button', { name: 'Supprimer l’objectif' }),
    ).not.toBeInTheDocument()
  })
})

describe('import d’objectifs Excel', () => {
  beforeEach(() => {
    vi.mocked(analyzeObjectiveWorkbook).mockReset()
  })

  it('ouvre la feuille d’import et propose le modèle à télécharger', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await user.click(await screen.findByRole('button', { name: 'Importer des objectifs' }))
    const sheet = await screen.findByRole('dialog', { name: 'Importer des objectifs' })
    const link = within(sheet).getByRole('link', { name: 'Télécharger le modèle Excel' })
    expect(link).toHaveAttribute('href', '/modele-objectifs-petite-pousse.xlsx')
    expect(link).toHaveAttribute('download', 'modele-objectifs-petite-pousse.xlsx')
    expect(within(sheet).getByLabelText('Fichier Excel à importer')).toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: 'Annuler' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('affiche l’aperçu, importe les lignes valides et signale les ignorées', async () => {
    vi.mocked(analyzeObjectiveWorkbook).mockResolvedValue({
      candidates: [
        {
          row: 2,
          input: {
            label: 'Compter jusqu’à douze',
            domainId: 'maths',
            ageBands: ['from4', 'from5'],
            examples: {},
          },
        },
      ],
      ignored: [
        { row: 3, label: 'Doublon', reason: 'Déjà présent dans l’application.' },
      ],
    })
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await user.click(await screen.findByRole('button', { name: 'Importer des objectifs' }))
    const sheet = await screen.findByRole('dialog', { name: 'Importer des objectifs' })
    const file = new File(['contenu'], 'objectifs.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    await user.upload(within(sheet).getByLabelText('Fichier Excel à importer'), file)

    expect(await within(sheet).findByText('1 objectif prêt à être ajouté')).toBeInTheDocument()
    expect(
      within(sheet).getByRole('list', { name: 'Objectifs à ajouter' }),
    ).toHaveAttribute('tabindex', '0')
    const ignored = within(sheet).getByRole('list', { name: 'Lignes ignorées' })
    expect(ignored).toHaveAttribute('tabindex', '0')
    expect(within(ignored).getByText(/Ligne 3/)).toHaveTextContent('Déjà présent dans l’application.')

    await user.click(within(sheet).getByRole('button', { name: 'Importer 1 objectif' }))
    expect(await within(sheet).findByText('1 objectif importé.')).toBeInTheDocument()
    expect((await db.customObjectives.toArray()).map((objective) => objective.label)).toEqual([
      'Compter jusqu’à douze',
    ])

    await user.click(within(sheet).getByRole('button', { name: 'Terminer' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('annonce une erreur de fichier sans fermer la feuille', async () => {
    vi.mocked(analyzeObjectiveWorkbook).mockRejectedValue(
      new ObjectiveImportFileError('Le fichier Excel n’a pas pu être lu. Vérifie qu’il s’agit bien du modèle Petite pousse.'),
    )
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await user.click(await screen.findByRole('button', { name: 'Importer des objectifs' }))
    const sheet = await screen.findByRole('dialog', { name: 'Importer des objectifs' })
    const file = new File(['x'], 'mauvais.xlsx')
    await user.upload(within(sheet).getByLabelText('Fichier Excel à importer'), file)

    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Le fichier Excel n’a pas pu être lu.',
    )
    expect(screen.getByRole('dialog', { name: 'Importer des objectifs' })).toBeInTheDocument()
  })

  it('n’affiche pas de bouton d’import quand aucune ligne n’est valide', async () => {
    vi.mocked(analyzeObjectiveWorkbook).mockResolvedValue({
      candidates: [],
      ignored: [{ row: 2, label: '', reason: 'L’intitulé est obligatoire.' }],
    })
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await user.click(await screen.findByRole('button', { name: 'Importer des objectifs' }))
    const sheet = await screen.findByRole('dialog', { name: 'Importer des objectifs' })
    await user.upload(
      within(sheet).getByLabelText('Fichier Excel à importer'),
      new File(['x'], 'vide.xlsx'),
    )

    expect(await within(sheet).findByText('Aucun objectif à importer dans ce fichier.')).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /^Importer \d+ objectif/ })).not.toBeInTheDocument()
  })

  it('permet de réessayer le même fichier après une erreur', async () => {
    vi.mocked(analyzeObjectiveWorkbook)
      .mockRejectedValueOnce(
        new ObjectiveImportFileError(
          'Le fichier Excel n’a pas pu être lu. Vérifie qu’il s’agit bien du modèle Petite pousse.',
        ),
      )
      .mockResolvedValueOnce({
        candidates: [
          {
            row: 2,
            input: {
              label: 'Compter jusqu’à douze',
              domainId: 'maths',
              ageBands: ['from4'],
              examples: {},
            },
          },
        ],
        ignored: [],
      })
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await user.click(await screen.findByRole('button', { name: 'Importer des objectifs' }))
    const sheet = await screen.findByRole('dialog', { name: 'Importer des objectifs' })
    const file = new File(['x'], 'mauvais.xlsx')
    await user.upload(within(sheet).getByLabelText('Fichier Excel à importer'), file)

    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Le fichier Excel n’a pas pu être lu.',
    )

    const retryInput = within(sheet).getByLabelText('Fichier Excel à importer')
    expect((retryInput as HTMLInputElement).files).toHaveLength(0)
    await user.upload(retryInput, file)

    expect(await within(sheet).findByText('1 objectif prêt à être ajouté')).toBeInTheDocument()
    expect(analyzeObjectiveWorkbook).toHaveBeenCalledTimes(2)
  })
})

describe('masquage des objectifs', () => {
  it('masque un objectif officiel, le réaffiche avec le filtre puis le démasque', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)
    await user.click(await screen.findByRole('button', { name: 'Masquer l’objectif' }))

    expect(await screen.findByText('Objectif masqué.')).toBeInTheDocument()
    expect(screen.queryByText(LANGAGE_1.label)).not.toBeInTheDocument()
    expect(await db.hiddenObjectives.get(LANGAGE_1.id)).toBeDefined()

    await user.click(screen.getByRole('button', { name: 'Afficher les masqués (1)' }))
    expect(await screen.findByText(LANGAGE_1.label)).toBeInTheDocument()
    expect(within(objectiveItem(LANGAGE_1.label)).getByText('Masqué')).toBeInTheDocument()

    await openObjective(user, LANGAGE_1.label)
    expect(
      await screen.findByText('Cet objectif est masqué. Démasque-le pour pouvoir le valider.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Démasquer l’objectif' }))

    expect(await screen.findByText('Objectif démasqué.')).toBeInTheDocument()
    expect(await db.hiddenObjectives.get(LANGAGE_1.id)).toBeUndefined()
    expect(screen.getByRole('button', { name: 'Afficher les masqués' })).toBeInTheDocument()
  })

  it('conserve les réussites d’un objectif masqué sans proposer la validation rapide', async () => {
    const lea = await addStudent('Léa', 'MS')
    await addValidation(lea.id, LANGAGE_1.id, '2026-10-12')
    await hideObjective(LANGAGE_1.id)
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective(LANGAGE_1.label)
    await user.click(screen.getByRole('button', { name: 'Afficher les masqués (1)' }))
    await openObjective(user, LANGAGE_1.label)

    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getByText('Déjà validé par 1 élève')).toBeInTheDocument()
    expect(
      within(sheet).getByText('Cet objectif est masqué. Démasque-le pour pouvoir le valider.'),
    ).toBeInTheDocument()
    expect(within(sheet).queryByText('Valider des élèves')).not.toBeInTheDocument()
  })

  it('compte les masqués du catalogue même quand le filtre de niveau les exclut', async () => {
    await hideObjective(LANGAGE_3.id)
    await db.hiddenObjectives.put({
      objectiveId: 'officiel-inconnu',
      hiddenAt: new Date().toISOString(),
    })
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await screen.findByRole('group', { name: 'Filtrer par niveau' })
    await user.click(within(levelFilters()).getByRole('button', { name: 'PS' }))
    expect(
      await screen.findByRole('button', { name: 'Afficher les masqués (1)' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Afficher les masqués (1)' }))
    expect(screen.queryByText(LANGAGE_3.label)).not.toBeInTheDocument()
  })

  it('ferme la fiche si l’objectif sélectionné est masqué en direct', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/programme' })

    await searchObjective(LANGAGE_1.label)
    await openObjective(user, LANGAGE_1.label)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()

    await act(async () => {
      await hideObjective(LANGAGE_1.id)
    })

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
