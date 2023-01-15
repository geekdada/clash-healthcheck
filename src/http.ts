import got, { Got } from 'got'
import HttpAgent, { HttpsAgent } from 'agentkeepalive'

import { Config } from './config.js'
import {
  CLASH_ROUTES,
  DELAY_TEST_TIMEOUT,
  DELAY_TEST_URL,
} from './constants.js'
import { DelayResponse, ProxiesResponse } from './types.js'

const liveOption = {
  keepAlive: true,
  maxSockets: 10,
}

export class ClashClient {
  #client: Got

  constructor(clashConfig: Config['clash']) {
    this.#client = got.extend({
      prefixUrl: `${clashConfig.ssl ? 'https' : 'http'}://${clashConfig.host}:${
        clashConfig.port
      }`,
      responseType: 'json',
      headers: {
        Authorization: `Bearer ${clashConfig.secret}`,
      },
      agent: {
        http: new HttpAgent(liveOption),
        https: new HttpsAgent(liveOption),
      },
      retry: {
        limit: 0,
      },
    })
  }

  public async getProxies(): Promise<ProxiesResponse> {
    return this.#client.get(CLASH_ROUTES.PROXIES).json<ProxiesResponse>()
  }

  public async getDelay(proxyName: string): Promise<DelayResponse> {
    return this.#client
      .get({
        url: CLASH_ROUTES.DELAY(proxyName),
        searchParams: {
          timeout: DELAY_TEST_TIMEOUT,
          url: DELAY_TEST_URL,
        },
      })
      .json<DelayResponse>()
  }

  static createClient(clashConfig: Config['clash']) {
    return new ClashClient(clashConfig)
  }
}
