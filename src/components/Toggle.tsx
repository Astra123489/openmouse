import { Switch } from "nori-ui";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

/** App-level switch backed by Nori UI's squircle Switch so both skins share one control. */
export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <Switch
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      aria-label={label ?? "Toggle"}
    />
  );
}
