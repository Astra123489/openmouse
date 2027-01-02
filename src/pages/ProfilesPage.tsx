import { useEffect, useRef, useState } from "react";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import {
  AppWindow,
  Check,
  ChevronDown,
  Crosshair,
  FolderOpen,
  Monitor,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button, Chip, IconButton, Input } from "nori-ui";
import { NATIVE_BUTTON_CONTROLS } from "../lib/defaults";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { TopNav } from "../components/TopNav";
import {
  applicationIcon,
  isTauri,
  runningApps,
  type RunningApp,
} from "../lib/hardware";
import { getLastExternalForeground } from "../lib/foregroundCache";
import { useAppStore } from "../store/useAppStore";
import { DESKTOP_APPLICATION_ID } from "../lib/defaults";
import { applicationNameFromProcess, profilesForApplication } from "../lib/profiles";

const SHORT_BUTTON_LABELS: Record<string, string> = {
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

export function ProfilesPage() {
  const config = useAppStore((state) => state.config);
  const snapshot = useAppStore((state) => state.snapshot);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const setActiveProfile = useAppStore((state) => state.setActiveProfile);
  const createApplication = useAppStore((state) => state.createApplication);
  const updateApplication = useAppStore((state) => state.updateApplication);
  const deleteApplication = useAppStore((state) => state.deleteApplication);
  const createProfile = useAppStore((state) => state.createProfile);
  const duplicateProfile = useAppStore((state) => state.duplicateProfile);
  const renameProfile = useAppStore((state) => state.renameProfile);
  const deleteProfile = useAppStore((state) => state.deleteProfile);
  const makeDefaultProfile = useAppStore((state) => state.makeDefaultProfile);
  const notify = useAppStore((state) => state.notify);

  const [selectedAppId, setSelectedAppId] = useState(
    () =>
      config.profiles.find((profile) => profile.id === activeProfileId)?.application_id ??
      DESKTOP_APPLICATION_ID,
  );
  const [addingApp, setAddingApp] = useState(false);
  const [appProcess, setAppProcess] = useState("");
  const [appName, setAppName] = useState("");
  const [titleFilter, setTitleFilter] = useState("");
  const [appSearch, setAppSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [apps, setApps] = useState<RunningApp[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appIcons, setAppIcons] = useState<Record<string, string>>({});
  const iconRequests = useRef(new Set<string>());
  const pickerRef = useRef<HTMLDivElement>(null);

  const [draftName, setDraftName] = useState("");
  const [draftProcess, setDraftProcess] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [deleteAppOpen, setDeleteAppOpen] = useState(false);

  const [creatingProfile, setCreatingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [profileToDeleteId, setProfileToDeleteId] = useState<string | null>(null);

  const requestIcon = (process: string) => {
    if (!isTauri || !process.trim()) return;
    const key = process.trim().toLowerCase();
    if (iconRequests.current.has(key)) return;
    iconRequests.current.add(key);
    void applicationIcon(process).then((icon) => {
      if (icon) {
        setAppIcons((current) => (current[key] ? current : { ...current, [key]: icon }));
      } else {
        iconRequests.current.delete(key);
      }
    });
  };

  const search = appSearch.trim().toLowerCase();
  const applications = [...config.applications]
    .filter((app) => {
      if (!search) return true;
      const haystack = app.id === DESKTOP_APPLICATION_ID
        ? "desktop fallback"
        : `${app.name} ${app.process}`.toLowerCase();
      return haystack.includes(search);
    })
    .sort((a, b) => {
      if (a.id === DESKTOP_APPLICATION_ID) return -1;
      if (b.id === DESKTOP_APPLICATION_ID) return 1;
      return a.name.localeCompare(b.name);
    });
  const selectedApp =
    config.applications.find((app) => app.id === selectedAppId) ??
    config.applications.find((app) => app.id === DESKTOP_APPLICATION_ID) ??
    config.applications[0];
  const appProfiles = selectedApp ? profilesForApplication(config, selectedApp.id) : [];

  useEffect(() => {
    if (!config.applications.some((app) => app.id === selectedAppId)) {
      setSelectedAppId(DESKTOP_APPLICATION_ID);
    }
  }, [config.applications, selectedAppId]);

  useEffect(() => {
    if (!selectedApp) return;
    setDraftName(selectedApp.name);
    setDraftProcess(selectedApp.process);
    setDraftTitle(selectedApp.title_contains ?? "");
    setDeleteAppOpen(false);
    setCreatingProfile(false);
    setNewProfileName("");
    setRenamingId(null);
    setProfileToDeleteId(null);
    setAddingApp(false);
    setAppProcess("");
    setAppName("");
    setTitleFilter("");
    setPickerOpen(false);
  }, [
    selectedApp?.id,
    selectedApp?.name,
    selectedApp?.process,
    selectedApp?.title_contains,
  ]);

  useEffect(() => {
    for (const app of config.applications) {
      if (app.id === DESKTOP_APPLICATION_ID) continue;
      requestIcon(app.process);
    }
  }, [config.applications]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) setPickerOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pickerOpen]);

  const togglePicker = async () => {
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    setPickerOpen(true);
    if (!isTauri) return;
    setAppsLoading(true);
    try {
      const list = await runningApps();
      setApps(list);
      for (const app of list) requestIcon(app.process_path);
      const last = getLastExternalForeground();
      if (last) requestIcon(last.process_path);
    } catch {
      setApps([]);
    } finally {
      setAppsLoading(false);
    }
  };

  const pickExecutable = async (onPicked: (path: string) => void) => {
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
      if (path) onPicked(path);
    } catch (error) {
      notify(`File picker: ${String(error)}`, "error");
    }
  };

  const chooseApp = (app: Pick<RunningApp, "process_name" | "process_path">) => {
    const process = app.process_path?.trim() || app.process_name.trim();
    if (!process) return;
    setAppProcess(process);
    if (!appName.trim()) setAppName(applicationNameFromProcess(app.process_name));
    setPickerOpen(false);
  };

  const submitApplication = () => {
    const process = appProcess.trim();
    if (!process) return;
    const id = createApplication({
      name: appName,
      process,
      title_contains: titleFilter,
    });
    if (!id) return;
    setSelectedAppId(id);
    setAddingApp(false);
    setAppSearch("");
  };

  const saveApplication = () => {
    if (!selectedApp) return;
    updateApplication(
      selectedApp.id,
      selectedApp.id === DESKTOP_APPLICATION_ID
        ? { name: draftName }
        : { name: draftName, process: draftProcess, title_contains: draftTitle },
    );
  };

  const submitProfile = () => {
    if (!selectedApp) return;
    createProfile(selectedApp.id, newProfileName.trim() || "New Profile");
    setCreatingProfile(false);
    setNewProfileName("");
  };

  const startRename = (profileId: string, currentName: string) => {
    setRenamingId(profileId);
    setRenameDraft(currentName);
  };

  const commitRename = (profileId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) renameProfile(profileId, trimmed);
    setRenamingId(null);
  };

  const handleDeleteProfile = (profileId: string) => {
    setProfileToDeleteId(profileId);
  };

  const handleDeleteApplication = () => {
    if (!selectedApp || selectedApp.id === DESKTOP_APPLICATION_ID) return;
    setDeleteAppOpen(true);
  };

  const appItem = (
    app: Pick<RunningApp, "process_name" | "process_path" | "window_title">,
    key: string,
  ) => {
    const icon = app.process_path
      ? appIcons[app.process_path.trim().toLowerCase()]
      : undefined;
    return (
      <button
        key={key}
        className="app-picker-item"
        role="menuitem"
        onClick={() => chooseApp(app)}
      >
        {icon ? (
          <img className="app-picker-item-icon-img" src={icon} alt="" draggable={false} />
        ) : (
          <AppWindow size={14} className="app-picker-item-icon" />
        )}
        <span className="app-picker-item-text">
          <span className="app-picker-item-name">{app.process_name}</span>
          <span className="app-picker-item-title">{app.window_title}</span>
        </span>
      </button>
    );
  };

  const lastFocused = isTauri ? getLastExternalForeground() : null;
  const otherApps = lastFocused
    ? apps.filter((app) => app.process_id !== lastFocused.process_id)
    : apps;

  if (!selectedApp) {
    return (
      <div className="page-frame">
        <TopNav />
        <main className="profiles-main">
          <div className="empty-list">No applications configured.</div>
        </main>
      </div>
    );
  }

  const isDesktop = selectedApp.id === DESKTOP_APPLICATION_ID;
  const nativeControls = selectedApp.native_controls ?? [];
  const controls = snapshot.devices[0]?.controls ?? [];
  const toggleNativeControl = (controlId: string) => {
    const next = nativeControls.includes(controlId)
      ? nativeControls.filter((entry) => entry !== controlId)
      : [...nativeControls, controlId];
    updateApplication(selectedApp.id, { native_controls: next });
  };
  const profileToDelete = profileToDeleteId
    ? config.profiles.find((profile) => profile.id === profileToDeleteId)
    : undefined;

  return (
    <div className="page-frame">
      <TopNav />
      <main className="profiles-main">
        <div className="page-heading">
          <div>
            <h1>Profiles</h1>
            <p>Every application keeps its own profiles. The active one applies while that app is focused.</p>
          </div>
        </div>

        <div className="profiles-layout">
          <section className="profiles-list-panel">
            <div className="panel-eyebrow">APPLICATIONS</div>
            <div className="application-search">
              <Input
                aria-label="Search applications"
                leftIcon={<Search size={14} />}
                clearable
                value={appSearch}
                onChange={(event) => setAppSearch(event.target.value)}
                placeholder="Search applications"
              />
            </div>
            <div className="profiles-list applications-list">
              {applications.length === 0 ? (
                <div className="empty-list application-empty">
                  No applications match “{appSearch}”.
                </div>
              ) : null}
              {applications.map((app) => {
                const count = profilesForApplication(config, app.id).length;
                const applied = app.active_profile_id === activeProfileId;
                const icon =
                  app.id === DESKTOP_APPLICATION_ID
                    ? null
                    : appIcons[app.process.trim().toLowerCase()];
                return (
                  <button
                    key={app.id}
                    className={`profile-row application-row${app.id === selectedApp.id ? " selected" : ""}`}
                    onClick={() => setSelectedAppId(app.id)}
                  >
                    <span className="application-row-icon">
                      {icon ? (
                        <img src={icon} alt="" draggable={false} />
                      ) : app.id === DESKTOP_APPLICATION_ID ? (
                        <Monitor size={15} />
                      ) : (
                        <AppWindow size={15} />
                      )}
                    </span>
                    <span className="profile-row-name">{app.name}</span>
                    {applied ? <span className="application-active-marker" title="Currently applied" /> : null}
                    {app.id === DESKTOP_APPLICATION_ID ? (
                      <span className="profile-row-badge">FALLBACK</span>
                    ) : null}
                    <span className="profile-row-count">{count}</span>
                  </button>
                );
              })}
            </div>

            {addingApp ? (
              <div className="application-add-form">
                <Input
                  aria-label="Display name"
                  value={appName}
                  onChange={(event) => setAppName(event.target.value)}
                  placeholder="Display name (optional)"
                />
                <div className="application-process-input">
                  <Input
                    aria-label="Executable"
                    autoFocus
                    value={appProcess}
                    onChange={(event) => setAppProcess(event.target.value)}
                    placeholder="game.exe or full path"
                    onKeyDown={(event) => {
                      if (event.key === "Enter") submitApplication();
                    }}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    className="browse-action"
                    title="Browse for an executable"
                    aria-label="Browse for an executable"
                    leftIcon={<FolderOpen size={13} />}
                    onClick={() =>
                      void pickExecutable((path) => {
                        setAppProcess(path);
                        if (!appName.trim()) setAppName(applicationNameFromProcess(path));
                      })
                    }
                  >
                    Browse
                  </Button>
                  <div className="app-picker" ref={pickerRef}>
                    <IconButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void togglePicker()}
                      aria-haspopup="menu"
                      aria-expanded={pickerOpen}
                      aria-label="Choose an open app"
                      title="Choose an open app"
                    >
                      <Crosshair size={14} />
                      <ChevronDown
                        size={11}
                        className={`app-picker-chevron${pickerOpen ? " is-open" : ""}`}
                      />
                    </IconButton>
                    {pickerOpen ? (
                      <div className="app-picker-menu application-picker-menu" role="menu">
                        {lastFocused ? (
                          <>
                            <div className="app-picker-section">LAST FOCUSED</div>
                            {appItem(lastFocused, "last")}
                            <div className="app-picker-divider" />
                          </>
                        ) : null}
                        <div className="app-picker-section">RUNNING APPS</div>
                        {!isTauri ? (
                          <div className="app-picker-empty">Available in the desktop app</div>
                        ) : appsLoading ? (
                          <div className="app-picker-empty">Loading…</div>
                        ) : otherApps.length === 0 ? (
                          <div className="app-picker-empty">No open windows found</div>
                        ) : (
                          otherApps.map((app) => appItem(app, String(app.process_id)))
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
                <Input
                  aria-label="Window title filter"
                  value={titleFilter}
                  onChange={(event) => setTitleFilter(event.target.value)}
                  placeholder="Window title filter (optional)"
                />
                <div className="application-add-actions">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Check size={13} />}
                    onClick={submitApplication}
                  >
                    Add application
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setAddingApp(false);
                      setAppProcess("");
                      setAppName("");
                      setTitleFilter("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="secondary"
                size="md"
                fullWidth
                leftIcon={<Plus size={15} />}
                className="profile-add-button"
                onClick={() => setAddingApp(true)}
              >
                Add application
              </Button>
            )}
          </section>

          <section className="profile-detail-panel">
            <div className="profile-detail-header">
              <div>
                <div className="panel-eyebrow">APPLICATION</div>
                <div className="application-title-row">
                  <span className="application-title-icon">
                    {isDesktop ? (
                      <Monitor size={22} />
                    ) : appIcons[selectedApp.process.trim().toLowerCase()] ? (
                      <img
                        src={appIcons[selectedApp.process.trim().toLowerCase()]}
                        alt=""
                        draggable={false}
                      />
                    ) : (
                      <AppWindow size={22} />
                    )}
                  </span>
                  <h2 className="application-title">{selectedApp.name}</h2>
                </div>
                <p className="application-subtitle">
                  {isDesktop
                    ? "Fallback for apps without their own profile."
                    : `${selectedApp.process}${
                        selectedApp.title_contains
                          ? ` · title contains “${selectedApp.title_contains}”`
                          : ""
                      }`}
                </p>
              </div>
              <div className="profile-detail-actions">
                <span className="section-count">
                  {appProfiles.length} {appProfiles.length === 1 ? "profile" : "profiles"}
                </span>
              </div>
            </div>

            <div className="profile-section">
              <div className="profile-section-heading">
                <div>
                  <h2>Profiles</h2>
                  <p>One is active for this app. The default is the protected base profile.</p>
                </div>
                <div className="profile-section-actions">
                  {creatingProfile ? (
                    <div className="profile-create-form profile-create-inline">
                      <Input
                        aria-label="Profile name"
                        autoFocus
                        value={newProfileName}
                        onChange={(event) => setNewProfileName(event.target.value)}
                        placeholder="Profile name"
                        onKeyDown={(event) => {
                          if (event.key === "Enter") submitProfile();
                          if (event.key === "Escape") {
                            setCreatingProfile(false);
                            setNewProfileName("");
                          }
                        }}
                      />
                      <IconButton
                        variant="ghost"
                        size="sm"
                        onClick={submitProfile}
                        aria-label="Create profile"
                      >
                        <Check size={14} />
                      </IconButton>
                      <IconButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCreatingProfile(false);
                          setNewProfileName("");
                        }}
                        aria-label="Cancel"
                      >
                        <X size={14} />
                      </IconButton>
                    </div>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus size={13} />}
                      onClick={() => setCreatingProfile(true)}
                    >
                      Add profile
                    </Button>
                  )}
                </div>
              </div>

              <div className="application-profile-grid">
                {appProfiles.map((profile) => {
                  const isActive = profile.id === selectedApp.active_profile_id;
                  const isDefault = profile.id === selectedApp.default_profile_id;
                  const dpi = profile.dpi.levels[profile.dpi.active];
                  const mappings =
                    Object.keys(profile.assignments.default_layer).length +
                    Object.keys(profile.assignments.shift_layer).length;
                  return (
                    <article
                      key={profile.id}
                      className={`application-profile-card${isActive ? " is-active" : ""}`}
                    >
                      {renamingId === profile.id ? (
                        <div className="application-profile-rename">
                          <Input
                            autoFocus
                            aria-label="Profile name"
                            value={renameDraft}
                            onChange={(event) => setRenameDraft(event.target.value)}
                            onBlur={() => commitRename(profile.id)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                commitRename(profile.id);
                              }
                              if (event.key === "Escape") setRenamingId(null);
                            }}
                          />
                        </div>
                      ) : (
                        <button
                          className="application-profile-body"
                          onClick={() => setActiveProfile(profile.id)}
                          title={`Activate ${profile.name} for ${selectedApp.name}`}
                        >
                          <span className="application-profile-title-row">
                            <span className="application-profile-name">{profile.name}</span>
                            <span className="application-profile-badges">
                              {isActive ? (
                                <span className="profile-status-badge is-active">ACTIVE</span>
                              ) : null}
                              {isDefault ? (
                                <span className="profile-status-badge is-default">DEFAULT</span>
                              ) : null}
                              {!isActive && !isDefault ? (
                                <span className="profile-status-badge is-default">CUSTOM</span>
                              ) : null}
                            </span>
                          </span>
                          <span className="application-profile-stats">
                            <span className="application-profile-stat">
                              <span className="application-profile-stat-label">DPI</span>
                              <span className="application-profile-stat-value">
                                {typeof dpi === "number" ? dpi : "—"}
                              </span>
                            </span>
                            <span className="application-profile-stat">
                              <span className="application-profile-stat-label">RATE</span>
                              <span className="application-profile-stat-value">
                                {profile.report_rate ? `${profile.report_rate} Hz` : "—"}
                              </span>
                            </span>
                            <span className="application-profile-stat">
                              <span className="application-profile-stat-label">MAPS</span>
                              <span className="application-profile-stat-value">{mappings}</span>
                            </span>
                          </span>
                        </button>
                      )}

                      <div className="application-profile-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => duplicateProfile(profile.id)}
                          title="Duplicate profile"
                          aria-label={`Duplicate ${profile.name}`}
                        >
                          Duplicate
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => startRename(profile.id, profile.name)}
                          title="Rename profile"
                          aria-label={`Rename ${profile.name}`}
                        >
                          Rename
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => makeDefaultProfile(profile.id)}
                          disabled={isDefault}
                          title={isDefault ? "Already the default" : "Make default"}
                          aria-label={`Make ${profile.name} default`}
                        >
                          Default
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleDeleteProfile(profile.id)}
                          disabled={isDefault || appProfiles.length <= 1}
                          title={
                            isDefault
                              ? "Make another profile the default first"
                              : appProfiles.length <= 1
                                ? "An application needs at least one profile"
                                : "Delete profile"
                          }
                          aria-label={`Delete ${profile.name}`}
                        >
                          Delete
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="profile-section profile-section-last">
              <div className="profile-section-heading">
                <div>
                  <h2>Application settings</h2>
                  <p>
                    {isDesktop
                      ? "Desktop is the fallback and cannot be deleted."
                      : "Matching is by executable name or full path, plus an optional window-title filter."}
                  </p>
                </div>
              </div>

              <div className="application-settings-grid">
                <div className="application-field">
                  <Input
                    label="DISPLAY NAME"
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                  />
                </div>
                {!isDesktop ? (
                  <>
                    <div className="application-field">
                      <div className="application-input-row">
                        <Input
                          label="EXECUTABLE"
                          value={draftProcess}
                          onChange={(event) => setDraftProcess(event.target.value)}
                          placeholder="game.exe or full path"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          className="browse-action application-input-action"
                          title="Browse for an executable"
                          aria-label="Browse for an executable"
                          leftIcon={<FolderOpen size={13} />}
                          onClick={() =>
                            void pickExecutable((path) => {
                              setDraftProcess(path);
                              if (!draftName.trim()) setDraftName(applicationNameFromProcess(path));
                            })
                          }
                        >
                          Browse
                        </Button>
                      </div>
                    </div>
                    <div className="application-field">
                      <Input
                        label="WINDOW TITLE CONTAINS"
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        placeholder="Optional"
                      />
                    </div>
                  </>
                ) : null}
              </div>

              {isDesktop ? null : (
                <div className="native-controls-panel">
                  <div className="panel-eyebrow">BUTTONS LEFT NATIVE FOR THIS APP</div>
                  <p>
                    Selected buttons pass straight through while {selectedApp.name} is focused, so
                    its rebinder sees the real mouse button instead of our injected keys. Unselected
                    buttons keep their Kestrel assignments.
                  </p>
                  <div className="native-control-chips">
                    {controls.map((control) => {
                      const native = NATIVE_BUTTON_CONTROLS.includes(
                        control.id as (typeof NATIVE_BUTTON_CONTROLS)[number],
                      );
                      const selected = nativeControls.includes(control.id);
                      return (
                        <Chip
                          key={control.id}
                          selected={selected}
                          disabled={!native}
                          title={
                            native
                              ? `${control.label} — pass through natively`
                              : `${control.label}: no native Windows button event, cannot be passed through`
                          }
                          onSelect={() => toggleNativeControl(control.id)}
                        >
                          {SHORT_BUTTON_LABELS[control.id] ?? control.label}
                        </Chip>
                      );
                    })}
                  </div>
                  <span className="native-controls-note">
                    Greyed controls (DPI Shift, DPI Up/Down, Profile Cycle, Scroll Left/Right) are
                    HID++ buttons with no native Windows mouse event.
                  </span>
                </div>
              )}

              <div className="application-settings-footer">
                <Button variant="secondary" size="sm" onClick={saveApplication}>
                  Save changes
                </Button>
                {!isDesktop ? (
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 size={14} />}
                    onClick={handleDeleteApplication}
                  >
                    Delete application
                  </Button>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      </main>

      <ConfirmDialog
        open={deleteAppOpen}
        title={`Delete “${selectedApp.name}”?`}
        description={
          <>
            <strong>{selectedApp.name}</strong>, all of its profiles and their
            button assignments will be removed. This cannot be undone.
          </>
        }
        confirmLabel="Delete application"
        onCancel={() => setDeleteAppOpen(false)}
        onConfirm={() => {
          setDeleteAppOpen(false);
          deleteApplication(selectedApp.id);
          setSelectedAppId(DESKTOP_APPLICATION_ID);
        }}
      />

      <ConfirmDialog
        open={Boolean(profileToDeleteId)}
        title={`Delete “${profileToDelete?.name ?? "profile"}”?`}
        description={
          <>
            <strong>{profileToDelete?.name ?? "This profile"}</strong> will be
            removed from {selectedApp.name}, including its button assignments.
          </>
        }
        confirmLabel="Delete profile"
        onCancel={() => setProfileToDeleteId(null)}
        onConfirm={() => {
          if (profileToDeleteId) deleteProfile(profileToDeleteId);
          setProfileToDeleteId(null);
        }}
      />
    </div>
  );
}
