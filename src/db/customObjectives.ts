import { useLiveQuery } from 'dexie-react-hooks'
import {
  CUSTOM_OBJECTIVE_SOURCE,
  cleanCustomObjectiveInput,
  mergeObjectives,
  objectiveDuplicateKey,
} from '@/domain/objectives'
import type { CustomObjectiveInput } from '@/domain/objectives'
import { referential } from '@/domain/referential'
import type { CustomObjective, Domain, Objective } from '@/domain/types'
import { db } from './db'

export class DuplicateObjectiveError extends Error {
  constructor(message = 'Un objectif porte déjà cet intitulé dans ce domaine.') {
    super(message)
    this.name = 'DuplicateObjectiveError'
  }
}

const OBJECTIVE_NOT_FOUND_ERROR = 'Objectif introuvable.'

/**
 * Refuse un intitulé déjà porté dans le même domaine, qu’il soit officiel ou
 * personnalisé. L’identifiant en cours d’édition est ignoré pour permettre de
 * conserver son propre intitulé.
 */
async function ensureNoDuplicate(
  label: string,
  domainId: Domain['id'],
  excludeId?: string,
): Promise<void> {
  const key = objectiveDuplicateKey(label)

  const officialDuplicate = referential.objectives.some(
    (objective) =>
      objective.domainId === domainId &&
      objectiveDuplicateKey(objective.label) === key,
  )
  if (officialDuplicate) {
    throw new DuplicateObjectiveError()
  }

  const custom = await db.customObjectives.where('domainId').equals(domainId).toArray()
  const customDuplicate = custom.some(
    (objective) =>
      objective.id !== excludeId && objectiveDuplicateKey(objective.label) === key,
  )
  if (customDuplicate) {
    throw new DuplicateObjectiveError()
  }
}

/** Crée un objectif personnalisé et renvoie la ligne réellement enregistrée. */
export async function createCustomObjective(
  input: CustomObjectiveInput,
): Promise<CustomObjective> {
  const cleaned = cleanCustomObjectiveInput(input)

  return db.transaction('rw', db.customObjectives, async () => {
    // Contrôle et insertion dans la même transaction : deux onglets ne peuvent
    // pas enregistrer le même intitulé en même temps.
    await ensureNoDuplicate(cleaned.label, cleaned.domainId)

    const now = new Date().toISOString()
    const record: CustomObjective = {
      id: `custom-${crypto.randomUUID()}`,
      competencyId: 'custom',
      domainId: cleaned.domainId,
      label: cleaned.label,
      ageBands: cleaned.ageBands,
      examples: cleaned.examples,
      source: CUSTOM_OBJECTIVE_SOURCE,
      createdAt: now,
      updatedAt: now,
    }

    await db.customObjectives.add(record)
    return record
  })
}

/**
 * Modifie un objectif personnalisé existant. L’identifiant et la date de
 * création sont conservés, la date de modification est réécrite.
 */
export async function updateCustomObjective(
  id: string,
  input: CustomObjectiveInput,
): Promise<void> {
  await db.transaction('rw', db.customObjectives, async () => {
    const existing = await db.customObjectives.get(id)
    if (!existing) {
      throw new Error(OBJECTIVE_NOT_FOUND_ERROR)
    }

    const cleaned = cleanCustomObjectiveInput(input)
    await ensureNoDuplicate(cleaned.label, cleaned.domainId, id)

    await db.customObjectives.put({
      ...existing,
      ...cleaned,
      updatedAt: new Date().toISOString(),
    })
  })
}

/**
 * Supprime un objectif personnalisé et son masquage éventuel ; les validations
 * ne sont jamais touchées.
 */
export async function deleteCustomObjective(id: string): Promise<void> {
  await db.transaction('rw', db.customObjectives, db.hiddenObjectives, async () => {
    await db.customObjectives.delete(id)
    await db.hiddenObjectives.delete(id)
  })
}

/** Objectifs personnalisés, triés par date de création puis par identifiant. */
export function useCustomObjectives(): CustomObjective[] | undefined {
  return useLiveQuery(
    async () => (await db.customObjectives.toArray()).sort((a, b) =>
      a.createdAt !== b.createdAt
        ? a.createdAt.localeCompare(b.createdAt)
        : a.id.localeCompare(b.id),
    ),
    [],
  )
}

/** Catalogue complet : les objectifs officiels puis les personnalisés. */
export function useObjectiveCatalog(): Objective[] | undefined {
  const custom = useCustomObjectives()
  return custom === undefined
    ? undefined
    : mergeObjectives(referential.objectives, custom)
}
