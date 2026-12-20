import Dexie, { type EntityTable } from 'dexie'
import type {
  CaptureDraft,
  CustomObjective,
  HiddenObjective,
  Photo,
  SchoolYear,
  Settings,
  Student,
  Validation,
} from '@/domain/types'

/**
 * Nom stable de la base : il conditionne les sauvegardes et les migrations.
 * L'identifiant historique est conservé après le renommage de l'application
 * pour ne pas rendre invisibles les données déjà enregistrées sur les appareils.
 */
export const DB_NAME = 'carnet-de-reussites'

/** Les réglages sont une ligne unique, identifiée par cette clé fixe. */
export const SETTINGS_ID = 'app'

export type SettingsRecord = Settings & { id: typeof SETTINGS_ID }

export class PetitePousseDB extends Dexie {
  students!: EntityTable<Student, 'id'>
  schoolYears!: EntityTable<SchoolYear, 'id'>
  validations!: EntityTable<Validation, 'id'>
  photos!: EntityTable<Photo, 'id'>
  settings!: EntityTable<SettingsRecord, 'id'>
  drafts!: EntityTable<CaptureDraft, 'id'>
  customObjectives!: EntityTable<CustomObjective, 'id'>
  hiddenObjectives!: EntityTable<HiddenObjective, 'objectiveId'>

  constructor(name: string = DB_NAME) {
    super(name)

    this.version(1).stores({
      students: 'id, section, firstName',
      schoolYears: 'id, start',
      validations: 'id, studentId, objectiveId, date, schoolYearId, &[studentId+objectiveId]',
      photos: 'id, validationId',
      settings: 'id',
      drafts: 'id',
    })

    this.version(2).stores({
      customObjectives: 'id, domainId',
    })

    this.version(3).stores({
      hiddenObjectives: 'objectiveId',
    })
  }
}

export const db = new PetitePousseDB()

// Les tests E2E sèment et inspectent la base depuis la page. En production, la
// base reste invisible pour le code applicatif extérieur.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  const devWindow = window as unknown as { __petitePousseDb: PetitePousseDB }
  devWindow.__petitePousseDb = db
}
