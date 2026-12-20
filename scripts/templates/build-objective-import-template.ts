import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import dataValidation, {
  type DataValidationSheetOptions,
} from '@onparallel/write-excel-file-data-validation'
import writeXlsxFile, {
  type Cell,
  type FileContent,
  type Row,
  type Sheet,
} from 'write-excel-file/node'
import { AGE_BANDS, DOMAINS, referential, sectionForAgeBand } from '../../src/domain/referential'
import type { Objective } from '../../src/domain/types'
import {
  IMPORT_HEADERS,
  IMPORT_INSTRUCTIONS_SHEET_NAME,
  IMPORT_SHEET_NAME,
  IMPORT_TEMPLATE_FILE_NAME,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
} from '../../src/features/programme/importConstants'

type TemplateSheet = Sheet<FileContent> & DataValidationSheetOptions

const HEADER_CELL_STYLE = {
  fontWeight: 'bold' as const,
  backgroundColor: '#E8F0E3',
  textColor: '#1F3D2B',
  borderColor: '#B7C9AE',
  borderStyle: 'thin' as const,
  alignVertical: 'center' as const,
  wrap: true,
}

const OBJECTIVE_COLUMNS = [
  { width: 42 },
  { width: 14 },
  { width: 14 },
  { width: 32 },
  { width: 32 },
  { width: 32 },
]

const INSTRUCTION_COLUMNS = [
  { width: 80 },
  { width: 14 },
  { width: 14 },
  { width: 32 },
  { width: 32 },
  { width: 32 },
]

const DOMAIN_LABELS = DOMAINS.map((domain) => domain.label)

function headerRow(): Row {
  return Object.values(IMPORT_HEADERS).map((header) => ({
    value: header,
    ...HEADER_CELL_STYLE,
  }))
}

function textCell(value: string): Cell {
  return { value, wrap: true }
}

function buildInstructionsRows(): Row[] {
  const rules = [
    'Remplis une ligne par objectif dans la feuille « Objectifs », à partir de la ligne 2. Ne modifie pas la ligne 1 d’en-têtes.',
    'Champs obligatoires : Intitulé, Domaine et Niveaux. Les colonnes Exemple PS, Exemple MS et Exemple GS sont facultatives.',
    'Intitulé : 160 caractères maximum. Exemples : 200 caractères maximum chacun.',
    `Domaine : ${DOMAIN_LABELS.join(', ')}. Le libellé ou l’identifiant est accepté, sans tenir compte de la casse, des accents ni des espaces superflus.`,
    'Niveaux : PS, MS et/ou GS, séparés par une virgule, un point-virgule, une barre oblique ou une espace (par exemple : PS, MS). L’ordre est normalisé en PS, MS, GS.',
    'Un exemple ne peut être renseigné que pour un niveau sélectionné dans la colonne Niveaux.',
    'Le fichier doit être au format .xlsx, contenir la feuille « Objectifs » et peser au maximum 5 Mo.',
    'Le fichier peut contenir au maximum 1 000 lignes d’objectifs (hors ligne d’en-tête et lignes vides).',
    'L’import est partiel : les lignes valides sont ajoutées, les lignes invalides sont ignorées et listées avec leur numéro de ligne et le motif du refus.',
    'Les doublons sont ignorés : un objectif déjà présent dans l’application (même domaine) ou déjà présent plus haut dans le fichier n’est pas ajouté.',
    'Les lignes entièrement vides sont ignorées. Les numéros de ligne indiqués dans le rapport sont les numéros de ligne Excel.',
  ]

  const rows: Row[] = [
    [
      {
        value: 'Modèle d’import des objectifs — Petite pousse',
        fontWeight: 'bold',
        fontSize: 14,
        textColor: '#1F3D2B',
      },
    ],
    [],
    [{ value: 'Mode d’emploi', fontWeight: 'bold', fontSize: 12 }],
    ...rules.map((rule): Row => [textCell(rule)]),
    [],
    [{ value: 'Exemples fictifs de lignes valides', fontWeight: 'bold', fontSize: 12 }],
    headerRow(),
    [
      'Reconnaître les couleurs primaires',
      'Arts',
      'PS, MS',
      'Nommer le rouge, le jaune et le bleu.',
      'Associer deux objets de la même couleur.',
      null,
    ],
    [
      'Nommer les jours de la semaine',
      'Temps',
      'GS',
      null,
      null,
      'Réciter les jours dans l’ordre, du lundi au dimanche.',
    ],
  ]

  return rows
}

function buildTemplateSheets(): TemplateSheet[] {
  return [
    {
      data: [headerRow()],
      sheet: IMPORT_SHEET_NAME,
      columns: OBJECTIVE_COLUMNS,
      stickyRowsCount: 1,
      dataValidation: [
        {
          cellRange: {
            from: { row: 2, column: 2 },
            to: { row: MAX_IMPORT_ROWS + 1, column: 2 },
          },
          validation: {
            type: 'list',
            values: DOMAIN_LABELS,
            errorTitle: 'Domaine invalide',
            error: `Choisis un domaine dans la liste : ${DOMAIN_LABELS.join(', ')}.`,
            inputTitle: 'Domaine',
            input: 'Choisis un domaine dans la liste déroulante.',
          },
        },
      ],
    },
    {
      data: buildInstructionsRows(),
      sheet: IMPORT_INSTRUCTIONS_SHEET_NAME,
      columns: INSTRUCTION_COLUMNS,
    },
  ]
}

function findOfficialObjective(id: string): Objective {
  const objective = referential.objectives.find((candidate) => candidate.id === id)

  if (!objective) {
    throw new Error(`Objectif officiel introuvable dans le référentiel : ${id}`)
  }

  return objective
}

function buildFixtureRows(): Row[] {
  const duplicate = findOfficialObjective('lang-vocabulaire-01')
  const duplicateDomain = DOMAINS.find((domain) => domain.id === duplicate.domainId)

  if (!duplicateDomain) {
    throw new Error(`Domaine introuvable pour l’objectif officiel : ${duplicate.id}`)
  }

  const duplicateLevels = AGE_BANDS.filter((band) => duplicate.ageBands.includes(band))
    .map((band) => sectionForAgeBand(band))
    .join(', ')

  return [
    headerRow(),
    [
      'Compter jusqu’à douze',
      'Maths',
      'MS, GS',
      null,
      'Réciter la comptine jusqu’à douze.',
      'Compter douze objets en les pointant.',
    ],
    [
      'Reconnaître les lettres de son prénom',
      'Langage',
      'PS, MS',
      'Nommer les lettres de son prénom.',
      'Retrouver les lettres de son prénom.',
      null,
    ],
    [duplicate.label, duplicateDomain.label, duplicateLevels, null, null, null],
    ['Objectif sans domaine', 'Inconnu', 'PS', null, null, null],
  ]
}

function buildFixtureSheets(): TemplateSheet[] {
  return [
    {
      data: buildFixtureRows(),
      sheet: IMPORT_SHEET_NAME,
      columns: OBJECTIVE_COLUMNS,
      stickyRowsCount: 1,
    },
  ]
}

async function writeWorkbook(sheets: TemplateSheet[], filePath: string): Promise<void> {
  mkdirSync(path.dirname(filePath), { recursive: true })
  await writeXlsxFile(sheets, { features: [dataValidation] }).toFile(filePath)
}

export async function buildObjectiveImportTemplate(): Promise<void> {
  const root = path.resolve(import.meta.dirname, '../..')
  const templatePath = path.resolve(root, 'public', IMPORT_TEMPLATE_FILE_NAME)
  const fixturePath = path.resolve(root, 'e2e/fixtures/import-objectifs.xlsx')

  await writeWorkbook(buildTemplateSheets(), templatePath)
  await writeWorkbook(buildFixtureSheets(), fixturePath)

  console.log(
    `Modèle écrit (${MAX_IMPORT_FILE_BYTES / (1024 * 1024)} Mo max, ${MAX_IMPORT_ROWS} lignes max) : ${templatePath}`,
  )
  console.log(`Fixture écrite : ${fixturePath}`)
}

function isMainModule(): boolean {
  const entry = process.argv[1]

  return entry !== undefined && import.meta.url === pathToFileURL(path.resolve(entry)).href
}

if (isMainModule()) {
  buildObjectiveImportTemplate().catch((error: unknown) => {
    console.error(
      `Échec de la génération du modèle Excel : ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exitCode = 1
  })
}
