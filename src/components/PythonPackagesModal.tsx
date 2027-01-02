import { useEffect, useMemo, useRef, useState } from "react";
import { Package, Search } from "lucide-react";
import { Alert, Button, EmptyState, Input, Modal, Spinner } from "nori-ui";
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="packages-title-row">
          <span className="packages-mark" aria-hidden="true">
            <Package size={17} />
          </span>
          Python packages
        </span>
      }
      description={
        data
          ? `${data.custom ? "Custom interpreter" : "Bundled with Kestrel"}${
              data.version ? ` · ${data.version}` : ""
            }`
          : "Reading the active interpreter"
      }
      size="md"
      footer={
        <div className="packages-footer">
          <span>{data ? `${data.packages.length} installed distributions` : ""}</span>
          <span className="packages-helper-note">
            Python standard library and <code>unihub</code> helper included
          </span>
        </div>
      }
    >
      <div className="packages-path" title={data?.interpreter}>
        {data?.interpreter ?? " "}
      </div>

      <Input
        ref={searchRef}
        leftIcon={<Search size={14} />}
        clearable
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search installed packages"
        aria-label="Search installed packages"
        disabled={!data}
      />

      <div className="packages-list">
        {loading ? (
          <div className="packages-state">
            <Spinner size="sm" label="Reading installed distributions" />
            Reading installed distributions…
          </div>
        ) : error ? (
          <Alert tone="danger" title="Could not read installed packages">
            <div className="packages-error-row">
              <span>{error}</span>
              {isTauri ? (
                <Button variant="secondary" size="sm" onClick={() => setAttempt((value) => value + 1)}>
                  Retry
                </Button>
              ) : null}
            </div>
          </Alert>
        ) : filtered.length === 0 ? (
          <EmptyState
            size="sm"
            title={query ? `No packages match “${query}”.` : "No packages found."}
          />
        ) : (
          filtered.map((entry) => (
            <div className="package-row" key={`${entry.name}-${entry.version}`}>
              <span className="package-name">{entry.name}</span>
              <span className="package-version">{entry.version || "—"}</span>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
