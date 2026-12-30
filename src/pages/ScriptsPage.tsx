import { useState } from "react";
import { Alert, Card, CodeEditor, Input, LogConsole, type LogEntry } from "nori-ui";
import { useApp } from "../lib/context";

export function ScriptsPage() {
  const { notify } = useApp();
  const [code, setCode] = useState("# Optional Python script (system Python only, no bundled runtime)\n");
  const [logs, setLogs] = useState<LogEntry[]>([]);

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Scripts</h1>
        <p className="hy4-sub">Optional on-demand scripts. No Python runtime is bundled or resident.</p>
      </div>
      <Alert tone="info" title="Zero idle cost">
        Python is only started when you explicitly run a script, with CREATE_NO_WINDOW so it never flashes a console or steals focus.
      </Alert>
      <Card title="Editor">
        <Input label="System Python path (optional)" placeholder="Leave empty to use PATH" />
        <CodeEditor value={code} language="python" onChange={setCode} />
        <button
          className="nori-button"
          onClick={() => {
            setLogs((prev) => [...prev, { text: "Script execution is handled by the resident driver", level: "info", timestamp: new Date().toLocaleTimeString() }]);
            notify("Script queued (driver-side execution)", "info");
          }}
        >
          Run
        </button>
      </Card>
      <Card title="Output">
        <LogConsole entries={logs} onClear={() => setLogs([])} />
      </Card>
    </div>
  );
}
