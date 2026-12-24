export const CONFIG_FILE = 'config.yaml'

export const CLASH_ROUTES = {
  PROXIES: 'proxies',
  DELAY: (name: string) => `proxies/${encodeURIComponent(name)}/delay`,
} as const

export const BUILT_IN_PROXY_TYPES = ['Selector', 'URLTest', 'Fallback'] as const

export const THIRD_PARTY_PROXY_TYPES = [
  'Shadowsocks',
  'Vmess',
  'Trojan',
  'Socks',
  'Http',
  'Snell',
  'Hysteria2',
  'AnyTLS',
] as const

export const DELAY_TEST_TIMEOUT = 5000

// Leaves Clash enough time to report its own timeout first.
export const REQUEST_TIMEOUT = DELAY_TEST_TIMEOUT + 2000

export const DELAY_TEST_TRIES = 4

export const DELAY_TEST_INTERVAL = 500

export const DEFAULT_CONCURRENCY = 5

export const DELAY_TEST_URL =
  'http://connectivitycheck.gstatic.com/generate_204'
