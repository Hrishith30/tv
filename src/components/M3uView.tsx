import { useEffect, useMemo, useState } from 'react';
import type { Category, PlayItem } from '../types';
import { EMBEDDED_PLAYLIST_FILES, loadEmbeddedPlaylist, type M3uChannel } from '../m3u';
import { ChannelBrowser, type ChannelItem } from './ChannelBrowser';

type M3uViewProps = {
  onLoaded?: (info: { fileName: string; count: number }) => void;
  onPlay: (items: PlayItem[], index: number) => void;
};

export function M3uView({ onLoaded, onPlay }: M3uViewProps) {
  const [fileName, setFileName] = useState(EMBEDDED_PLAYLIST_FILES[0] ?? '');
  const [categories, setCategories] = useState<Category[]>([]);
  const [rawChannels, setRawChannels] = useState<M3uChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    loadEmbeddedPlaylist()
      .then((playlist) => {
        if (!alive) return;
        setFileName(playlist.fileName);
        setCategories(playlist.categories);
        setRawChannels(playlist.channels);
        setLoading(false);
        onLoaded?.({ fileName: playlist.fileName, count: playlist.channels.length });
      })
      .catch((nextError: Error) => {
        if (!alive) return;
        setError(nextError.message || 'Could not load the embedded .m3u8 playlist.');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [onLoaded]);

  const channels = useMemo<ChannelItem[]>(
    () =>
      rawChannels.map((item, index) => ({
        id: item.id,
        name: item.name,
        logo: item.logo,
        categoryId: item.group,
        categoryLabel: item.group,
        channelMeta: `CH ${index + 1}`,
        url: item.url,
        hls: item.hls,
      })),
    [rawChannels],
  );

  return (
    <ChannelBrowser
      title="M3U8 Channels"
      pickerTitle="Playlist groups"
      sourceLabel={fileName || '.m3u8'}
      categories={categories}
      channels={channels}
      loading={loading}
      loadingTitle="Loading embedded playlist"
      loadingMessage="Reading the embedded .m3u8 channels."
      error={error}
      errorTitle="Could not read playlist"
      emptyTitle={EMBEDDED_PLAYLIST_FILES.length === 0 ? 'No embedded .m3u8 file' : 'Nothing found'}
      emptyMessage={
        EMBEDDED_PLAYLIST_FILES.length === 0
          ? 'Place a .m3u8 playlist file in the project root folder and rebuild.'
          : 'Try a different search or another category.'
      }
      onPlay={onPlay}
    />
  );
}
