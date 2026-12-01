import { useCallback, useEffect, useState } from 'react';
import { clearCache, loadConfig, saveConfig, xtream } from './api';
import { loadSourceMode, saveSourceMode } from './m3u';
import type { ApiConfig, LoginResponse, PlayItem, SourceMode, Tab } from './types';
import { LiveView } from './components/LiveView';
import { M3uView } from './components/M3uView';
import { MoviesView } from './components/MoviesView';
import { Player } from './components/Player';
import { SeriesView } from './components/SeriesView';
import { Settings } from './components/Settings';
import { Sidebar } from './components/Sidebar';
import { useSpatialNav } from './hooks/useSpatialNav';
import { useKeepAwake } from './hooks/useKeepAwake';

export default function App() {
  const [source, setSource] = useState<SourceMode>(loadSourceMode);
  const [m3uInfo, setM3uInfo] = useState<{ fileName: string; count: number } | null>(null);
  const [config, setConfig] = useState<ApiConfig>(loadConfig);
  const [account, setAccount] = useState<LoginResponse | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [tab, setTab] = useState<Tab>('live');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playback, setPlayback] = useState<{ items: PlayItem[]; index: number } | null>(null);
  const hasConfig = Boolean(config.url && config.username && config.password);
  const isConnecting = connecting || (source === 'xtream' && hasConfig && !account && !connectionError);

  const connect = useCallback((next: ApiConfig) => {
    setConnecting(true);
    setConnectionError(null);
    xtream
      .login(next)
      .then((data) => {
        setAccount(data);
        setConnecting(false);
      })
      .catch((error: Error) => {
        setAccount(null);
        setConnectionError(error.message);
        setConnecting(false);
      });
  }, []);

  useEffect(() => {
    if (source !== 'xtream' || !hasConfig || account || connectionError) return;
    connect(config);
  }, [account, config, connect, connectionError, hasConfig, source]);

  useSpatialNav(!playback && !settingsOpen);
  // A playing stream already keeps the display on, so the silent clip only runs
  // while browsing.
  useKeepAwake({ fallback: !playback });

  const switchSource = useCallback((next: SourceMode) => {
    setSource(next);
    saveSourceMode(next);
    setPlayback(null);
  }, []);

  const toggleSource = useCallback(() => {
    setSource((current) => {
      const next: SourceMode = current === 'm3u8' ? 'xtream' : 'm3u8';
      saveSourceMode(next);
      return next;
    });
    setPlayback(null);
  }, []);

  const handleSave = (next: ApiConfig) => {
    clearCache();
    saveConfig(next);
    setAccount(null);
    setConnectionError(null);
    setConfig(next);
    setSource('xtream');
    saveSourceMode('xtream');
    setSettingsOpen(false);
    setPlayback(null);
  };

  const handlePlay = (items: PlayItem[], index: number) => setPlayback({ items, index });

  return (
    <div className="app">
      <Sidebar
        source={source}
        onToggleSource={toggleSource}
        tab={tab}
        onTab={setTab}
        onSettings={() => setSettingsOpen(true)}
        account={account}
        error={connectionError}
        connecting={isConnecting}
        m3uInfo={m3uInfo}
      />

      <main className="main">
        {source === 'm3u8' ? (
          <M3uView onLoaded={setM3uInfo} onPlay={handlePlay} />
        ) : (
          <>
            {!hasConfig && (
              <div className="boot">
                <h2>Connect your Xtream provider</h2>
                <p>
                  Add your IPTV server address, username and password to start watching Xtream channels, movies and
                  series. Credentials are stored only in this browser.
                </p>
                <div className="boot-actions">
                  <button type="button" className="btn btn-primary" onClick={() => setSettingsOpen(true)}>
                    Add credentials
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => switchSource('m3u8')}>
                    Switch to .m3u8
                  </button>
                </div>
              </div>
            )}

            {hasConfig && isConnecting && !account && (
              <div className="boot">
                <span className="spinner" aria-hidden="true" />
                <h2>Connecting to your provider</h2>
                <p>Signing in and checking your subscription.</p>
                <div className="boot-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => switchSource('m3u8')}>
                    Switch to .m3u8
                  </button>
                </div>
              </div>
            )}

            {hasConfig && !isConnecting && !account && (
              <div className="boot">
                <h2>Could not connect</h2>
                <p>{connectionError ?? 'The provider did not accept this account.'}</p>
                <div className="boot-actions">
                  <button type="button" className="btn btn-primary" onClick={() => setSettingsOpen(true)}>
                    Check credentials
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => connect(config)}>
                    Try again
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => switchSource('m3u8')}>
                    Switch to .m3u8
                  </button>
                </div>
              </div>
            )}

            {account && (
              <>
                {tab === 'live' && <LiveView config={config} onPlay={handlePlay} />}
                {tab === 'movies' && <MoviesView config={config} onPlay={handlePlay} />}
                {tab === 'series' && <SeriesView config={config} onPlay={handlePlay} />}
              </>
            )}
          </>
        )}
      </main>

      {settingsOpen && (
        <Settings
          config={config}
          account={account}
          connectionError={connectionError}
          onSave={handleSave}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {playback && (
        <Player items={playback.items} startIndex={playback.index} onClose={() => setPlayback(null)} />
      )}
    </div>
  );
}
