import {
  MAX_OBJECTIVE_EXAMPLE_LENGTH,
  MAX_OBJECTIVE_LABEL_LENGTH,
  cleanCustomObjectiveInput,
  objectiveDuplicateKey,
} from '@/domain/objectives'
import type {
  ObjectiveImportCandidate,
  ObjectiveImportIgnoredRow,
} from '@/domain/objectives'
import {
  AGE_BANDS,
  DOMAINS,
  ageBandForSection,
  sectionForAgeBand,
} from '@/domain/referential'
import type {
  AgeBand,
  CustomObjective,
  Domain,
  Objective,
  Section,
} from '@/domain/types'
import { SECTIONS } from '@/domain/types'
import { normalizeSearch } from '@/lib/text'
import {
  IMPORT_HEADERS,
  IMPORT_SHEET_NAME,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
} from './importConstants'

export type {
  ObjectiveImportCandidate,
  ObjectiveImportIgnoredRow,
} from '@/domain/objectives'
export {
  IMPORT_HEADERS,
  IMPORT_INSTRUCTIONS_SHEET_NAME,
  IMPORT_SHEET_NAME,
  IMPORT_TEMPLATE_FILE_NAME,
  IMPORT_TEMPLATE_HREF,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
} from './importConstants'

export class ObjectiveImportFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ObjectiveImportFileError'
  }
}

export interface ObjectiveImportAnalysis {
  candidates: ObjectiveImportCandidate[]
  ignored: ObjectiveImportIgnoredRow[]
}

interface ExistingObjectives {
  official: readonly Objective[]
  custom: readonly CustomObjective[]
}

type ImportColumn = keyof typeof IMPORT_HEADERS

const UNREADABLE_FILE_MESSAGE =
  'Le fichier Excel n’a pas pu être lu. Vérifie qu’il s’agit bien du modèle Petite pousse.'
const MISSING_SHEET_MESSAGE =
  'Le fichier ne contient pas la feuille « Objectifs ». Télécharge le modèle fourni.'
const EXISTING_DUPLICATE_REASON = 'Déjà présent dans l’application.'
const LEVEL_CHOICES_MESSAGE = 'Choisis parmi PS, MS ou GS.'
const DOMAIN_CHOICES = DOMAINS.map((domain) => domain.label).join(', ')

const EXAMPLE_COLUMN: Record<AgeBand, ImportColumn> = {
  before4: 'exampleBefore4',
  from4: 'exampleFrom4',
  from5: 'exampleFrom5',
}

/** Refuse un fichier dont l’extension ou la taille ne correspond pas au modèle. */
export function validateImportFile(file: Pick<File, 'name' | 'size'>): void {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new ObjectiveImportFileError('Le fichier doit être au format .xlsx.')
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new ObjectiveImportFileError('Le fichier ne doit pas dépasser 5 Mo.')
  }
}

/** Convertit une cellule de feuille en texte nettoyé ; une cellule vide devient ''. */
function cellText(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value).trim()
}

/** Normalise un en-tête : casse, accents et espaces répétés ignorés. */
function normalizeHeader(value: unknown): string {
  return normalizeSearch(cellText(value)).replace(/\s+/g, ' ')
}

/** Associe chaque colonne attendue à son index dans la feuille, ordre libre. */
function locateColumns(headerRow: readonly unknown[]): Record<ImportColumn, number> {
  const headerIndexes = new Map<string, number>()
  headerRow.forEach((cell, index) => {
    const normalized = normalizeHeader(cell)
    if (normalized !== '' && !headerIndexes.has(normalized)) {
      headerIndexes.set(normalized, index)
    }
  })

  const columns = {} as Record<ImportColumn, number>
  const missing: string[] = []
  for (const key of Object.keys(IMPORT_HEADERS) as ImportColumn[]) {
    const headerName = IMPORT_HEADERS[key]
    const index = headerIndexes.get(normalizeHeader(headerName))
    if (index === undefined) {
      missing.push(headerName)
    } else {
      columns[key] = index
    }
  }

  if (missing.length > 0) {
    throw new ObjectiveImportFileError(
      `Le fichier ne contient pas toutes les colonnes attendues. Colonnes manquantes : ${missing.join(', ')}.`,
    )
  }

  return columns
}

function resolveDomain(raw: string): Domain['id'] | null {
  const normalized = normalizeSearch(raw)
  const domain = DOMAINS.find(
    (candidate) =>
      normalizeSearch(candidate.id) === normalized ||
      normalizeSearch(candidate.label) === normalized,
  )
  return domain?.id ?? null
}

function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value)
}

/**
 * Analyse une ligne non vide et renvoie soit le candidat prêt à importer, soit
 * le premier motif d’ignorance rencontré.
 */
function analyzeRow(
  row: readonly unknown[],
  rowNumber: number,
  columns: Record<ImportColumn, number>,
  existing: ExistingObjectives,
  seenRows: Map<Domain['id'], Map<string, number>>,
): ObjectiveImportCandidate | ObjectiveImportIgnoredRow {
  const valueAt = (column: ImportColumn): string => cellText(row[columns[column]])
  const label = valueAt('label')
  const ignored = (reason: string): ObjectiveImportIgnoredRow => ({
    row: rowNumber,
    label,
    reason,
  })

  if (label === '') {
    return ignored('L’intitulé est obligatoire.')
  }
  if (label.length > MAX_OBJECTIVE_LABEL_LENGTH) {
    return ignored(
      `L’intitulé ne peut pas dépasser ${MAX_OBJECTIVE_LABEL_LENGTH} caractères.`,
    )
  }

  const rawDomain = valueAt('domain')
  if (rawDomain === '') {
    return ignored(`Le domaine est obligatoire. Choisis parmi : ${DOMAIN_CHOICES}.`)
  }
  const domainId = resolveDomain(rawDomain)
  if (domainId === null) {
    return ignored(`Domaine inconnu : « ${rawDomain} ». Choisis parmi : ${DOMAIN_CHOICES}.`)
  }

  const rawLevels = valueAt('levels')
  const tokens = rawLevels.split(/[;,/\s]+/).filter((token) => token !== '')
  if (tokens.length === 0) {
    return ignored(`Le niveau est obligatoire. ${LEVEL_CHOICES_MESSAGE}`)
  }

  const selectedBands = new Set<AgeBand>()
  for (const token of tokens) {
    const section = token.toUpperCase()
    if (!isSection(section)) {
      return ignored(`Niveau inconnu : « ${token} ». ${LEVEL_CHOICES_MESSAGE}`)
    }
    selectedBands.add(ageBandForSection(section))
  }

  const examples: Partial<Record<AgeBand, string>> = {}
  for (const band of AGE_BANDS) {
    const example = valueAt(EXAMPLE_COLUMN[band])
    if (example === '') {
      continue
    }
    const section = sectionForAgeBand(band)
    if (!selectedBands.has(band)) {
      return ignored(
        `L’exemple en ${section} ne peut pas être renseigné : le niveau ${section} n’est pas sélectionné.`,
      )
    }
    if (example.length > MAX_OBJECTIVE_EXAMPLE_LENGTH) {
      return ignored(
        `L’exemple en ${section} ne peut pas dépasser ${MAX_OBJECTIVE_EXAMPLE_LENGTH} caractères.`,
      )
    }
    examples[band] = example
  }

  const input = cleanCustomObjectiveInput({
    label,
    domainId,
    ageBands: [...selectedBands],
    examples,
  })

  const key = objectiveDuplicateKey(input.label)
  const matchesExisting = (objective: Objective): boolean =>
    objective.domainId === input.domainId && objectiveDuplicateKey(objective.label) === key
  if (existing.official.some(matchesExisting) || existing.custom.some(matchesExisting)) {
    return ignored(EXISTING_DUPLICATE_REASON)
  }

  const seenInDomain = seenRows.get(input.domainId)
  const previousRow = seenInDomain?.get(key)
  if (previousRow !== undefined) {
    return ignored(`Doublon dans le fichier (déjà ligne ${previousRow}).`)
  }
  if (seenInDomain === undefined) {
    seenRows.set(input.domainId, new Map([[key, rowNumber]]))
  } else {
    seenInDomain.set(key, rowNumber)
  }

  return { row: rowNumber, input }
}

/**
 * Analyse les lignes d’une feuille (en-tête en ligne 1) et sépare les lignes
 * valides des lignes ignorées, avec leur numéro de ligne Excel.
 */
export function analyzeObjectiveRows(
  rows: readonly (readonly unknown[])[],
  existing: ExistingObjectives,
): ObjectiveImportAnalysis {
  const [headerRow, ...dataRows] = rows
  const columns = locateColumns(headerRow ?? [])

  const nonEmptyRows: { row: readonly unknown[]; rowNumber: number }[] = []
  dataRows.forEach((row, index) => {
    if (row.some((cell) => cellText(cell) !== '')) {
      nonEmptyRows.push({ row, rowNumber: index + 2 })
    }
  })

  if (nonEmptyRows.length > MAX_IMPORT_ROWS) {
    throw new ObjectiveImportFileError(
      'Le fichier contient plus de 1 000 lignes d’objectifs.',
    )
  }

  const candidates: ObjectiveImportCandidate[] = []
  const ignored: ObjectiveImportIgnoredRow[] = []
  const seenRows = new Map<Domain['id'], Map<string, number>>()

  for (const { row, rowNumber } of nonEmptyRows) {
    const result = analyzeRow(row, rowNumber, columns, existing, seenRows)
    if ('reason' in result) {
      ignored.push(result)
    } else {
      candidates.push(result)
    }
  }

  return { candidates, ignored }
}

async function readWorkbookRows(
  file: File,
): Promise<readonly (readonly unknown[])[]> {
  const { readSheet, SheetNotFoundError } = await import('read-excel-file/browser')
  try {
    return await readSheet(file, IMPORT_SHEET_NAME)
  } catch (caught) {
    if (caught instanceof SheetNotFoundError) {
      throw new ObjectiveImportFileError(MISSING_SHEET_MESSAGE)
    }
    throw new ObjectiveImportFileError(UNREADABLE_FILE_MESSAGE)
  }
}

/** Valide le fichier, lit la feuille « Objectifs » et analyse ses lignes. */
export async function analyzeObjectiveWorkbook(
  file: File,
  existing: ExistingObjectives,
): Promise<ObjectiveImportAnalysis> {
  validateImportFile(file)
  const rows = await readWorkbookRows(file)
  return analyzeObjectiveRows(rows, existing)
}
