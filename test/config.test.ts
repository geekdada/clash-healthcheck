import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import yaml from 'yaml'

import { loadConfig } from '../src/config.js'

const influx = { url: 'http://influx', org: 'o', token: 't', bucket: 'b' }
const instance = { host: '127.0.0.1', port: 9090, secret: 's' }

const load = async (t: TestContext, clash: unknown) => {
  const cwd = await mkdtemp(join(tmpdir(), 'clash-healthcheck-'))
  t.after(() => rm(cwd, { recursive: true }))
  await writeFile(join(cwd, 'config.yaml'), yaml.stringify({ clash, influx }))

  return loadConfig(cwd)
}

test('loads multiple instances', async (t) => {
  const { clash } = await load(t, [
    { ...instance, name: 'home' },
    { ...instance, name: 'office', ssl: true },
  ])

  assert.deepEqual(clash, [
    { ...instance, name: 'home', ssl: false },
    { ...instance, name: 'office', ssl: true },
  ])
})

test('accepts a single instance object without a name', async (t) => {
  const { clash } = await load(t, instance)

  assert.deepEqual(clash, [{ ...instance, name: '127.0.0.1:9090', ssl: false }])
})

test('rejects duplicate instance names', async (t) => {
  await assert.rejects(load(t, [instance, instance]), /must be unique/)
})

test('rejects an empty instance list', async (t) => {
  await assert.rejects(load(t, []))
})

test('rejects a missing clash section', async (t) => {
  await assert.rejects(load(t, undefined))
})
