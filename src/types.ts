import { BUILT_IN_PROXY_TYPES, THIRD_PARTY_PROXY_TYPES } from './constants.js'

export interface Proxy {
  name: string
  type: (typeof THIRD_PARTY_PROXY_TYPES)[number] | 'Direct' | 'Reject'
  udp: boolean
}

export interface Group {
  name: string
  type: (typeof BUILT_IN_PROXY_TYPES)[number]
  now: string
  all: string[]
}

export interface ProxiesResponse {
  proxies: Record<string, Proxy | Group>
}

export interface DelayResponse {
  delay: number
}

export interface DelayStats {
  min: number
  max: number
  avg: number
  /** Share of failed tries, from 0 to 1 */
  loss: number
}
