import type { Category, SourceMode } from './types';

export type M3uChannel = {
  id: string;
  name: string;
  logo?: string;
  group: string;
  url: string;
  hls: boolean;
};

export type EmbeddedPlaylist = {
  fileName: string;
  channels: M3uChannel[];
  categories: Category[];
};

const SOURCE_STORAGE_KEY = 'novatv.source';

/**
 * Bundle root .m3u8/.m3u playlists as lazy chunks so they are embedded in the
 * build without bloating the initial JS payload when Xtream mode is active.
 */
const embeddedLoaders = import.meta.glob<string>(['/*.m3u8', '/*.m3u'], {
  query: '?raw',
  import: 'default',
});

const embeddedEntries = Object.entries(embeddedLoaders).sort(([a], [b]) => a.localeCompare(b));

export const EMBEDDED_PLAYLIST_FILES = embeddedEntries.map(([path]) => path.replace(/^\//, ''));

let cachedPlaylist: Promise<EmbeddedPlaylist> | null = null;

export function loadSourceMode(): SourceMode {
  try {
    const saved = localStorage.getItem(SOURCE_STORAGE_KEY);
    if (saved === 'm3u8' || saved === 'xtream') return saved;
  } catch {
    /* storage can be unavailable on locked-down TV browsers */
  }
  return EMBEDDED_PLAYLIST_FILES.length > 0 ? 'm3u8' : 'xtream';
}

export function saveSourceMode(mode: SourceMode) {
  try {
    localStorage.setItem(SOURCE_STORAGE_KEY, mode);
  } catch {
    /* storage can be unavailable on locked-down TV browsers */
  }
}

/** Extracts `key="value"` attributes from an #EXTINF directive line. */
function parseAttributes(line: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([a-zA-Z0-9-]+)="([^"]*)"/g;
  let match = pattern.exec(line);
  while (match) {
    attrs[match[1].toLowerCase()] = match[2];
    match = pattern.exec(line);
  }
  return attrs;
}

/** Reads the channel title following the first comma outside quotes. */
function extractTitle(line: string): string {
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) return line.slice(index + 1).trim();
  }
  return '';
}

function isHlsStream(url: string): boolean {
  return !/\.(mp4|mkv|avi|mov|webm|m4v|flv|wmv|mp3|aac)(\?|#|$)/i.test(url);
}

/** Parses M3U/M3U8 playlist text into channels and ordered group categories. */
export function parseM3uPlaylist(text: string, startIndex = 0): M3uChannel[] {
  const lines = text.split(/\r?\n/);
  const channels: M3uChannel[] = [];
  let pendingExtInf: string | null = null;
  let pendingGroup: string | undefined;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF')) {
      pendingExtInf = line;
      pendingGroup = undefined;
      continue;
    }

    if (line.startsWith('#EXTGRP:') && pendingExtInf !== null) {
      const grp = line.slice('#EXTGRP:'.length).trim();
      if (grp) pendingGroup = grp;
      continue;
    }

    if (line.startsWith('#')) continue;

    if (pendingExtInf !== null && /^https?:\/\//i.test(line)) {
      const attrs = parseAttributes(pendingExtInf);
      const rawTitle = extractTitle(pendingExtInf);
      const name = attrs['tvg-name'] || rawTitle || `Channel ${startIndex + channels.length + 1}`;
      const group = attrs['group-title'] || pendingGroup || 'General';
      const logo = attrs['tvg-logo'] || undefined;

      channels.push({
        id: `${startIndex + channels.length}-${name}`,
        name,
        logo,
        group,
        url: line,
        hls: isHlsStream(line),
      });
    }

    pendingExtInf = null;
    pendingGroup = undefined;
  }

  return channels;
}

/** Loads and caches the embedded root .m3u8/.m3u playlist(s). */
export function loadEmbeddedPlaylist(): Promise<EmbeddedPlaylist> {
  if (cachedPlaylist) return cachedPlaylist;

  cachedPlaylist = (async () => {
    if (embeddedEntries.length === 0) {
      return { fileName: '', channels: [], categories: [] };
    }

    const texts = await Promise.all(embeddedEntries.map(([, loader]) => loader()));
    const channels: M3uChannel[] = [];
    texts.forEach((text) => {
      channels.push(...parseM3uPlaylist(text, channels.length));
    });

    const seenGroups = new Set<string>();
    const categories: Category[] = [];
    for (const channel of channels) {
      if (seenGroups.has(channel.group)) continue;
      seenGroups.add(channel.group);
      categories.push({
        category_id: channel.group,
        category_name: channel.group,
        parent_id: 0,
      });
    }

    const fileName =
      EMBEDDED_PLAYLIST_FILES.length === 1
        ? EMBEDDED_PLAYLIST_FILES[0]
        : `${EMBEDDED_PLAYLIST_FILES.length} embedded playlists`;

    return { fileName, channels, categories };
  })().catch((error) => {
    cachedPlaylist = null;
    throw error;
  });

  return cachedPlaylist;
}
