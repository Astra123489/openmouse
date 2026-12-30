import React from "react";
import ReactDOM from "react-dom/client";
import "nori-ui/styles.css";
import "@fontsource-variable/inter";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/shell.css";
import "./styles/device.css";
import "./styles/macro.css";
import "./styles/scripts.css";
import "./styles/input-lab.css";
import "./styles/nori-skin.css";
import { ErrorBoundary, ToastProvider } from "nori-ui";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import { isTauri } from "./lib/hardware";
import { WheelOverlay } from "./pages/WheelOverlay";

const overlay = isTauri && getCurrentWindow().label === "wheel-overlay";

// Classic UniHub look until the stored preference loads; App switches it when config is ready.
document.documentElement.dataset.skin = "unihub";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {overlay ? (
      <WheelOverlay />
    ) : (
      <ErrorBoundary title="HY 4.1 Flash hit an interface error">
        <ToastProvider>
          <App />
        </ToastProvider>
      </ErrorBoundary>
    )}
  </React.StrictMode>,
);
