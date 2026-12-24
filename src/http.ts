import got, { Got } from 'got'
import HttpAgent, { HttpsAgent } from 'agentkeepalive'

import { ClashInstance } from './config.js'
import {
  CLASH_ROUTES,
  DELAY_TEST_TIMEOUT,
  DELAY_TEST_URL,
  REQUEST_TIMEOUT,
} from './constants.js'
import { DelayResponse, ProxiesResponse } from './types.js'

export class ClashClient {
  #client: Got

  constructor(clashConfig: ClashInstance) {
    const agentOptions = {
      keepAlive: true,
      maxSockets: clashConfig.concurrency,
    }

    this.#client = got.extend({
      prefixUrl: `${clashConfig.ssl ? 'https' : 'http'}://${clashConfig.host}:${
        clashConfig.port
      }`,
      responseType: 'json',
      headers: {
        Authorization: `Bearer ${clashConfig.secret}`,
      },
      agent: {
        http: new HttpAgent(agentOptions),
        https: new HttpsAgent(agentOptions),
      },
      retry: {
        limit: 0,
      },
      timeout: {
        request: REQUEST_TIMEOUT,
      },
    })
  }

  public async getProxies(): Promise<ProxiesResponse> {
    return this.#client.get(CLASH_ROUTES.PROXIES).json<ProxiesResponse>()
  }

  public async getDelay(proxyName: string): Promise<DelayResponse> {
    return this.#client
      .get(CLASH_ROUTES.DELAY(proxyName), {
        searchParams: {
          timeout: DELAY_TEST_TIMEOUT,
          url: DELAY_TEST_URL,
        },
      })
      .json<DelayResponse>()
  }

  static createClient(clashConfig: ClashInstance) {
    return new ClashClient(clashConfig)
  }
}
