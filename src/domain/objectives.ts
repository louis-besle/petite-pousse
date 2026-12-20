import { normalizeSearch } from '@/lib/text'
import { AGE_BANDS, sectionForAgeBand } from './referential'
import type { AgeBand, CustomObjective, Domain, Objective } from './types'

export const CUSTOM_OBJECTIVE_SOURCE = {
  bo: 'Objectif ajouté par l’enseignant',
} as const

export const MAX_OBJECTIVE_LABEL_LENGTH = 160
export const MAX_OBJECTIVE_EXAMPLE_LENGTH = 200

export interface CustomObjectiveInput {
  label: string
  domainId: Domain['id']
  ageBands: AgeBand[]
  examples: Partial<Record<AgeBand, string>>
}

/** Ligne valide d’un import d’objectifs personnalisés, avec son numéro de ligne. */
export interface ObjectiveImportCandidate {
  row: number
  input: CustomObjectiveInput
}

/** Ligne ignorée d’un import, avec son numéro de ligne et le motif du refus. */
export interface ObjectiveImportIgnoredRow {
  row: number
  label: string
  reason: string
}

export function isCustomObjective(objective: Pick<Objective, 'id'>): boolean {
  return objective.id.startsWith('custom-')
}

export function mergeObjectives(
  official: Objective[],
  custom: CustomObjective[],
): Objective[] {
  const sortedCustom = [...custom].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
    return a.id.localeCompare(b.id)
  })

  return [...official, ...sortedCustom]
}

/** Clé de comparaison d’un intitulé : casse, accents, apostrophes et espaces répétés ignorés. */
export function objectiveDuplicateKey(value: string): string {
  return normalizeSearch(value)
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
}

/** Déduplique les tranches d’âge et les remet dans l’ordre officiel. */
function normalizeAgeBands(ageBands: AgeBand[]): AgeBand[] {
  const bands = new Set(ageBands)
  return AGE_BANDS.filter((band) => bands.has(band))
}

/**
 * Applique les règles métier sur une saisie : intitulé, tranches d’âge puis
 * exemples facultatifs. Renvoie les valeurs nettoyées, prêtes à être
 * enregistrées.
 */
export function cleanCustomObjectiveInput(
  input: CustomObjectiveInput,
): CustomObjectiveInput {
  const label = input.label.trim()
  if (label === '') {
    throw new Error('L’intitulé est obligatoire.')
  }
  if (label.length > MAX_OBJECTIVE_LABEL_LENGTH) {
    throw new Error(
      `L’intitulé ne peut pas dépasser ${MAX_OBJECTIVE_LABEL_LENGTH} caractères.`,
    )
  }

  const ageBands = normalizeAgeBands(input.ageBands)
  if (ageBands.length === 0) {
    throw new Error('Choisis au moins un niveau.')
  }

  const examples: Partial<Record<AgeBand, string>> = {}
  for (const band of ageBands) {
    // L’exemple est facultatif : une tranche laissée vide n’est pas enregistrée.
    const example = (input.examples[band] ?? '').trim()
    if (example === '') {
      continue
    }
    if (example.length > MAX_OBJECTIVE_EXAMPLE_LENGTH) {
      throw new Error(
        `L’exemple en ${sectionForAgeBand(band)} ne peut pas dépasser ${MAX_OBJECTIVE_EXAMPLE_LENGTH} caractères.`,
      )
    }
    examples[band] = example
  }

  return { label, domainId: input.domainId, ageBands, examples }
}
