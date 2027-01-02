import { TitleBar } from "nori-ui";

const isTauri = "__TAURI_INTERNALS__" in window;

async function currentWindow() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

function report(action: string, error: unknown) {
  console.error(`[window] ${action} failed`, error);
}

/** Nori TitleBar reduced to the three window controls, positioned in the
 * top-right of the existing frameless top nav (layout unchanged). */
export function WindowChrome() {
  const minimize = () => {
    if (!isTauri) return;
    void currentWindow()
      .then((window) => window.minimize())
      .catch((error) => report("minimize", error));
  };

  const maximize = () => {
    if (!isTauri) return;
    void currentWindow()
      .then((window) => window.toggleMaximize())
      .catch((error) => report("maximize", error));
  };

  const close = () => {
    if (!isTauri) return;
    void currentWindow()
      .then((window) => window.close())
      .catch((error) => report("close", error));
  };

  return (
    <TitleBar
      className="window-chrome"
      onMinimize={minimize}
      onToggleMaximize={maximize}
      onClose={close}
    />
  );
}
