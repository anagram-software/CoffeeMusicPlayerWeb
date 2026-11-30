import { describe, expect, it } from 'vitest'
import { migrateSettings } from './settings'

describe('migrateSettings', () => {
  it('keeps Discover on for whoever had set a Coffee Recs key, and drops the key', () => {
    expect(migrateSettings({ theme: 'dark', recsUrl: 'https://r.example', recsKey: 'secret' }, 0)).toEqual({
      theme: 'dark',
      recsUrl: 'https://r.example',
      recsEnabled: true,
    })
  })

  it('leaves recommendations off for everyone else', () => {
    expect(migrateSettings({ recsUrl: 'https://r.example', recsKey: '  ' }, 0)).toEqual({ recsUrl: 'https://r.example', recsEnabled: false })
    expect(migrateSettings({}, 0)).toEqual({ recsEnabled: false })
  })

  it('changes nothing already at version 1', () => {
    expect(migrateSettings({ recsEnabled: false, recsUrl: 'x' }, 1)).toEqual({ recsEnabled: false, recsUrl: 'x' })
  })
})
