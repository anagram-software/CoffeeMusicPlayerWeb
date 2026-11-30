import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { MdCheckCircle, MdErrorOutline } from 'react-icons/md'
import { Row, SettingsGroup } from './SettingsLayout'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { normaliseRecsUrl, type RecsClient, type RecsStatus as Status } from '@/lib/recs/client'
import { recsStatusQuery } from '@/lib/recs/queries'
import { useRecs } from '@/lib/recs/useRecs'
import { useSessionStore } from '@/stores/session'
import { useSettingsStore } from '@/stores/settings'

/** Turning Coffee Recs on and its address, for the Discover page. */
export function RecsSettings() {
  const { recsEnabled, recsUrl, set } = useSettingsStore()
  const username = useSessionStore((s) => s.session?.credentials.username)
  return (
    <SettingsGroup title="Recommendations" id="recommendations">
      <Row
        label="Recommendations"
        description={`The Discover page, from Coffee Recs: a separate service that matches your library with MusicBrainz. It signs in as ${username ?? 'you'} with your Navidrome login, so it must use the same Navidrome server, and allow this site (${location.origin}) in its CORS_ORIGINS.`}
      >
        <Switch checked={recsEnabled} onCheckedChange={(v) => set({ recsEnabled: v })} aria-label="Recommendations" />
      </Row>
      {recsEnabled && (
        <>
          <Row label="Address">
            <CommitInput value={recsUrl} onCommit={(v) => set({ recsUrl: normaliseRecsUrl(v) })} placeholder="https://recs.example.com" aria-label="Coffee Recs address" />
          </Row>
          <RecsStatusRow />
        </>
      )}
    </SettingsGroup>
  )
}

/** Saves on blur or Enter, so a half-typed address doesn't fire a request per keystroke. */
function CommitInput({ value, onCommit, ...props }: { value: string; onCommit: (value: string) => void } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  const [draft, setDraft] = useState(value)
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    setDraft(value)
  }
  return (
    <Input
      {...props}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="w-56 max-sm:w-40"
    />
  )
}

function RecsStatusRow() {
  const recs = useRecs()
  return recs ? <RecsStatus recs={recs} /> : null
}

function RecsStatus({ recs }: { recs: RecsClient }) {
  const { data, error, isPending } = useQuery({ ...recsStatusQuery(recs), retry: false })
  return (
    <Row label="Connection">
      <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        {isPending ? (
          'Checking…'
        ) : error ? (
          <>
            <MdErrorOutline className="size-4 shrink-0 text-destructive" />
            <span className="line-clamp-2 text-right text-xs" title={error.message}>
              {error.message}
            </span>
          </>
        ) : (
          <>
            <MdCheckCircle className="size-4 shrink-0 text-section-ink" />
            <span className="truncate" title={`Coffee Recs ${data.version}`}>
              {connectionSummary(data)}
            </span>
          </>
        )}
      </span>
    </Row>
  )
}

/** "Signed in as alice · 120 of 150 items matched", or what the first sync is up to. */
function connectionSummary(status: Status): string {
  const who = `Signed in as ${status.user.display_name || status.user.username}`
  if (status.user.state !== 'ready') return `${who} · preparing your recommendations…`
  const { confirmed, artists, albums } = status.library
  return `${who} · ${confirmed} of ${artists + albums} items matched`
}
