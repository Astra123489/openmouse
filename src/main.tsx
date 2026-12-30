import { createRoot } from "react-dom/client";
import "nori-ui/styles.css";
import "./styles.css";
import { ErrorBoundary, ToastProvider } from "nori-ui";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <ToastProvider>
    <ErrorBoundary title="Config UI error">
      <App />
    </ErrorBoundary>
  </ToastProvider>,
);
