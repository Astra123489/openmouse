import { Keycap } from './Badge';
import { cn } from '../utils/cn';

export interface KeyComboProps {
  /** A string like "Ctrl+Shift+K" or an array of key labels. */
  keys: string | string[];
  tone?: 'accent' | 'neutral';
  separator?: string;
  className?: string;
}

export function KeyCombo({ keys, tone = 'neutral', separator, className }: KeyComboProps) {
  const parts = Array.isArray(keys) ? keys : keys.split('+').map((s) => s.trim()).filter(Boolean);
  return (
    <span className={cn('nori-keycombo', className)}>
      {parts.map((part, i) => (
        <span key={`${part}-${i}`} className="nori-keycombo__item">
          {i > 0 && separator ? <span className="nori-keycombo__sep">{separator}</span> : null}
          <Keycap tone={tone}>{part}</Keycap>
        </span>
      ))}
    </span>
  );
}
