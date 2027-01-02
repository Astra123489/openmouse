import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import {
  Check,
  Code2,
  FileCode2,
  FolderOpen,
  Loader2,
  MousePointerClick,
  Package,
  Play,
  Plus,
  Save,
  Settings2,
  Square,
  Terminal,
  Trash2,
} from "lucide-react";
import { Button, IconButton } from "nori-ui";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PythonPackagesModal } from "../components/PythonPackagesModal";
import { TopNav } from "../components/TopNav";
import {
  isTauri,
  openScriptsFolder,
  runPythonScript,
  scriptRunStatus,
  scriptRuntimeInfo,
  setScriptPython,
  stopPythonScript,
  type ScriptRunStatus,
  type ScriptRuntimeInfo,
} from "../lib/hardware";
import { scriptLineCount } from "../lib/pythonScripts";
import { useAppStore } from "../store/useAppStore";

const keywords = new Set(
  "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case".split(
    " ",
  ),
);
const constants = new Set(["True", "False", "None"]);

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const pythonTokenPattern =
  /#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|(?:[rRbBuUfF]{1,2})?"(?:\\.|[^"\\\n])*"|(?:[rRbBuUfF]{1,2})?'(?:\\.|[^'\\\n])*'|@[A-Za-z_]\w*|\b(?:def|class)\s+[A-Za-z_]\w*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g;

function renderPython(code: string): string {
  let html = "";
  let cursor = 0;
  for (const match of code.matchAll(pythonTokenPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    html += escapeHtml(code.slice(cursor, index));
    cursor = index + token.length;

    const rest = code.slice(cursor);
    const definition = /^(def|class)(\s+)([A-Za-z_]\w*)$/.exec(token);
    if (token.startsWith("#")) {
      html += `<span class="tok-comment">${escapeHtml(token)}</span>`;
    } else if (token.startsWith("@")) {
      html += `<span class="tok-decorator">${escapeHtml(token)}</span>`;
    } else if (/^(?:[rRbBuUfF]{0,2})(?:"""|'''|"|')/.test(token)) {
      html += `<span class="tok-string">${escapeHtml(token)}</span>`;
    } else if (definition) {
      html += `<span class="tok-keyword">${definition[1]}</span>${definition[2]}<span class="tok-function">${definition[3]}</span>`;
    } else if (keywords.has(token)) {
      html += `<span class="tok-keyword">${escapeHtml(token)}</span>`;
    } else if (constants.has(token)) {
      html += `<span class="tok-constant">${escapeHtml(token)}</span>`;
    } else if (/^\d/.test(token)) {
      html += `<span class="tok-number">${escapeHtml(token)}</span>`;
    } else if (/^[A-Za-z_]\w*$/.test(token) && /^\s*\(/.test(rest)) {
      html += `<span class="tok-function">${escapeHtml(token)}</span>`;
    } else {
      html += escapeHtml(token);
    }
  }
  html += escapeHtml(code.slice(cursor));
  return html;
}

function PythonEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const highlighted = useMemo(() => renderPython(value), [value]);
  const lineNumbers = useMemo(
    () =>
      Array.from({ length: Math.max(1, value.split("\n").length) }, (_, index) =>
        String(index + 1),
      ).join("\n"),
    [value],
  );

  const syncScroll = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = textarea.scrollTop;
      highlightRef.current.scrollLeft = textarea.scrollLeft;
    }
    if (gutterRef.current) gutterRef.current.scrollTop = textarea.scrollTop;
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    const target = event.currentTarget;
    if (event.key === "Tab") {
      event.preventDefault();
      const start = target.selectionStart;
      const end = target.selectionEnd;
      if (event.shiftKey) {
        const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
        const leading = value.slice(lineStart, start).match(/^ {1,4}/);
        if (!leading) return;
        target.setRangeText("", lineStart, lineStart + leading[0].length, "end");
        const cursor = Math.max(lineStart, start - leading[0].length);
        onChange(target.value);
        requestAnimationFrame(() => {
          target.selectionStart = cursor;
          target.selectionEnd = cursor;
        });
        return;
      }
      if (start !== end && value.slice(start, end).includes("\n")) {
        const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
        const block = value.slice(lineStart, end);
        target.setRangeText(
          block
            .split("\n")
            .map((line) => `    ${line}`)
            .join("\n"),
          lineStart,
          end,
          "select",
        );
      } else {
        target.setRangeText("    ", start, end, "end");
      }
      onChange(target.value);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.altKey) {
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const before = value.slice(0, start);
      const currentLine = before.slice(before.lastIndexOf("\n") + 1);
      const indent = currentLine.match(/^[ \t]*/)?.[0] ?? "";
      const extra = /:\s*(?:#.*)?$/.test(currentLine) ? "    " : "";
      const insertion = `\n${indent}${extra}`;
      event.preventDefault();
      target.setRangeText(insertion, start, end, "end");
      const cursor = start + insertion.length;
      onChange(target.value);
      requestAnimationFrame(() => {
        target.selectionStart = cursor;
        target.selectionEnd = cursor;
        syncScroll();
      });
    }
  };

  return (
    <div className="python-editor">
      <div className="code-gutter" ref={gutterRef} aria-hidden="true">
        <pre>{lineNumbers}</pre>
      </div>
      <div className="code-surface">
        <pre
          ref={highlightRef}
          className="code-highlight"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: `${highlighted}\n` }}
        />
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onScroll={syncScroll}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Python code"
          wrap="off"
        />
      </div>
    </div>
  );
}

function formatStartedAt(value: number): string {
  if (!value) return "";
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function ScriptsPage() {
  const config = useAppStore((state) => state.config);
  const routeScriptId = useAppStore((state) =>
    state.route.name === "scripts" ? state.route.scriptId : null,
  );
  const createScript = useAppStore((state) => state.createScript);
  const deleteScript = useAppStore((state) => state.deleteScript);
  const navigate = useAppStore((state) => state.navigate);
  const queueActionOnDevice = useAppStore((state) => state.queueActionOnDevice);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const notify = useAppStore((state) => state.notify);

  const selected =
    config.scripts.find((script) => script.id === routeScriptId) ?? config.scripts[0] ?? null;
  const [draftName, setDraftName] = useState(selected?.name ?? "");
  const [draftCode, setDraftCode] = useState(selected?.code ?? "");
  const [runtime, setRuntime] = useState<ScriptRuntimeInfo | null>(null);
  const [runtimeChecked, setRuntimeChecked] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<ScriptRunStatus | null>(null);
  const [starting, setStarting] = useState(false);
  const [consoleError, setConsoleError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [runtimeMenuOpen, setRuntimeMenuOpen] = useState(false);
  const [packagesOpen, setPackagesOpen] = useState(false);
  const [changingPython, setChangingPython] = useState(false);
  const consoleRef = useRef<HTMLPreElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const runtimeMenuRef = useRef<HTMLDivElement>(null);
  const lastScriptId = useRef<string | null>(selected?.id ?? null);
  const draftRef = useRef({ id: selected?.id ?? "", name: draftName, code: draftCode });

  useEffect(() => {
    draftRef.current = { id: selected?.id ?? "", name: draftName, code: draftCode };
  }, [selected?.id, draftName, draftCode]);

  useEffect(() => {
    if (!isTauri) {
      setRuntimeChecked(true);
      return;
    }
    let cancelled = false;
    void scriptRuntimeInfo()
      .then((info) => {
        if (cancelled) return;
        setRuntime(info);
        setRuntimeChecked(true);
      })
      .catch(() => {
        if (!cancelled) {
          setRuntime(null);
          setRuntimeChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const id = selected?.id ?? null;
    if (id === lastScriptId.current) return;
    lastScriptId.current = id;
    setDraftName(selected?.name ?? "");
    setDraftCode(selected?.code ?? "");
    setDeleteOpen(false);
    setRuntimeMenuOpen(false);
    setRun(null);
    setRunId(null);
    setConsoleError(null);
    setStarting(false);
  }, [selected?.id]);

  const flushDraft = useCallback(() => {
    const draft = draftRef.current;
    const name = draft.name.trim();
    if (!draft.id || !name) return;
    const store = useAppStore.getState();
    const current = store.config.scripts.find((script) => script.id === draft.id);
    if (!current) return;
    if (current.name !== name || current.code !== draft.code) {
      store.updateScript({ id: draft.id, name, code: draft.code });
    }
  }, []);

  useEffect(() => () => flushDraft(), [flushDraft]);

  const dirty = Boolean(
    selected && (selected.name !== draftName.trim() || selected.code !== draftCode),
  );

  useEffect(() => {
    if (!dirty || !draftName.trim()) return;
    const timer = window.setTimeout(flushDraft, 800);
    return () => window.clearTimeout(timer);
  }, [dirty, draftName, draftCode, flushDraft]);

  useEffect(() => {
    if (!runtimeMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!runtimeMenuRef.current?.contains(event.target as Node)) {
        setRuntimeMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [runtimeMenuOpen]);

  useEffect(() => {
    if (!runId) return;
    let cancelled = false;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const status = await scriptRunStatus(runId);
        if (cancelled) return;
        setRun(status);
        if (status?.running) timer = window.setTimeout(poll, 350);
      } catch (error) {
        if (!cancelled) setConsoleError(String(error));
      }
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [runId]);

  useEffect(() => {
    if (consoleRef.current) {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
    }
  }, [run?.output, consoleError, starting]);

  const runtimeLabel = runtime?.version ?? (isTauri ? "Python unavailable" : "Desktop app only");
  const running = starting || Boolean(run?.running);
  const output = consoleError ?? run?.output ?? "";
  const statusLabel = starting
    ? "Starting"
    : run?.running
      ? "Running"
      : run
        ? run.exit_code === 0
          ? "Exited 0"
          : `Exit ${run.exit_code ?? "?"}`
        : "Idle";

  const selectScript = (scriptId: string) => {
    if (scriptId === selected?.id) return;
    if (!draftName.trim()) {
      notify("Name this script before switching", "error");
      return;
    }
    flushDraft();
    navigate({ name: "scripts", scriptId });
  };

  const createNew = () => {
    if (selected && !draftName.trim()) {
      notify("Name this script before creating another", "error");
      return;
    }
    flushDraft();
    const id = createScript("New Script");
    navigate({ name: "scripts", scriptId: id });
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    });
  };

  const handleRun = async () => {
    if (!selected) return;
    if (!isTauri) {
      notify("Run scripts from the installed desktop app", "error");
      return;
    }
    if (!runtime?.ready) {
      notify("The bundled Python runtime is missing. Reinstall Kestrel.", "error");
      return;
    }
    const name = draftName.trim();
    if (!name) {
      notify("Name the script before running it", "error");
      return;
    }
    flushDraft();
    setConsoleError(null);
    setRun(null);
    setRunId(null);
    setStarting(true);
    try {
      const id = await runPythonScript(selected.id, name, draftCode);
      setRunId(id);
    } catch (error) {
      setConsoleError(String(error));
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async () => {
    if (!runId) return;
    try {
      await stopPythonScript(runId);
      const status = await scriptRunStatus(runId);
      setRun(status);
    } catch (error) {
      setConsoleError(String(error));
    }
  };

  const handleAssign = () => {
    if (!selected) return;
    const name = draftName.trim();
    if (!name) {
      notify("Name the script before assigning it", "error");
      return;
    }
    flushDraft();
    queueActionOnDevice({ type: "run_script", script_id: selected.id }, name, "scripts");
  };

  const chooseCustomPython = async () => {
    if (!isTauri) {
      notify("Choose a Python interpreter from the desktop app", "error");
      return;
    }
    try {
      const picked = await openFileDialog({
        multiple: false,
        directory: false,
        title: "Select python.exe",
        defaultPath: runtime?.custom ? runtime.python_path : undefined,
        filters: [{ name: "Python executable", extensions: ["exe"] }],
      });
      if (!picked || Array.isArray(picked)) return;
      setChangingPython(true);
      const info = await setScriptPython(picked);
      setRuntime(info);
      updateSettings({ script_python_path: picked });
      setRuntimeMenuOpen(false);
      notify(`Using ${info.version ?? "custom Python"}`);
    } catch (error) {
      notify(String(error), "error");
    } finally {
      setChangingPython(false);
    }
  };

  const useBundledPython = async () => {
    if (!runtime?.custom) {
      setRuntimeMenuOpen(false);
      return;
    }
    try {
      setChangingPython(true);
      const info = await setScriptPython(null);
      setRuntime(info);
      updateSettings({ script_python_path: null });
      setRuntimeMenuOpen(false);
      notify("Using bundled Python");
    } catch (error) {
      notify(String(error), "error");
    } finally {
      setChangingPython(false);
    }
  };

  const confirmDeleteScript = () => {
    if (!selected) return;
    const index = config.scripts.findIndex((script) => script.id === selected.id);
    const next = config.scripts[index + 1] ?? config.scripts[index - 1] ?? null;
    deleteScript(selected.id);
    setDeleteOpen(false);
    navigate({ name: "scripts", scriptId: next?.id ?? null });
  };

  return (
    <div className="page-frame">
      <TopNav />
      <main className="scripts-main">
        <div className="page-heading scripts-heading">
          <div>
            <h1>Scripts</h1>
            <p>Write Python automation and run it from any mouse button.</p>
          </div>
          <div
            className={`runtime-pill${
              runtime?.ready ? " is-ready" : runtimeChecked ? " is-missing" : ""
            }`}
            title={runtime?.python_path}
          >
            <span className="runtime-dot" />
            {runtimeChecked ? runtimeLabel : "Checking runtime…"}
          </div>
        </div>

        {!selected ? (
          <div className="scripts-empty">
            <div className="scripts-empty-art">
              <Code2 size={26} />
            </div>
            <h2>Python on every button</h2>
            <p>
              Kestrel ships a private Python runtime with PyAutoGUI, Pillow and
              pyperclip. Create a script, press Run to test it, then bind it to a
              mouse button.
            </p>
            <Button variant="primary" size="md" leftIcon={<Plus size={15} />} onClick={createNew}>
              New script
            </Button>
            <div className="scripts-empty-note">
              {runtime?.ready
                ? `${runtime.version} · bundled runtime ready`
                : !isTauri
                  ? "Run scripts from the installed desktop app"
                  : runtimeChecked
                    ? "Script runtime not found in this build"
                    : "Checking bundled runtime…"}
            </div>
          </div>
        ) : (
          <div className="scripts-layout">
            <aside className="scripts-list-panel">
              <div className="scripts-list-header">
                <span>
                  SCRIPTS
                  <span className="section-count">{config.scripts.length}</span>
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus size={13} />}
                  onClick={createNew}
                >
                  New
                </Button>
              </div>
              <div className="scripts-list">
                {config.scripts.map((script) => {
                  const active = script.id === selected.id;
                  return (
                    <button
                      key={script.id}
                      className={`script-list-row${active ? " active" : ""}`}
                      onClick={() => selectScript(script.id)}
                    >
                      <span className="script-list-icon">
                        <FileCode2 size={15} />
                      </span>
                      <span className="script-list-text">
                        <span className="script-list-name">{script.name}</span>
                        <span className="script-list-meta">
                          {scriptLineCount(script.code)}{" "}
                          {scriptLineCount(script.code) === 1 ? "line" : "lines"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div
                className={`python-runtime-card${runtime?.ready ? " is-ready" : ""}`}
                ref={runtimeMenuRef}
              >
                <div className="python-runtime-mark">PY</div>
                <div className="python-runtime-text">
                  <strong>{runtime?.ready ? runtime.version : "Runtime unavailable"}</strong>
                  <span>
                    {runtime?.ready
                      ? runtime.custom
                        ? "Custom interpreter"
                        : "Bundled with Kestrel"
                      : isTauri
                        ? "Reinstall or choose Python"
                        : "Desktop app only"}
                  </span>
                </div>
                <IconButton
                  variant="ghost"
                  size="sm"
                  title="Choose Python interpreter"
                  aria-label="Choose Python interpreter"
                  aria-haspopup="menu"
                  aria-expanded={runtimeMenuOpen}
                  disabled={!isTauri || changingPython}
                  onClick={() => setRuntimeMenuOpen((open) => !open)}
                >
                  {changingPython ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <Settings2 size={14} />
                  )}
                </IconButton>
                <IconButton
                  variant="ghost"
                  size="sm"
                  title="Open scripts folder"
                  aria-label="Open scripts folder"
                  disabled={!runtime?.ready}
                  onClick={() => {
                    void openScriptsFolder().catch((error) =>
                      notify(String(error), "error"),
                    );
                  }}
                >
                  <FolderOpen size={14} />
                </IconButton>
                {runtimeMenuOpen ? (
                  <div className="python-runtime-menu" role="menu">
                    <button
                      className="runtime-menu-item"
                      role="menuitem"
                      onClick={() => void useBundledPython()}
                      disabled={changingPython}
                    >
                      <span className="runtime-menu-copy">
                        <strong>Bundled Python</strong>
                        <span>
                          {runtime?.custom
                            ? "Switch back to the included runtime"
                            : runtime?.version ?? "Included with Kestrel"}
                        </span>
                      </span>
                      {!runtime?.custom ? <Check size={13} /> : null}
                    </button>
                    <button
                      className="runtime-menu-item"
                      role="menuitem"
                      onClick={() => void chooseCustomPython()}
                      disabled={changingPython}
                    >
                      <span className="runtime-menu-copy">
                        <strong>Choose python.exe…</strong>
                        <span>Use your own interpreter and packages</span>
                      </span>
                    </button>
                    <button
                      className="runtime-menu-item"
                      role="menuitem"
                      onClick={() => {
                        setRuntimeMenuOpen(false);
                        setPackagesOpen(true);
                      }}
                    >
                      <span className="runtime-menu-copy">
                        <strong>View installed packages…</strong>
                        <span>See what scripts can import</span>
                      </span>
                      <Package size={13} />
                    </button>
                    {runtime?.custom ? (
                      <div className="runtime-menu-path" title={runtime.python_path}>
                        {runtime.python_path}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </aside>

            <section className="script-editor-panel">
              <header className="script-editor-header">
                <div className="script-title-block">
                  <input
                    ref={nameInputRef}
                    className="script-name-input"
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    onBlur={() => setDraftName((current) => current.trim())}
                    placeholder="Script name"
                    spellCheck={false}
                    aria-label="Script name"
                  />
                  <div className="script-subline">
                    <span className="py-badge">PYTHON</span>
                    <span
                      className={`save-state${
                        !draftName.trim() ? " is-warning" : dirty ? "" : " is-saved"
                      }`}
                    >
                      {!draftName.trim() ? (
                        "Name required"
                      ) : dirty ? (
                        "Unsaved changes"
                      ) : (
                        <>
                          <Check size={11} />
                          Saved
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <div className="script-actions">
                  <Button
                    variant="primary"
                    size="md"
                    className="script-run-button"
                    leftIcon={
                      running ? <Loader2 size={14} className="spin" /> : <Play size={14} />
                    }
                    onClick={() => void handleRun()}
                    disabled={running || !runtime?.ready}
                  >
                    {running ? "Running" : "Run"}
                  </Button>
                  {running ? (
                    <IconButton
                      variant="default"
                      size="md"
                      onClick={() => void handleStop()}
                      aria-label="Stop script"
                      title="Stop script"
                    >
                      <Square size={14} />
                    </IconButton>
                  ) : null}
                  <Button
                    variant="secondary"
                    size="md"
                    leftIcon={<MousePointerClick size={14} />}
                    onClick={handleAssign}
                  >
                    Assign to button
                  </Button>
                  <IconButton
                    variant="default"
                    size="md"
                    onClick={() => {
                      if (!draftName.trim()) {
                        notify("Name the script before saving it", "error");
                        return;
                      }
                      flushDraft();
                    }}
                    aria-label="Save script"
                    title="Save script"
                    disabled={!dirty || !draftName.trim()}
                  >
                    <Save size={15} />
                  </IconButton>
                  <IconButton
                    variant="danger"
                    size="md"
                    onClick={() => setDeleteOpen(true)}
                    aria-label="Delete script"
                    title="Delete script"
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </header>

              <PythonEditor value={draftCode} onChange={setDraftCode} />

              <section className="script-console">
                <header className="script-console-header">
                  <span
                    className={`console-indicator${
                      running ? " is-running" : run ? " is-done" : ""
                    }`}
                  />
                  <Terminal size={13} />
                  <span className="console-title">OUTPUT</span>
                  <span className={`console-status${running ? " is-running" : ""}`}>
                    {statusLabel}
                  </span>
                  {run ? (
                    <span className="console-time">{formatStartedAt(run.started_at)}</span>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="console-clear"
                    disabled={!output || running}
                    onClick={() => {
                      setRun(null);
                      setConsoleError(null);
                    }}
                  >
                    Clear
                  </Button>
                </header>
                <pre className="script-console-output" ref={consoleRef}>
                  {output ||
                    (running
                      ? "Starting the bundled Python runtime…"
                      : "Run the script to see its output here.")}
                </pre>
                <div className="script-console-hint">
                  PyAutoGUI FAILSAFE is on — move the pointer to the top-left corner
                  to abort. Ctrl+Alt+Shift+Q suspends button remapping.
                </div>
              </section>
            </section>
          </div>
        )}
      </main>

      <PythonPackagesModal
        open={packagesOpen}
        onClose={() => setPackagesOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen && Boolean(selected)}
        title={`Delete “${selected?.name ?? "script"}”?`}
        description={
          <>
            <strong>{selected?.name ?? "This script"}</strong> and any button
            assignments that run it will be removed, along with its .py file in
            the scripts folder.
          </>
        }
        confirmLabel="Delete script"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={confirmDeleteScript}
      />
    </div>
  );
}
