import { useMemo } from 'react'
import { useSessionStore } from '@/stores/session'
import { useSettingsStore } from '@/stores/settings'
import { RecsClient } from './client'

/**
 * The Coffee Recs client, signed in as the logged-in user, or null while recommendations are
 * off (Settings → Recommendations) or no address is set.
 */
export function useRecs(): RecsClient | null {
  const enabled = useSettingsStore((s) => s.recsEnabled)
  const url = useSettingsStore((s) => s.recsUrl)
  const credentials = useSessionStore((s) => s.session?.credentials)
  return useMemo(
    () => (enabled && url.trim() && credentials ? new RecsClient(url, credentials) : null),
    [enabled, url, credentials],
  )
}
