import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { cn } from '../utils/cn';
import { UploadIcon } from './icons';

export interface FileDropzoneProps {
  onFiles: (files: File[]) => void;
  /** Standard accept string, e.g. ".png,.jpg,image/*". Extension tokens filter dropped files too. */
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  description?: string;
  icon?: React.ReactNode;
  className?: string;
}

function filterByAccept(files: File[], accept?: string): File[] {
  if (!accept) return files;
  const tokens = accept.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!tokens.length) return files;
  const exts = tokens.filter((t) => t.startsWith('.'));
  if (!exts.length) return files;
  return files.filter((f) => exts.some((ext) => f.name.toLowerCase().endsWith(ext)));
}

export function FileDropzone({
  onFiles,
  accept,
  multiple = true,
  disabled,
  label = 'Drop files here, or click to browse',
  description = 'Files stay on your machine until you choose to run an action.',
  icon,
  className,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const deliver = (files: File[]) => {
    if (disabled || !files.length) return;
    const filtered = filterByAccept(files, accept);
    onFiles(multiple ? filtered : filtered.slice(0, 1));
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    deliver(Array.from(e.dataTransfer.files));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!disabled) inputRef.current?.click();
    }
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      className={cn('nori-dropzone', dragging && 'nori-dropzone--active', disabled && 'nori-dropzone--disabled', className)}
      onClick={() => {
        if (!disabled) inputRef.current?.click();
      }}
      onKeyDown={onKeyDown}
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepth.current += 1;
        if (!disabled) setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <span className="nori-dropzone__icon">{icon ?? <UploadIcon size={20} />}</span>
      <span className="nori-dropzone__label">{label}</span>
      {description ? <span className="nori-dropzone__desc">{description}</span> : null}
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        aria-label="Choose files"
        onChange={(e) => {
          deliver(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </div>
  );
}
