import { useEffect, useState, type HTMLAttributes } from 'react';
import { cn } from '../utils/cn';
import { StatusDot, type StatusTone } from './StatusDot';

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  src?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | number;
  shape?: 'squircle' | 'circle';
  status?: StatusTone;
}

function initialsFrom(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ src, name, size = 'md', shape = 'squircle', status, className, ...rest }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const px = typeof size === 'number' ? size : size === 'sm' ? 26 : size === 'lg' ? 44 : 34;
  const radius = shape === 'circle' ? '50%' : undefined;
  const showImg = src && !failed;

  return (
    <span
      className={cn('nori-avatar-wrap', className)}
      style={{ width: px, height: px, fontSize: Math.max(9, Math.round(px * 0.36)) }}
      {...rest}
    >
      <span
        className="nori-avatar"
        style={{ width: px, height: px, borderRadius: radius }}
        title={name}
      >
        {showImg ? (
          <img src={src} alt={name ?? ''} onError={() => setFailed(true)} className="nori-avatar__img" style={{ borderRadius: radius }} />
        ) : (
          <span className="nori-avatar__initials">{initialsFrom(name)}</span>
        )}
      </span>
      {status ? (
        <span className="nori-avatar__status" style={{ borderRadius: '50%' }}>
          <StatusDot tone={status} size={Math.max(6, Math.round(px * 0.26))} />
        </span>
      ) : null}
    </span>
  );
}
