import { Settings } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { BrandMark } from "./BrandMark";
import { ProfileSwitcher } from "./ProfileSwitcher";

export function TopNav() {
  const route = useAppStore((state) => state.route);
  const navigate = useAppStore((state) => state.navigate);
  const setAppSettingsOpen = useAppStore((state) => state.setAppSettingsOpen);

  return (
    <header className="top-nav" data-tauri-drag-region>
      <div className="top-nav-left">
        <button className="brand-button" onClick={() => navigate({ name: "home" })} aria-label="HY 4.1 Flash home">
          <BrandMark />
        </button>
        <nav className="primary-nav" aria-label="Primary">
          <button
            className={`primary-nav-item${route.name === "home" || route.name === "device" ? " active" : ""}`}
            onClick={() => navigate({ name: "home" })}
          >
            Devices
          </button>
          <button
            className={`primary-nav-item${route.name === "profiles" ? " active" : ""}`}
            onClick={() => navigate({ name: "profiles" })}
          >
            Profiles
          </button>
          <button
            className={`primary-nav-item${route.name === "scripts" ? " active" : ""}`}
            onClick={() => navigate({ name: "scripts", scriptId: null })}
          >
            Scripts
          </button>
        </nav>
      </div>
      <div className="top-nav-right">
        <ProfileSwitcher />
        <button
          className="icon-button top-nav-settings"
          aria-label="Settings"
          onClick={() => setAppSettingsOpen(true)}
        >
          <Settings size={18} />
        </button>
      </div>
    </header>
  );
}
