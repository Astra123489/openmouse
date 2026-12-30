import { Lock, Unlock } from "lucide-react";
import type { ReactNode } from "react";
import { useAppStore } from "../store/useAppStore";

interface FeaturePanelProps {
  title: string;
  children: ReactNode;
  className?: string;
}

export function FeaturePanel({ title, children, className = "" }: FeaturePanelProps) {
  const profileLocked = useAppStore((state) => state.profileLocked);
  const toggleProfileLock = useAppStore((state) => state.toggleProfileLock);

  return (
    <section className={`feature-panel ${className}`}>
      <header className="feature-panel-header">
        <h2>{title}</h2>
        <button
          className={`panel-lock${profileLocked ? " locked" : ""}`}
          aria-label={profileLocked ? "Unlock profile" : "Lock profile"}
          title={profileLocked ? "Profile locked" : "Lock this profile"}
          onClick={toggleProfileLock}
        >
          {profileLocked ? <Lock size={15} /> : <Unlock size={15} />}
        </button>
      </header>
      <div className="feature-panel-body">{children}</div>
    </section>
  );
}
