import { useEffect, useState } from "react";
import { Minus, Square, X } from "lucide-react";

const isTauri = "__TAURI_INTERNALS__" in window;

async function currentWindow() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

export function WindowChrome() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!isTauri) return;
    let mounted = true;
    let unlisten: (() => void) | undefined;
    void currentWindow()
      .then(async (window) => {
        const value = await window.isMaximized();
        if (mounted) setMaximized(value);
        unlisten = await window.onResized(async () => {
          const next = await window.isMaximized();
          if (mounted) setMaximized(next);
        });
      })
      .catch(() => {});

    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  const minimize = () => {
    if (!isTauri) return;
    void currentWindow().then((window) => window.minimize());
  };

  const maximize = () => {
    if (!isTauri) {
      setMaximized((value) => !value);
      return;
    }
    void currentWindow().then(async (window) => {
      await window.toggleMaximize();
      setMaximized(await window.isMaximized());
    });
  };

  const close = () => {
    if (!isTauri) return;
    void currentWindow().then((window) => window.close());
  };

  return (
    <div className="window-chrome">
      <button className="window-control" aria-label="Minimize" onClick={minimize}>
        <Minus size={12} strokeWidth={2} />
      </button>
      <button
        className="window-control"
        aria-label={maximized ? "Restore" : "Maximize"}
        onClick={maximize}
      >
        <Square size={10} strokeWidth={2} />
      </button>
      <button className="window-control window-control-close" aria-label="Close" onClick={close}>
        <X size={13} strokeWidth={2} />
      </button>
    </div>
  );
}
