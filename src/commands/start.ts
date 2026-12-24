import _ from 'lodash'
import pLimit from 'p-limit'
import type { ClashInstance, Config } from '../config.js'
import { THIRD_PARTY_PROXY_TYPES } from '../constants.js'
import { ClashClient } from '../http.js'
import { InfluxClient } from '../influx.js'
import { logger } from '../logger.js'
import type { DelayStats, Group, Proxy } from '../types.js'
import { getErrorMessage } from '../utils/error.js'
import { testDelay } from '../utils/proxy.js'

const getThirdPartyProxies = async (clashClient: ClashClient) => {
  const { proxies } = await clashClient.getProxies()

  return _.chain(Object.keys(proxies))
    .filter((name) =>
      THIRD_PARTY_PROXY_TYPES.includes(proxies[name].type as any)
    )
    .map((name) => proxies[name])
    .value()
}

const logDelay = (
  label: string,
  { min, max, avg, loss }: DelayStats,
  errors: string[]
) => {
  const reasons = errors.join('; ')

  if (loss === 1) {
    logger.error(`Delay test failed for ${label}: ${reasons}`)
    return
  }

  logger.info(`Delay for ${label}: min ${min}ms, max ${max}ms, avg ${avg}ms`)

  if (loss > 0) {
    logger.warn(`Lost ${loss * 100}% of tries for ${label}: ${reasons}`)
  }
}

const testProxy = async (
  instanceName: string,
  proxy: Proxy | Group,
  clashClient: ClashClient,
  influxClient: InfluxClient
) => {
  const label = `[${instanceName}] ${proxy.name}`
  const target = { instance: instanceName, name: proxy.name, type: proxy.type }

  logger.info(`Testing delay for ${label}...`)

  const { stats, errors } = await testDelay(clashClient, proxy.name)

  logDelay(label, stats, errors)
  await influxClient.recordDelay(target, stats)
}

const testInstance = async (
  instance: ClashInstance,
  influxClient: InfluxClient
) => {
  const clashClient = ClashClient.createClient(instance)
  const proxies = await getThirdPartyProxies(clashClient)

  logger.info(`[${instance.name}] Testing ${proxies.length} proxies...`)

  const limit = pLimit(instance.concurrency)

  await Promise.all(
    proxies.map((proxy) =>
      limit(() => testProxy(instance.name, proxy, clashClient, influxClient))
    )
  )
}

export default async function ({ config }: { config: Config; cwd: string }) {
  const influxClient = InfluxClient.createClient(config.influx)
  const failedInstances: string[] = []

  await Promise.all(
    config.clash.map(async (instance) => {
      try {
        await testInstance(instance, influxClient)
      } catch (error) {
        logger.error(
          `[${instance.name}] Instance test failed: ${getErrorMessage(error)}`
        )
        failedInstances.push(instance.name)
      }
    })
  )

  await influxClient.close()

  if (failedInstances.length > 0) {
    throw new Error(`Failed Clash instances: ${failedInstances.join(', ')}`)
  }

  logger.info('Done.')
}
