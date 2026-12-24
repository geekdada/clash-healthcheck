import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import yaml from 'yaml'
import zod from 'zod'

import { CONFIG_FILE, DEFAULT_CONCURRENCY } from './constants.js'

const ClashInstance = zod
  .object({
    name: zod.string().min(1).optional(),
    host: zod.string(),
    port: zod.number(),
    secret: zod.string(),
    ssl: zod.boolean().optional().default(false),
    concurrency: zod
      .number()
      .int()
      .min(1)
      .optional()
      .default(DEFAULT_CONCURRENCY),
  })
  .transform((instance) => ({
    ...instance,
    name: instance.name ?? `${instance.host}:${instance.port}`,
  }))

const hasUniqueNames = (instances: { name: string }[]) =>
  new Set(instances.map(({ name }) => name)).size === instances.length

// A single object is still accepted to keep existing config files working.
const ClashInstances = zod.preprocess(
  (clash) => (Array.isArray(clash) ? clash : [clash]),
  zod
    .array(ClashInstance)
    .min(1)
    .refine(hasUniqueNames, 'Clash instance names must be unique')
)

const Config = zod.object({
  clash: ClashInstances,
  influx: zod.object({
    url: zod.string(),
    org: zod.string(),
    token: zod.string(),
    bucket: zod.string(),
  }),
})

export const loadConfig = async (cwd: string) => {
  const file = join(cwd, CONFIG_FILE)
  const config = yaml.parse(await fs.readFile(file, 'utf8'))

  return await Config.parseAsync(config)
}

export type Config = zod.infer<typeof Config>

export type ClashInstance = zod.infer<typeof ClashInstance>
