import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";
import {
  actionCommands,
  commandSections,
  keyFromEvent,
  keyGroups,
  modifierFromEvent,
  systemCommands,
  type CommandDef,
} from "../lib/commands";
import { chordLabel } from "../lib/actions";
import type { Action, Config, Key, Modifier } from "../lib/types";

type PickerTab = "commands" | "actions" | "macros" | "scripts" | "keys" | "system";

const tabs: { id: PickerTab; label: string }[] = [
  { id: "commands", label: "COMMANDS" },
  { id: "actions", label: "ACTIONS" },
  { id: "macros", label: "MACROS" },
  { id: "scripts", label: "SCRIPTS" },
  { id: "keys", label: "KEYS" },
  { id: "system", label: "SYSTEM" },
];

interface PickedAction {
  action: Action;
  label: string;
}

interface WheelActionPickerProps {
  title: string;
  config: Config;
  onPick: (picked: PickedAction) => void;
  onClose: () => void;
}

function matches(value: string, query: string): boolean {
  return value.toLowerCase().includes(query.trim().toLowerCase());
}

function CommandRow({
  command,
  onPick,
}: {
  command: CommandDef;
  onPick: () => void;
}) {
  return (
    <button className="command-row wheel-picker-row" onClick={onPick}>
      <span className="command-shortcut">{command.shortcut ?? ""}</span>
      <span className="command-label">{command.label}</span>
      <span />
    </button>
  );
}

export function WheelActionPicker({
  title,
  config,
  onPick,
  onClose,
}: WheelActionPickerProps) {
  const [tab, setTab] = useState<PickerTab>("commands");
  const [query, setQuery] = useState("");
  const [captured, setCaptured] = useState<{ key: Key; modifiers: Modifier[] } | null>(
    null,
  );

  const commands = useMemo(
    () => commandSections.flatMap((section) => section.commands),
    [],
  );
  const actions = useMemo(
    () =>
      actionCommands.filter(
        (command) => command.action.type !== "wheel" && command.action.type !== "shift_layer",
      ),
    [],
  );
  const keys = useMemo(
    () =>
      keyGroups.flatMap((group) =>
        group.keys.map<CommandDef>((entry) => ({
          id: `key-${entry.key.vk}`,
          label: entry.label,
          action: { type: "key", key: entry.key, modifiers: [], mode: "tap" },
          section: group.title,
        })),
      ),
    [],
  );

  const pick = (action: Action, label: string) => {
    onPick({ action, label });
    onClose();
  };

  const filtered = (items: CommandDef[]) =>
    items.filter(
      (item) =>
        !query ||
        matches(item.label, query) ||
        matches(item.shortcut ?? "", query) ||
        matches(item.section ?? "", query),
    );

  const renderList = () => {
    if (tab === "macros") {
      const macros = config.macros.filter((macro) => !query || matches(macro.name, query));
      if (macros.length === 0) {
        return <div className="library-empty">No macros match “{query}”.</div>;
      }
      return macros.map((macro) => (
        <button
          key={macro.id}
          className="command-row wheel-picker-row"
          onClick={() => pick({ type: "macro", macro_id: macro.id }, macro.name)}
        >
          <span className="command-shortcut">MACRO</span>
          <span className="command-label">{macro.name}</span>
          <span />
        </button>
      ));
    }

    if (tab === "scripts") {
      const scripts = config.scripts.filter(
        (script) => !query || matches(script.name, query),
      );
      if (scripts.length === 0) {
        return <div className="library-empty">No scripts match “{query}”.</div>;
      }
      return scripts.map((script) => (
        <button
          key={script.id}
          className="command-row wheel-picker-row"
          onClick={() =>
            pick({ type: "run_script", script_id: script.id }, script.name)
          }
        >
          <span className="command-shortcut">SCRIPT</span>
          <span className="command-label">{script.name}</span>
          <span />
        </button>
      ));
    }

    const items =
      tab === "commands"
        ? filtered(commands)
        : tab === "actions"
          ? filtered(actions)
          : tab === "keys"
            ? filtered(keys)
            : filtered(systemCommands);

    if (items.length === 0) {
      return <div className="library-empty">Nothing matches “{query}”.</div>;
    }

    return items.map((command) => (
      <CommandRow
        key={`${tab}-${command.id}`}
        command={command}
        onPick={() => pick(command.action, command.label)}
      />
    ));
  };

  return createPortal(
    <div className="wheel-picker-backdrop" onMouseDown={onClose}>
      <section
        className="wheel-picker"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h3>{title}</h3>
          <button aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        <div className="wheel-picker-tabs">
          {tabs.map((entry) => (
            <button
              key={entry.id}
              className={tab === entry.id ? "active" : ""}
              onClick={() => setTab(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <label className="search-field wheel-picker-search">
          <Search size={14} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for an action"
          />
          {query ? (
            <button aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={13} />
            </button>
          ) : null}
        </label>

        {tab === "keys" ? (
          <div className="shortcut-capture">
            <span className="library-section-title">CUSTOM SHORTCUT</span>
            <div>
              <input
                readOnly
                value={captured ? chordLabel(captured.key, captured.modifiers) : ""}
                placeholder="Click here, then press a key combination"
                onKeyDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  const modifiers = new Set<Modifier>();
                  if (event.ctrlKey) modifiers.add("control");
                  if (event.shiftKey) modifiers.add("shift");
                  if (event.altKey) modifiers.add("alt");
                  if (event.metaKey) modifiers.add("meta");
                  const modifier = modifierFromEvent(event.nativeEvent);
                  if (modifier) {
                    setCaptured({ key: { vk: 0, label: "" }, modifiers: [...modifiers] });
                    return;
                  }
                  const key = keyFromEvent(event.nativeEvent);
                  if (key) setCaptured({ key, modifiers: [...modifiers] });
                }}
              />
              <button
                disabled={!captured || captured.key.vk === 0}
                onClick={() => {
                  if (!captured || captured.key.vk === 0) return;
                  pick(
                    {
                      type: "key",
                      key: captured.key,
                      modifiers: captured.modifiers,
                      mode: "tap",
                    },
                    chordLabel(captured.key, captured.modifiers),
                  );
                }}
              >
                Use shortcut
              </button>
            </div>
          </div>
        ) : null}

        <div className="library-scroll wheel-picker-list">{renderList()}</div>
      </section>
    </div>,
    document.body,
  );
}
