import { act, renderHook, waitFor } from '@testing-library/react'
import { db } from './db'
import { hideObjective, unhideObjective, useHiddenObjectiveIds } from './hiddenObjectives'

describe('hiddenObjectives', () => {
  it('masque puis démasque un objectif, de façon idempotente', async () => {
    await hideObjective('lang-vocabulaire-01')
    await hideObjective('lang-vocabulaire-01')
    expect(await db.hiddenObjectives.count()).toBe(1)
    expect((await db.hiddenObjectives.get('lang-vocabulaire-01'))?.hiddenAt).toEqual(expect.any(String))

    await unhideObjective('lang-vocabulaire-01')
    expect(await db.hiddenObjectives.count()).toBe(0)
    await expect(unhideObjective('inconnu')).resolves.toBeUndefined()
  })

  it('expose les identifiants masqués en direct', async () => {
    const { result } = renderHook(() => useHiddenObjectiveIds())
    await waitFor(() => expect(result.current).toEqual(new Set()))

    await act(async () => {
      await hideObjective('lang-vocabulaire-01')
    })
    await waitFor(() => expect(result.current).toEqual(new Set(['lang-vocabulaire-01'])))

    await act(async () => {
      await unhideObjective('lang-vocabulaire-01')
    })
    await waitFor(() => expect(result.current).toEqual(new Set()))
  })
})
