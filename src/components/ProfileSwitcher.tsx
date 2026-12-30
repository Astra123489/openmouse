import { ChevronDownIcon, MonitorIcon } from "./Icons";

interface ProfileOption {
  id: string;
  name: string;
}

interface ProfileSwitcherProps {
  profiles: ProfileOption[];
  activeId?: string | null;
  locked?: boolean;
  onChange: (id: string) => void;
}

/** Compact top-bar switcher matching the UniHub reference (`Desktop: Default · AUTO`). */
export function ProfileSwitcher({ profiles, activeId, locked = false, onChange }: ProfileSwitcherProps) {
  if (!profiles.length) return null;
  const active = profiles.find((p) => p.id === activeId) ?? profiles[0];
  return (
    <div className="uh-profile-switcher">
      <MonitorIcon />
      <span className="uh-profile-switcher-label">{active.name}</span>
      <span className="uh-profile-auto-badge">{locked ? "LOCK" : "AUTO"}</span>
      <ChevronDownIcon />
      <select
        className="uh-profile-native"
        aria-label="Active profile"
        value={active.id}
        onChange={(event) => onChange(event.target.value)}
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    </div>
  );
}
