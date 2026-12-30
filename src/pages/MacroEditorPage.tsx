import { useEffect, useRef, useState } from "react";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Clock3,
  CornerDownLeft,
  Eye,
  FolderOpen,
  ListOrdered,
  MousePointer2,
  Move,
  Plus,
  Repeat2,
  Save,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { Button, IconButton } from "nori-ui";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { keyFromEvent, modifierFromEvent } from "../lib/commands";
import { isTauri } from "../lib/hardware";
import {
  findCommand,
  mediaLabels,
  systemCommandCategories as commandCategories,
  systemLabel,
} from "../lib/systemCommands";
import type {
  Key,
  Macro,
  MacroEvent,
  MacroPlayback,
  MacroSequences,
  MacroStep,
  Modifier,
} from "../lib/types";
import { useAppStore } from "../store/useAppStore";

type SequenceKey = keyof MacroSequences;
type SequenceTab = "press" | "held" | "release";

const modifierKeys: { modifier: Modifier; vk: number; label: string }[] = [
  { modifier: "control", vk: 17, label: "Control" },
  { modifier: "shift", vk: 16, label: "Shift" },
  { modifier: "alt", vk: 18, label: "Alt" },
  { modifier: "meta", vk: 91, label: "Meta" },
];

const typeOptions: {
  playback: MacroPlayback;
  label: string;
  help: string;
  icon: typeof ArrowRight;
}[] = [
  {
    playback: "once",
    label: "No Repeat",
    help: "Play the sequence once for each press.",
    icon: ArrowRight,
  },
  {
    playback: "while_held",
    label: "Repeat",
    help: "Repeat the sequence while the control is held.",
    icon: Repeat2,
  },
  {
    playback: "toggle",
    label: "Toggle",
    help: "Start on press; press again to stop.",
    icon: Eye,
  },
  {
    playback: "sequence",
    label: "Sequence",
    help: "Use separate press, hold, and release sequences.",
    icon: ListOrdered,
  },
];

function phaseForPlayback(playback: MacroPlayback): SequenceKey {
  if (playback === "while_held") return "held";
  if (playback === "toggle" || playback === "loop") return "toggle";
  if (playback === "sequence") return "press";
  return "simple";
}

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() || path;
}

function formatDelay(ms: number): string {
  if (ms >= 3_600_000) return `${(ms / 3_600_000).toFixed(1)} h`;
  if (ms >= 60_000) return `${(ms / 60_000).toFixed(1)} min`;
  if (ms >= 1_000) return `${(ms / 1_000).toFixed(1)} s`;
  return `${ms} ms`;
}

function stepLabel(step: MacroStep): string {
  const event = step.event;
  switch (event.type) {
    case "key":
      return event.label ?? `VK ${event.vk}`;
    case "mouse_button":
      return `${event.button[0].toUpperCase()}${event.button.slice(1)}`;
    case "mouse_move":
      return `Move ${event.dx}, ${event.dy}`;
    case "wheel":
      return event.dy < 0 ? "Wheel up" : event.dy > 0 ? "Wheel down" : "Wheel";
    case "delay":
      return formatDelay(step.delay_ms);
    case "text":
      return event.text ? `“${event.text}”` : "Text";
    case "launch":
      return event.path ? `Launch ${baseName(event.path)}` : "Launch app";
    case "system":
      return systemLabel(event.command);
    case "media":
      return mediaLabels[event.command];
    case "mouse_click":
      return `${event.button[0].toUpperCase()}${event.button.slice(1)} click`;
    case "profile":
      return event.target === "next" ? "Next profile" : "Previous profile";
    case "dpi":
      return event.command === "next_level" ? "Next DPI level" : "Previous DPI level";
  }
}

function inspectorTitle(step: MacroStep): string {
  switch (step.event.type) {
    case "key":
      return step.event.label ?? `VK ${step.event.vk}`;
    case "mouse_button":
      return "Mouse click";
    case "mouse_move":
      return "Mouse move";
    case "wheel":
      return "Mouse wheel";
    case "delay":
      return "Delay";
    case "text":
      return "Text";
    case "launch":
      return "Launch application";
    case "system":
      return "System command";
    case "media":
      return "Media command";
    case "mouse_click":
      return "Mouse click";
    case "profile":
      return "Profile";
    case "dpi":
      return "DPI";
  }
}

function CommandPicker({
  value,
  onSelect,
}: {
  value: MacroEvent;
  onSelect: (event: MacroEvent) => void;
}) {
  const current = findCommand(value);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(current?.category ?? commandCategories[0].name);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const active = commandCategories.find((entry) => entry.name === category) ?? commandCategories[0];

  const toggle = () => {
    if (!open) setCategory(current?.category ?? commandCategories[0].name);
    setOpen((value) => !value);
  };

  return (
    <div className="system-picker" ref={ref}>
      <button
        type="button"
        className={`system-picker-trigger${open ? " is-open" : ""}`}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span>{current?.label ?? "Select system command"}</span>
        <ChevronDown size={13} className={open ? "chevron-open" : ""} />
      </button>
      {open ? (
        <div className="system-picker-menu" role="menu">
          <div className="system-picker-categories">
            {commandCategories.map((entry) => (
              <button
                key={entry.name}
                type="button"
                className={entry.name === category ? "active" : ""}
                onClick={() => setCategory(entry.name)}
              >
                {entry.name}
              </button>
            ))}
          </div>
          <div className="system-picker-commands">
            {active.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={current?.id === item.id ? "selected" : ""}
                onClick={() => {
                  onSelect(item.event);
                  setOpen(false);
                }}
              >
                <span>{item.label}</span>
                {current?.id === item.id ? <Check size={12} /> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function recordedKey(event: KeyboardEvent): { vk: number; label: string } | null {
  const special: Record<string, { vk: number; label: string }> = {
    ControlLeft: { vk: 17, label: "Left Ctrl" },
    ControlRight: { vk: 163, label: "Right Ctrl" },
    ShiftLeft: { vk: 16, label: "Left Shift" },
    ShiftRight: { vk: 161, label: "Right Shift" },
    AltLeft: { vk: 18, label: "Left Alt" },
    AltRight: { vk: 165, label: "Right Alt" },
    MetaLeft: { vk: 91, label: "Left Meta" },
    MetaRight: { vk: 92, label: "Right Meta" },
    ArrowLeft: { vk: 37, label: "Left" },
    ArrowRight: { vk: 39, label: "Right" },
    ArrowUp: { vk: 38, label: "Up" },
    ArrowDown: { vk: 40, label: "Down" },
  };
  if (special[event.code]) return special[event.code];
  const modifier = modifierFromEvent(event);
  if (modifier) {
    const entry = modifierKeys.find((item) => item.modifier === modifier);
    return entry ? { vk: entry.vk, label: entry.label } : null;
  }
  const key: Key | null = keyFromEvent(event);
  return key ? { vk: key.vk, label: key.label ?? event.code } : null;
}

export function MacroEditorPage() {
  const route = useAppStore((state) => state.route);
  const config = useAppStore((state) => state.config);
  const updateMacro = useAppStore((state) => state.updateMacro);
  const deleteMacro = useAppStore((state) => state.deleteMacro);
  const setAssignmentTab = useAppStore((state) => state.setAssignmentTab);
  const openDevice = useAppStore((state) => state.openDevice);
  const notify = useAppStore((state) => state.notify);

  const macroId = route.name === "macro" ? route.macroId : null;
  const source = config.macros.find((macro) => macro.id === macroId) ?? null;
  const [draft, setDraft] = useState<Macro | null>(source ? structuredClone(source) : null);
  const [savedSnapshot, setSavedSnapshot] = useState(source ? JSON.stringify(source) : "");
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [sequenceTab, setSequenceTab] = useState<SequenceTab>("press");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [menuSide, setMenuSide] = useState<"right" | "left">("right");
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const draftRef = useRef<Macro | null>(draft);
  const sequenceTabRef = useRef<SequenceTab>(sequenceTab);
  const recordingKeys = useRef(new Map<number, string>());
  const stopRecordingRef = useRef<() => void>(() => {});

  draftRef.current = draft;
  sequenceTabRef.current = sequenceTab;

  useEffect(() => {
    const next = config.macros.find((macro) => macro.id === macroId) ?? null;
    setDraft(next ? structuredClone(next) : null);
    setSavedSnapshot(next ? JSON.stringify(next) : "");
    setSelectedStep(null);
    setDeleteConfirmOpen(false);
    setSequenceTab("press");
    setAddMenuOpen(false);
    setActionMenuOpen(false);
    setRecording(false);
  }, [macroId]);

  const activeSlot: SequenceKey = draft
    ? draft.playback === "sequence"
      ? sequenceTab
      : phaseForPlayback(draft.playback)
    : "simple";
  const steps = draft?.sequences[activeSlot] ?? [];
  const currentType = draft
    ? typeOptions.find(
        (option) =>
          typeof option.playback === "string" && option.playback === draft.playback,
      )
    : undefined;
  const legacyRepeatCount =
    draft && typeof draft.playback === "object" ? draft.playback.repeat_count.count : null;

  useEffect(() => {
    setSelectedStep(null);
  }, [activeSlot]);

  useEffect(() => {
    if (!addMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!addMenuRef.current?.contains(event.target as Node)) {
        setAddMenuOpen(false);
        setActionMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAddMenuOpen(false);
        setActionMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [addMenuOpen]);

  useEffect(() => {
    if (!recording) return;
    let last = performance.now();
    recordingKeys.current.clear();

    const appendKey = (vk: number, down: boolean, label: string, at: number) => {
      const current = draftRef.current;
      if (!current) return;
      const delay = current.use_standard_delay
        ? 0
        : Math.max(0, Math.round(at - last));
      last = at;
      setDraft((state) => {
        if (!state) return state;
        const next = structuredClone(state);
        const slot =
          state.playback === "sequence"
            ? sequenceTabRef.current
            : phaseForPlayback(state.playback);
        next.sequences[slot].push({
          delay_ms: delay,
          event: { type: "key", vk, down, label },
        });
        return next;
      });
    };

    const stop = () => {
      const held = [...recordingKeys.current.entries()];
      recordingKeys.current.clear();
      if (held.length > 0) {
        setDraft((state) => {
          if (!state) return state;
          const next = structuredClone(state);
          const slot =
            state.playback === "sequence"
              ? sequenceTabRef.current
              : phaseForPlayback(state.playback);
          for (const [vk, label] of held) {
            next.sequences[slot].push({
              delay_ms: 0,
              event: { type: "key", vk, down: false, label },
            });
          }
          return next;
        });
      }
      setRecording(false);
    };
    stopRecordingRef.current = stop;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        stop();
        return;
      }
      if (event.repeat) return;
      const info = recordedKey(event);
      if (!info) return;
      event.preventDefault();
      event.stopPropagation();
      recordingKeys.current.set(info.vk, info.label);
      appendKey(info.vk, true, info.label, event.timeStamp);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const info = recordedKey(event);
      if (!info) return;
      event.preventDefault();
      event.stopPropagation();
      recordingKeys.current.delete(info.vk);
      appendKey(info.vk, false, info.label, event.timeStamp);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [recording]);

  if (!draft) {
    return (
      <div className="macro-empty">
        <p>That macro no longer exists.</p>
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setAssignmentTab("macros");
            openDevice("assignments");
          }}
        >
          Back to macros
        </Button>
      </div>
    );
  }

  const dirty = JSON.stringify(draft) !== savedSnapshot;

  const leaveEditor = () => {
    setAssignmentTab("macros");
    openDevice("assignments");
  };

  const requestLeave = () => {
    if (dirty) {
      setLeaveConfirmOpen(true);
      return;
    }
    leaveEditor();
  };

  const updateDraft = (updater: (macro: Macro) => void) => {
    setDraft((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      updater(next);
      return next;
    });
  };

  const updateSteps = (updater: (list: MacroStep[]) => void) => {
    updateDraft((macro) => {
      const slot =
        macro.playback === "sequence"
          ? sequenceTabRef.current
          : phaseForPlayback(macro.playback);
      updater(macro.sequences[slot]);
    });
  };

  const addStep = (step: MacroStep, select = true) => {
    const index = steps.length;
    updateSteps((list) => list.push(step));
    if (select) setSelectedStep(index);
    setAddMenuOpen(false);
    setActionMenuOpen(false);
  };

  const choosePlayback = (playback: MacroPlayback) => {
    updateDraft((macro) => {
      const previousPlayback = macro.playback;
      const preferred =
        previousPlayback === "sequence"
          ? sequenceTabRef.current
          : phaseForPlayback(previousPlayback);
      const fallbackSlot = (
        ["simple", "held", "toggle", "press", "release"] as SequenceKey[]
      ).find((slot) => macro.sequences[slot].length > 0);
      const fromSlot =
        macro.sequences[preferred].length > 0 ? preferred : fallbackSlot;
      macro.playback = playback;
      if (playback === "sequence") {
        const hasSequence =
          macro.sequences.press.length +
            macro.sequences.held.length +
            macro.sequences.release.length >
          0;
        if (!hasSequence && fromSlot) {
          macro.sequences.press = structuredClone(macro.sequences[fromSlot]);
        }
      } else {
        const target = phaseForPlayback(playback);
        if (macro.sequences[target].length === 0 && fromSlot) {
          macro.sequences[target] = structuredClone(macro.sequences[fromSlot]);
        }
      }
    });
    setSequenceTab("press");
    setSelectedStep(null);
  };

  const addTextStep = () => {
    addStep({ delay_ms: 0, event: { type: "text", text: "" } });
  };

  const addSystemStep = () => {
    addStep({ delay_ms: 0, event: { type: "system", command: "copy" } });
  };

  const addLaunchStep = async () => {
    setAddMenuOpen(false);
    setActionMenuOpen(false);
    if (!isTauri) {
      notify("File picker is only available in the desktop app", "error");
      return;
    }
    try {
      const selected = await openFileDialog({
        multiple: false,
        directory: false,
        filters: [{ name: "Applications", extensions: ["exe"] }],
      });
      const path = Array.isArray(selected) ? selected[0] : selected;
      if (path) {
        addStep({ delay_ms: 0, event: { type: "launch", path, args: [] } });
      }
    } catch (error) {
      notify(`File picker: ${String(error)}`, "error");
    }
  };

  const addClickStep = () => {
    const delay = draft.use_standard_delay ? 0 : draft.default_delay_ms;
    const index = steps.length;
    updateSteps((list) => {
      list.push({
        delay_ms: delay,
        event: { type: "mouse_button", button: "left", down: true },
      });
      list.push({
        delay_ms: delay,
        event: { type: "mouse_button", button: "left", down: false },
      });
    });
    setSelectedStep(index);
    setAddMenuOpen(false);
    setActionMenuOpen(false);
  };

  const addMotionStep = (event: MacroEvent) => {
    addStep({ delay_ms: 0, event });
  };

  const updateStep = (index: number, updater: (step: MacroStep) => void) => {
    updateSteps((list) => {
      const step = list[index];
      if (step) updater(step);
    });
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    updateSteps((list) => {
      const [step] = list.splice(index, 1);
      list.splice(target, 0, step);
    });
    setSelectedStep(target);
  };

  const reorderSteps = (from: number, to: number) => {
    if (from === to) return;
    updateSteps((list) => {
      const [step] = list.splice(from, 1);
      list.splice(to, 0, step);
    });
    setSelectedStep(to);
  };

  const removeStep = (index: number) => {
    updateSteps((list) => list.splice(index, 1));
    setSelectedStep(null);
  };

  const chooseLaunchPath = async (index: number) => {
    if (!isTauri) {
      notify("File picker is only available in the desktop app", "error");
      return;
    }
    try {
      const selected = await openFileDialog({
        multiple: false,
        directory: false,
        filters: [{ name: "Applications", extensions: ["exe"] }],
      });
      const path = Array.isArray(selected) ? selected[0] : selected;
      if (path) {
        updateStep(index, (step) => {
          if (step.event.type === "launch") step.event.path = path;
        });
      }
    } catch (error) {
      notify(`File picker: ${String(error)}`, "error");
    }
  };

  const startRecording = () => {
    setAddMenuOpen(false);
    setActionMenuOpen(false);
    setRecording(true);
  };

  const toggleAddMenu = () => {
    if (addMenuOpen) {
      setAddMenuOpen(false);
      setActionMenuOpen(false);
      return;
    }
    const rect = addButtonRef.current?.getBoundingClientRect();
    setMenuSide(rect && window.innerWidth - rect.right < 560 ? "left" : "right");
    setAddMenuOpen(true);
    setActionMenuOpen(true);
  };

  const selected = selectedStep !== null ? steps[selectedStep] : null;
  const visibleSteps = steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => {
      if (draft.show_key_events) return true;
      return !(
        (step.event.type === "key" && !step.event.down) ||
        (step.event.type === "mouse_button" && !step.event.down)
      );
    });

  const updateColor = (color: string) => {
    updateDraft((macro) => {
      macro.color = color;
    });
  };

  const save = () => {
    const next = structuredClone(draft);
    if (!next.name.trim()) next.name = "Untitled Macro";
    for (const sequence of Object.values(next.sequences)) {
      for (let index = sequence.length - 1; index >= 0; index -= 1) {
        const event = sequence[index].event;
        if (event.type === "text" && !event.text.trim()) sequence.splice(index, 1);
        if (event.type === "launch" && !event.path.trim()) sequence.splice(index, 1);
      }
    }
    next.onboardable = [
      next.sequences.simple,
      next.sequences.held,
      next.sequences.toggle,
      next.sequences.press,
      next.sequences.release,
    ].every((sequence) =>
      sequence.every((step) => step.event.type === "key" || step.event.type === "delay"),
    );
    updateMacro(next);
    setDraft(next);
    setSavedSnapshot(JSON.stringify(next));
  };

  const addControl = () => (
    <div className="macro-step-add-wrap" ref={addMenuRef}>
      <button
        ref={addButtonRef}
        className={`macro-step-add${addMenuOpen ? " is-open" : ""}`}
        onClick={toggleAddMenu}
        aria-haspopup="menu"
        aria-expanded={addMenuOpen}
        aria-label={addMenuOpen ? "Close add menu" : "Add step"}
        title={addMenuOpen ? "Close" : "Add step"}
      >
        {addMenuOpen ? <X size={21} /> : <Plus size={22} />}
      </button>
      {addMenuOpen ? (
        <div
          className={`macro-add-menu${menuSide === "left" ? " open-left" : ""}`}
          role="menu"
        >
          <div className="macro-add-list">
            <button className="macro-add-item record" onClick={startRecording} role="menuitem">
              <span className="macro-add-icon">
                <span className="macro-add-dot" />
              </span>
              <span>Record keystrokes</span>
            </button>
            <button className="macro-add-item text" onClick={addTextStep} role="menuitem">
              <span className="macro-add-icon macro-add-letter">T</span>
              <span>Text &amp; emojis</span>
            </button>
            <button
              className={`macro-add-item action${actionMenuOpen ? " active" : ""}`}
              onClick={() => setActionMenuOpen((open) => !open)}
              role="menuitem"
              aria-expanded={actionMenuOpen}
            >
              <span className="macro-add-icon">
                <Zap size={12} />
              </span>
              <span>Action</span>
            </button>
            <button
              className="macro-add-item application"
              onClick={() => void addLaunchStep()}
              role="menuitem"
            >
              <span className="macro-add-icon">
                <AppWindow size={13} />
              </span>
              <span>Launch application</span>
            </button>
            <button className="macro-add-item system" onClick={addSystemStep} role="menuitem">
              <span className="macro-add-icon macro-add-letter">S</span>
              <span>System</span>
            </button>
            <button
              className="macro-add-item delay"
              onClick={() => addStep({ delay_ms: 500, event: { type: "delay" } })}
              role="menuitem"
            >
              <span className="macro-add-icon">
                <Clock3 size={13} />
              </span>
              <span>Delay</span>
            </button>
          </div>
          {actionMenuOpen ? (
            <div className="macro-add-flyout">
              <button className="macro-add-item quiet" onClick={addClickStep} role="menuitem">
                <span className="macro-add-icon">
                  <MousePointer2 size={12} />
                </span>
                <span>Click</span>
              </button>
              <button
                className="macro-add-item quiet"
                onClick={() => addMotionStep({ type: "mouse_move", dx: 50, dy: 0 })}
                role="menuitem"
              >
                <span className="macro-add-icon">
                  <Move size={12} />
                </span>
                <span>Move</span>
              </button>
              <button
                className="macro-add-item quiet"
                onClick={() => addMotionStep({ type: "wheel", dx: 0, dy: -1 })}
                role="menuitem"
              >
                <span className="macro-add-icon">
                  <ArrowUp size={12} />
                </span>
                <span>Wheel up</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="macro-editor">
      {addMenuOpen ? (
        <div
          className="macro-add-scrim"
          onClick={() => {
            setAddMenuOpen(false);
            setActionMenuOpen(false);
          }}
        />
      ) : null}
      <header className="macro-header" data-tauri-drag-region>
        <IconButton
          variant="ghost"
          size="lg"
          className="back-button"
          aria-label="Back to assignments"
          onClick={requestLeave}
        >
          <ArrowLeft size={22} />
        </IconButton>
        <input
          className="macro-title-input"
          value={draft.name}
          onChange={(event) => updateDraft((macro) => { macro.name = event.target.value; })}
          onBlur={() => {
            if (!draft.name.trim()) updateDraft((macro) => { macro.name = "Untitled Macro"; });
          }}
        />
        {dirty ? <span className="unsaved-dot" title="Unsaved changes" /> : null}
        <div className="macro-header-actions">
          <IconButton
            variant="danger"
            size="md"
            aria-label="Delete macro"
            onClick={() => setDeleteConfirmOpen(true)}
          >
            <Trash2 size={16} />
          </IconButton>
        </div>
      </header>

      <main className="macro-body">
        <div className="macro-top">
          <div className="macro-top-main">
            <div className="macro-type-row">
              <span className="macro-label">Macro type</span>
              <div className="macro-type-buttons">
                {typeOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.label}
                      className={
                        typeof draft.playback === "string" &&
                        draft.playback === option.playback
                          ? "active"
                          : ""
                      }
                      title={option.help}
                      aria-label={option.label}
                      onClick={() => choosePlayback(option.playback)}
                    >
                      <Icon size={18} />
                    </button>
                  );
                })}
              </div>
              <span className="macro-type-name">{currentType?.label ?? "Legacy playback"}</span>
            </div>
            {currentType ? <p className="macro-type-help">{currentType.help}</p> : null}

            {legacyRepeatCount !== null ? (
              <label className="macro-legacy-count">
                REPEAT COUNT
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={legacyRepeatCount}
                  onChange={(event) =>
                    updateDraft((macro) => {
                      macro.playback = {
                        repeat_count: { count: Math.max(1, Number(event.target.value) || 1) },
                      };
                    })
                  }
                />
                <span>×</span>
              </label>
            ) : null}

            {draft.playback === "sequence" ? (
              <div className="macro-sequence-tabs" role="tablist">
                {(["press", "held", "release"] as SequenceTab[]).map((tab) => (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={sequenceTab === tab}
                    className={sequenceTab === tab ? "active" : ""}
                    onClick={() => setSequenceTab(tab)}
                  >
                    {tab === "held" ? "Hold" : tab[0].toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="macro-options">
            <div className="panel-eyebrow">OPTIONS</div>
            <label className="check-control">
              <input
                type="checkbox"
                checked={draft.use_standard_delay}
                onChange={(event) =>
                  updateDraft((macro) => {
                    macro.use_standard_delay = event.target.checked;
                  })
                }
              />
              USE STANDARD DELAYS
            </label>
            <div className="macro-option-delay">
              <input
                type="number"
                min={0}
                max={10000}
                value={draft.default_delay_ms}
                onChange={(event) =>
                  updateDraft((macro) => {
                    macro.default_delay_ms = Math.max(0, Number(event.target.value) || 0);
                  })
                }
              />
              <span>ms</span>
            </div>
            <p className="macro-option-note">
              {draft.use_standard_delay
                ? "Currently using a standard delay between actions"
                : "Explicit delay steps are used as recorded"}
            </p>
            <label className="check-control">
              <input
                type="checkbox"
                checked={draft.show_key_events}
                onChange={(event) =>
                  updateDraft((macro) => {
                    macro.show_key_events = event.target.checked;
                  })
                }
              />
              SHOW KEY DOWN/KEY UP
            </label>
            <label className="macro-color-row">
              <span>MACRO COLOR</span>
              <input
                type="color"
                value={draft.color ?? "#c04b63"}
                onChange={(event) => updateColor(event.target.value)}
              />
            </label>
          </aside>
        </div>

        {recording ? (
          <div className="macro-toolbar">
            <Button
              variant="danger"
              size="sm"
              className="macro-tool macro-recording"
              leftIcon={<span className="macro-record-dot" />}
              onClick={() => stopRecordingRef.current()}
            >
              Stop recording
            </Button>
            <span className="macro-shortcut-hint">Press Esc to stop</span>
          </div>
        ) : null}

        <div className="macro-timeline">
          {visibleSteps.length === 0 ? (
            <div className="macro-empty-timeline">
              <CornerDownLeft size={22} />
              <p>
                Your macro is empty. Add a key, text, action, delay, or movement to build it.
              </p>
              {addControl()}
            </div>
          ) : (
            <div className="macro-steps">
              {visibleSteps.map(({ step, index }) => {
                const event = step.event;
                const timing =
                  event.type === "delay"
                    ? step.delay_ms
                    : draft.use_standard_delay
                      ? index === steps.length - 1
                        ? 0
                        : draft.default_delay_ms
                      : step.delay_ms;
                return (
                  <button
                    key={`${index}-${event.type}`}
                    className={`macro-step macro-step-${event.type}${
                      selectedStep === index ? " selected" : ""
                    }`}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(dragEvent) => dragEvent.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) reorderSteps(dragIndex, index);
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    onClick={() => setSelectedStep(index)}
                  >
                    <span className="macro-step-event">{stepLabel(step)}</span>
                    {draft.show_key_events &&
                    (event.type === "key" || event.type === "mouse_button") ? (
                      <span
                        className={`macro-step-arrow ${event.down ? "is-down" : "is-up"}`}
                      />
                    ) : null}
                    <span className={`macro-step-timing${event.type === "delay" ? " is-delay" : ""}`}>
                      {event.type !== "delay" &&
                      !draft.use_standard_delay &&
                      timing > 0
                        ? formatDelay(timing)
                        : null}
                    </span>
                  </button>
                );
              })}
              {addControl()}
            </div>
          )}
        </div>

        {selected ? (
          <div className="macro-inspector">
            <div className="macro-inspector-title">
              <span>{inspectorTitle(selected)}</span>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label="Close inspector"
                onClick={() => setSelectedStep(null)}
              >
                <X size={14} />
              </IconButton>
            </div>

            {selected.event.type === "mouse_move" || selected.event.type === "wheel" ? (
              <div className="macro-inspector-fields">
                <label>
                  DX
                  <input
                    type="number"
                    value={selected.event.dx}
                    onChange={(event) =>
                      updateStep(selectedStep as number, (step) => {
                        if (step.event.type === "mouse_move" || step.event.type === "wheel") {
                          step.event.dx = Number(event.target.value);
                        }
                      })
                    }
                  />
                </label>
                <label>
                  DY
                  <input
                    type="number"
                    value={selected.event.dy}
                    onChange={(event) =>
                      updateStep(selectedStep as number, (step) => {
                        if (step.event.type === "mouse_move" || step.event.type === "wheel") {
                          step.event.dy = Number(event.target.value);
                        }
                      })
                    }
                  />
                </label>
              </div>
            ) : null}

            {selected.event.type === "text" ? (
              <div className="macro-inspector-text">
                <textarea
                  value={selected.event.text}
                  onChange={(event) =>
                    updateStep(selectedStep as number, (step) => {
                      if (step.event.type === "text") step.event.text = event.target.value;
                    })
                  }
                  placeholder="Text to type…"
                />
              </div>
            ) : null}

            {selected.event.type === "launch" ? (
              <div className="macro-inspector-launch">
                <input
                  value={selected.event.path}
                  onChange={(event) =>
                    updateStep(selectedStep as number, (step) => {
                      if (step.event.type === "launch") step.event.path = event.target.value;
                    })
                  }
                  placeholder="Application path"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="browse-action"
                  leftIcon={<FolderOpen size={13} />}
                  onClick={() => void chooseLaunchPath(selectedStep as number)}
                >
                  Browse
                </Button>
              </div>
            ) : null}

            {selected.event.type === "system" ||
            selected.event.type === "media" ||
            selected.event.type === "mouse_click" ||
            selected.event.type === "profile" ||
            selected.event.type === "dpi" ? (
              <div className="macro-inspector-fields">
                <div className="macro-inspector-command">
                  <span>COMMAND</span>
                  <CommandPicker
                    value={selected.event}
                    onSelect={(event) =>
                      updateStep(selectedStep as number, (step) => {
                        step.event = event;
                      })
                    }
                  />
                </div>
              </div>
            ) : null}

            <div className="macro-inspector-fields">
              {selected.event.type === "delay" ? (
                <label>
                  DURATION
                  <input
                    type="number"
                    min={0}
                    max={120000}
                    value={selected.delay_ms}
                    onChange={(event) =>
                      updateStep(selectedStep as number, (step) => {
                        step.delay_ms = Math.max(0, Number(event.target.value));
                      })
                    }
                  />
                  <span>ms</span>
                </label>
              ) : !draft.use_standard_delay ? (
                <label>
                  DELAY AFTER
                  <input
                    type="number"
                    min={0}
                    max={120000}
                    value={selected.delay_ms}
                    onChange={(event) =>
                      updateStep(selectedStep as number, (step) => {
                        step.delay_ms = Math.max(0, Number(event.target.value));
                      })
                    }
                  />
                  <span>ms</span>
                </label>
              ) : (
                <span className="macro-standard-delay-note">
                  Standard delay: {formatDelay(draft.default_delay_ms)}
                </span>
              )}
            </div>

            <div className="macro-inspector-actions">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<ArrowLeft size={14} />}
                onClick={() => moveStep(selectedStep as number, -1)}
                disabled={selectedStep === 0}
              >
                Move left
              </Button>
              <Button
                variant="ghost"
                size="sm"
                rightIcon={<ArrowRight size={14} />}
                onClick={() => moveStep(selectedStep as number, 1)}
                disabled={selectedStep === steps.length - 1}
              >
                Move right
              </Button>
              <Button
                variant="danger"
                size="sm"
                className="danger-text"
                leftIcon={<Trash2 size={14} />}
                onClick={() => removeStep(selectedStep as number)}
              >
                Delete
              </Button>
            </div>
          </div>
        ) : null}
      </main>

      <footer className="macro-footer">
        <Button
          variant="secondary"
          size="md"
          className="macro-reset"
          onClick={() => {
            if (!source) return;
            setDraft(structuredClone(source));
            setSavedSnapshot(JSON.stringify(source));
            setSelectedStep(null);
            setSequenceTab("press");
            notify("Changes discarded");
          }}
          disabled={!dirty}
        >
          RESET
        </Button>
        <Button
          variant="primary"
          size="md"
          className="macro-save"
          leftIcon={<Save size={15} />}
          onClick={save}
        >
          SAVE
        </Button>
      </footer>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={`Delete “${draft.name}”?`}
        description={
          <>
            <strong>{draft.name}</strong> and any button assignments that run it
            will be removed.
          </>
        }
        confirmLabel="Delete macro"
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => {
          setDeleteConfirmOpen(false);
          deleteMacro(draft.id);
          setAssignmentTab("macros");
          openDevice("assignments");
        }}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        title="Discard unsaved changes?"
        description={
          <>
            Your changes to <strong>{draft.name}</strong> will be lost.
          </>
        }
        confirmLabel="Discard & leave"
        cancelLabel="Keep editing"
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          leaveEditor();
        }}
      />
    </div>
  );
}
