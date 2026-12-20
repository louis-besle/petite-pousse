import { referential } from '@/domain/referential'
import {
  IMPORT_HEADERS,
  MAX_IMPORT_ROWS,
  ObjectiveImportFileError,
  analyzeObjectiveRows,
  analyzeObjectiveWorkbook,
  validateImportFile,
} from './importObjectives'

const header = Object.values(IMPORT_HEADERS)
const existing = { official: referential.objectives, custom: [] }
const row = (values: Partial<Record<keyof typeof IMPORT_HEADERS, string>> = {}) => [
  values.label ?? '',
  values.domain ?? '',
  values.levels ?? '',
  values.exampleBefore4 ?? '',
  values.exampleFrom4 ?? '',
  values.exampleFrom5 ?? '',
]

describe('analyzeObjectiveRows', () => {
  it('nettoie et analyse une ligne valide avec domaine et niveaux tolérants', () => {
    const analysis = analyzeObjectiveRows(
      [
        header,
        ['  Compter  ', 'maths', 'gs; ps ms', 'Ex PS', '', 'Ex GS'],
      ],
      existing,
    )

    expect(analysis.ignored).toEqual([])
    expect(analysis.candidates).toEqual([
      {
        row: 2,
        input: {
          label: 'Compter',
          domainId: 'maths',
          ageBands: ['before4', 'from4', 'from5'],
          examples: { before4: 'Ex PS', from5: 'Ex GS' },
        },
      },
    ])
  })

  it('signale chaque ligne invalide avec son numéro Excel et ignore les lignes vides', () => {
    const analysis = analyzeObjectiveRows(
      [
        header,
        ['', 'Maths', 'MS', '', '', ''],
        row(),
        ['Ok', 'Inconnu', 'MS', '', '', ''],
        ['Ok', 'Maths', 'CE1', '', '', ''],
        ['Ok', 'Maths', 'PS', '', 'Exemple MS interdit', ''],
        ['Valide', 'Langage', 'MS', '', '', ''],
      ],
      existing,
    )

    expect(analysis.candidates.map((candidate) => candidate.row)).toEqual([7])
    expect(analysis.ignored.map((item) => item.row)).toEqual([2, 4, 5, 6])
    expect(analysis.ignored[0]?.reason).toMatch(/intitulé/i)
    expect(analysis.ignored[1]?.reason).toMatch(/Domaine inconnu/)
    expect(analysis.ignored[2]?.reason).toMatch(/Niveau inconnu/)
    expect(analysis.ignored[3]?.reason).toMatch(/n’est pas sélectionné/)
  })

  it('gère les doublons du fichier et de l’application, sans compter une ligne invalide', () => {
    const official = referential.objectives.find((objective) => objective.id === 'lang-vocabulaire-01')!
    const analysis = analyzeObjectiveRows(
      [
        header,
        ['Compter', 'Inconnu', 'MS', '', '', ''],
        ['Compter', 'Maths', 'MS', '', '', ''],
        ['compter', 'maths', 'MS', '', '', ''],
        [official.label, official.domainId, 'MS', '', '', ''],
        ['Compter', 'Langage', 'MS', '', '', ''],
        ['Autre', 'Arts', 'GS', '', '', ''],
      ],
      existing,
    )

    expect(analysis.candidates.map((candidate) => candidate.row)).toEqual([3, 6, 7])
    expect(analysis.ignored.map((item) => item.row)).toEqual([2, 4, 5])
    expect(analysis.ignored[0]?.reason).toMatch(/Domaine inconnu/)
    expect(analysis.ignored[1]?.reason).toBe('Doublon dans le fichier (déjà ligne 3).')
    expect(analysis.ignored[2]?.reason).toBe('Déjà présent dans l’application.')
  })

  it('accepte un fichier sans données et refuse les colonnes manquantes ou trop de lignes', () => {
    expect(analyzeObjectiveRows([header], existing)).toEqual({ candidates: [], ignored: [] })

    expect(() =>
      analyzeObjectiveRows([header.filter((value) => value !== IMPORT_HEADERS.levels)], existing),
    ).toThrow(ObjectiveImportFileError)

    const tooMany = [header, ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => row({ label: 'X', domain: 'Maths', levels: 'MS' }))]
    expect(() => analyzeObjectiveRows(tooMany, existing)).toThrow(/1 000|1000/)
  })
})

describe('validateImportFile', () => {
  it('refuse un format autre que .xlsx et les fichiers trop lourds', () => {
    expect(() => validateImportFile({ name: 'objectifs.csv', size: 10 })).toThrow(/\.xlsx/)
    expect(() => validateImportFile({ name: 'objectifs.xlsx', size: 5 * 1024 * 1024 + 1 })).toThrow(/5 Mo/)
    expect(() => validateImportFile({ name: 'OBJECTIFS.XLSX', size: 10 })).not.toThrow()
  })
})

vi.mock('read-excel-file/browser', () => {
  class SheetNotFoundError extends Error {}
  return {
    SheetNotFoundError,
    readSheet: vi.fn().mockRejectedValue(new SheetNotFoundError()),
  }
})

it('signale une feuille Objectifs absente comme une erreur de fichier', async () => {
  await expect(
    analyzeObjectiveWorkbook(new File(['x'], 'objectifs.xlsx'), existing),
  ).rejects.toThrow(/feuille « Objectifs »/)
})
