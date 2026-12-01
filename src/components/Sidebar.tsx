import type { LoginResponse, SourceMode, Tab } from '../types';
import { EMBEDDED_PLAYLIST_FILES } from '../m3u';
import { Icon, type IconName } from './Icon';
import { countLabel, cx, formatExpiry } from '../utils';

const NAV: Array<{ tab: Tab; label: string; icon: IconName }> = [
  { tab: 'live', label: 'Live TV', icon: 'live' },
  { tab: 'movies', label: 'Movies', icon: 'movies' },
  { tab: 'series', label: 'Series', icon: 'series' },
];

type SidebarProps = {
  source: SourceMode;
  onToggleSource: () => void;
  tab: Tab;
  onTab: (tab: Tab) => void;
  onSettings: () => void;
  account: LoginResponse | null;
  error: string | null;
  connecting: boolean;
  m3uInfo: { fileName: string; count: number } | null;
};

export function Sidebar({
  source,
  onToggleSource,
  tab,
  onTab,
  onSettings,
  account,
  error,
  connecting,
  m3uInfo,
}: SidebarProps) {
  const info = account?.user_info;
  const label = account?.user_info.username ?? (connecting ? 'Connecting…' : 'Not signed in');
  const caption = account
    ? `Until ${formatExpiry(info?.exp_date)}`
    : connecting
      ? 'Contacting server'
      : 'Add credentials';

  const nextSource = source === 'm3u8' ? 'Xtream' : '.m3u8';
  const currentSource = source === 'm3u8' ? '.m3u8' : 'Xtream';

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">N</span>
        <span className="brand-text">
          <strong>NOVA TV</strong>
          <small>IPTV Player</small>
        </span>
      </div>

      <button
        type="button"
        className="source-switch"
        role="switch"
        aria-checked={source === 'xtream'}
        onClick={onToggleSource}
        title={`Switch to ${nextSource}`}
        aria-label={`Source: ${currentSource}. Click to switch to ${nextSource}.`}
      >
        <span className={cx('source-pill', source === 'm3u8' && 'is-active')}>.m3u8</span>
        <span className="source-swap" aria-hidden="true">
          <Icon name="swap" size={14} />
        </span>
        <span className={cx('source-pill', source === 'xtream' && 'is-active')}>Xtream</span>
      </button>

      <nav className="nav" aria-label="Sections">
        {source === 'm3u8' ? (
          <button
            type="button"
            className="nav-item is-active"
            aria-current="page"
            aria-label="Channels"
            title="Channels"
          >
            <Icon name="live" />
            <span>Channels</span>
          </button>
        ) : (
          NAV.map((item) => (
            <button
              key={item.tab}
              type="button"
              className={cx('nav-item', tab === item.tab && 'is-active')}
              aria-current={tab === item.tab ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              onClick={() => onTab(item.tab)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))
        )}
        <button type="button" className="nav-item" aria-label="Settings" title="Settings" onClick={onSettings}>
          <Icon name="settings" />
          <span>Settings</span>
        </button>
      </nav>

      <div className="sidebar-foot">
        {source === 'm3u8' ? (
          <div className="account-card">
            <span className="account-dot" />
            <div className="account-meta">
              <strong>{m3uInfo?.fileName || EMBEDDED_PLAYLIST_FILES[0] || '.m3u8'}</strong>
              <small>{m3uInfo ? countLabel(m3uInfo.count, 'channel') : 'Embedded playlist'}</small>
            </div>
          </div>
        ) : error ? (
          <div className="account-card is-error">
            <span className="account-dot" />
            <div className="account-meta">
              <strong>Offline</strong>
              <small>Check your account</small>
            </div>
          </div>
        ) : (
          <div className="account-card">
            <span className="account-dot" />
            <div className="account-meta">
              <strong>{label}</strong>
              <small>{caption}</small>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
