import { InfluxDB, Point, WriteApi } from '@influxdata/influxdb-client'
import { Config } from './config.js'
import type { DelayStats } from './types.js'

export class InfluxClient {
  #client: InfluxDB
  #writeApi: WriteApi

  constructor(influxConfig: Config['influx']) {
    this.#client = new InfluxDB({
      url: influxConfig.url,
      token: influxConfig.token,
    })
    this.#writeApi = this.#client.getWriteApi(
      influxConfig.org,
      influxConfig.bucket,
      'ms'
    )
  }

  public async recordDelay(
    proxy: {
      instance: string
      name: string
      type: string
    },
    delay: DelayStats
  ) {
    const point = new Point('delay')
      .tag('instance', proxy.instance)
      .tag('proxy', `${proxy.name} - ${proxy.type}`)
      .floatField('min', delay.min)
      .floatField('max', delay.max)
      .floatField('avg', delay.avg)
      .floatField('loss', delay.loss)

    this.#writeApi.writePoint(point)
  }

  public async close() {
    await this.#writeApi.close()
  }

  static createClient(influxConfig: Config['influx']) {
    return new InfluxClient(influxConfig)
  }
}
