use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex, Weak};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

use anyhow::{Context, Result, bail};
use serde::Serialize;
use unihub_core::Script;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const MAX_OUTPUT_BYTES: usize = 96 * 1024;
const MAX_TRACKED_RUNS: usize = 40;
const MAX_CONCURRENT_RUNS: usize = 12;
const FINISHED_RETENTION_MS: u64 = 10 * 60 * 1000;
const REAP_INTERVAL: Duration = Duration::from_millis(500);

#[derive(Debug, Clone, Serialize)]
pub struct ScriptRuntimeInfo {
    pub ready: bool,
    pub custom: bool,
    pub python_path: String,
    pub scripts_dir: String,
    pub logs_dir: String,
    pub version: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PythonPackage {
    pub name: String,
    pub version: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PythonPackageList {
    pub interpreter: String,
    pub version: Option<String>,
    pub custom: bool,
    pub packages: Vec<PythonPackage>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScriptRunStatus {
    pub id: String,
    pub name: String,
    pub running: bool,
    pub exit_code: Option<i32>,
    pub output: String,
    pub script_path: String,
    pub log_path: String,
    pub started_at: u64,
}

pub struct ScriptRuntime {
    bundled_python: PathBuf,
    selection: Mutex<PythonSelection>,
    scripts_dir: PathBuf,
    logs_dir: PathBuf,
    runs: Arc<Mutex<Vec<RunEntry>>>,
    next_id: Mutex<u64>,
}

struct PythonSelection {
    active: PathBuf,
    version: Option<String>,
    custom: bool,
    requested: Option<PathBuf>,
}

struct RunEntry {
    id: String,
    script_id: String,
    name: String,
    script_path: PathBuf,
    log_path: PathBuf,
    started_at: u64,
    child: Option<Child>,
    exit_code: Option<i32>,
    finished_at: Option<u64>,
}

impl ScriptRuntime {
    pub fn new(python: PathBuf, scripts_dir: PathBuf, logs_dir: PathBuf) -> Result<Self> {
        fs::create_dir_all(&scripts_dir)
            .with_context(|| format!("creating {}", scripts_dir.display()))?;
        fs::create_dir_all(&logs_dir)
            .with_context(|| format!("creating {}", logs_dir.display()))?;
        let version = python_version(&python);
        let runtime = Self {
            bundled_python: python.clone(),
            selection: Mutex::new(PythonSelection {
                active: python,
                version,
                custom: false,
                requested: None,
            }),
            scripts_dir,
            logs_dir,
            runs: Arc::new(Mutex::new(Vec::new())),
            next_id: Mutex::new(1),
        };
        runtime.start_reaper();
        Ok(runtime)
    }

    pub fn info(&self) -> ScriptRuntimeInfo {
        let selection = self
            .selection
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        ScriptRuntimeInfo {
            ready: selection.active.is_file(),
            custom: selection.custom,
            python_path: selection.active.display().to_string(),
            scripts_dir: self.scripts_dir.display().to_string(),
            logs_dir: self.logs_dir.display().to_string(),
            version: selection.version.clone(),
        }
    }

    /// Switch between the bundled interpreter (`None`) and a user-selected
    /// python.exe. The switch applies to subsequent launches immediately.
    pub fn set_python(&self, custom: Option<&Path>) -> Result<()> {
        let requested = custom.map(Path::to_path_buf);
        let mut selection = self
            .selection
            .lock()
            .map_err(|_| anyhow::anyhow!("script runtime lock poisoned"))?;
        if selection.requested == requested {
            return Ok(());
        }
        let path = requested
            .clone()
            .unwrap_or_else(|| self.bundled_python.clone());
        let version = validated_python_version(&path)?;
        selection.active = path;
        selection.version = Some(version);
        selection.custom = requested.is_some();
        selection.requested = requested;
        Ok(())
    }

    pub fn ready(&self) -> bool {
        self.info().ready
    }

    /// List packages installed for the active interpreter.
    pub fn packages(&self) -> Result<PythonPackageList> {
        let (python, version, custom) = {
            let selection = self
                .selection
                .lock()
                .map_err(|_| anyhow::anyhow!("script runtime lock poisoned"))?;
            (
                selection.active.clone(),
                selection.version.clone(),
                selection.custom,
            )
        };
        if !python.is_file() {
            bail!("Python interpreter is missing: {}", python.display());
        }

        const LIST_PACKAGES: &str = "import importlib.metadata as m\nfor d in m.distributions():\n    name = d.metadata.get('Name')\n    if name:\n        print(f\"{name}\\t{d.version or ''}\")\n";
        let mut command = Command::new(&python);
        command
            .args(["-B", "-c", LIST_PACKAGES])
            .env("PYTHONIOENCODING", "utf-8")
            .env("PYTHONUTF8", "1")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        command.creation_flags(CREATE_NO_WINDOW);
        let output = command
            .output()
            .with_context(|| format!("listing packages from {}", python.display()))?;
        if !output.status.success() {
            let error = String::from_utf8_lossy(&output.stderr).trim().to_string();
            bail!("could not list packages: {error}");
        }

        let mut packages = Vec::new();
        for line in String::from_utf8_lossy(&output.stdout).lines() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            let (name, version) = line.split_once('\t').unwrap_or((line, ""));
            if name.trim().is_empty() {
                continue;
            }
            packages.push(PythonPackage {
                name: name.trim().to_string(),
                version: version.trim().to_string(),
            });
        }
        packages.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        packages.dedup_by(|a, b| a.name.eq_ignore_ascii_case(&b.name));

        Ok(PythonPackageList {
            interpreter: python.display().to_string(),
            version,
            custom,
            packages,
        })
    }

    pub fn scripts_dir(&self) -> &Path {
        &self.scripts_dir
    }

    /// Keep the editable .py files in the scripts folder in sync with the config.
    pub fn sync_scripts(&self, scripts: &[Script]) {
        for script in scripts {
            let path = self.script_path(&script.id, &script.name);
            write_if_changed(&path, &script.code);
            self.remove_stale_files(&path, &script.id);
        }
        write_if_changed(&self.scripts_dir.join("README.txt"), WORKSPACE_README);
    }

    /// Launch a saved script from a button. A script cannot run twice at once,
    /// so a wheel binding cannot flood the process table.
    pub fn launch(&self, script: &Script) -> Result<String> {
        if self.script_running(&script.id) {
            bail!("script '{}' is already running", script.name);
        }
        self.spawn(&script.id, &script.name, &script.code)
    }

    /// Launch arbitrary code, used by the editor's Run button for unsaved drafts.
    pub fn spawn(&self, script_id: &str, name: &str, code: &str) -> Result<String> {
        let python = {
            let selection = self
                .selection
                .lock()
                .map_err(|_| anyhow::anyhow!("script runtime lock poisoned"))?;
            selection.active.clone()
        };
        if !python.is_file() {
            bail!("Python interpreter is missing: {}", python.display());
        }
        fs::create_dir_all(&self.scripts_dir)?;
        fs::create_dir_all(&self.logs_dir)?;

        let script_path = self.script_path(script_id, name);
        write_if_changed(&script_path, code);
        self.remove_stale_files(&script_path, script_id);
        self.ensure_capacity()?;

        let started_at = now_ms();
        let sequence = {
            let mut next = self
                .next_id
                .lock()
                .map_err(|_| anyhow::anyhow!("script runtime lock poisoned"))?;
            let value = *next;
            *next += 1;
            value
        };
        let run_id = format!("{started_at}-{sequence}");
        let log_path = self.logs_dir.join(format!("{}-{run_id}.log", slug(name)));

        let mut log =
            File::create(&log_path).with_context(|| format!("creating {}", log_path.display()))?;
        let _ = writeln!(log, "UniHub script: {name}\nStarted: {}", timestamp_label());
        let stderr = log.try_clone()?;

        let mut command = Command::new(&python);
        command
            .arg("-u")
            .arg(&script_path)
            .current_dir(&self.scripts_dir)
            .env("UNIHUB_SCRIPT_ID", script_id)
            .env("UNIHUB_SCRIPT_NAME", name)
            .env("UNIHUB_SCRIPTS_DIR", &self.scripts_dir)
            .env("UNIHUB_LOG_PATH", &log_path)
            .env("PYTHONIOENCODING", "utf-8")
            .env("PYTHONUTF8", "1")
            .env("PYTHONDONTWRITEBYTECODE", "1")
            .stdin(Stdio::null())
            .stdout(Stdio::from(log))
            .stderr(Stdio::from(stderr));
        if let Some(helper_dir) = self.bundled_python.parent() {
            let mut paths = vec![helper_dir.to_path_buf()];
            if let Some(existing) = std::env::var_os("PYTHONPATH") {
                paths.extend(std::env::split_paths(&existing));
            }
            if let Ok(joined) = std::env::join_paths(paths) {
                command.env("PYTHONPATH", joined);
            }
        }
        #[cfg(windows)]
        command.creation_flags(CREATE_NO_WINDOW);

        let child = command
            .spawn()
            .with_context(|| format!("starting {}", python.display()))?;

        let mut runs = self
            .runs
            .lock()
            .map_err(|_| anyhow::anyhow!("script runtime lock poisoned"))?;
        runs.push(RunEntry {
            id: run_id.clone(),
            script_id: script_id.to_string(),
            name: name.to_string(),
            script_path,
            log_path,
            started_at,
            child: Some(child),
            exit_code: None,
            finished_at: None,
        });
        Ok(run_id)
    }

    pub fn status(&self, run_id: &str) -> Option<ScriptRunStatus> {
        let mut runs = self.runs.lock().ok()?;
        let entry = runs.iter_mut().find(|entry| entry.id == run_id)?;
        reap_entry(entry);
        Some(ScriptRunStatus {
            id: entry.id.clone(),
            name: entry.name.clone(),
            running: entry.exit_code.is_none(),
            exit_code: entry.exit_code,
            output: read_output(&entry.log_path),
            script_path: entry.script_path.display().to_string(),
            log_path: entry.log_path.display().to_string(),
            started_at: entry.started_at,
        })
    }

    pub fn stop(&self, run_id: &str) -> bool {
        let Ok(mut runs) = self.runs.lock() else {
            return false;
        };
        let Some(entry) = runs.iter_mut().find(|entry| entry.id == run_id) else {
            return false;
        };
        if entry.exit_code.is_some() {
            return false;
        }
        terminate(entry);
        true
    }

    pub fn stop_all(&self) {
        let Ok(mut runs) = self.runs.lock() else {
            return;
        };
        for entry in runs.iter_mut() {
            if entry.exit_code.is_none() {
                terminate(entry);
            }
        }
    }

    /// Stop active runs of a script and remove its mirror files from the folder.
    pub fn remove_script(&self, script_id: &str) {
        if let Ok(mut runs) = self.runs.lock() {
            for entry in runs
                .iter_mut()
                .filter(|entry| entry.script_id == script_id && entry.exit_code.is_none())
            {
                terminate(entry);
            }
        }
        let marker = format!("-{}.py", script_suffix(script_id));
        let Ok(entries) = fs::read_dir(&self.scripts_dir) else {
            return;
        };
        for entry in entries.flatten() {
            if entry.file_name().to_string_lossy().ends_with(&marker) {
                let _ = fs::remove_file(entry.path());
            }
        }
    }

    fn ensure_capacity(&self) -> Result<()> {
        let mut runs = self
            .runs
            .lock()
            .map_err(|_| anyhow::anyhow!("script runtime lock poisoned"))?;
        reap_finished(&mut runs);
        prune_finished(&mut runs);
        if runs
            .iter()
            .filter(|entry| entry.exit_code.is_none())
            .count()
            >= MAX_CONCURRENT_RUNS
        {
            bail!("too many scripts are already running");
        }
        Ok(())
    }

    fn script_running(&self, script_id: &str) -> bool {
        let Ok(mut runs) = self.runs.lock() else {
            return false;
        };
        reap_finished(&mut runs);
        runs.iter()
            .any(|entry| entry.script_id == script_id && entry.exit_code.is_none())
    }

    fn script_path(&self, id: &str, name: &str) -> PathBuf {
        self.scripts_dir
            .join(format!("{}-{}.py", slug(name), script_suffix(id)))
    }

    fn remove_stale_files(&self, expected: &Path, id: &str) {
        let marker = format!("-{}.py", script_suffix(id));
        let Ok(entries) = fs::read_dir(&self.scripts_dir) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path == expected {
                continue;
            }
            if entry.file_name().to_string_lossy().ends_with(&marker) {
                let _ = fs::remove_file(path);
            }
        }
    }

    /// A background waiter closes each exited process handle promptly, even for
    /// button launches that nobody polls from the UI.
    fn start_reaper(&self) {
        let runs: Weak<Mutex<Vec<RunEntry>>> = Arc::downgrade(&self.runs);
        let _ = thread::Builder::new()
            .name("unihub-script-reaper".into())
            .spawn(move || {
                loop {
                    thread::sleep(REAP_INTERVAL);
                    let Some(runs) = runs.upgrade() else {
                        break;
                    };
                    if let Ok(mut entries) = runs.lock() {
                        reap_finished(&mut entries);
                        prune_finished(&mut entries);
                    }
                }
            });
    }
}

fn terminate(entry: &mut RunEntry) {
    if let Some(mut child) = entry.child.take() {
        let _ = child.kill();
        let code = child.wait().ok().and_then(|status| status.code());
        entry.exit_code = Some(code.unwrap_or(-1));
    } else {
        entry.exit_code = Some(-1);
    }
    entry.finished_at = Some(now_ms());
}

fn reap_entry(entry: &mut RunEntry) {
    if entry.exit_code.is_some() {
        return;
    }
    let Some(child) = entry.child.as_mut() else {
        entry.exit_code = Some(-1);
        entry.finished_at = Some(now_ms());
        return;
    };
    match child.try_wait() {
        Ok(Some(status)) => {
            entry.exit_code = Some(status.code().unwrap_or(-1));
            entry.finished_at = Some(now_ms());
            // Drop the process handle as soon as it has been reaped.
            entry.child = None;
        }
        Ok(None) => {}
        Err(_) => {
            entry.exit_code = Some(-1);
            entry.finished_at = Some(now_ms());
            entry.child = None;
        }
    }
}

fn reap_finished(runs: &mut [RunEntry]) {
    for entry in runs {
        reap_entry(entry);
    }
}

fn prune_finished(runs: &mut Vec<RunEntry>) {
    let now = now_ms();
    runs.retain(|entry| {
        entry.exit_code.is_none()
            || entry
                .finished_at
                .is_some_and(|finished| now.saturating_sub(finished) < FINISHED_RETENTION_MS)
    });
    while runs.len() > MAX_TRACKED_RUNS {
        let Some(index) = runs.iter().position(|entry| entry.exit_code.is_some()) else {
            break;
        };
        runs.remove(index);
    }
}

fn python_version(python: &Path) -> Option<String> {
    if !python.is_file() {
        return None;
    }
    version_output(python).ok()
}

fn validated_python_version(python: &Path) -> Result<String> {
    if !python.is_file() {
        bail!("{} does not exist", python.display());
    }
    let version = version_output(python)?;
    if !version.to_ascii_lowercase().contains("python") {
        bail!("{} is not a Python interpreter", python.display());
    }
    Ok(version)
}

fn version_output(python: &Path) -> Result<String> {
    let mut command = Command::new(python);
    command
        .arg("--version")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    command.creation_flags(CREATE_NO_WINDOW);
    let output = command
        .output()
        .with_context(|| format!("querying {}", python.display()))?;
    if !output.status.success() {
        bail!("{} exited with {}", python.display(), output.status);
    }
    let text = if output.stdout.is_empty() {
        String::from_utf8_lossy(&output.stderr).trim().to_string()
    } else {
        String::from_utf8_lossy(&output.stdout).trim().to_string()
    };
    if text.is_empty() {
        bail!("{} did not report a version", python.display());
    }
    Ok(text)
}

fn write_if_changed(path: &Path, code: &str) {
    if fs::read_to_string(path).ok().as_deref() == Some(code) {
        return;
    }
    let _ = fs::write(path, code);
}

fn read_output(path: &Path) -> String {
    let Ok(bytes) = fs::read(path) else {
        return String::new();
    };
    if bytes.len() <= MAX_OUTPUT_BYTES {
        return String::from_utf8_lossy(&bytes).into_owned();
    }
    let start = bytes.len() - MAX_OUTPUT_BYTES;
    format!(
        "… (earlier output omitted)\n{}",
        String::from_utf8_lossy(&bytes[start..])
    )
}

fn slug(name: &str) -> String {
    let mut slug = String::new();
    for ch in name.chars().take(48) {
        if ch.is_ascii_alphanumeric() {
            slug.push(ch.to_ascii_lowercase());
        } else if (ch.is_whitespace() || ch == '-' || ch == '_') && !slug.ends_with('-') {
            slug.push('-');
        }
    }
    let slug = slug.trim_matches('-');
    if slug.is_empty() {
        "script".to_string()
    } else {
        slug.to_string()
    }
}

fn script_suffix(id: &str) -> String {
    let suffix = id
        .chars()
        .filter(|ch| ch.is_ascii_alphanumeric())
        .take(8)
        .collect::<String>();
    if suffix.is_empty() {
        "script".to_string()
    } else {
        suffix
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn timestamp_label() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    seconds.to_string()
}

const WORKSPACE_README: &str = r#"UniHub Python scripts
=====================

Every saved script is mirrored to this folder before it runs. The Scripts page
is the source of truth: edits made to these .py files are overwritten the next
time UniHub saves or launches that script.

The bundled runtime includes:
  pyautogui, PIL (Pillow), pyperclip, pyscreeze, pygetwindow

A custom python.exe can be selected from the Scripts page. It must be a working
Python interpreter; install any packages it needs (including pyautogui) into
that interpreter. The unihub helper module is still importable because its
folder is added to PYTHONPATH.

Start a script with:

    import pyautogui
    import unihub

    unihub.sleep(0.5)
    pyautogui.write("Hello from UniHub", interval=0.04)

The "unihub" helper module adds friendly aliases (click, move_to, write,
hotkey, screenshot, message, active_window_title) on top of PyAutoGUI.

PyAutoGUI's FAILSAFE is enabled: move the pointer to the top-left corner to
abort a runaway script. Ctrl+Alt+Shift+Q suspends UniHub's remapping.

Scripts run as separate processes, outside the UniHub UI thread. They can use
the full Python standard library as well as the packages above.
"#;

#[cfg(test)]
mod tests {
    use super::*;

    fn test_dir(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!(
            "unihub-script-test-{label}-{}-{}",
            std::process::id(),
            now_ms()
        ))
    }

    fn bundled_python() -> Option<PathBuf> {
        let python = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../..")
            .join("src-tauri")
            .join("resources")
            .join("python")
            .join("python.exe");
        python.is_file().then_some(python)
    }

    #[test]
    fn slug_is_filesystem_safe() {
        assert_eq!(slug("My Script!"), "my-script");
        assert_eq!(slug("  "), "script");
        assert_eq!(slug("C:\\temp\\x"), "ctempx");
    }

    #[test]
    fn runtime_reports_missing_python() {
        let dir = test_dir("missing");
        let runtime = ScriptRuntime::new(
            dir.join("missing-python.exe"),
            dir.join("scripts"),
            dir.join("logs"),
        )
        .unwrap();
        let info = runtime.info();
        assert!(!info.ready);
        assert!(!info.custom);
        assert!(runtime.spawn("id", "Test", "print(1)").is_err());
        assert!(runtime.set_python(Some(&dir.join("nope.exe"))).is_err());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn bundled_python_runs_automation_imports_and_captures_output() {
        let Some(python) = bundled_python() else {
            eprintln!("skipping: bundled Python is not staged");
            return;
        };
        let dir = test_dir("harness");
        let runtime = ScriptRuntime::new(python, dir.join("scripts"), dir.join("logs")).unwrap();
        let run_id = runtime
            .spawn(
                "harness",
                "Harness",
                "import pyautogui, PIL, unihub\nprint('ok', pyautogui.__version__, PIL.__version__)\n",
            )
            .unwrap();
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(30);
        let status = loop {
            let status = runtime.status(&run_id).expect("run status");
            if !status.running {
                break status;
            }
            assert!(
                std::time::Instant::now() < deadline,
                "script did not finish: {}",
                status.output
            );
            std::thread::sleep(std::time::Duration::from_millis(100));
        };
        assert_eq!(status.exit_code, Some(0), "{}", status.output);
        assert!(status.output.contains("ok 0.9.54"), "{}", status.output);
        assert!(status.script_path.ends_with(".py"));
        assert!(Path::new(&status.log_path).is_file());
        assert!(
            runtime
                .runs
                .lock()
                .unwrap()
                .iter()
                .all(|entry| entry.child.is_none())
        );
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn lists_packages_in_the_bundled_runtime() {
        let Some(python) = bundled_python() else {
            eprintln!("skipping: bundled Python is not staged");
            return;
        };
        let dir = test_dir("packages");
        let runtime = ScriptRuntime::new(python, dir.join("scripts"), dir.join("logs")).unwrap();
        let list = runtime.packages().unwrap();
        assert!(!list.custom);
        assert!(
            list.version
                .as_deref()
                .is_some_and(|version| version.starts_with("Python"))
        );
        let names: Vec<String> = list
            .packages
            .iter()
            .map(|package| package.name.to_lowercase())
            .collect();
        for expected in ["pyautogui", "pillow", "pyperclip"] {
            assert!(
                names.iter().any(|name| name == expected),
                "missing {expected} in {names:?}"
            );
        }
        assert!(
            !names.iter().any(|name| name == "pip"),
            "pip should not ship with the runtime"
        );
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn refuses_duplicate_button_launches_and_stops_on_demand() {
        let Some(python) = bundled_python() else {
            eprintln!("skipping: bundled Python is not staged");
            return;
        };
        let dir = test_dir("guard");
        let runtime = ScriptRuntime::new(python, dir.join("scripts"), dir.join("logs")).unwrap();
        let script = Script {
            id: "guard".into(),
            name: "Guard".into(),
            code: "import time\ntime.sleep(20)\n".into(),
        };
        let run_id = runtime
            .spawn(&script.id, &script.name, &script.code)
            .unwrap();
        std::thread::sleep(std::time::Duration::from_millis(150));
        assert!(
            runtime.launch(&script).is_err(),
            "a second instance of the same script must not start"
        );
        runtime.stop_all();
        let status = runtime.status(&run_id).expect("run status");
        assert!(!status.running);
        assert!(
            runtime
                .runs
                .lock()
                .unwrap()
                .iter()
                .all(|entry| entry.child.is_none())
        );
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn finished_scripts_release_process_handles_without_ui_polling() {
        let Some(python) = bundled_python() else {
            eprintln!("skipping: bundled Python is not staged");
            return;
        };
        let dir = test_dir("reaper");
        let runtime = ScriptRuntime::new(python, dir.join("scripts"), dir.join("logs")).unwrap();
        runtime
            .spawn("reaper", "Reaper", "print('done')\n")
            .unwrap();
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(10);
        loop {
            let released = runtime
                .runs
                .lock()
                .unwrap()
                .iter()
                .all(|entry| entry.exit_code.is_some() && entry.child.is_none());
            if released {
                break;
            }
            assert!(
                std::time::Instant::now() < deadline,
                "the reaper did not release the process handle"
            );
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn removing_a_script_stops_it_and_deletes_its_mirror() {
        let Some(python) = bundled_python() else {
            eprintln!("skipping: bundled Python is not staged");
            return;
        };
        let dir = test_dir("remove");
        let scripts_dir = dir.join("scripts");
        let runtime = ScriptRuntime::new(python, scripts_dir.clone(), dir.join("logs")).unwrap();
        let script = Script {
            id: "remove-me".into(),
            name: "Remove Me".into(),
            code: "import time\ntime.sleep(20)\n".into(),
        };
        let run_id = runtime
            .spawn(&script.id, &script.name, &script.code)
            .unwrap();
        std::thread::sleep(std::time::Duration::from_millis(150));
        assert!(runtime.status(&run_id).unwrap().running);
        runtime.remove_script(&script.id);
        assert!(!runtime.status(&run_id).unwrap().running);
        let remains = fs::read_dir(&scripts_dir).unwrap().flatten().any(|entry| {
            entry
                .file_name()
                .to_string_lossy()
                .ends_with("-removeme.py")
        });
        assert!(!remains, "the mirrored .py file should be deleted");
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn custom_interpreter_can_be_selected_and_reset() {
        let Some(python) = bundled_python() else {
            eprintln!("skipping: bundled Python is not staged");
            return;
        };
        let dir = test_dir("custom");
        let runtime =
            ScriptRuntime::new(python.clone(), dir.join("scripts"), dir.join("logs")).unwrap();
        assert!(!runtime.info().custom);
        runtime.set_python(Some(&python)).unwrap();
        let custom = runtime.info();
        assert!(custom.custom);
        assert_eq!(custom.python_path, python.display().to_string());
        assert!(
            custom
                .version
                .as_deref()
                .is_some_and(|version| version.starts_with("Python"))
        );
        runtime.set_python(None).unwrap();
        assert!(!runtime.info().custom);
        assert!(
            runtime
                .launch(&Script {
                    id: "custom".into(),
                    name: "Custom".into(),
                    code: "print('ok')\n".into(),
                })
                .is_ok()
        );
        runtime.stop_all();
        let _ = fs::remove_dir_all(dir);
    }
}
