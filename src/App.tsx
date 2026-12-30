import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { AppSettingsModal } from "./components/AppSettingsModal";
import { BrandMark } from "./components/BrandMark";
import { ToastViewport } from "./components/ToastViewport";
import { WindowChrome } from "./components/WindowChrome";
import { DevicePage } from "./pages/DevicePage";
import { HomePage } from "./pages/HomePage";
import { MacroEditorPage } from "./pages/MacroEditorPage";
import { ProfilesPage } from "./pages/ProfilesPage";
import { ScriptsPage } from "./pages/ScriptsPage";
import { applyDpi, foregroundProfile, isTauri } from "./lib/hardware";
import { rememberExternalForeground } from "./lib/foregroundCache";
import type { Action } from "./lib/types";
import { useAppStore } from "./store/useAppStore";

function Splash() {
  return (
    <div className="splash">
      <BrandMark />
      <div className="splash-loader">
        <span />
      </div>
      <p>Loading your devices</p>
    </div>
  );
}

function App() {
  const init = useAppStore((state) => state.init);
  const ready = useAppStore((state) => state.ready);
  const route = useAppStore((state) => state.route);
  const skin = useAppStore((state) => state.config.settings.ui_skin);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    document.documentElement.dataset.skin = skin === "nori" ? "nori" : "unihub";
  }, [skin]);

  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    let timer: number | undefined;
    let lastFocus: string | null = null;

    const tick = async () => {
      const state = useAppStore.getState();
      if (!cancelled && state.ready) {
        try {
          const focused = await foregroundProfile();
          if (!cancelled && focused) {
            if (!focused.ignored) rememberExternalForeground(focused);
            if (!state.profileLocked) {
              const focusKey = `${focused.process_id}:${focused.process_path}`;
              if (focusKey !== lastFocus) {
                lastFocus = focusKey;
                if (!focused.ignored && focused.profile_id) {
                  const current = useAppStore.getState();
                  const profile = current.config.profiles.find(
                    (entry) => entry.id === focused.profile_id,
                  );
                  if (!current.profileLocked && focused.profile_id !== current.activeProfileId) {
                    current.setActiveProfile(focused.profile_id);
                    if (profile && current.config.settings.show_notifications) {
                      current.notify(`Switched to ${profile.name}`);
                    }
                  }
                }
              }
            }
          }
        } catch {
          // Elevated foreground windows can deny process queries; retry next tick.
        }
      }
      if (!cancelled) timer = window.setTimeout(tick, 500);
    };

    timer = window.setTimeout(tick, 500);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!isTauri) return;
    let shiftPlan: { profileId: string; dpi: number } | null = null;
    let cancelled = false;
    let unlistenAction: (() => void) | undefined;
    let unlistenRelease: (() => void) | undefined;
    let unlistenHostMode: (() => void) | undefined;

    const notifyHardware = (error: unknown) => {
      useAppStore.getState().notify(`Hardware: ${String(error)}`, "error");
    };

    const applyAction = (action: Action) => {
      const state = useAppStore.getState();

      if (action.type === "profile") {
        const profiles = state.config.profiles;
        if (profiles.length === 0) return;
        const currentProfile =
          profiles.find((profile) => profile.id === state.activeProfileId) ?? profiles[0];
        const scoped = profiles.filter(
          (profile) => profile.application_id === currentProfile.application_id,
        );
        let targetId: string | undefined;
        if (action.target === "next" || action.target === "previous") {
          if (scoped.length < 2) return;
          const current = Math.max(
            0,
            scoped.findIndex((profile) => profile.id === state.activeProfileId),
          );
          const step = action.target === "next" ? 1 : -1;
          targetId = scoped[(current + step + scoped.length) % scoped.length]?.id;
        } else {
          targetId = action.target.activate.profile_id;
        }
        if (targetId && profiles.some((profile) => profile.id === targetId)) {
          state.setActiveProfile(targetId);
        }
        return;
      }

      if (action.type !== "dpi") return;
      const profile = state.config.profiles.find((entry) => entry.id === state.activeProfileId);
      if (!profile || profile.dpi.levels.length === 0) return;
      const levels = profile.dpi.levels;
      const command = action.command;

      if (command === "next_level" || command === "previous_level") {
        const step = command === "next_level" ? 1 : -1;
        state.setDpiActive((profile.dpi.active + step + levels.length) % levels.length);
        return;
      }

      if (typeof command !== "object") return;

      if ("set_level" in command) {
        const index = command.set_level.index;
        if (index >= 0 && index < levels.length) state.setDpiActive(index);
        return;
      }

      if ("shift" in command) {
        const dpi = levels[command.shift.index];
        if (typeof dpi !== "number") return;
        if (!shiftPlan) {
          shiftPlan = {
            profileId: profile.id,
            dpi: levels[profile.dpi.active] ?? dpi,
          };
        }
        void applyDpi(dpi).catch(notifyHardware);
      }
    };

    const releaseAction = (action: Action) => {
      if (
        action.type !== "dpi" ||
        typeof action.command !== "object" ||
        !("shift" in action.command)
      ) {
        return;
      }
      const plan = shiftPlan;
      shiftPlan = null;
      if (!plan) return;
      if (useAppStore.getState().activeProfileId !== plan.profileId) return;
      void applyDpi(plan.dpi).catch(notifyHardware);
    };

    void listen<Action>("engine-action", (event) => applyAction(event.payload)).then(
      (unlisten) => {
        if (cancelled) unlisten();
        else unlistenAction = unlisten;
      },
    );
    void listen<Action>("engine-action-release", (event) => releaseAction(event.payload)).then(
      (unlisten) => {
        if (cancelled) unlisten();
        else unlistenRelease = unlisten;
      },
    );
    void listen("host-mode-claimed", () => {
      useAppStore.getState().applyActiveHardware();
    }).then((unlisten) => {
      if (cancelled) unlisten();
      else unlistenHostMode = unlisten;
    });

    return () => {
      cancelled = true;
      unlistenAction?.();
      unlistenRelease?.();
      unlistenHostMode?.();
    };
  }, []);

  if (!ready) return <Splash />;

  return (
    <div className="app-root">
      <WindowChrome />
      <div className="route-view" key={`${route.name}-${route.name === "device" ? route.tab : route.name === "macro" ? route.macroId : ""}`}>
        {route.name === "home" ? <HomePage /> : null}
        {route.name === "profiles" ? <ProfilesPage /> : null}
        {route.name === "device" ? <DevicePage /> : null}
        {route.name === "macro" ? <MacroEditorPage /> : null}
        {route.name === "scripts" ? <ScriptsPage /> : null}
      </div>
      <AppSettingsModal />
      <ToastViewport />
    </div>
  );
}

export default App;
