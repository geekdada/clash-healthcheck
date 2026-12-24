import assert from 'node:assert/strict'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { setTimeout } from 'node:timers/promises'

import start from '../src/commands/start.js'

const listen = async (t: TestContext, listener: RequestListener) => {
  const server = createServer(listener)
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve())
  )
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })

  return (server.address() as AddressInfo).port
}

const listenClash = (
  t: TestContext,
  proxies: Record<string, string>,
  delay: number
) =>
  listen(t, (request, response) => {
    if (request.url === '/proxies') {
      const entries = Object.entries(proxies).map(([name, type]) => [
        name,
        { name, type },
      ])
      response.end(JSON.stringify({ proxies: Object.fromEntries(entries) }))
      return
    }

    response.statusCode = request.url?.startsWith('/proxies/bad/') ? 504 : 200
    response.end(JSON.stringify({ delay }))
  })

const listenInflux = async (t: TestContext) => {
  const lines: string[] = []
  const port = await listen(t, async (request, response) => {
    const body = (await request.toArray()).join('')
    lines.push(...body.split('\n').map((line) => line.replace(/ \d+$/, '')))
    response.statusCode = 204
    response.end()
  })
  const influx = {
    url: `http://127.0.0.1:${port}`,
    org: 'o',
    token: 't',
    bucket: 'b',
  }

  return { influx, lines }
}

const clashInstance = (name: string, port: number) => ({
  name,
  host: '127.0.0.1',
  port,
  secret: 's',
  ssl: false,
  concurrency: 2,
})

test('records every instance with the proxy type in the name', async (t) => {
  const { influx, lines } = await listenInflux(t)
  const home = await listenClash(
    t,
    { 'HK/01': 'Trojan', JP: 'AnyTLS', DIRECT: 'Direct' },
    10
  )
  const office = await listenClash(t, { 'HK/01': 'Vmess', bad: 'Snell' }, 20)

  await start({
    config: {
      clash: [clashInstance('home', home), clashInstance('office', office)],
      influx,
    },
    cwd: '',
  })

  assert.deepEqual(lines.sort(), [
    'delay,instance=home,proxy=HK/01\\ -\\ Trojan avg=10,loss=0,max=10,min=10',
    'delay,instance=home,proxy=JP\\ -\\ AnyTLS avg=10,loss=0,max=10,min=10',
    'delay,instance=office,proxy=HK/01\\ -\\ Vmess avg=20,loss=0,max=20,min=20',
    'delay,instance=office,proxy=bad\\ -\\ Snell avg=0,loss=1,max=0,min=0',
  ])
})

test('keeps results of healthy instances when another one fails', async (t) => {
  const { influx, lines } = await listenInflux(t)
  const healthy = await listenClash(t, { HK: 'Trojan' }, 10)
  const broken = await listen(t, (_request, response) => {
    response.statusCode = 401
    response.end('{}')
  })

  await assert.rejects(
    start({
      config: {
        clash: [
          clashInstance('broken', broken),
          clashInstance('healthy', healthy),
        ],
        influx,
      },
      cwd: '',
    }),
    /Failed Clash instances: broken$/
  )

  assert.deepEqual(lines, [
    'delay,instance=healthy,proxy=HK\\ -\\ Trojan avg=10,loss=0,max=10,min=10',
  ])
})

test('tests proxies in parallel up to the concurrency limit', async (t) => {
  const { influx, lines } = await listenInflux(t)
  const names = ['a', 'b', 'c', 'd']
  const active = new Set<string>()
  let peak = 0
  const port = await listen(t, async (request, response) => {
    if (request.url === '/proxies') {
      const entries = names.map((name) => [name, { name, type: 'Trojan' }])
      response.end(JSON.stringify({ proxies: Object.fromEntries(entries) }))
      return
    }

    const name = request.url?.split('/')[2] ?? ''
    assert.ok(!active.has(name), 'tries of one proxy must not overlap')
    active.add(name)
    peak = Math.max(peak, active.size)
    await setTimeout(50)
    active.delete(name)
    response.end(JSON.stringify({ delay: 10 }))
  })

  await start({
    config: { clash: [clashInstance('home', port)], influx },
    cwd: '',
  })

  assert.equal(peak, 2)
  assert.equal(lines.length, names.length)
})
