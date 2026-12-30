import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, Package, Search, X } from "lucide-react";
import {
  isTauri,
  scriptPackages,
  type PythonPackageList,
} from "../lib/hardware";

interface PythonPackagesModalProps {
  open: boolean;
  onClose: () => void;
}

export function PythonPackagesModal({ open, onClose }: PythonPackagesModalProps) {
  const [data, setData] = useState<PythonPackageList | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [attempt, setAttempt] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const closeHandler = useRef(onClose);
  closeHandler.current = onClose;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setData(null);
    setError(null);
    if (!isTauri) {
      setLoading(false);
      setError("Package inspection is available in the desktop app.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    void scriptPackages()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((reason) => {
        if (!cancelled) setError(String(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [open, attempt]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeHandler.current();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return data.packages;
    return data.packages.filter(
      (entry) =>
        entry.name.toLowerCase().includes(needle) ||
        entry.version.toLowerCase().includes(needle),
    );
  }, [data, query]);

  if (!open) return null;

  return createPortal(
    <div
      className="packages-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="packages-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Python packages"
      >
        <header className="packages-header">
          <div className="packages-title-row">
            <span className="packages-mark" aria-hidden="true">
              <Package size={17} />
            </span>
            <div>
              <h3>Python packages</h3>
              <p>
                {data
                  ? `${data.custom ? "Custom interpreter" : "Bundled with UniHub"}${
                      data.version ? ` · ${data.version}` : ""
                    }`
                  : "Reading the active interpreter"}
              </p>
            </div>
          </div>
          <button
            className="icon-button"
            aria-label="Close packages"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </header>

        <div className="packages-path" title={data?.interpreter}>
          {data?.interpreter ?? " "}
        </div>

        <label className="search-field packages-search">
          <Search size={14} />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search installed packages"
            disabled={!data}
          />
          {query ? (
            <button aria-label="Clear package search" onClick={() => setQuery("")}>
              <X size={13} />
            </button>
          ) : null}
        </label>

        <div className="packages-list">
          {loading ? (
            <div className="packages-state">
              <Loader2 size={16} className="spin" />
              Reading installed distributions…
            </div>
          ) : error ? (
            <div className="packages-state is-error">
              <AlertTriangle size={17} />
              <span>{error}</span>
              {isTauri ? (
                <button
                  className="secondary-button compact-button"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  Retry
                </button>
              ) : null}
            </div>
          ) : filtered.length === 0 ? (
            <div className="packages-state">
              {query ? `No packages match “${query}”.` : "No packages found."}
            </div>
          ) : (
            filtered.map((entry) => (
              <div className="package-row" key={`${entry.name}-${entry.version}`}>
                <span className="package-name">{entry.name}</span>
                <span className="package-version">{entry.version || "—"}</span>
              </div>
            ))
          )}
        </div>

        <footer className="packages-footer">
          <span>
            {data ? `${data.packages.length} installed distributions` : ""}
          </span>
          <span className="packages-helper-note">
            Python standard library and <code>unihub</code> helper included
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
