/*
 * Reads public Spotify playlists without an account or API key. The Web API
 * needs a registered app, but the playlist embed player
 *   https://open.spotify.com/embed/playlist/<id>
 * is a public page whose Next.js data (<script id="__NEXT_DATA__">) carries the
 * playlist name and its first 100 tracks (title, and artists as one string).
 * The page sends no CORS headers, so the app loads it through a same-origin
 * proxy at /spotify/embed/playlist/<id> (docker/nginx.conf in production,
 * vite.config.ts in development). It's undocumented and may change without notice.
 */

import type { ImportTrack } from './importTrack'

/** Same-origin proxy path standing in for https://open.spotify.com/embed/playlist/ */
const PROXY_PATH = '/spotify/embed/playlist'
/** The embed player lists at most this many tracks. */
export const SPOTIFY_EMBED_LIMIT = 100

export interface SpotifyPlaylist {
  name?: string
  tracks: ImportTrack[]
  /** The embed player's limit was reached, so the playlist may have more tracks. */
  truncated: boolean
}

export class SpotifyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SpotifyError'
  }
}

/**
 * "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=…" → "37i9dQZF1DXcBWIGoYBM5M".
 * Also accepts localised links (/intl-de/playlist/…), embed links, no scheme,
 * and spotify:playlist:<id> URIs. Undefined if it isn't a playlist link.
 */
export function parseSpotifyPlaylistUrl(input: string): string | undefined {
  const s = input.trim()
  const uri = s.match(/^spotify:playlist:([A-Za-z0-9]{22})$/)
  if (uri) return uri[1]
  const m = s.match(/^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(?:embed\/)?playlist\/([A-Za-z0-9]{22})\/?(?:[?#].*)?$/i)
  return m?.[1]
}

interface RawTrack {
  title?: string
  subtitle?: string
  entityType?: string
}

interface NextData {
  props?: {
    pageProps?: {
      status?: number
      state?: { data?: { entity?: { type?: string; name?: string; trackList?: RawTrack[] } } }
    }
  }
}

function toTrack(raw: RawTrack): ImportTrack | undefined {
  if (raw.entityType && raw.entityType !== 'track') return undefined // podcast episodes
  const title = raw.title?.trim()
  // Artists come as one string, separated by a comma and a no-break space.
  const artist = raw.subtitle
    ?.split(',')
    .map((a) => a.trim()) // trim() also strips the no-break space
    .filter(Boolean)
    .join(', ')
  return title && artist ? { artist, title } : undefined
}

/** Pulls the playlist out of the embed page's HTML. Exported for tests. */
export function parseEmbedPage(html: string): SpotifyPlaylist {
  const script = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)
  // Without the proxy, the SPA fallback serves the app's own index.html here.
  if (!script) {
    if (html.includes('id="root"')) throw new SpotifyError("Spotify import isn't available on this server (the /spotify proxy is missing).")
    throw new SpotifyError('Spotify sent something unexpected for that playlist.')
  }
  let data: NextData
  try {
    data = JSON.parse(script[1]) as NextData
  } catch {
    throw new SpotifyError('Spotify sent something unexpected for that playlist.')
  }
  const props = data.props?.pageProps
  const entity = props?.state?.data?.entity
  // An unknown or private playlist renders Spotify's "Page not found" (still HTTP 200).
  if (props?.status === 404 || !entity) throw new SpotifyError("Couldn't load that playlist. Check the link and that the playlist is public.")
  if (entity.type !== 'playlist' || !Array.isArray(entity.trackList)) throw new SpotifyError('Spotify sent something unexpected for that playlist.')
  return {
    name: entity.name?.trim() || undefined,
    tracks: entity.trackList.flatMap((t) => toTrack(t) ?? []),
    truncated: entity.trackList.length >= SPOTIFY_EMBED_LIMIT,
  }
}

/** The playlist's name and first 100 tracks, in order. */
export async function fetchSpotifyPlaylist(id: string, signal?: AbortSignal): Promise<SpotifyPlaylist> {
  let res: Response
  try {
    res = await fetch(`${PROXY_PATH}/${encodeURIComponent(id)}`, { signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new SpotifyError('Could not reach Spotify.')
  }
  if (res.status === 404) throw new SpotifyError("Couldn't load that playlist. Check the link and that the playlist is public.")
  if (!res.ok) throw new SpotifyError(`Spotify answered with an error (HTTP ${res.status}).`)
  return parseEmbedPage(await res.text())
}
