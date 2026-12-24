import _ from 'lodash'
import type { ClashInstance, Config } from '../config.js'
import { THIRD_PARTY_PROXY_TYPES } from '../constants.js'
import { ClashClient } from '../http.js'
import { InfluxClient } from '../influx.js'
import { logger } from '../logger.js'
import type { Group, Proxy } from '../types.js'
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

const testProxy = async (
  instanceName: string,
  proxy: Proxy | Group,
  clashClient: ClashClient,
  influxClient: InfluxClient
) => {
  const label = `[${instanceName}] ${proxy.name}`
  const target = { instance: instanceName, name: proxy.name, type: proxy.type }

  logger.info(`Testing delay for ${label}...`)

  try {
    const { min, max, avg } = await testDelay(clashClient, proxy.name)

    logger.info(`Delay for ${label}: min ${min}ms, max ${max}ms, avg ${avg}ms`)

    await influxClient.recordDelay(target, { min, max, avg })
  } catch (error) {
    if (error instanceof Error) {
      logger.error(`Delay test failed for ${label}: ${error.message}`)
      await influxClient.recordDelay(target, { min: 0, max: 0, avg: 0 })
    }
  }
}

const testInstance = async (
  instance: ClashInstance,
  influxClient: InfluxClient
) => {
  const clashClient = ClashClient.createClient(instance)
  const proxies = await getThirdPartyProxies(clashClient)

  logger.info(`[${instance.name}] Testing ${proxies.length} proxies...`)

  for (const proxy of proxies) {
    await testProxy(instance.name, proxy, clashClient, influxClient)
  }
}

export default async function ({ config }: { config: Config; cwd: string }) {
  const influxClient = InfluxClient.createClient(config.influx)
  const failedInstances: string[] = []

  await Promise.all(
    config.clash.map(async (instance) => {
      try {
        await testInstance(instance, influxClient)
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)

        logger.error(`[${instance.name}] Instance test failed: ${reason}`)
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
