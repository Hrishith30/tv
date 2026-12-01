import { useEffect, useMemo, useRef, useState } from 'react';
import type { Category, PlayItem } from '../types';
import { useChunkedList } from '../hooks/useChunkedList';
import { CategoryPicker } from './CategoryPicker';
import { Icon } from './Icon';
import { StatePanel } from './StatePanel';
import { Thumb } from './Thumb';
import { cleanName, countLabel } from '../utils';

export type ChannelItem = {
  id: string | number;
  name: string;
  logo?: string;
  categoryId?: string;
  categoryLabel?: string;
  channelMeta?: string;
  url: string;
  hls: boolean;
};

type ChannelBrowserProps = {
  title: string;
  pickerTitle: string;
  sourceLabel?: string;
  categories: Category[];
  channels: ChannelItem[];
  loading: boolean;
  loadingTitle: string;
  loadingMessage: string;
  error: string | null;
  errorTitle: string;
  emptyTitle?: string;
  emptyMessage?: string;
  onRetry?: () => void;
  onPlay: (items: PlayItem[], index: number) => void;
};

export function ChannelBrowser({
  title,
  pickerTitle,
  sourceLabel,
  categories,
  channels,
  loading,
  loadingTitle,
  loadingMessage,
  error,
  errorTitle,
  emptyTitle = 'Nothing found',
  emptyMessage = 'Try a different search or another category.',
  onRetry,
  onPlay,
}: ChannelBrowserProps) {
  const [categoryId, setCategoryId] = useState('all');
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const categoryNames = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((category) => map.set(category.category_id, category.category_name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const scoped = categoryId === 'all' ? channels : channels.filter((item) => item.categoryId === categoryId);
    if (!needle) return scoped;
    return scoped.filter((item) => item.name.toLowerCase().includes(needle));
  }, [channels, categoryId, query]);

  const { visible, hasMore, loadMore } = useChunkedList(filtered, 96);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { rootMargin: '700px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore, visible.length]);

  const startPlayback = (channel: ChannelItem) => {
    const queue: PlayItem[] = filtered.map((item) => ({
      title: cleanName(item.name),
      subtitle: item.categoryLabel ?? (item.categoryId ? categoryNames.get(item.categoryId) : undefined),
      poster: item.logo,
      url: item.url,
      live: true,
      hls: item.hls,
    }));
    const index = filtered.findIndex((item) => item.id === channel.id);
    onPlay(queue, index < 0 ? 0 : index);
  };

  const categoryLabel = categoryId === 'all' ? 'All categories' : (categoryNames.get(categoryId) ?? 'Category');

  return (
    <section className="view">
      <div className="view-head">
        <div className="view-titles">
          <h1>{title}</h1>
          <p className="view-sub">
            {loading
              ? 'Loading channels…'
              : `${countLabel(filtered.length, 'channel')} · ${categoryLabel}${sourceLabel ? ` · ${sourceLabel}` : ''}`}
          </p>
        </div>
        <div className="view-actions">
          <div className="search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={categoryId === 'all' ? 'Search all channels' : 'Search this category'}
              aria-label="Search channels"
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  document.querySelector<HTMLElement>('.grid button')?.focus();
                }
                if (event.key === 'Escape') {
                  setQuery('');
                  event.currentTarget.blur();
                }
              }}
            />
          </div>
          {categories.length > 0 && (
            <button type="button" className="chip-btn" onClick={() => setPickerOpen(true)}>
              <span>{categoryLabel}</span>
              <Icon name="chevronRight" size={16} />
            </button>
          )}
        </div>
      </div>

      {loading && <StatePanel tone="loading" title={loadingTitle} message={loadingMessage} />}

      {!loading && error && (
        <StatePanel
          tone="error"
          title={errorTitle}
          message={error}
          action={
            onRetry ? (
              <button type="button" className="btn btn-ghost" onClick={onRetry}>
                <Icon name="retry" size={18} /> Try again
              </button>
            ) : undefined
          }
        />
      )}

      {!loading && !error && filtered.length === 0 && (
        <StatePanel tone="empty" title={emptyTitle} message={emptyMessage} />
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <div className="grid grid-live">
            {visible.map((channel) => (
              <button
                key={channel.id}
                type="button"
                className="card card-live"
                onClick={() => startPlayback(channel)}
                title={channel.name}
              >
                <Thumb src={channel.logo} name={channel.name} variant="wide" />
                <div className="card-body">
                  <span className="card-name">{cleanName(channel.name)}</span>
                  <span className="card-meta">
                    {categoryId === 'all'
                      ? (channel.categoryLabel ?? categoryNames.get(channel.categoryId ?? '') ?? 'Live')
                      : (channel.channelMeta ?? 'Live')}
                  </span>
                </div>
              </button>
            ))}
          </div>
          <div ref={sentinelRef} className="sentinel" />
          {hasMore && (
            <button type="button" className="btn btn-ghost load-more" onClick={loadMore}>
              Load more channels
            </button>
          )}
        </>
      )}

      {pickerOpen && (
        <CategoryPicker
          title={pickerTitle}
          categories={categories}
          activeId={categoryId}
          onSelect={setCategoryId}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </section>
  );
}
