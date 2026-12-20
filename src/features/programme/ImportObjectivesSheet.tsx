import { useEffect, useId, useRef, useState } from 'react'
import { importCustomObjectives } from '@/db/customObjectives'
import { referential, sectionForAgeBand } from '@/domain/referential'
import type { CustomObjective, Domain } from '@/domain/types'
import { plural } from '@/lib/text'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/icons'
import { Sheet } from '@/ui/Sheet'
import { SheetActions } from '@/ui/SheetActions'
import {
  IMPORT_TEMPLATE_FILE_NAME,
  IMPORT_TEMPLATE_HREF,
  ObjectiveImportFileError,
  analyzeObjectiveWorkbook,
} from './importObjectives'
import type {
  ObjectiveImportAnalysis,
  ObjectiveImportIgnoredRow,
} from './importObjectives'
import styles from './programme.module.css'

const UNREADABLE_FILE_MESSAGE =
  'Le fichier Excel n’a pas pu être lu. Vérifie qu’il s’agit bien du modèle Petite pousse.'
const IMPORT_ERROR_MESSAGE = 'L’import n’a pas pu être enregistré. Réessaie.'
const UNTITLED_ROW = '“sans intitulé”'

type ImportStep = 'choose' | 'reading' | 'review' | 'result'

export interface ImportObjectivesSheetProps {
  open: boolean
  customObjectives: CustomObjective[]
  onClose: () => void
}

function domainLabel(domainId: Domain['id']): string {
  return (
    referential.domains.find((domain) => domain.id === domainId)?.label ?? domainId
  )
}

function ignoredRowText(row: ObjectiveImportIgnoredRow): string {
  const label = row.label.trim() === '' ? UNTITLED_ROW : row.label
  return `Ligne ${row.row} — ${label} : ${row.reason}`
}

/** Liste des lignes écartées, partagée par l’aperçu et le résultat. */
function IgnoredRows({ rows }: { rows: readonly ObjectiveImportIgnoredRow[] }) {
  if (rows.length === 0) return null

  return (
    <section className={styles.importSection}>
      <h3 className={styles.importSectionTitle}>Lignes ignorées</h3>
      <ul className={styles.importList} aria-label="Lignes ignorées" tabIndex={0}>
        {rows.map((row) => (
          <li key={row.row} className={styles.ignoredItem}>
            {ignoredRowText(row)}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Feuille d’import d’objectifs personnalisés depuis un fichier Excel :
 * choix du fichier, aperçu avant confirmation, puis résultat.
 */
export function ImportObjectivesSheet({
  open,
  customObjectives,
  onClose,
}: ImportObjectivesSheetProps) {
  const fileInputId = useId()
  const contentRef = useRef<HTMLDivElement>(null)
  const previousStepRef = useRef<ImportStep>('choose')
  const [step, setStep] = useState<ImportStep>('choose')
  const [analysis, setAnalysis] = useState<ObjectiveImportAnalysis>()
  const [importedCount, setImportedCount] = useState(0)
  const [resultIgnored, setResultIgnored] = useState<ObjectiveImportIgnoredRow[]>([])
  const [fileError, setFileError] = useState<string>()
  const [importError, setImportError] = useState<string>()
  const [importing, setImporting] = useState(false)

  // Chaque changement d’étape démonte le contrôle qui avait le focus (champ
  // fichier, bouton d’import) : on le ramène dans la feuille pour garder le
  // piège de focus actif.
  useEffect(() => {
    if (previousStepRef.current === step) return
    previousStepRef.current = step
    contentRef.current?.focus()
  }, [step])

  function handleRequestClose(): void {
    // Un import en cours ne doit pas être masqué avant son résultat.
    if (importing) return
    onClose()
  }

  async function handleFile(file: File): Promise<void> {
    setFileError(undefined)
    setImportError(undefined)
    setStep('reading')
    try {
      const next = await analyzeObjectiveWorkbook(file, {
        official: referential.objectives,
        custom: customObjectives,
      })
      setAnalysis(next)
      setStep('review')
    } catch (caught) {
      if (caught instanceof ObjectiveImportFileError) {
        setFileError(caught.message)
      } else {
        console.error('Lecture du fichier d’import impossible.', caught)
        setFileError(UNREADABLE_FILE_MESSAGE)
      }
      setStep('choose')
    }
  }

  function handleChooseAnother(): void {
    setAnalysis(undefined)
    setFileError(undefined)
    setImportError(undefined)
    setStep('choose')
  }

  async function handleImport(): Promise<void> {
    if (analysis === undefined || importing || analysis.candidates.length === 0) return

    setImporting(true)
    setImportError(undefined)
    try {
      const { imported, ignored } = await importCustomObjectives(analysis.candidates)
      setImportedCount(imported.length)
      setResultIgnored([...analysis.ignored, ...ignored])
      setStep('result')
    } catch (caught) {
      console.error('Import des objectifs impossible.', caught)
      setImportError(IMPORT_ERROR_MESSAGE)
    } finally {
      setImporting(false)
    }
  }

  return (
    <Sheet open={open} title="Importer des objectifs" onClose={handleRequestClose}>
      <div ref={contentRef} tabIndex={-1} className={styles.importContainer}>
        {step === 'choose' ? (
          <div className={styles.importBody}>
            <p className={styles.importLead}>
              Remplis le modèle Excel avec les objectifs qui ne figurent pas dans
              l’application. Une ligne par objectif.
            </p>

            <a
              className={styles.templateLink}
              href={IMPORT_TEMPLATE_HREF}
              download={IMPORT_TEMPLATE_FILE_NAME}
            >
              <Icon name="download" size={18} />
              Télécharger le modèle Excel
            </a>

            <div className={styles.formField}>
              <label className={styles.fileLabel} htmlFor={fileInputId}>
                Fichier Excel à importer
              </label>
              <input
                id={fileInputId}
                type="file"
                accept=".xlsx"
                className={styles.fileInput}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file === undefined) return
                  // Vide la sélection pour qu’un même fichier choisi à nouveau
                  // (après une erreur notamment) déclenche bien `change`.
                  event.currentTarget.value = ''
                  void handleFile(file)
                }}
              />
            </div>

            {fileError === undefined ? null : (
              <p className={styles.formError} role="alert">
                {fileError}
              </p>
            )}

            <SheetActions>
              <Button variant="ghost" fullWidth onClick={onClose}>
                Annuler
              </Button>
            </SheetActions>
          </div>
        ) : null}

        {step === 'reading' ? (
          <div className={styles.importBody}>
            <p className={styles.importStatus} role="status">
              Lecture du fichier…
            </p>
            <SheetActions>
              <Button variant="ghost" fullWidth onClick={onClose}>
                Annuler
              </Button>
            </SheetActions>
          </div>
        ) : null}

        {step === 'review' && analysis !== undefined ? (
          <div className={styles.importBody}>
            {analysis.candidates.length === 0 ? (
              <p className={styles.importEmpty}>
                Aucun objectif à importer dans ce fichier.
              </p>
            ) : (
              <p className={styles.importSummary}>
                {plural(
                  analysis.candidates.length,
                  'objectif prêt à être ajouté',
                  'objectifs prêts à être ajoutés',
                )}
              </p>
            )}
            {analysis.ignored.length > 0 ? (
              <p className={styles.importIgnoredCount}>
                {plural(
                  analysis.ignored.length,
                  'ligne ignorée',
                  'lignes ignorées',
                )}
              </p>
            ) : null}

            {analysis.candidates.length > 0 ? (
              <section className={styles.importSection}>
                <h3 className={styles.importSectionTitle}>Objectifs à ajouter</h3>
                <ul
                  className={styles.importList}
                  aria-label="Objectifs à ajouter"
                  tabIndex={0}
                >
                  {analysis.candidates.map((candidate) => (
                    <li key={candidate.row} className={styles.importItem}>
                      <span className={styles.importItemLabel}>
                        {candidate.input.label}
                      </span>
                      <span className={styles.importItemMeta}>
                        {domainLabel(candidate.input.domainId)} ·{' '}
                        {candidate.input.ageBands
                          .map((band) => sectionForAgeBand(band))
                          .join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <IgnoredRows rows={analysis.ignored} />

            {importing ? (
              <p className={styles.importStatus} role="status">
                Import en cours…
              </p>
            ) : null}
            {importError === undefined ? null : (
              <p className={styles.formError} role="alert">
                {importError}
              </p>
            )}

            <SheetActions>
              {analysis.candidates.length > 0 ? (
                <Button
                  variant="primary"
                  fullWidth
                  disabled={importing}
                  onClick={() => {
                    void handleImport()
                  }}
                >
                  Importer{' '}
                  {plural(analysis.candidates.length, 'objectif', 'objectifs')}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                fullWidth
                disabled={importing}
                onClick={handleChooseAnother}
              >
                Choisir un autre fichier
              </Button>
              <Button variant="ghost" fullWidth disabled={importing} onClick={onClose}>
                Annuler
              </Button>
            </SheetActions>
          </div>
        ) : null}

        {step === 'result' ? (
          <div className={styles.importBody}>
            <div className={styles.importResult} role="status">
              <p className={styles.importSummary}>
                {plural(importedCount, 'objectif importé', 'objectifs importés')}.
              </p>
              <IgnoredRows rows={resultIgnored} />
            </div>
            <SheetActions>
              <Button variant="primary" fullWidth onClick={onClose}>
                Terminer
              </Button>
            </SheetActions>
          </div>
        ) : null}
      </div>
    </Sheet>
  )
}
