import { useEffect, useMemo, useState } from 'react';
import type { ApiConfig, Category, LiveStream, PlayItem } from '../types';
import { clearCache, liveUrl, xtream } from '../api';
import { ChannelBrowser, type ChannelItem } from './ChannelBrowser';

type LiveViewProps = {
  config: ApiConfig;
  onPlay: (items: PlayItem[], index: number) => void;
};

export function LiveView({ config, onPlay }: LiveViewProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [streams, setStreams] = useState<LiveStream[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    Promise.all([xtream.categories(config, 'live'), xtream.liveStreams(config)])
      .then(([nextCategories, nextStreams]) => {
        if (!alive) return;
        setCategories(nextCategories);
        setStreams(nextStreams);
        setLoading(false);
      })
      .catch((nextError: Error) => {
        if (!alive) return;
        setError(nextError.message);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [config, reloadKey]);

  const channels = useMemo<ChannelItem[]>(() => {
    const categoryNames = new Map(categories.map((category) => [category.category_id, category.category_name]));
    return streams.map((item) => ({
      id: item.stream_id,
      name: item.name,
      logo: item.stream_icon,
      categoryId: item.category_id,
      categoryLabel: item.category_id ? (categoryNames.get(item.category_id) ?? 'Live') : 'Live',
      channelMeta: `CH ${item.num ?? '—'}`,
      url: liveUrl(config, item.stream_id),
      hls: true,
    }));
  }, [categories, config, streams]);

  return (
    <ChannelBrowser
      title="Live TV"
      pickerTitle="Live categories"
      sourceLabel="Xtream"
      categories={categories}
      channels={channels}
      loading={loading}
      loadingTitle="Loading your channels"
      loadingMessage="Pulling the channel list from your provider. This can take a moment."
      error={error}
      errorTitle="Could not load channels"
      onRetry={() => {
        clearCache();
        setReloadKey((value) => value + 1);
      }}
      onPlay={onPlay}
    />
  );
}
