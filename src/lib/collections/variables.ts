import type { HttpRequestConfig } from '@/lib/http/types'
import type { CollectionEnvironment } from './types.ts'

const VARIABLE_PATTERN = /\{\{([a-zA-Z0-9_.-]+)\}\}/g

export interface ResolvedRequestResult {
  resolved: HttpRequestConfig
  unresolvedVariables: string[]
}

function buildVariableMap(
  environment: CollectionEnvironment | null | undefined,
): Map<string, string> {
  const map = new Map<string, string>()
  if (!environment) return map
  for (const v of environment.variables) {
    const key = v.key.trim()
    if (v.enabled && key.length > 0) {
      map.set(key, v.value)
    }
  }
  return map
}

function substituteText(
  input: string,
  variables: Map<string, string>,
  unresolved: Set<string>,
): string {
  if (!input || !input.includes('{{')) return input
  return input.replace(VARIABLE_PATTERN, (match, varName: string) => {
    if (variables.has(varName)) {
      return variables.get(varName) ?? ''
    }
    unresolved.add(varName)
    return match
  })
}

/**
 * Resolves {{variable}} placeholders against an active environment without
 * mutating the saved request configuration.
 */
export function resolveRequestVariables(
  config: HttpRequestConfig,
  environment: CollectionEnvironment | null | undefined,
): ResolvedRequestResult {
  const variables = buildVariableMap(environment)
  const unresolved = new Set<string>()

  const resolvedAuth =
    config.auth.type === 'bearer'
      ? {
          type: 'bearer' as const,
          token: substituteText(config.auth.token, variables, unresolved),
        }
      : config.auth.type === 'basic'
        ? {
            type: 'basic' as const,
            username: substituteText(
              config.auth.username,
              variables,
              unresolved,
            ),
            password: substituteText(
              config.auth.password,
              variables,
              unresolved,
            ),
          }
        : { type: 'none' as const }

  const resolved: HttpRequestConfig = {
    ...config,
    url: substituteText(config.url, variables, unresolved),
    params: config.params.map((p) => ({
      ...p,
      key: substituteText(p.key, variables, unresolved),
      value: substituteText(p.value, variables, unresolved),
    })),
    headers: config.headers.map((h) => ({
      ...h,
      key: substituteText(h.key, variables, unresolved),
      value: substituteText(h.value, variables, unresolved),
    })),
    body: substituteText(config.body, variables, unresolved),
    auth: resolvedAuth,
  }

  return {
    resolved,
    unresolvedVariables: Array.from(unresolved),
  }
}

/**
 * Finds all {{variable}} references in a request config.
 */
export function findVariableReferences(config: HttpRequestConfig): string[] {
  const refs = new Set<string>()
  const scan = (text: string) => {
    if (!text || !text.includes('{{')) return
    let match: RegExpExecArray | null
    const re = new RegExp(VARIABLE_PATTERN.source, 'g')
    while ((match = re.exec(text)) !== null) {
      refs.add(match[1])
    }
  }

  scan(config.url)
  for (const p of config.params) {
    if (p.enabled) {
      scan(p.key)
      scan(p.value)
    }
  }
  for (const h of config.headers) {
    if (h.enabled) {
      scan(h.key)
      scan(h.value)
    }
  }
  scan(config.body)
  if (config.auth.type === 'bearer') scan(config.auth.token)
  if (config.auth.type === 'basic') {
    scan(config.auth.username)
    scan(config.auth.password)
  }

  return Array.from(refs)
}
