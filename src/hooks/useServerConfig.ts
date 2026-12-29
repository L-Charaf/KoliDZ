import { useEffect, useState } from 'react';

export interface ServerCapabilities {
  database: boolean;
  liveTracking: boolean;
  pushNotifications: boolean;
  adminView: boolean;
}

export interface ServerConfig {
  mode: 'offline' | 'live';
  capabilities: ServerCapabilities;
}

const OFFLINE_FALLBACK: ServerConfig = {
  mode: 'offline',
  capabilities: {
    database: false,
    liveTracking: false,
    pushNotifications: false,
    adminView: false,
  },
};

/**
 * Reads safe runtime capability flags from /api/config.
 * Falls back silently to offline/local mode with optional server features disabled
 * whenever env vars are missing or the app is offline.
 */
export function useServerConfig(): ServerConfig {
  const [config, setConfig] = useState<ServerConfig>(OFFLINE_FALLBACK);

  useEffect(() => {
    let active = true;
    fetch('/api/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerConfig | null) => {
        if (!active || !data || !data.capabilities) return;
        setConfig({
          mode: data.mode === 'live' ? 'live' : 'offline',
          capabilities: {
            database: Boolean(data.capabilities.database),
            liveTracking: Boolean(data.capabilities.liveTracking),
            pushNotifications: Boolean(data.capabilities.pushNotifications),
            adminView: Boolean(data.capabilities.adminView),
          },
        });
      })
      .catch(() => {
        // Stay cleanly in offline/local mode before backend is available
      });

    return () => {
      active = false;
    };
  }, []);

  return config;
}
