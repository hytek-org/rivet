import registry from './registry.json'
import type { HttpMethod } from '../http/types'

export type CatalogueCategory =
  | 'development'
  | 'weather'
  | 'social'
  | 'commerce'
  | 'reference'

export type CatalogueAuth = 'none' | 'api-key' | 'bearer' | 'basic' | 'unknown'
export type CatalogueCorsSupport = 'unknown' | 'browser-tested'

export interface ApiCatalogueItem {
  id: string
  name: string
  category: CatalogueCategory
  method: HttpMethod
  url: string
  description: string
  tags: string[]
  auth: CatalogueAuth
  websiteUrl?: string
  docsUrl?: string
  sampleParams?: Array<{ key: string; value: string; enabled: boolean }>
  sampleBody?: string
  corsSupport: CatalogueCorsSupport
  verification?: {
    status: 'not-checked' | 'browser-tested'
    checkedAt?: string
    note?: string
  }
}

export const CATALOGUE_CATEGORIES = [
  { id: 'all', label: 'All APIs' },
  { id: 'development', label: 'Development & Testing' },
  { id: 'weather', label: 'Weather & Geospatial' },
  { id: 'social', label: 'Social & Identity' },
  { id: 'commerce', label: 'E-Commerce & Products' },
  { id: 'reference', label: 'Reference & Data' },
] as const

/**
 * Static, reviewable public API registry. Metadata is not a live availability
 * check; CORS is explicitly unknown until a human records a browser test.
 */
export const CURATED_ENDPOINTS = registry as unknown as ApiCatalogueItem[]
