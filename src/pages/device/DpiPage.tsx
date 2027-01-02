import { useMemo, useState } from "react";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button, Chip, IconButton, Input, PollingRateSelector } from "nori-ui";
import { DpiSlider } from "../../components/DpiSlider";
import { FeaturePanel } from "../../components/FeaturePanel";
import { useAppStore } from "../../store/useAppStore";

export function DpiPage() {
  const config = useAppStore((state) => state.config);
  const snapshot = useAppStore((state) => state.snapshot);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const setDpiActive = useAppStore((state) => state.setDpiActive);
  const setDpiValue = useAppStore((state) => state.setDpiValue);
  const addDpiLevel = useAppStore((state) => state.addDpiLevel);
  const removeDpiLevel = useAppStore((state) => state.removeDpiLevel);
  const setReportRate = useAppStore((state) => state.setReportRate);
  const restoreDefaults = useAppStore((state) => state.restoreDeviceDefaults);
  const assignToControl = useAppStore((state) => state.assignToControl);
  const notify = useAppStore((state) => state.notify);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");

  const profile = config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const device = snapshot.devices[0];
  const capabilities = device?.capabilities;
  const dpiRange = capabilities?.dpi_range ?? { min: 100, max: 25600, step: 50 };
  const rates = capabilities?.report_rates_hz?.length
    ? capabilities.report_rates_hz
    : [1000, 500, 250, 125];
  const dpi = profile.dpi;

  const shiftAssigned = useMemo(() => {
    const layers = [profile.assignments.default_layer, profile.assignments.shift_layer];
    return layers.some((layer) =>
      Object.values(layer).some(
        (action) =>
          action.type === "dpi" &&
          typeof action.command === "object" &&
          "shift" in action.command,
      ),
    );
  }, [profile.assignments]);

  if (!device) return null;

  const beginEdit = (index: number) => {
    setEditingIndex(index);
    setEditValue(String(dpi.levels[index]));
  };

  const commitEdit = () => {
    if (editingIndex === null) return;
    const value = Number(editValue);
    if (!Number.isFinite(value)) {
      setEditingIndex(null);
      return;
    }
    setDpiValue(editingIndex, value);
    setEditingIndex(null);
  };

  const addLevel = () => {
    if (dpi.levels.length >= 5) {
      notify("A profile can have at most 5 DPI levels", "error");
      return;
    }
    const candidates = [400, 600, 800, 1200, 1600, 2400, 3200, 6400];
    const next = candidates.find((value) => !dpi.levels.includes(value)) ?? 400 + dpi.levels.length * 400;
    addDpiLevel(next);
  };

  const assignShift = () => {
    assignToControl("mouse.sniper", {
      type: "dpi",
      command: { shift: { index: dpi.shift } },
    });
  };

  return (
    <>
      <FeaturePanel title="Sensitivity (DPI)">
        <div className="simple-panel">
          <p className="panel-description">
            DPI is the speed of your mouse on the screen. Use DPI buttons on your mouse to
            quickly change the DPI speed.
          </p>

          <div className="panel-section-label">
            DPI SPEEDS
            <div className="section-tools">
              <IconButton
                variant="danger"
                size="sm"
                aria-label="Remove active DPI level"
                onClick={() => removeDpiLevel(dpi.active)}
              >
                <Trash2 size={13} />
              </IconButton>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label="Add DPI level"
                onClick={addLevel}
              >
                <Plus size={14} />
              </IconButton>
            </div>
          </div>

          <div className="dpi-chips">
            {dpi.levels.map((level, index) => (
              <div className="dpi-chip-wrap" key={`${level}-${index}`}>
                {editingIndex === index ? (
                  <Input
                    autoFocus
                    aria-label="DPI value"
                    className="dpi-chip-input"
                    value={editValue}
                    onChange={(event) => setEditValue(event.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") commitEdit();
                      if (event.key === "Escape") setEditingIndex(null);
                    }}
                  />
                ) : (
                  <Chip
                    className={`dpi-chip${index === dpi.active ? " active" : ""}`}
                    selected={index === dpi.active}
                    onSelect={() => setDpiActive(index)}
                    onDoubleClick={() => beginEdit(index)}
                    title="Click to select, double-click to edit"
                  >
                    {level}
                  </Chip>
                )}
              </div>
            ))}
          </div>
          <p className="panel-caption">
            Your <strong>CURRENT DPI SPEED</strong> is underlined.
          </p>

          <div className="dpi-shift-box">
            <div>
              <div className="dpi-shift-title">DPI Shift</div>
              <div className="dpi-shift-caption">
                {dpi.levels[dpi.shift]} DPI while the shift button is held
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus size={13} />}
              onClick={assignShift}
            >
              Assign
            </Button>
          </div>

          <div className="panel-section-label report-rate-label">REPORT RATE (PER SECOND)</div>
          <p className="panel-caption">Choose how often the mouse reports information to your computer.</p>
          <div className="report-rate-row">
            <PollingRateSelector
              supportedHz={rates}
              value={profile.report_rate}
              onChange={setReportRate}
              label="Report rate"
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            fullWidth
            className="restore-button"
            onClick={restoreDefaults}
          >
            RESTORE DEFAULT SETTINGS
          </Button>
        </div>
      </FeaturePanel>

      <div className="dpi-canvas">
        <h2 className="canvas-title">DPI SPEEDS</h2>
        <DpiSlider
          levels={dpi.levels}
          active={dpi.active}
          shift={dpi.shift}
          min={dpiRange.min}
          max={dpiRange.max}
          step={dpiRange.step}
          onSelectLevel={setDpiActive}
          onAddLevel={addDpiLevel}
        />
        {!shiftAssigned ? (
          <div className="dpi-warning">
            <TriangleAlert size={15} />
            DPI Shift needs to be assigned to a button on your mouse to quickly switch to the
            DPI Shift speed.
          </div>
        ) : null}
        <div className="dpi-range-caption">
          Supported range {dpiRange.min}–{dpiRange.max} DPI in {dpiRange.step} DPI steps
        </div>
      </div>
    </>
  );
}
