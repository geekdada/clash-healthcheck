import { InfluxDB, Point, WriteApi } from '@influxdata/influxdb-client'
import { Config } from './config.js'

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
    proxyName: string,
    delay: {
      min: number
      max: number
      avg: number
    }
  ) {
    const point = new Point('delay')
      .tag('proxy', proxyName)
      .floatField('min', delay.min)
      .floatField('max', delay.max)
      .floatField('avg', delay.avg)

    this.#writeApi.writePoint(point)
  }

  public async close() {
    await this.#writeApi.close()
  }

  static createClient(influxConfig: Config['influx']) {
    return new InfluxClient(influxConfig)
  }
}
