/** Sections de la classe, dans l'ordre officiel (petite, moyenne, grande). */
export const SECTIONS = ['PS', 'MS', 'GS'] as const

export type Section = (typeof SECTIONS)[number]
export type AgeBand = 'before4' | 'from4' | 'from5'

export interface Student {
  id: string
  firstName: string
  lastNameInitial?: string // optionnel, pour le PDF
  section: Section
  createdAt: string // ISO
}

export interface SchoolYear {
  id: string // "2026-2027"
  start: string // YYYY-MM-DD, 1er septembre
  period1End: string // YYYY-MM-DD, date de changement de semestre
  period2End: string // YYYY-MM-DD, fin du bilan 2
}

export interface Domain {
  id: 'langage' | 'maths' | 'corps' | 'arts' | 'temps' | 'vivant' | 'evar'
  label: string
  longLabel: string
  order: number
}

export interface Competency {
  id: string
  domainId: Domain['id']
  label: string
}

export interface Objective {
  id: string
  competencyId: string
  domainId: Domain['id']
  label: string
  ageBands: AgeBand[]
  examples: Partial<Record<AgeBand, string>>
  source: { bo: string; page?: number; table?: string }
}

/** Objectif ajouté par l'enseignante, stocké hors du référentiel officiel. */
export interface CustomObjective extends Objective {
  createdAt: string
  updatedAt: string
}

/** Objectif masqué par l’enseignante, officiel ou personnalisé. */
export interface HiddenObjective {
  objectiveId: string
  hiddenAt: string
}

export interface ValidationSnapshot {
  objectiveLabel: string
  domainId: Domain['id']
  domainLabel: string
  ageBand: AgeBand
  example?: string
  referentialVersion: string
}

export interface Validation {
  id: string
  studentId: string
  objectiveId: string
  schoolYearId: string
  date: string // YYYY-MM-DD
  photoId?: string
  snapshot: ValidationSnapshot
  createdAt: string
}

export interface Photo {
  id: string
  validationId: string
  full: Blob
  thumb: Blob
  width: number
  height: number
  mime: 'image/jpeg'
  createdAt: string
}

export interface Settings {
  schoolName: string
  className: string
  teacherName: string
  currentSchoolYearId: string
  lastBackupAt?: string
  lastBackupValidationCount: number
  referentialVersion: string
  schemaVersion: number
}

export interface CompressedPhoto {
  full: Blob
  thumb: Blob
  width: number
  height: number
  mime: 'image/jpeg'
}

/**
 * Brouillon de capture : l'élève choisi et, une fois la photo prise, ses
 * données compressées. Une seule ligne, toujours identifiée par `'current'`,
 * pour qu'un rechargement iOS reprenne le parcours sans perdre la photo.
 */
export interface CaptureDraft {
  id: 'current'
  studentId: string
  full?: Blob
  thumb?: Blob
  width?: number
  height?: number
  createdAt: string
}
