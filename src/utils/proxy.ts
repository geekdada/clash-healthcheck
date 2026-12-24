import _ from 'lodash'
import { DELAY_TEST_INTERVAL, DELAY_TEST_TRIES } from '../constants.js'
import type { ClashClient } from '../http.js'
import type { DelayStats } from '../types.js'
import { getErrorMessage } from './error.js'
import { sleep } from './sleep.js'

// A fully failed test keeps reporting 0 because existing dashboards rely on it.
const summarize = (delays: number[]): DelayStats => ({
  min: _.min(delays) ?? 0,
  max: _.max(delays) ?? 0,
  avg: delays.length > 0 ? Math.round(_.mean(delays)) : 0,
  loss: 1 - delays.length / DELAY_TEST_TRIES,
})

export const testDelay = async (
  client: Pick<ClashClient, 'getDelay'>,
  proxyName: string
) => {
  const delays: number[] = []
  const errors: string[] = []

  for (let i = 0; i < DELAY_TEST_TRIES; i++) {
    if (i > 0) {
      await sleep(DELAY_TEST_INTERVAL)
    }

    try {
      const { delay } = await client.getDelay(proxyName)
      delays.push(delay)
    } catch (error) {
      errors.push(getErrorMessage(error))
    }
  }

  return { stats: summarize(delays), errors: _.uniq(errors) }
}
