import { useState, type CSSProperties } from "react";
import { Cable, Grid2X2, List, MousePointer2, Palette } from "lucide-react";
import { MouseLayoutArt } from "../components/MouseLayoutArt";
import { TopNav } from "../components/TopNav";
import { finishLabel, mouseLayoutButtonCount } from "../lib/mouseAppearance";
import { useAppStore } from "../store/useAppStore";

export function HomePage() {
  const snapshot = useAppStore((state) => state.snapshot);
  const config = useAppStore((state) => state.config);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const openDevice = useAppStore((state) => state.openDevice);
  const setAppearanceOpen = useAppStore((state) => state.setAppearanceOpen);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const profile = config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const device = snapshot.devices[0];
  const mouseLayout = config.settings.mouse_layout;
  const finish = config.settings.mouse_finish;

  if (!device) {
    return (
      <div className="page-frame">
        <TopNav />
        <main className="empty-home">
          <MousePointer2 size={28} />
          <h2>No mouse detected</h2>
          <p>Connect a mouse to get started.</p>
        </main>
      </div>
    );
  }

  const primary = profile.lighting.zones.primary;
  const logo = profile.lighting.zones.logo;
  const accent = primary
    ? `rgb(${primary.color[0]}, ${primary.color[1]}, ${primary.color[2]})`
    : "#00b8fc";
  const artStyle = { "--card-accent": accent } as CSSProperties;

  return (
    <div className="page-frame">
      <TopNav />
      <main className="home-main">
        <div className="home-toolbar">
          <button className="mouse-appearance-trigger" onClick={() => setAppearanceOpen(true)}>
            <Palette size={14} />
            <span>Mouse appearance</span>
            <span className="mouse-appearance-trigger-model">{finishLabel(finish)}</span>
          </button>
          <div className="view-toggle" role="group" aria-label="Device layout">
            <button
              className={layout === "grid" ? "active" : ""}
              aria-label="Grid view"
              onClick={() => setLayout("grid")}
            >
              <Grid2X2 size={15} />
            </button>
            <button
              className={layout === "list" ? "active" : ""}
              aria-label="List view"
              onClick={() => setLayout("list")}
            >
              <List size={16} />
            </button>
          </div>
        </div>

        <div className={`device-collection device-collection-${layout}`}>
          <div className="device-card">
            <button
              className="device-card-open"
              aria-label={`Open ${device.name}`}
              onClick={() => openDevice("assignments")}
            >
              <span className="device-card-top">
                <span className="device-card-name">{device.name}</span>
                <span className="device-card-connection">
                  <Cable size={13} />
                  USB
                </span>
              </span>
              <span className="device-card-art" style={artStyle}>
                <span className="device-card-stage" />
                <MouseLayoutArt
                  layout={mouseLayout}
                  finish={finish}
                  primary={primary}
                  logo={logo}
                  className="device-card-mouse"
                />
              </span>
              <span className="device-card-footer">
                <span className="device-card-vendor">{device.vendor}</span>
                <span className="device-card-model">
                  Custom layout · {mouseLayoutButtonCount(mouseLayout)} buttons
                </span>
              </span>
            </button>
            <button
              className="device-card-appearance"
              aria-label="Change mouse appearance"
              title="Change mouse appearance"
              onClick={() => setAppearanceOpen(true)}
            >
              <Palette size={15} />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
