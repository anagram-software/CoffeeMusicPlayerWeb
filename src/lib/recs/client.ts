/*
 * Client for Coffee Recs (~/Projects/coffee-recs), the MusicBrainz recommendation
 * service. REST under /api/v1. Every request signs in as the logged-in Navidrome user
 * with the same Subsonic parameters the app sends to Navidrome (u, t = md5(password +
 * salt), s); the service checks them against its Navidrome, so it must be the same server.
 * Each user gets their own lists. The service must list this site's origin in CORS_ORIGINS.
 */

import type { Credentials } from '@/lib/subsonic/client'

/** One item of any recommendation or release list (the API's RecommendationItem). */
export interface RecItem {
  mbid: string
  kind: RecKind
  name: string
  score?: number | null
  /** Why it's recommended, as a path from your library: ["You have X", "X and Y are …"]. */
  reason: string[]
  /**
   * Release groups and songs: Cover Art Archive URL (when the release has art). Artists: their
   * picture, Navidrome's public share link for library artists, otherwise Apple Music's (null
   * until the service's images job has looked the artist up).
   */
  cover_url?: string | null
  /** MusicBrainz partial date: "2026", "2026-03" or "2026-03-14". */
  first_release_date?: string | null
  /** Set when the item is already in the library. */
  subsonic_id?: string | null
  musicbrainz_url: string
  artist_credit?: { mbid?: string | null; name?: string | null }[] | null
  primary_type?: string | null
  secondary_types?: string[] | null
  upcoming?: boolean | null
  /** Songs: the album it is on. */
  release_name?: string | null
  /** Songs. */
  length_ms?: number | null
}

export type RecKind = 'artist' | 'release-group' | 'recording'

export interface ItemPage {
  total: number
  items: RecItem[]
}

export type FeedbackAction = 'like' | 'dismiss'

export interface FeedbackEntry {
  mbid: string
  kind: RecKind
  action: FeedbackAction
  created_at: string
}

export interface FeedbackResult {
  mbid: string
  action: FeedbackAction | 'clear'
  /** The service rescores this user in the background (always true since it went multi-user). */
  rescoring: boolean
}

/**
 * ready: lists computed; syncing: signed in, the first lists are on the way; waiting_for_login:
 * known from Navidrome but never signed in (only seen in the admin's user list).
 */
export type RecsUserState = 'ready' | 'syncing' | 'waiting_for_login'

/** GET /me, and `user` in GET /status. */
export interface RecsUser {
  username: string
  display_name: string
  is_admin: boolean
  state: RecsUserState
  library_synced_at: string | null
  scored_at: string | null
}

/** The parts of GET /status the app shows. */
export interface RecsStatus {
  version: string
  running: boolean
  next_run_at: string | null
  last_run: { started_at: string; finished_at: string | null } | null
  /** Your library, as matched to MusicBrainz. */
  library: { artists: number; albums: number; confirmed: number; unconfirmed: number; unmatched: number }
  user: RecsUser
  /** Users whose lists are being recomputed right now (yours, if you're in it). */
  updating: string[]
}

export class RecsError extends Error {
  /** HTTP status, or 0 when the request never got a response (network or CORS). */
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'RecsError'
    this.status = status
  }

  /** 4xx: retrying won't help. */
  get isClientError() {
    return this.status >= 400 && this.status < 500
  }
}

type Params = Record<string, string | number | boolean | undefined | null | string[]>

/** "mrecs.example.com/" → "https://mrecs.example.com". */
export function normaliseRecsUrl(input: string): string {
  let url = input.trim()
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  return url.replace(/\/+$/, '')
}

/** The Subsonic sign-in the service checks: the session's, never the password. */
export type RecsCredentials = Pick<Credentials, 'username' | 'salt' | 'token'>

export class RecsClient {
  readonly url: string
  private readonly credentials: RecsCredentials

  constructor(url: string, credentials: RecsCredentials) {
    this.url = normaliseRecsUrl(url)
    this.credentials = credentials
  }

  get username() {
    return this.credentials.username
  }

  /** Identifies the client in query keys: another address or account never sees cached lists. */
  get cacheKey() {
    return `${this.url}|${this.credentials.username}`
  }

  buildUrl(path: string, params: Params = {}): string {
    const search = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue
      for (const item of Array.isArray(v) ? v : [v]) search.append(k, String(item))
    }
    const { username, token, salt } = this.credentials
    search.set('u', username)
    search.set('t', token)
    search.set('s', salt)
    const qs = search.toString()
    return `${this.url}/api/v1${path}${qs ? `?${qs}` : ''}`
  }

  async get<T>(path: string, params?: Params, signal?: AbortSignal): Promise<T> {
    return this.request<T>(this.buildUrl(path, params), { signal })
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(this.buildUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    let res: Response
    try {
      res = await fetch(url, init)
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
      // Browsers report a CORS refusal exactly like a network failure.
      throw new RecsError(0, `Couldn't reach Coffee Recs at ${this.url}. Check the address, and that the service allows this site (${location.origin}) in CORS_ORIGINS.`)
    }
    if (!res.ok) throw new RecsError(res.status, await errorMessage(res))
    return (await res.json()) as T
  }
}

async function errorMessage(res: Response): Promise<string> {
  if (res.status === 401)
    return "Coffee Recs couldn't confirm your sign-in with Navidrome. It checks logins against its own Navidrome server, which must be the one you're signed in to."
  if (res.status === 403) return 'Only the Coffee Recs admin can do that.'
  let detail = ''
  try {
    const body = (await res.json()) as { detail?: unknown }
    detail = typeof body.detail === 'string' ? body.detail : ''
  } catch {
    // not JSON
  }
  return detail ? `Coffee Recs: ${detail}` : `Coffee Recs returned HTTP ${res.status}`
}
