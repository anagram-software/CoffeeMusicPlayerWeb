import type { ImportTrack } from './importTrack'
import { fetchPlaylistTracks, parsePlaylistUrl } from './lastfm'
import { fetchSpotifyPlaylist, parseSpotifyPlaylistUrl, SPOTIFY_EMBED_LIMIT } from './spotify'

export type ImportSourceId = 'lastfm' | 'spotify'

export interface ParsedLink {
  /** Canonical link, stored in the playlist's comment. */
  url: string
  /** Playlist name to suggest when the service doesn't send one. */
  fallbackName: string
  load: (signal: AbortSignal) => Promise<LoadedPlaylist>
}

export interface LoadedPlaylist {
  name?: string
  tracks: ImportTrack[]
  /** Shown on the review step, e.g. when the playlist was cut short. */
  note?: string
}

export interface ImportSource {
  id: ImportSourceId
  label: string
  placeholder: string
  hint: string
  parse: (input: string) => ParsedLink | undefined
}

export const IMPORT_SOURCES: Record<ImportSourceId, ImportSource> = {
  lastfm: {
    id: 'lastfm',
    label: 'Last.fm',
    placeholder: 'https://www.last.fm/user/…/playlists/…',
    hint: 'The playlist must be public. Copy the link from the playlist’s page on last.fm.',
    parse: (input) => {
      const ref = parsePlaylistUrl(input)
      if (!ref) return undefined
      return {
        url: `https://www.last.fm/user/${ref.user}/playlists/${ref.id}`,
        fallbackName: `${ref.user}'s Last.fm playlist`,
        load: async (signal) => ({ tracks: await fetchPlaylistTracks(ref, signal) }),
      }
    },
  },
  spotify: {
    id: 'spotify',
    label: 'Spotify',
    placeholder: 'https://open.spotify.com/playlist/…',
    hint: 'The playlist must be public. In Spotify, choose Share → Copy link to playlist. Only the first 100 songs can be imported.',
    parse: (input) => {
      const id = parseSpotifyPlaylistUrl(input)
      if (!id) return undefined
      return {
        url: `https://open.spotify.com/playlist/${id}`,
        fallbackName: 'Spotify playlist',
        load: async (signal) => {
          const { name, tracks, truncated } = await fetchSpotifyPlaylist(id, signal)
          return {
            name,
            tracks,
            note: truncated ? `Spotify only shares the first ${SPOTIFY_EMBED_LIMIT} songs of a playlist; any after that are left out.` : undefined,
          }
        },
      }
    },
  },
}
