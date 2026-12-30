import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Lock, Monitor, SlidersHorizontal } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { DESKTOP_APPLICATION_ID } from "../lib/defaults";
import { Toggle } from "./Toggle";

export function ProfileSwitcher() {
  const config = useAppStore((state) => state.config);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const profileLocked = useAppStore((state) => state.profileLocked);
  const setActiveProfile = useAppStore((state) => state.setActiveProfile);
  const toggleProfileLock = useAppStore((state) => state.toggleProfileLock);
  const navigate = useAppStore((state) => state.navigate);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const profile =
    config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const application = config.applications.find(
    (entry) => entry.id === profile?.application_id,
  );
  const isDefault = profile?.id === application?.default_profile_id;
  const applications = [...config.applications].sort((a, b) => {
    if (a.id === DESKTOP_APPLICATION_ID) return -1;
    if (b.id === DESKTOP_APPLICATION_ID) return 1;
    return a.name.localeCompare(b.name);
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!profile) return null;

  return (
    <div className="profile-switcher" ref={ref}>
      <button
        className={`profile-switcher-button${open ? " profile-switcher-open" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Monitor size={16} />
        <span className="profile-switcher-label">
          {application && application.name.toLowerCase() !== profile.name.toLowerCase()
            ? `${application.name}: `
            : ""}
          {profile.name}
          {isDefault && profile.name.toLowerCase() !== "default" ? (
            <span className="profile-switcher-default">: Default</span>
          ) : null}
        </span>
        {!profileLocked ? (
          <span className="profile-auto-badge" title="Automatic profile switching is on">
            AUTO
          </span>
        ) : null}
        {profileLocked ? <Lock size={12} className="profile-lock-icon" /> : null}
        <ChevronDown size={16} className={open ? "chevron-open" : ""} />
      </button>

      {open ? (
        <div className="profile-menu" role="menu">
          <div className="profile-menu-label">APPLICATIONS</div>
          {applications.map((app) => {
            const appProfiles = config.profiles.filter(
              (entry) => entry.application_id === app.id,
            );
            if (appProfiles.length === 0) return null;
            return (
              <div className="profile-menu-group" key={app.id}>
                <div className="profile-menu-app">{app.name}</div>
                {appProfiles.map((entry) => (
                  <button
                    key={entry.id}
                    className={`profile-menu-item${entry.id === profile.id ? " selected" : ""}`}
                    onClick={() => {
                      setActiveProfile(entry.id);
                      setOpen(false);
                    }}
                    role="menuitem"
                  >
                    <span className="profile-menu-check">
                      {entry.id === profile.id ? <Check size={14} /> : null}
                    </span>
                    <span className="profile-menu-name">{entry.name}</span>
                    {entry.id === app.default_profile_id ? (
                      <span className="profile-menu-badge">DEFAULT</span>
                    ) : null}
                  </button>
                ))}
              </div>
            );
          })}
          <div className="profile-menu-divider" />
          <div className="profile-menu-lock">
            <div>
              <div className="profile-menu-lock-title">Lock profile</div>
              <div className="profile-menu-lock-caption">Stop apps from switching profiles</div>
            </div>
            <Toggle checked={profileLocked} onChange={() => toggleProfileLock()} label="Lock profile" />
          </div>
          <div className="profile-menu-divider" />
          <button
            className="profile-menu-item profile-menu-manage"
            onClick={() => {
              navigate({ name: "profiles" });
              setOpen(false);
            }}
            role="menuitem"
          >
            <SlidersHorizontal size={15} />
            <span className="profile-menu-name">Manage profiles</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
