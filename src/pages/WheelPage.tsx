import { useState } from "react";
import { Card, OverlaySurface, WheelMenuEditor, type WheelSegment } from "nori-ui";
import { useApp } from "../lib/context";

const INITIAL: WheelSegment[] = [
  { id: "1", label: "Profile", action: null, color: "#00b8fc" },
  { id: "2", label: "DPI", action: null, color: "#29c6ff" },
  { id: "3", label: "Macro", action: null, color: "#009fd8" },
  { id: "4", label: "Disable", action: null, color: "#c93b44" },
];

export function WheelPage() {
  const { notify } = useApp();
  const [segments, setSegments] = useState<WheelSegment[]>(INITIAL);
  const [preview, setPreview] = useState(false);

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Radial wheel</h1>
        <p className="hy4-sub">Focusless overlay rendered above the game; never calls SetForegroundWindow.</p>
      </div>
      <Card title="Wheel segments">
        <WheelMenuEditor
          segments={segments}
          preview
          onChange={(next) => {
            setSegments(next);
            notify("Wheel segments updated", "info");
          }}
        />
      </Card>
      <Card title="Focusless overlay contract">
        <button className="nori-button" onClick={() => setPreview(true)}>Preview overlay</button>
      </Card>
      <OverlaySurface open={preview} focusable={false} transparent onDismiss={() => setPreview(false)}>
        <div className="hy4-row">
          {segments.map((s) => (
            <span key={s.id} className="nori-badge">{s.label}</span>
          ))}
        </div>
      </OverlaySurface>
    </div>
  );
}
