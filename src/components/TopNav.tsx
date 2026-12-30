import { Settings } from "lucide-react";
import { IconButton, Tabs } from "nori-ui";
import { useAppStore } from "../store/useAppStore";
import { BrandMark } from "./BrandMark";
import { ProfileSwitcher } from "./ProfileSwitcher";

type PrimaryTab = "devices" | "profiles" | "scripts";

export function TopNav() {
  const route = useAppStore((state) => state.route);
  const navigate = useAppStore((state) => state.navigate);
  const setAppSettingsOpen = useAppStore((state) => state.setAppSettingsOpen);
  const active: PrimaryTab =
    route.name === "profiles" ? "profiles" : route.name === "scripts" ? "scripts" : "devices";

  return (
    <header className="top-nav" data-tauri-drag-region>
      <div className="top-nav-left">
        <button className="brand-button" onClick={() => navigate({ name: "home" })} aria-label="HY 4.1 Flash home">
          <BrandMark />
        </button>
        <nav className="primary-nav" aria-label="Primary">
          <Tabs<PrimaryTab>
            aria-label="Primary"
            value={active}
            onValueChange={(next) => {
              if (next === "devices") navigate({ name: "home" });
              else if (next === "profiles") navigate({ name: "profiles" });
              else navigate({ name: "scripts", scriptId: null });
            }}
            items={[
              { value: "devices", label: "Devices" },
              { value: "profiles", label: "Profiles" },
              { value: "scripts", label: "Scripts" },
            ]}
          />
        </nav>
      </div>
      <div className="top-nav-right">
        <ProfileSwitcher />
        <IconButton
          variant="ghost"
          size="md"
          className="top-nav-settings"
          aria-label="Settings"
          onClick={() => setAppSettingsOpen(true)}
        >
          <Settings size={18} />
        </IconButton>
      </div>
    </header>
  );
}
