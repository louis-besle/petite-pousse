// @vitest-environment node
import path from 'node:path'
import { readSheet } from 'read-excel-file/node'
import {
  IMPORT_HEADERS,
  IMPORT_INSTRUCTIONS_SHEET_NAME,
  IMPORT_SHEET_NAME,
} from './importConstants'

it('fournit le modèle Excel avec les bonnes feuilles et en-têtes', async () => {
  const file = path.resolve(process.cwd(), 'public/modele-objectifs-petite-pousse.xlsx')
  const rows = await readSheet(file, IMPORT_SHEET_NAME)
  expect(rows[0]).toEqual(Object.values(IMPORT_HEADERS))
  expect(
    rows.slice(1).filter((row) => row.some((cell) => cell != null && String(cell).trim() !== '')),
  ).toEqual([])

  const instructions = await readSheet(file, IMPORT_INSTRUCTIONS_SHEET_NAME)
  expect(instructions.length).toBeGreaterThan(0)
})
