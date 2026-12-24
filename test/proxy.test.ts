import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { testDelay } from '../src/utils/proxy.js'

const clientReturning = (results: (number | Error)[]) => {
  const pending = [...results]

  return {
    getDelay: async () => {
      const result = pending.shift()
      if (typeof result !== 'number') throw result

      return { delay: result }
    },
  }
}

const timeout = new Error('timeout')

describe('testDelay', { concurrency: true }, () => {
  test('summarizes successful tries', async () => {
    const result = await testDelay(clientReturning([10, 20, 30, 41]), 'a')

    assert.deepEqual(result, {
      stats: { min: 10, max: 41, avg: 25, loss: 0 },
      errors: [],
    })
  })

  test('keeps successful tries when one fails', async () => {
    const result = await testDelay(clientReturning([10, timeout, 20, 30]), 'a')

    assert.deepEqual(result, {
      stats: { min: 10, max: 30, avg: 20, loss: 0.25 },
      errors: ['timeout'],
    })
  })

  test('reports zero delay and full loss when every try fails', async () => {
    const client = clientReturning([timeout, timeout, timeout, timeout])

    assert.deepEqual(await testDelay(client, 'a'), {
      stats: { min: 0, max: 0, avg: 0, loss: 1 },
      errors: ['timeout'],
    })
  })
})
