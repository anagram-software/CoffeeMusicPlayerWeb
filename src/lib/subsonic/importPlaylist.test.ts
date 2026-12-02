import type { Child } from 'subsonic-api'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Session, useSessionStore } from '@/stores/session'
import type { SubsonicClient } from './client'
import { importPlaylist } from './importPlaylist'

afterEach(() => useSessionStore.setState({ session: null }))

/** A client whose updatePlaylist calls wait until released, so the import stays running. */
function slowClient() {
  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  const get = vi.fn(async (method: string) => {
    if (method === 'createPlaylist') return { playlist: { id: 'pl1' } }
    await gate
    return {}
  })
  return { client: { get } as unknown as SubsonicClient, release }
}

const leaveBlocked = () => {
  const e = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(e)
  return e.defaultPrevented
}

describe('importPlaylist', () => {
  it('asks before leaving the page while any import runs', async () => {
    useSessionStore.setState({ session: { server: { extensions: ['octoFiesta'] } } as unknown as Session })
    const songs = [{ id: 'a', title: 'A' }] as Child[]
    const first = slowClient()
    const second = slowClient()

    expect(leaveBlocked()).toBe(false)
    const a = importPlaylist(first.client, { name: 'One', songs, onOpen: () => {} })
    const b = importPlaylist(second.client, { name: 'Two', songs, onOpen: () => {} })
    expect(leaveBlocked()).toBe(true)

    first.release()
    await a
    expect(leaveBlocked()).toBe(true) // the second is still running

    second.release()
    await b
    expect(leaveBlocked()).toBe(false)
  })
})
