import { useMemo, useState } from 'react';
import { cn } from '../utils/cn';
import { Avatar } from './Avatar';
import { Combobox } from './Combobox';
import { Table, type TableColumn } from './Table';

export interface BindableApp {
  id: string;
  name: string;
  /** Executable name or window class used for foreground matching, e.g. "VALORANT-Win64-Shipping.exe". */
  process: string;
  /** Optional process icon URL. Falls back to initials. */
  icon?: string;
  profileId?: string | null;
}

export interface BindingProfileOption {
  id: string;
  name: string;
}

export interface AppProfileBindingProps {
  apps: BindableApp[];
  profiles: BindingProfileOption[];
  /** Called with `null` when the binding is cleared. */
  onBind: (appId: string, profileId: string | null) => void;
  className?: string;
}

/**
 * Foreground app/game → profile binding table with process search.
 * Typing an exact profile name (or picking a suggestion) binds it; clearing the field unbinds.
 */
export function AppProfileBinding({ apps, profiles, onBind, className }: AppProfileBindingProps) {
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const profileNames = useMemo(() => profiles.map((profile) => profile.name), [profiles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (app) => app.name.toLowerCase().includes(q) || app.process.toLowerCase().includes(q),
    );
  }, [apps, query]);

  const profileNameFor = (profileId?: string | null) =>
    profiles.find((profile) => profile.id === profileId)?.name ?? '';

  const handleProfileChange = (app: BindableApp, raw: string) => {
    setDrafts((prev) => ({ ...prev, [app.id]: raw }));
    const trimmed = raw.trim();
    if (!trimmed) {
      if (app.profileId) onBind(app.id, null);
      return;
    }
    const match = profiles.find((profile) => profile.name.toLowerCase() === trimmed.toLowerCase());
    if (match && match.id !== app.profileId) onBind(app.id, match.id);
  };

  const columns: TableColumn<BindableApp>[] = [
    {
      key: 'app',
      header: 'Application',
      render: (app) => (
        <span className="nori-appbinding__app">
          <Avatar name={app.name} src={app.icon} size="sm" />
          <span className="nori-appbinding__app-text">
            <span className="nori-appbinding__app-name">{app.name}</span>
            <span className="nori-appbinding__process">{app.process}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'profile',
      header: 'Profile',
      width: '44%',
      render: (app) => (
        <Combobox
          label={<span className="nori-sr-only">Profile for {app.name}</span>}
          placeholder="Unassigned"
          value={drafts[app.id] ?? profileNameFor(app.profileId)}
          options={profileNames}
          onChange={(value) => handleProfileChange(app, value)}
        />
      ),
    },
  ];

  return (
    <div className={cn('nori-appbinding', className)}>
      <Combobox
        label="Find application"
        placeholder="Search by app name or process…"
        value={query}
        options={apps.map((app) => ({ value: app.name, label: `${app.name} — ${app.process}` }))}
        onChange={setQuery}
        className="nori-appbinding__search"
      />
      <Table
        rows={filtered}
        rowKey="id"
        columns={columns}
        compact
        emptyText={apps.length === 0 ? 'No applications detected yet' : 'No applications match your search'}
      />
    </div>
  );
}
