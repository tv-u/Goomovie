import {Bookmark, Clock, Download, Play, Trash2, Upload} from 'lucide-react';
import {useRef, useState, type ChangeEvent} from 'react';
import {MediaCard} from '../components/MediaCard';
import {
  exportLibraryBackup,
  formatTime,
  parseLibraryBackup,
  type LibraryBackup,
} from '../lib/storage';
import type {MediaItem, WatchHistoryEntry} from '../types';

function BackupControls({
  myList,
  history,
  onImportBackup,
}: {
  myList: MediaItem[];
  history: WatchHistoryEntry[];
  onImportBackup: (backup: LibraryBackup) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<string>('');

  const handleExport = () => {
    const json = exportLibraryBackup(myList, history);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `googoo-movies-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice('Exported local backup JSON.');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotice('Backup file is too large (max 2 MB).');
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseLibraryBackup(text);
      if (!parsed) {
        setNotice('Invalid backup JSON format.');
        return;
      }
      onImportBackup(parsed);
      setNotice(
        `Imported ${parsed.myList.length} saved and ${parsed.history.length} history entries.`,
      );
    } catch {
      setNotice('Unable to read backup file.');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleExport}
        disabled={myList.length === 0 && history.length === 0}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] hover:text-zinc-900 dark:hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Export JSON
      </button>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] hover:text-zinc-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
      >
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        Import JSON
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
      />
      {notice && (
        <span className="text-xs text-zinc-500 dark:text-zinc-400">{notice}</span>
      )}
    </div>
  );
}

export function MyListPage({
  items,
  history,
  myListIds,
  onNavigate,
  onToggleSave,
  onImportBackup,
}: {
  items: MediaItem[];
  history: WatchHistoryEntry[];
  myListIds: Set<string>;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  onImportBackup: (backup: LibraryBackup) => void;
}) {
  return (
    <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
            My List
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Saved movies, TV series, and anime stored privately in this browser with JSON backup support.
          </p>
        </div>
        <BackupControls myList={items} history={history} onImportBackup={onImportBackup} />
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center space-y-4">
          <Bookmark className="mx-auto h-8 w-8 text-zinc-400" aria-hidden="true" />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Your watchlist is empty. Save titles while browsing to return to them quickly.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/movies')}
            className="rounded-lg bg-[#E50914] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#c90812] cursor-pointer"
          >
            Browse Movies
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {items.map((item) => (
            <MediaCard
              key={`saved-${item.id}`}
              item={item}
              variant="shelf"
              isSaved={myListIds.has(item.id)}
              onNavigate={onNavigate}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function HistoryPage({
  history,
  myList,
  onNavigate,
  onRemove,
  onClearAll,
  onImportBackup,
}: {
  history: WatchHistoryEntry[];
  myList: MediaItem[];
  onNavigate: (path: string) => void;
  onRemove: (entry: WatchHistoryEntry) => void;
  onClearAll: () => void;
  onImportBackup: (backup: LibraryBackup) => void;
}) {
  return (
    <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Watch History
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Playback progress recorded locally from frameXTV postMessage events.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BackupControls myList={myList} history={history} onImportBackup={onImportBackup} />
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] hover:text-[#E50914] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {history.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center space-y-4">
          <Clock className="mx-auto h-8 w-8 text-zinc-400" aria-hidden="true" />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            No watch history recorded yet. Start watching any movie or episode to track progress.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-lg bg-[#E50914] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#c90812] cursor-pointer"
          >
            Explore Home
          </button>
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216]">
          {history.map((entry) => {
            const pct =
              entry.duration > 0
                ? Math.min(100, Math.round((entry.currentTime / entry.duration) * 100))
                : 0;
            const watchPath =
              entry.mediaType === 'tv'
                ? `/watch/tv/${entry.id}/${entry.season ?? 1}/${entry.episode ?? 1}`
                : `/watch/movie/${entry.id}`;

            return (
              <div
                key={`${entry.mediaType}:${entry.id}:${entry.season ?? 0}:${entry.episode ?? 0}`}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => onNavigate(watchPath)}
                    className="text-left text-sm font-semibold text-zinc-900 dark:text-white hover:text-[#E50914] cursor-pointer"
                  >
                    {entry.title}
                  </button>
                  <p className="text-xs text-zinc-500 font-mono tabular-nums">
                    {entry.mediaType === 'tv'
                      ? `TV · S${entry.season ?? 1} E${entry.episode ?? 1}`
                      : 'Movie'}
                    {' · '}
                    TMDB {entry.id}
                    {entry.currentTime > 0 && ` · ${formatTime(entry.currentTime)}`}
                    {entry.duration > 0 && ` / ${formatTime(entry.duration)} (${pct}%)`}
                    {' · '}
                    {new Date(entry.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(watchPath)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E50914] px-3.5 text-xs font-medium text-white hover:bg-[#c90812] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(entry)}
                    aria-label={`Remove ${entry.title} from history`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-[#E50914] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
