import { useEffect, useRef, useState } from "react";
import { MousePointer2, RefreshCw, ScanSearch, Usb, X } from "lucide-react";
import {
  captureRawButton,
  hidUsageLabel,
  loadHidInventory,
  type HidDeviceInfo,
  type HidInterfaceInfo,
  type RawCaptureOutcome,
} from "../lib/hid";
import { isTauri } from "../lib/hardware";
import { useAppStore } from "../store/useAppStore";

interface InputLabModalProps {
  open: boolean;
  onClose: () => void;
}

function interfaceUsage(iface: HidInterfaceInfo): string {
  const top = iface.top_level_usages[0];
  return top
    ? hidUsageLabel(top.page, top.usage)
    : hidUsageLabel(iface.usage_page, iface.usage);
}

function descriptorSummary(iface: HidInterfaceInfo): string {
  if (iface.descriptor_error) return iface.descriptor_error;
  if (!iface.descriptor_bytes) return "Descriptor unavailable";
  return `${iface.descriptor_bytes} bytes`;
}

export function InputLabModal({ open, onClose }: InputLabModalProps) {
  const [devices, setDevices] = useState<HidDeviceInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [captureOutcome, setCaptureOutcome] = useState<RawCaptureOutcome | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const engineDevice = useAppStore((state) => state.snapshot.devices[0]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setCaptureOutcome(null);
    setCaptureError(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void loadHidInventory()
      .then((inventory) => {
        if (!cancelled) setDevices(inventory);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setDevices([]);
        setError(loadError instanceof Error ? loadError.message : String(loadError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, reloadKey]);

  if (!open) return null;

  const startCapture = () => {
    if (!isTauri || capturing) return;
    setCapturing(true);
    setCaptureOutcome(null);
    setCaptureError(null);
    void captureRawButton(8000)
      .then((outcome) => setCaptureOutcome(outcome))
      .catch((captureFailure: unknown) => {
        setCaptureError(
          captureFailure instanceof Error ? captureFailure.message : String(captureFailure),
        );
      })
      .finally(() => setCapturing(false));
  };

  const interfaces = devices.flatMap((device) => device.interfaces);
  const mouseCollections = interfaces.filter((iface) => iface.is_mouse_collection).length;
  const declaredButtons = interfaces.reduce(
    (highest, iface) => Math.max(highest, iface.standard_buttons),
    0,
  );
  const desktopOnly = Boolean(error?.includes("desktop app"));

  return (
    <div className="modal-backdrop input-lab-backdrop" onMouseDown={onClose}>
      <div
        className="input-lab-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="input-lab-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="input-lab-head">
          <div>
            <div className="panel-eyebrow">INPUT LAB</div>
            <h2 id="input-lab-title">What Windows can see</h2>
            <p>
              Read-only HID inventory. This is the first step before any extra-button
              remapping; nothing is captured or suppressed here.
            </p>
          </div>
          <div className="input-lab-head-actions">
            <button
              className="secondary-button compact-button input-lab-learn-button"
              onClick={startCapture}
              disabled={!isTauri || capturing || loading}
              title={
                isTauri
                  ? "Listen for one physical Windows-standard mouse button"
                  : "Raw Input capture requires the desktop app"
              }
            >
              {capturing ? (
                <RefreshCw size={13} className="input-lab-spin" />
              ) : (
                <ScanSearch size={13} />
              )}
              {capturing ? "Listening…" : "Test Raw Input"}
            </button>
            <button
              className="secondary-button compact-button"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={loading || desktopOnly}
            >
              <RefreshCw size={13} className={loading ? "input-lab-spin" : undefined} />
              Scan
            </button>
            <button
              className="icon-button"
              aria-label="Close input lab"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="input-lab-body">
              {engineDevice ? (
                <div className="input-lab-engine">
                  <div className="input-lab-engine-head">
                    <div>
                      <strong>{engineDevice.name}</strong>
                      <span>
                        {engineDevice.controls.length} controls already assignable
                      </span>
                    </div>
                    <span className="input-lab-engine-badge">HID++ / ENGINE</span>
                  </div>
                  <div className="input-lab-engine-chips">
                    {engineDevice.controls.map((control) => (
                      <span key={control.id}>{control.label}</span>
                    ))}
                  </div>
                  <p>
                    These are the controls UniHub already reads and remaps. The Raw Input
                    test below only exercises the standard Windows mouse path; HID++ controls
                    will not appear there.
                  </p>
                </div>
              ) : null}


          {loading ? (
            <div className="input-lab-loading">
              <RefreshCw size={18} className="input-lab-spin" />
              <span>Scanning HID interfaces…</span>
            </div>
          ) : error ? (
            <div className="input-lab-empty">
              <Usb size={22} />
              <strong>{desktopOnly ? "Desktop app required" : "Could not read HID inventory"}</strong>
              <span>{error}</span>
              {desktopOnly ? (
                <span className="input-lab-empty-hint">
                  Open the installed UniHub app to inspect the HID interfaces of your mouse.
                </span>
              ) : (
                <button
                  className="secondary-button compact-button"
                  onClick={() => setReloadKey((value) => value + 1)}
                >
                  Try again
                </button>
              )}
            </div>
          ) : devices.length === 0 ? (
            <div className="input-lab-empty">
              <MousePointer2 size={22} />
              <strong>No HID mouse interfaces found</strong>
              <span>Connect a mouse and scan again.</span>
            </div>
          ) : (
            <>
              <div className="input-lab-summary">
                <div>
                  <strong>
                    {devices.length} mouse{devices.length === 1 ? "" : "es"}
                  </strong>
                  <span>{interfaces.length} HID interfaces</span>
                </div>
                <div>
                  <strong>{mouseCollections} mouse collections</strong>
                  <span>top-level usage 0x01:0x02</span>
                </div>
                <div className={declaredButtons > 5 ? "is-warning" : ""}>
                  <strong>{declaredButtons} declared buttons</strong>
                  <span>Windows maps 5 standard mouse buttons</span>
                </div>
              </div>
              <p className="input-lab-intro-note">
                UniHub restores the standard five-button HID map on Logitech mice, so
                primary, secondary, middle, Back, and Forward use the Windows mouse path.
                Sniper, DPI keys, Profile, and wheel tilt are HID++ controls listed above.
                Wheel tilt is a horizontal scroll axis, not a button.
              </p>

              {capturing ? (
                <div className="input-lab-capture is-listening">
                  <span className="input-lab-live-dot" />
                  <div>
                    <strong>Listening…</strong>
                    <span>
                      Press a Windows-standard mouse button now and release it. Extra
                      HID++ controls are listed above; this test will not see them.
                    </span>
                  </div>
                </div>
              ) : null}

              {captureOutcome ? (
                <div
                  className={`input-lab-capture ${
                    captureOutcome.timed_out
                      ? "is-caution"
                      : captureOutcome.raw_buttons !== 0
                        ? "is-positive"
                        : "is-caution"
                  }`}
                >
                  <div className="input-lab-capture-head">
                    <strong>
                      {captureOutcome.timed_out
                        ? "No button detected"
                        : `Raw Input button ${captureOutcome.buttons.join(", ")} detected`}
                    </strong>
                    <span className="input-lab-capture-badge">
                      {captureOutcome.timed_out
                        ? "NO PRESS"
                        : captureOutcome.raw_buttons !== 0
                          ? "RAW MASK"
                          : "FLAGS ONLY"}
                    </span>
                  </div>
                  <div className="input-lab-capture-grid">
                    <div>
                      <span>Raw buttons</span>
                      <strong>0x{captureOutcome.raw_buttons.toString(16)}</strong>
                    </div>
                    <div>
                      <span>Windows flags</span>
                      <strong>0x{captureOutcome.button_flags.toString(16)}</strong>
                    </div>
                    <div>
                      <span>Elapsed</span>
                      <strong>{captureOutcome.elapsed_ms} ms</strong>
                    </div>
                    <div>
                      <span>Raw events</span>
                      <strong>{captureOutcome.input_events}</strong>
                    </div>
                  </div>
                  <p>
                    {captureOutcome.timed_out && captureOutcome.input_events === 0
                      ? "Raw Input delivered no mouse events. The capture window did not receive input; this is a listener problem, not a device verdict."
                      : captureOutcome.timed_out
                        ? "No physical button press was observed. Try again and press a button while the panel says Listening."
                        : captureOutcome.raw_buttons !== 0
                          ? captureOutcome.buttons.some((button) => button > 5)
                            ? "Raw Input reported a button above the Windows five-button limit. This is the extra-button path we need."
                            : "Raw Input reported a raw button mask. Press an extra button such as Sniper, DPI Up/Down, or Profile to see whether it appears above five."
                          : "Raw Input exposed only the standard Windows button flags; the raw mask is empty. The HID++/engine controls listed above are handled separately."}
                  </p>
                  {captureOutcome.device ? (
                    <span className="input-lab-capture-device">
                      {captureOutcome.device}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {captureError ? (
                <div className="input-lab-capture is-error">
                  <strong>Capture failed</strong>
                  <p>{captureError}</p>
                </div>
              ) : null}

              {devices.map((device) => (
                <section
                  className="input-lab-device"
                  key={`${device.vendor_id}:${device.product_id}:${device.serial ?? device.product ?? "device"}`}
                >
                  <header className="input-lab-device-head">
                    <div>
                      <div className="input-lab-device-name">
                        {device.product ?? "Unknown HID device"}
                      </div>
                      <div className="input-lab-device-meta">
                        {device.manufacturer ?? "Unknown vendor"} ·{" "}
                        {device.vendor_id.toString(16).toUpperCase().padStart(4, "0")}:
                        {device.product_id.toString(16).toUpperCase().padStart(4, "0")}
                        {device.serial ? ` · ${device.serial}` : ""}
                      </div>
                    </div>
                    {device.is_mouse ? (
                      <span className="input-lab-mouse-badge">MOUSE</span>
                    ) : null}
                  </header>

                  <div className="input-lab-interfaces">
                    {device.interfaces.map((iface) => (
                      <div className="input-lab-interface" key={iface.path}>
                        <div className="input-lab-iface-head">
                          <span className="input-lab-iface-title">
                            Interface {iface.interface_number}
                          </span>
                          <span className="input-lab-iface-usage">
                            {interfaceUsage(iface)}
                          </span>
                          {iface.is_mouse_collection ? (
                            <span className="input-lab-iface-badge">MOUSE COLLECTION</span>
                          ) : null}
                          {iface.vendor_pages.length ? (
                            <span className="input-lab-iface-badge is-vendor">VENDOR</span>
                          ) : null}
                        </div>

                        <div className="input-lab-stats">
                          <div
                            className={`input-lab-stat${
                              iface.standard_buttons > 5 ? " is-warning" : ""
                            }`}
                          >
                            <span>HID buttons</span>
                            <strong>{iface.standard_buttons}</strong>
                          </div>
                          <div className="input-lab-stat">
                            <span>Consumer</span>
                            <strong>{iface.consumer_controls}</strong>
                          </div>
                          <div className="input-lab-stat">
                            <span>Descriptor</span>
                            <strong>{descriptorSummary(iface)}</strong>
                          </div>
                        </div>

                        {iface.standard_buttons > 0 ? (
                          <div className="input-lab-buttons" aria-label="Declared HID buttons">
                            {Array.from({ length: iface.standard_buttons }, (_, index) => {
                              const button = index + 1;
                              return (
                                <span
                                  key={button}
                                  className={`input-lab-button-chip${
                                    button > 5 ? " is-extra" : ""
                                  }`}
                                >
                                  {button}
                                </span>
                              );
                            })}
                          </div>
                        ) : null}

                        {iface.standard_buttons > 5 ? (
                          <p className="input-lab-iface-note is-warning">
                            HID declares {iface.standard_buttons} buttons; Windows standard
                            mouse messages cover 5. The extra{" "}
                            {iface.standard_buttons - 5} need the learn phase.
                          </p>
                        ) : null}
                        {iface.vendor_pages.length ? (
                          <p className="input-lab-iface-note">
                            Vendor pages:{" "}
                            {iface.vendor_pages
                              .map((page) => `0x${page.toString(16).toUpperCase()}`)
                              .join(", ")}
                            . These usually need a vendor protocol or a learned report.
                          </p>
                        ) : null}
                        {iface.descriptor_error ? (
                          <p className="input-lab-iface-note is-error">
                            {iface.descriptor_error}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
        </div>

        <footer className="input-lab-foot">
          <span>Raw Input diagnostic · HID++ controls are listed separately</span>
          <span>No capture is suppressed or remapped</span>
        </footer>
      </div>
    </div>
  );
}
