import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

/** Masque un objectif ; masquer à nouveau réécrit simplement la date. */
export async function hideObjective(objectiveId: string): Promise<void> {
  await db.hiddenObjectives.put({
    objectiveId,
    hiddenAt: new Date().toISOString(),
  })
}

/** Démasque un objectif ; un objectif inconnu est ignoré. */
export async function unhideObjective(objectiveId: string): Promise<void> {
  await db.hiddenObjectives.delete(objectiveId)
}

/** Identifiants des objectifs masqués, mis à jour en direct. */
export function useHiddenObjectiveIds(): ReadonlySet<string> | undefined {
  return useLiveQuery(
    async () =>
      new Set((await db.hiddenObjectives.toArray()).map((row) => row.objectiveId)),
    [],
  )
}
