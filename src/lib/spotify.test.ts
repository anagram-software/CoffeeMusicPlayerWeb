import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchSpotifyPlaylist, parseEmbedPage, parseSpotifyPlaylistUrl, SpotifyError } from './spotify'

const ID = '37i9dQZF1DXcBWIGoYBM5M'
const page = (pageProps: unknown) =>
  `<!DOCTYPE html><html><body><div id="__next"></div><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps } })}</script></body></html>`
const playlist = (trackList: unknown[], name = 'Today’s Top Hits') => page({ state: { data: { entity: { type: 'playlist', name, trackList } } } })
const track = (title: string, subtitle: string) => ({ uri: 'spotify:track:x', title, subtitle, entityType: 'track' })

afterEach(() => vi.unstubAllGlobals())

describe('parseSpotifyPlaylistUrl', () => {
  it.each([
    `https://open.spotify.com/playlist/${ID}`,
    `https://open.spotify.com/playlist/${ID}?si=abc123&pi=x`,
    `open.spotify.com/intl-de/playlist/${ID}/`,
    `https://open.spotify.com/intl-pt-br/playlist/${ID}`,
    `https://open.spotify.com/embed/playlist/${ID}`,
    `spotify:playlist:${ID}`,
    `  https://open.spotify.com/playlist/${ID}  `,
  ])('reads %s', (url) => expect(parseSpotifyPlaylistUrl(url)).toBe(ID))

  it.each([
    'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
    `https://open.spotify.com/track/${ID}`,
    'https://open.spotify.com/playlist/short',
    `https://example.com/playlist/${ID}`,
    'hello',
  ])('rejects %s', (url) => expect(parseSpotifyPlaylistUrl(url)).toBeUndefined())
})

describe('parseEmbedPage', () => {
  it('reads the name and tracks, splitting artists', () => {
    const html = playlist([
      track('Babydoll', 'Jamie Miller'),
      track('Beauty And A Beat', 'Justin Bieber,\u00a0Nicki Minaj'),
      { title: 'An episode', subtitle: 'A podcast', entityType: 'episode' },
      { title: 'No artist' },
    ])
    expect(parseEmbedPage(html)).toEqual({
      name: 'Today’s Top Hits',
      tracks: [
        { artist: 'Jamie Miller', title: 'Babydoll' },
        { artist: 'Justin Bieber, Nicki Minaj', title: 'Beauty And A Beat' },
      ],
      truncated: false,
    })
  })

  it('flags a playlist that hit the 100-track embed limit', () => {
    const html = playlist(Array.from({ length: 100 }, (_, i) => track(`Song ${i}`, 'Artist')))
    expect(parseEmbedPage(html).truncated).toBe(true)
  })

  it('explains an unknown or private playlist', () => {
    expect(() => parseEmbedPage(page({ status: 404, title: 'Page not found' }))).toThrow(/public/)
  })

  it('explains a missing proxy (SPA fallback serves index.html)', () => {
    expect(() => parseEmbedPage('<!doctype html><div id="root"></div>')).toThrow(/proxy/)
  })
})

describe('fetchSpotifyPlaylist', () => {
  it('loads the embed page through the proxy', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(playlist([track('Babydoll', 'Jamie Miller')]), { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)
    const result = await fetchSpotifyPlaylist(ID)
    expect(result.tracks).toEqual([{ artist: 'Jamie Miller', title: 'Babydoll' }])
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe(`/spotify/embed/playlist/${ID}`)
  })

  it('reports a network failure as a SpotifyError', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(fetchSpotifyPlaylist(ID)).rejects.toBeInstanceOf(SpotifyError)
  })
})
