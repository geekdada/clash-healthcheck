import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'

import { ClashClient } from '../src/http.js'

test('times out when Clash accepts a request but never responds', async (t) => {
  const server = createServer(() => {})
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve())
  )
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  const client = ClashClient.createClient({
    name: 'hung',
    host: '127.0.0.1',
    port: (server.address() as AddressInfo).port,
    secret: 's',
    ssl: false,
    concurrency: 1,
  })

  await assert.rejects(client.getDelay('a'), { name: 'TimeoutError' })
})
