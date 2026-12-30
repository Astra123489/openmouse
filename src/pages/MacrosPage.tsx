import { useState } from "react";
import { Button, Card, Input, MacroStepList, MouseButtonRecorder, type MacroStep } from "nori-ui";
import { useApp } from "../lib/context";

export function MacrosPage() {
  const { config, updateConfig, notify } = useApp();
  const [steps, setSteps] = useState<MacroStep[]>([]);
  const [name, setName] = useState("New macro");

  const save = () => {
    if (!config) return;
    const next = structuredClone(config);
    const macros = Array.isArray(next.macros) ? (next.macros as Array<Record<string, unknown>>) : [];
    macros.push({
      id: `macro-${Date.now()}`,
      name,
      steps: steps.map((s) => ({ delay_ms: s.delayMs, event: { kind: s.kind, payload: s.payload } })),
      default_delay_ms: 50,
    });
    next.macros = macros;
    void updateConfig(next);
  };

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Macros</h1>
        <p className="hy4-sub">Ordered steps with keyboard-accessible reordering. No drag-and-drop.</p>
      </div>
      <Card title="Macro name">
        <div className="hy4-row">
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button variant="primary" onClick={save}>Save macro</Button>
        </div>
      </Card>
      <Card title="Steps">
        <MacroStepList steps={steps} onChange={setSteps} onReorder={setSteps} onRecord={() => notify("Recording triggered", "info")} />
      </Card>
      <Card title="Mouse button recorder">
        <MouseButtonRecorder onCapture={(value) => notify(`Captured: ${JSON.stringify(value)}`, "info")} />
      </Card>
    </div>
  );
}
