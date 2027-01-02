import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  FileCode2,
  Keyboard,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Button,
  Chip,
  IconButton,
  Input,
  Keycap,
  SegmentedControl,
  Tabs,
  Tag,
} from "nori-ui";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { DeviceMouseArt } from "../../components/DeviceMouseArt";
import { FeaturePanel } from "../../components/FeaturePanel";
import { deviceArtFor } from "../../lib/deviceArt";
import {
  actionCommands,
  commandSections,
  keyFromEvent,
  keyGroups,
  modifierFromEvent,
  type CommandDef,
  type CommandTab,
} from "../../lib/commands";
import { actionLabel, actionsEqual, chordLabel } from "../../lib/actions";
import { defaultProfile } from "../../lib/defaults";
import { macroStepCount } from "../../lib/macros";
import { scriptLineCount } from "../../lib/pythonScripts";
import {
  actionForMacroEvent,
  systemCommandCategories,
} from "../../lib/systemCommands";
import {
  engineStatus,
  isTauri,
  type EngineStatus,
} from "../../lib/hardware";
import type {
  Action,
  ControlDescriptor,
  Macro,
  Modifier,
  Script,
} from "../../lib/types";
import { useAppStore } from "../../store/useAppStore";

const tabs: { id: CommandTab; label: string }[] = [
  { id: "commands", label: "COMMANDS" },
  { id: "keys", label: "KEYS" },
  { id: "actions", label: "ACTIONS" },
  { id: "macros", label: "MACROS" },
  { id: "scripts", label: "SCRIPTS" },
  { id: "system", label: "SYSTEM" },
];

const descriptions: Record<CommandTab, string> = {
  commands: "Pick a command, then click a button on the mouse — or drag it onto one.",
  keys: "Pick a key or press a shortcut, then choose a mouse button.",
  actions: "Assign DPI, profiles, media and mouse actions to any button.",
  macros: "Pick a macro, then click a button on the mouse — or drag it onto one.",
  scripts: "Assign a script to a mouse button.",
  system: "Assign a system action, launch an app, or insert text.",
};

const placeholders: Record<CommandTab, string> = {
  commands: "Search for a command",
  keys: "Search for a key",
  actions: "Search for an action",
  macros: "Search for a macro",
  scripts: "Search for a script",
  system: "Search for a system action",
};

const modifiers: { id: Modifier; label: string }[] = [
  { id: "control", label: "Ctrl" },
  { id: "shift", label: "Shift" },
  { id: "alt", label: "Alt" },
  { id: "meta", label: "Win" },
];

const shortLabels: Record<string, string> = {
  "mouse.left": "LMB",
  "mouse.right": "RMB",
  "mouse.middle": "MMB",
  "mouse.back": "B4",
  "mouse.forward": "B5",
  "wheel.left": "SL",
  "wheel.right": "SR",
  "mouse.sniper": "SNP",
  "mouse.dpi_up": "DPI+",
  "mouse.dpi_down": "DPI−",
  "mouse.profile": "PRF",
};

function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query);
}

export function AssignmentsPage() {
  const config = useAppStore((state) => state.config);
  const snapshot = useAppStore((state) => state.snapshot);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const layer = useAppStore((state) => state.layer);
  const assignmentTab = useAppStore((state) => state.assignmentTab);
  const setAssignmentTab = useAppStore((state) => state.setAssignmentTab);
  const setLayer = useAppStore((state) => state.setLayer);
  const pendingAction = useAppStore((state) => state.pendingAction);
  const pendingLabel = useAppStore((state) => state.pendingLabel);
  const queueAction = useAppStore((state) => state.queueAction);
  const cancelPending = useAppStore((state) => state.cancelPending);
  const assignToControl = useAppStore((state) => state.assignToControl);
  const resetControl = useAppStore((state) => state.resetControl);
  const selectedControl = useAppStore((state) => state.selectedControl);
  const selectControl = useAppStore((state) => state.selectControl);
  const createMacro = useAppStore((state) => state.createMacro);
  const deleteMacro = useAppStore((state) => state.deleteMacro);
  const createScript = useAppStore((state) => state.createScript);
  const deleteScript = useAppStore((state) => state.deleteScript);
  const navigate = useAppStore((state) => state.navigate);
  const notify = useAppStore((state) => state.notify);
  const [search, setSearch] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [activeModifiers, setActiveModifiers] = useState<Modifier[]>([]);
  const [launchPath, setLaunchPath] = useState("");
  const [textValue, setTextValue] = useState("");
  const [macroToDelete, setMacroToDelete] = useState<Macro | null>(null);
  const [scriptToDelete, setScriptToDelete] = useState<Script | null>(null);
  const [engineInfo, setEngineInfo] = useState<EngineStatus | null>(null);
  const [engineChecked, setEngineChecked] = useState(false);
  const [lastScript, setLastScript] = useState<string | null>(null);
  const [testValue, setTestValue] = useState("");
  const [viewIndex, setViewIndex] = useState(0);
  const dragPayload = useRef<Action | null>(null);

  const startDrag = (event: DragEvent<HTMLElement>, action: Action, label: string) => {
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", label);
    dragPayload.current = action;
  };

  const device = snapshot.devices[0];
  const profile = config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const layerMap = layer === "shift" ? profile.assignments.shift_layer : profile.assignments.default_layer;
  const query = search.trim().toLowerCase();

  useEffect(() => {
    setViewIndex(0);
  }, [device?.id]);

  useEffect(() => {
    if (!capturing) return;
    const handler = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") {
        setCapturing(false);
        return;
      }
      if (modifierFromEvent(event)) return;
      const key = keyFromEvent(event);
      if (!key) return;
      const held = new Set<Modifier>();
      if (event.ctrlKey) held.add("control");
      if (event.shiftKey) held.add("shift");
      if (event.altKey) held.add("alt");
      if (event.metaKey) held.add("meta");
      const mods = [...held];
      queueAction(
        { type: "key", key, modifiers: mods, mode: "tap" },
        chordLabel(key, mods),
      );
      setCapturing(false);
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [capturing, queueAction]);

  useEffect(() => {
    setSearch("");
    setCapturing(false);
    setMacroToDelete(null);
    setScriptToDelete(null);
  }, [assignmentTab]);

  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    let timer: number | undefined;
    let unlisten: (() => void) | undefined;

    const poll = async () => {
      try {
        const info = await engineStatus();
        if (!cancelled) {
          setEngineInfo(info);
          setEngineChecked(true);
        }
      } catch {
        if (!cancelled) {
          setEngineInfo(null);
          setEngineChecked(true);
        }
      }
      if (!cancelled) timer = window.setTimeout(poll, 1500);
    };
    void poll();
    void listen<string>("engine-script", (event) => {
      if (!cancelled) setLastScript(event.payload);
    }).then((stop) => {
      if (cancelled) stop();
      else unlisten = stop;
    });

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      unlisten?.();
    };
  }, []);

  const labels = useMemo(() => {
    if (!device) return {};
    const defaults = defaultProfile().assignments.default_layer;
    const next: Record<string, string> = {};
    for (const control of device.controls) {
      const action = layerMap[control.id];
      const fallback = layer === "shift" ? undefined : defaults[control.id];
      // A default binding keeps the G HUB button name ("DPI Up", "Onboard
      // Profile Cycle", ...); anything the user changes shows its command.
      const isDefault = Boolean(action && fallback && actionsEqual(action, fallback));
      next[control.id] =
        action && !isDefault ? actionLabel(action, config) : control.label;
    }
    return next;
  }, [device, layerMap, layer, config]);

  if (!device) return null;

  const assignmentsFor = (action: Action): ControlDescriptor[] =>
    device.controls.filter((control) => actionsEqual(layerMap[control.id], action));

  const toggleModifier = (modifier: Modifier) => {
    setActiveModifiers((current) =>
      current.includes(modifier)
        ? current.filter((entry) => entry !== modifier)
        : [...current, modifier],
    );
  };

  const queueCommand = (command: CommandDef) => {
    queueAction(command.action, command.label);
  };

  const renderAssigned = (action: Action) =>
    assignmentsFor(action).map((control) => (
      <Tag key={control.id} tone="accent" size="sm" className="assignment-badge" title={control.label}>
        {shortLabels[control.id] ?? control.label.slice(0, 3)}
      </Tag>
    ));

  const renderCommandRow = (command: CommandDef) => {
    const selected = actionsEqual(pendingAction ?? undefined, command.action);
    return (
      <button
        key={command.id}
        className={`command-row${selected ? " selected" : ""}`}
        draggable
        onDragStart={(event) => {
          startDrag(event, command.action, command.label);
        }}
        onDragEnd={() => {
          dragPayload.current = null;
        }}
        onClick={() => queueCommand(command)}
      >
        {command.shortcut ? (
          <Keycap tone="neutral" className="command-shortcut">{command.shortcut}</Keycap>
        ) : (
          <span className="command-shortcut" />
        )}
        <span className="command-label">{command.label}</span>
        <span className="command-assigned">{renderAssigned(command.action)}</span>
      </button>
    );
  };

  const commandSectionsFiltered = commandSections
    .map((section) => ({
      ...section,
      commands: section.commands.filter(
        (command) => !query || matches(command.label, query) || matches(command.shortcut ?? "", query),
      ),
    }))
    .filter((section) => section.commands.length > 0);

  const filteredActions = actionCommands.filter(
    (command) => !query || matches(command.label, query),
  );

  const systemSectionsFiltered = systemCommandCategories
    .map((category) => ({
      title: category.name.toUpperCase(),
      commands: category.items
        .filter(
          (item) =>
            !query ||
            matches(item.label, query) ||
            matches(item.shortcut ?? "", query),
        )
        .flatMap((item) => {
          const action = actionForMacroEvent(item.event);
          return action
            ? [{ id: item.id, label: item.label, shortcut: item.shortcut, action }]
            : [];
        }),
    }))
    .filter((section) => section.commands.length > 0);

  const filteredMacros = config.macros.filter(
    (macro) => !query || matches(macro.name, query),
  );

  const filteredScripts = config.scripts.filter(
    (script) => !query || matches(script.name, query),
  );

  const filteredKeyGroups = keyGroups
    .map((group) => ({
      ...group,
      keys: group.keys.filter((entry) => !query || matches(entry.label, query)),
    }))
    .filter((group) => group.keys.length > 0);

  const selectedAction = selectedControl ? layerMap[selectedControl] : undefined;
  const selectedControlDescriptor = selectedControl
    ? device.controls.find((control) => control.id === selectedControl)
    : undefined;

  const dpiShiftAssigned = device.controls.some((control) => {
    const action = layerMap[control.id];
    return action?.type === "dpi" && typeof action.command === "object" && "shift" in action.command;
  });
  const art = deviceArtFor(device);

  const engineProfile = engineInfo?.active_profile
    ? config.profiles.find((entry) => entry.id === engineInfo.active_profile)
    : undefined;
  const engineLabel = !isTauri
    ? "PREVIEW"
    : !engineChecked
      ? "CHECKING"
      : !engineInfo
        ? "ENGINE OFFLINE"
        : engineInfo.suspended
          ? "INPUT PAUSED"
          : engineInfo.rebind_active
            ? "REBIND MODE"
            : engineInfo.game_mode_active
              ? "RAW BUTTONS (PARTIAL)"
              : "ENGINE ACTIVE";
  const engineState = !isTauri
    ? "preview"
    : !engineChecked
      ? "checking"
      : !engineInfo
        ? "offline"
        : engineInfo.suspended
          ? "paused"
          : "active";
  const profileMismatch = Boolean(
    engineInfo?.active_profile && engineInfo.active_profile !== profile.id,
  );

  return (
    <>
      <FeaturePanel title="Assignments">
        <div className="assignments-panel">
          <div className="library-tabs">
            <Tabs
              aria-label="Assignment categories"
              value={tabs.slice(0, 3).some((tab) => tab.id === assignmentTab) ? assignmentTab : ("" as CommandTab)}
              onValueChange={(id) => setAssignmentTab(id as CommandTab)}
              items={tabs.slice(0, 3).map((tab) => ({ value: tab.id, label: tab.label }))}
            />
          </div>
          <div className="library-tabs library-tabs-second">
            <Tabs
              aria-label="Assignment library"
              value={tabs.slice(3).some((tab) => tab.id === assignmentTab) ? assignmentTab : ("" as CommandTab)}
              onValueChange={(id) => setAssignmentTab(id as CommandTab)}
              items={tabs.slice(3).map((tab) => ({ value: tab.id, label: tab.label }))}
            />
          </div>

          <p className="panel-description">{descriptions[assignmentTab]}</p>

          <Input
            aria-label={placeholders[assignmentTab]}
            leftIcon={<Search size={14} />}
            clearable
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={placeholders[assignmentTab]}
          />

          {pendingAction ? (
            <div className="pending-assignment">
              <span>
                Choose a button for <strong>{pendingLabel}</strong>
              </span>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label="Cancel assignment"
                onClick={cancelPending}
              >
                <X size={14} />
              </IconButton>
            </div>
          ) : null}

          <div className="library-scroll">
            {assignmentTab === "commands" ? (
              commandSectionsFiltered.length === 0 ? (
                <div className="library-empty">No commands match “{search}”.</div>
              ) : (
                commandSectionsFiltered.map((section) => (
                  <div className="library-section" key={section.title}>
                    <div className="library-section-title">{section.title}</div>
                    {section.commands.map(renderCommandRow)}
                  </div>
                ))
              )
            ) : null}

            {assignmentTab === "keys" ? (
              <>
                <div className="modifier-row">
                  <span className="library-section-title">MODIFIERS</span>
                  <div className="modifier-chips">
                    {modifiers.map((modifier) => (
                      <Chip
                        key={modifier.id}
                        selected={activeModifiers.includes(modifier.id)}
                        onSelect={() => toggleModifier(modifier.id)}
                      >
                        {modifier.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <Button
                  variant={capturing ? "primary" : "secondary"}
                  size="md"
                  fullWidth
                  leftIcon={<Keyboard size={16} />}
                  className={`key-capture${capturing ? " capturing" : ""}`}
                  onClick={() => setCapturing((value) => !value)}
                >
                  {capturing ? "Press any key or shortcut…" : "Record a key combination"}
                </Button>
                {filteredKeyGroups.map((group) => (
                  <div className="library-section" key={group.title}>
                    <div className="library-section-title">{group.title}</div>
                    <div className="key-grid">
                      {group.keys.map((choice) => (
                        <button
                          key={choice.label}
                          className="key-card"
                          onClick={() => {
                            queueAction(
                              {
                                type: "key",
                                key: choice.key,
                                modifiers: activeModifiers,
                                mode: "tap",
                              },
                              chordLabel(choice.key, activeModifiers),
                            );
                          }}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : null}

            {assignmentTab === "actions" ? (
              <div className="library-section">
                <div className="library-section-title">DEVICE & SYSTEM</div>
                {filteredActions.map(renderCommandRow)}
                {filteredActions.length === 0 ? (
                  <div className="library-empty">No actions match “{search}”.</div>
                ) : null}
              </div>
            ) : null}

            {assignmentTab === "macros" ? (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth
                  leftIcon={<Plus size={15} />}
                  className="create-macro-button"
                  onClick={() => {
                    const id = createMacro("New Macro");
                    navigate({ name: "macro", macroId: id });
                  }}
                >
                  CREATE NEW MACRO
                </Button>
                <div className="macro-list">
                  {filteredMacros.length === 0 ? (
                    <div className="library-empty">
                      {config.macros.length === 0
                        ? "No macros yet. Create one to get started."
                        : `No macros match “${search}”.`}
                    </div>
                  ) : (
                    filteredMacros.map((macro) => {
                      const action: Action = { type: "macro", macro_id: macro.id };
                      const pending = actionsEqual(pendingAction ?? undefined, action);
                      const stepCount = macroStepCount(macro);
                      return (
                        <div className={`macro-row${pending ? " selected" : ""}`} key={macro.id}>
                          <button
                            className="macro-row-main"
                            draggable
                            onDragStart={(event) => {
                              startDrag(event, action, macro.name);
                            }}
                            onDragEnd={() => {
                              dragPayload.current = null;
                            }}
                            onClick={() => queueAction(action, macro.name)}
                          >
                            <span
                              className="macro-icon"
                              style={macro.color ? { background: macro.color } : undefined}
                            >
                              M
                            </span>
                            <span className="macro-row-name">{macro.name}</span>
                            <span className="macro-row-steps">
                              {stepCount} {stepCount === 1 ? "step" : "steps"}
                            </span>
                            <span className="command-assigned">{renderAssigned(action)}</span>
                          </button>
                          <IconButton
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${macro.name}`}
                            onClick={() => navigate({ name: "macro", macroId: macro.id })}
                          >
                            <Pencil size={13} />
                          </IconButton>
                          <IconButton
                            variant="danger"
                            size="sm"
                            aria-label={`Delete ${macro.name}`}
                            title="Delete macro"
                            onClick={() => setMacroToDelete(macro)}
                          >
                            <Trash2 size={13} />
                          </IconButton>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            ) : null}

            {assignmentTab === "scripts" ? (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth
                  leftIcon={<Plus size={15} />}
                  className="create-macro-button"
                  onClick={() => {
                    const id = createScript("New Script");
                    navigate({ name: "scripts", scriptId: id });
                  }}
                >
                  CREATE NEW SCRIPT
                </Button>
                <div className="macro-list">
                  {filteredScripts.length === 0 ? (
                    <div className="library-empty">
                      {config.scripts.length === 0
                        ? "No scripts yet. Create one to get started."
                        : `No scripts match “${search}”.`}
                    </div>
                  ) : (
                    filteredScripts.map((script) => {
                      const action: Action = {
                        type: "run_script",
                        script_id: script.id,
                      };
                      const pending = actionsEqual(pendingAction ?? undefined, action);
                      const lines = scriptLineCount(script.code);
                      return (
                        <div
                          className={`macro-row${pending ? " selected" : ""}`}
                          key={script.id}
                        >
                          <button
                            className="macro-row-main"
                            draggable
                            onDragStart={(event) => {
                              startDrag(event, action, script.name);
                            }}
                            onDragEnd={() => {
                              dragPayload.current = null;
                            }}
                            onClick={() => queueAction(action, script.name)}
                          >
                            <span className="macro-icon script-icon">
                              <FileCode2 size={14} />
                            </span>
                            <span className="macro-row-name">{script.name}</span>
                            <span className="macro-row-steps">
                              {lines} {lines === 1 ? "line" : "lines"}
                            </span>
                            <span className="command-assigned">{renderAssigned(action)}</span>
                          </button>
                          <IconButton
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${script.name}`}
                            onClick={() =>
                              navigate({ name: "scripts", scriptId: script.id })
                            }
                          >
                            <Pencil size={13} />
                          </IconButton>
                          <IconButton
                            variant="danger"
                            size="sm"
                            aria-label={`Delete ${script.name}`}
                            title="Delete script"
                            onClick={() => setScriptToDelete(script)}
                          >
                            <Trash2 size={13} />
                          </IconButton>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            ) : null}

            {assignmentTab === "system" ? (
              <>
                {systemSectionsFiltered.length === 0 ? (
                  <div className="library-empty">No system actions match “{search}”.</div>
                ) : (
                  systemSectionsFiltered.map((section) => (
                    <div className="library-section" key={section.title}>
                      <div className="library-section-title">{section.title}</div>
                      {section.commands.map(renderCommandRow)}
                    </div>
                  ))
                )}
                <div className="inline-form">
                  <div className="library-section-title">LAUNCH APPLICATION</div>
                  <div className="inline-form-row">
                    <Input
                      aria-label="Application path"
                      value={launchPath}
                      onChange={(event) => setLaunchPath(event.target.value)}
                      placeholder="C:\Games\App.exe"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (!launchPath.trim()) {
                          notify("Choose an application path first", "error");
                          return;
                        }
                        queueAction(
                          { type: "launch", path: launchPath.trim(), args: [] },
                          launchPath.split(/[\\/]/).pop() ?? "Application",
                        );
                      }}
                    >
                      USE
                    </Button>
                  </div>
                </div>
                <div className="inline-form">
                  <div className="library-section-title">TYPE TEXT</div>
                  <div className="inline-form-row">
                    <Input
                      aria-label="Text to type"
                      value={textValue}
                      onChange={(event) => setTextValue(event.target.value)}
                      placeholder="Text to type"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (!textValue.trim()) {
                          notify("Enter some text first", "error");
                          return;
                        }
                        queueAction(
                          { type: "text", text: textValue },
                          `Text “${textValue.slice(0, 18)}”`,
                        );
                      }}
                    >
                      USE
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <div className="assignment-test">
            <div className="assignment-test-head">
              <span>TEST INPUT</span>
              <span className={`engine-badge is-${engineState}`}>
                <i />
                {engineLabel}
              </span>
            </div>
            <Input
              className="assignment-test-input"
              value={testValue}
              onChange={(event) => setTestValue(event.target.value)}
              placeholder="Click here, then press a mouse button"
              aria-label="Test assigned keys"
              spellCheck={false}
            />
            <div className="assignment-test-meta">
              <span>
                {engineProfile?.name ?? profile.name} ·{" "}
                {layer === "shift" ? "G-SHIFT layer" : "Default layer"}
              </span>
              <span>
                {engineInfo
                  ? `${engineInfo.default_bindings} bindings`
                  : "—"}
              </span>
            </div>
            <div className="assignment-test-meta is-secondary">
              <span>{lastScript ? `Ran: ${lastScript}` : "Scripts report here"}</span>
              {engineInfo?.gshift ? <span className="assignment-test-gshift">G-SHIFT held</span> : null}
            </div>
            {engineInfo?.suspended ? (
              <div className="assignment-test-warn">
                Input is paused. Press Ctrl+Alt+Shift+Q to resume.
              </div>
            ) : null}
            {engineInfo?.rebind_active ? (
              <div className="assignment-test-warn">
                Rebind mode: raw mouse buttons pass through for 30 s. Bind your button in the game
                now (Ctrl+Alt+Shift+R to exit early).
              </div>
            ) : null}
            {profileMismatch ? (
              <div className="assignment-test-warn is-mismatch">
                The input engine is on “{engineProfile?.name ?? engineInfo?.active_profile}”,
                but this page is editing “{profile.name}”.
              </div>
            ) : null}
          </div>
        </div>
      </FeaturePanel>

      <div className="assignments-canvas">
        {pendingAction ? (
          <div className="canvas-hint">
            <span>
              Assigning <strong>{pendingLabel}</strong>
            </span>
            <span className="canvas-hint-sub">Click a button on the mouse</span>
            <IconButton variant="ghost" size="sm" aria-label="Cancel" onClick={cancelPending}>
              <X size={14} />
            </IconButton>
          </div>
        ) : null}

        <div className="mouse-stage">
          <DeviceMouseArt
            device={device}
            art={art}
            primary={profile.lighting.zones.primary}
            logo={profile.lighting.zones.logo}
            interactive
            pending={Boolean(pendingAction)}
            selectedId={selectedControl}
            labels={labels}
            actions={layerMap}
            view={viewIndex}
            onSelect={(controlId) => {
              if (pendingAction) assignToControl(controlId);
              else selectControl(controlId);
            }}
            onDropControl={(controlId) => {
              const action = dragPayload.current;
              dragPayload.current = null;
              if (action) assignToControl(controlId, action);
            }}
          />
        </div>

        <div className="canvas-bottom">
          {art && art.views.length > 1 ? (
            <div className="mouse-view-switch">
              <Tabs
                aria-label="Mouse view"
                value={art.views[viewIndex]?.id ?? art.views[0].id}
                onValueChange={(id) => {
                  const index = art.views.findIndex((entry) => entry.id === id);
                  if (index >= 0) setViewIndex(index);
                }}
                items={art.views.map((entry) => ({ value: entry.id, label: entry.label }))}
              />
            </div>
          ) : null}
          <SegmentedControl<"default" | "shift">
            aria-label="G-Shift layer"
            size="sm"
            value={layer}
            onChange={setLayer}
            options={[
              { value: "default", label: "DEFAULT" },
              { value: "shift", label: "G-SHIFT" },
            ]}
          />
          {dpiShiftAssigned ? null : (
            <span className="canvas-note">
              Tip: assign DPI Shift to a button to switch sensitivity instantly.
            </span>
          )}
        </div>

        {selectedControlDescriptor && !pendingAction ? (
          <div className="button-inspector">
            <div className="button-inspector-heading">
              <span>{selectedControlDescriptor.label}</span>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label="Close"
                onClick={() => selectControl(null)}
              >
                <X size={13} />
              </IconButton>
            </div>
            <div className="button-inspector-binding">
              {selectedAction ? actionLabel(selectedAction, config) : "Default / unassigned"}
            </div>
            <div className="button-inspector-actions">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw size={13} />}
                onClick={() => resetControl(selectedControlDescriptor.id)}
                disabled={!selectedAction}
              >
                Restore default
              </Button>
            </div>
            <div className="button-inspector-hint">
              Pick a command to assign, or drag one onto this control.
            </div>
            {selectedAction?.type === "key" ? (
              <div className="button-inspector-shortcut">
                {chordLabel(selectedAction.key, selectedAction.modifiers)}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(macroToDelete)}
        title={`Delete “${macroToDelete?.name ?? "macro"}”?`}
        description={
          <>
            <strong>{macroToDelete?.name ?? "This macro"}</strong> and any button
            assignments that run it will be removed.
          </>
        }
        confirmLabel="Delete macro"
        onCancel={() => setMacroToDelete(null)}
        onConfirm={() => {
          if (macroToDelete) {
            if (
              pendingAction?.type === "macro" &&
              pendingAction.macro_id === macroToDelete.id
            ) {
              cancelPending();
            }
            deleteMacro(macroToDelete.id);
          }
          setMacroToDelete(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(scriptToDelete)}
        title={`Delete “${scriptToDelete?.name ?? "script"}”?`}
        description={
          <>
            <strong>{scriptToDelete?.name ?? "This script"}</strong>, its button
            assignments and its .py file will be removed.
          </>
        }
        confirmLabel="Delete script"
        onCancel={() => setScriptToDelete(null)}
        onConfirm={() => {
          if (scriptToDelete) {
            if (
              pendingAction?.type === "run_script" &&
              pendingAction.script_id === scriptToDelete.id
            ) {
              cancelPending();
            }
            deleteScript(scriptToDelete.id);
          }
          setScriptToDelete(null);
        }}
      />
    </>
  );
}
