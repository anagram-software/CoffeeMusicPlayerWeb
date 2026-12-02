import { type ReactNode, useState } from 'react'
import { MdCheck, MdContentCopy, MdOpenInNew } from 'react-icons/md'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSessionStore } from '@/stores/session'

const SOUNDIIZ_URL = 'https://soundiiz.com/'

/**
 * Explains how to import playlists from other services with Soundiiz, which
 * talks to the server directly once it is added as a Subsonic connection.
 */
export function SoundiizImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const session = useSessionStore((s) => s.session)
  const url = session?.credentials.url ?? ''
  const username = session?.credentials.username ?? ''
  const local = isLocalAddress(url)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-section="playlists" className="flex max-h-[min(85dvh,44rem)] flex-col gap-4 overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import with Soundiiz</DialogTitle>
          <DialogDescription>
            Soundiiz can copy playlists from Spotify, Apple Music, YouTube Music, Last.fm and many other services straight to your
            server.
          </DialogDescription>
        </DialogHeader>

        <ol className="flex flex-col gap-4 text-sm">
          <Step n={1}>
            Sign in at{' '}
            <a href={SOUNDIIZ_URL} target="_blank" rel="noreferrer" className="font-medium text-section-ink underline-offset-2 hover:underline">
              soundiiz.com
            </a>
            .
          </Step>
          <Step n={2}>
            Open <b>Connect platforms</b>, choose <b>Subsonic</b> and enter:
            <dl className="mt-2 grid gap-2">
              <CopyField label="Server address" value={url} />
              <CopyField label="Username" value={username} />
              <div className="grid gap-0.5">
                <dt className="text-xs text-muted-foreground">Password</dt>
                <dd className="text-muted-foreground">The password you use to sign in here.</dd>
              </div>
            </dl>
            {local && (
              <p className="mt-2 text-xs text-destructive">
                This address only works on your own network. Soundiiz connects from the internet, so use your server’s public address
                instead.
              </p>
            )}
          </Step>
          <Step n={3}>Connect the service you’re importing from as well.</Step>
          <Step n={4}>
            Use <b>Transfer</b> to pick playlists and send them to Subsonic. They show up here once Soundiiz is done.
          </Step>
        </ol>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button asChild>
            <a href={SOUNDIIZ_URL} target="_blank" rel="noreferrer">
              Open Soundiiz <MdOpenInNew className="size-4" />
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-section text-xs font-semibold text-section-foreground">
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">{children}</div>
    </li>
  )
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-2 rounded-md border bg-muted/50 py-1 pr-1 pl-2.5">
        <span className="min-w-0 flex-1 truncate font-mono text-xs">{value}</span>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => {
            void navigator.clipboard.writeText(value).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            })
          }}
        >
          {copied ? <MdCheck className="size-4" /> : <MdContentCopy className="size-4" />}
        </Button>
      </dd>
    </div>
  )
}

/** True for addresses Soundiiz can't reach: localhost, private ranges, .local names. */
function isLocalAddress(url: string): boolean {
  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return false
  }
  return (
    host === 'localhost' ||
    host.endsWith('.local') ||
    /^\[(::1|f[cd]|fe[89ab])/i.test(host) ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(host)
  )
}
