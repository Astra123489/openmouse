import { ArrowLeft } from "lucide-react";
import { IconButton } from "nori-ui";
import { useAppStore } from "../store/useAppStore";
import { ProfileSwitcher } from "./ProfileSwitcher";

interface DeviceHeaderProps {
  title: string;
  backLabel?: string;
  onBack?: () => void;
  showProfile?: boolean;
}

export function DeviceHeader({
  title,
  backLabel = "Back",
  onBack,
  showProfile = true,
}: DeviceHeaderProps) {
  const navigate = useAppStore((state) => state.navigate);
  return (
    <header className="device-header" data-tauri-drag-region>
      <div className="device-header-left">
        <IconButton
          variant="ghost"
          size="lg"
          className="back-button"
          aria-label={backLabel}
          onClick={onBack ?? (() => navigate({ name: "home" }))}
        >
          <ArrowLeft size={22} />
        </IconButton>
        <h1 className="device-title">{title}</h1>
      </div>
      {showProfile ? (
        <div className="device-header-right">
          <ProfileSwitcher />
        </div>
      ) : null}
    </header>
  );
}
