import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { MdAdd, MdDownload, MdQueueMusic } from 'react-icons/md'
import { PlaylistCard } from '@/components/library/AlbumCard'
import { PlaylistImportDialog } from '@/components/library/PlaylistImportDialog'
import { PlaylistNameDialog } from '@/components/library/PlaylistNameDialog'
import { SoundiizImportDialog } from '@/components/library/SoundiizImportDialog'
import { EmptyState, ErrorState, GridSkeleton } from '@/components/library/states'
import { VirtualGrid } from '@/components/library/VirtualGrid'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { ImportSourceId } from '@/lib/importSources'
import { usePlaylistMutations } from '@/lib/subsonic/playlists'
import { playlistsQuery } from '@/lib/subsonic/queries'
import { getClient, useSessionStore, useSubsonic } from '@/stores/session'

/** The built-in Last.fm/Spotify importers are switched off for now; Soundiiz covers importing instead. */
const BUILT_IN_IMPORT_ENABLED = false

export const Route = createFileRoute('/_app/playlists')({
  staticData: { section: 'playlists' },
  loader: ({ context }) => context.queryClient.prefetchQuery(playlistsQuery(getClient())),
  component: PlaylistsPage,
})

function PlaylistsPage() {
  const query = useQuery(playlistsQuery(useSubsonic()))
  const username = useSessionStore((s) => s.session?.user.name)
  const [createOpen, setCreateOpen] = useState(false)
  const [importSource, setImportSource] = useState<ImportSourceId | null>(null)
  const [soundiizOpen, setSoundiizOpen] = useState(false)
  const { create } = usePlaylistMutations()
  const navigate = useNavigate()

  return (
    <div className="px-4 py-4 md:px-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{query.data ? `${query.data.length} playlists` : ' '}</span>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <MdDownload className="size-4" /> Import
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={!BUILT_IN_IMPORT_ENABLED} onSelect={() => setImportSource('spotify')}>
                From Spotify…
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!BUILT_IN_IMPORT_ENABLED} onSelect={() => setImportSource('lastfm')}>
                From Last.fm…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setSoundiizOpen(true)}>With Soundiiz…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <MdAdd className="size-4" /> New playlist
          </Button>
        </div>
      </div>

      {query.isPending ? (
        <GridSkeleton />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState icon={MdQueueMusic} message="No playlists yet" />
      ) : (
        <VirtualGrid
          items={query.data}
          getKey={(p) => p.id}
          renderItem={(p) => <PlaylistCard playlist={p} showOwner={p.owner !== username} />}
        />
      )}

      <PlaylistImportDialog source={importSource} onOpenChange={(open) => !open && setImportSource(null)} />
      <SoundiizImportDialog open={soundiizOpen} onOpenChange={setSoundiizOpen} />

      <PlaylistNameDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New playlist"
        submitLabel="Create"
        onSubmit={async (name) => {
          const p = (await create.mutateAsync({ name }).catch(() => null))?.playlist // failure toast comes from the mutation
          if (p) navigate({ to: '/playlist/$id', params: { id: p.id } })
        }}
      />
    </div>
  )
}
