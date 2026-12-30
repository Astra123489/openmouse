import { DeviceHeader } from "../components/DeviceHeader";
import { DeviceRail } from "../components/DeviceRail";
import { useAppStore } from "../store/useAppStore";
import { AssignmentsPage } from "./device/AssignmentsPage";
import { DeviceSettingsPage } from "./device/DeviceSettingsPage";
import { DpiPage } from "./device/DpiPage";
import { LightsyncPage } from "./device/LightsyncPage";
import { WheelPage } from "./device/WheelPage";

export function DevicePage() {
  const route = useAppStore((state) => state.route);
  const snapshot = useAppStore((state) => state.snapshot);
  const setDeviceTab = useAppStore((state) => state.setDeviceTab);

  if (route.name !== "device") return null;
  const device = snapshot.devices[0];
  if (!device) return null;

  if (route.tab === "settings") {
    return <DeviceSettingsPage />;
  }

  return (
    <div className="device-page">
      <DeviceHeader title={device.name} />
      <DeviceRail active={route.tab} onChange={setDeviceTab} />
      <div className="device-content">
        {route.tab === "assignments" ? <AssignmentsPage /> : null}
        {route.tab === "dpi" ? <DpiPage /> : null}
        {route.tab === "lightsync" ? <LightsyncPage /> : null}
        {route.tab === "wheel" ? <WheelPage /> : null}
      </div>
    </div>
  );
}
