import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/shell.css";
import "./styles/device.css";
import "./styles/macro.css";
import "./styles/scripts.css";
import "./styles/input-lab.css";
import "./styles/autodetect.css";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import { isTauri } from "./lib/hardware";
import { WheelOverlay } from "./pages/WheelOverlay";

const overlay = isTauri && getCurrentWindow().label === "wheel-overlay";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{overlay ? <WheelOverlay /> : <App />}</React.StrictMode>,
);
