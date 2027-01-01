import { beforeEach, expect, test } from 'vitest'
import { cancel, loadOutbox, mergeSpends, storeOutbox, waitingTotal, type Waiting } from '@/lib/spends/outbox'
import type { Spend } from '@/lib/spends/types'

const spend = (n: number, change: Partial<Spend> = {}): Spend => ({
  id: `aaaaaaaa-0000-4000-8000-00000000000${n}`,
  category_id: 'cccccccc-0000-4000-8000-000000000001',
  amount_paise: n * 100,
  note: `spend ${n}`,
  spent_on: '2027-01-02',
  created_at: `2027-01-02T0${n}:00:00.000Z`,
  ...change,
})
const waiting = (n: number, change: Partial<Waiting> = {}): Waiting => ({ spend: spend(n), sent: false, cancelled: false, ...change })

const stored = new Map<string, string>()
beforeEach(() => {
  stored.clear()
  globalThis.localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  } as Storage
})

test('each person has their own waiting spends', () => {
  storeOutbox('asha', [waiting(1)])
  expect(loadOutbox('asha')).toEqual([waiting(1)])
  expect(loadOutbox('ravi')).toEqual([])
})

test('broken, odd or blocked storage is no reason to crash', () => {
  stored.set('outbox:asha', '{oops')
  expect(loadOutbox('asha')).toEqual([])
  stored.set('outbox:asha', JSON.stringify([waiting(1), { spend: { id: 'x' } }, null]))
  expect(loadOutbox('asha')).toEqual([waiting(1)])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked') } })
  expect(loadOutbox('asha')).toEqual([])
  expect(storeOutbox('asha', [waiting(1)])).toBe(false)
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: undefined })
})

test('saved and waiting spends make one list, newest first, each once', () => {
  const list = mergeSpends([spend(3), spend(1)], [waiting(2), waiting(3), { ...waiting(1), spend: spend(4, { spent_on: '2027-01-01' }) }])
  expect(list.map((item) => item.note)).toEqual(['spend 3', 'spend 2', 'spend 1', 'spend 4'])
})

test('a cancelled spend is hidden even if it was saved', () => {
  expect(mergeSpends([spend(1)], [waiting(1, { cancelled: true })])).toEqual([])
})

test('changes show before they are saved, in the right place', () => {
  const changes = new Map([[spend(1).id, null], [spend(2).id, spend(2, { spent_on: '2027-01-01' })], [spend(4).id, spend(4)]])
  expect(mergeSpends([spend(3), spend(2), spend(1)], [], changes)).toEqual([
    spend(4), spend(3), spend(2, { spent_on: '2027-01-01' }),
  ])
})

test('cancelling forgets a spend never sent, but remembers to delete one that was', () => {
  expect(cancel([waiting(1), waiting(2)], spend(1).id)).toEqual([waiting(2)])
  expect(cancel([waiting(1, { sent: true })], spend(1).id)).toEqual([waiting(1, { sent: true, cancelled: true })])
})

test('the month’s total counts each waiting spend once', () => {
  const month = { first: '2027-01-01', last: '2027-01-31' }
  expect(waitingTotal([], [waiting(2)], month)).toBe(200)
  expect(waitingTotal([spend(2)], [waiting(2)], month)).toBe(0)
  expect(waitingTotal([spend(2)], [waiting(2, { cancelled: true })], month)).toBe(-200)
  expect(waitingTotal([], [waiting(2, { cancelled: true })], month)).toBe(0)
  expect(waitingTotal([], [{ ...waiting(2), spend: spend(2, { spent_on: '2026-12-31' }) }], month)).toBe(0)
})
