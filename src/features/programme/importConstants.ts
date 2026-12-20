export const IMPORT_SHEET_NAME = 'Objectifs'
export const IMPORT_INSTRUCTIONS_SHEET_NAME = 'Mode d’emploi'

export const IMPORT_HEADERS = {
  label: 'Intitulé',
  domain: 'Domaine',
  levels: 'Niveaux',
  exampleBefore4: 'Exemple PS',
  exampleFrom4: 'Exemple MS',
  exampleFrom5: 'Exemple GS',
} as const

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024
export const MAX_IMPORT_ROWS = 1000

export const IMPORT_TEMPLATE_FILE_NAME = 'modele-objectifs-petite-pousse.xlsx'
export const IMPORT_TEMPLATE_HREF = '/modele-objectifs-petite-pousse.xlsx'
