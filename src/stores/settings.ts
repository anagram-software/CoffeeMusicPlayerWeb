import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Follow the device's light/dark preference, or force one. */
export const themes = { system: 'System', light: 'Light', dark: 'Dark' } as const
export type Theme = keyof typeof themes

export const streamFormats = { raw: 'Original', mp3: 'MP3', opus: 'Opus' } as const
export type StreamFormat = keyof typeof streamFormats
/** 0 = no limit. Only applies when the server transcodes. */
export const maxBitRates = [0, 320, 256, 192, 128, 96] as const

interface SettingsState {
  theme: Theme
  /** Show the file format/quality line under the artwork in the full player. */
  showQuality: boolean
  /** Search: which results to show (library, streaming provider, or both). */
  searchSource: 'all' | 'library' | 'external'
  /** Hide karaoke/tribute/cover filler from streaming-provider results. */
  hideCovers: boolean
  streamFormat: StreamFormat
  maxBitRate: (typeof maxBitRates)[number]
  /** Report plays to the server (play counts, Last.fm/ListenBrainz via Navidrome). */
  scrobble: boolean
  /** Look up lyrics the server doesn't have on lrclib.net (sends title/artist/album there). */
  lrclib: boolean
  /**
   * Use Coffee Recs (the recommendation service) for the Discover page. Off by default: requests
   * sign in with this account's Subsonic token, so it only goes to a service the user chose.
   */
  recsEnabled: boolean
  /** Coffee Recs base URL. It must check sign-ins against the same Navidrome this app uses. */
  recsUrl: string
  set: (partial: Partial<Omit<SettingsState, 'set'>>) => void
}

/** Upgrades saved settings. v0 had a Coffee Recs bearer key (recsKey) instead of a switch: whoever had set one keeps Discover on. */
export function migrateSettings(persisted: unknown, version: number): Record<string, unknown> {
  const state = { ...(persisted as Record<string, unknown>) }
  if (version < 1) {
    state.recsEnabled = typeof state.recsKey === 'string' && state.recsKey.trim() !== ''
    delete state.recsKey
  }
  return state
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      showQuality: true,
      searchSource: 'all',
      hideCovers: true,
      streamFormat: 'raw',
      maxBitRate: 0,
      scrobble: true,
      lrclib: false,
      recsEnabled: false,
      recsUrl: 'https://mrecs.udesh.xyz',
      set: (partial) => set(partial),
    }),
    {
      name: 'coffee.settings',
      version: 1,
      migrate: (persisted, version) => migrateSettings(persisted, version) as unknown as SettingsState,
      partialize: ({ theme, showQuality, searchSource, hideCovers, streamFormat, maxBitRate, scrobble, lrclib, recsEnabled, recsUrl }) => ({
        theme,
        showQuality,
        searchSource,
        hideCovers,
        streamFormat,
        maxBitRate,
        scrobble,
        lrclib,
        recsEnabled,
        recsUrl,
      }),
    },
  ),
)
