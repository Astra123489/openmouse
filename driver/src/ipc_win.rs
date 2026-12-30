//! Windows named-pipe server for the driver <-> config UI protocol.
//!
//! The driver is the server and stays alive with zero UI clients connected.
//! Config windows connect only while open and are destroyed on close.

use std::fs::File;
use std::io::{BufRead, BufReader, BufWriter, Write};
use std::os::windows::io::{FromRawHandle, OwnedHandle};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use windows::Win32::Foundation::{GENERIC_READ, GENERIC_WRITE, HANDLE};
use windows::Win32::Storage::FileSystem::PIPE_ACCESS_DUPLEX;
use windows::Win32::System::Pipes::{
    ConnectNamedPipe, CreateNamedPipeW, PIPE_REJECT_REMOTE_CLIENTS, PIPE_TYPE_BYTE, PIPE_WAIT,
};

use crate::ipc::{ClientMessage, PIPE_NAME, PROTOCOL_VERSION, ServerMessage, decode_client, encode};

type ClientWriter = Arc<Mutex<BufWriter<File>>>;

struct Client {
    writer: ClientWriter,
    /// Only clients that sent `Hello` receive broadcast messages. Short-lived
    /// request/response connections (one pipe per UI request) must never see a
    /// broadcast line ahead of their own reply.
    subscribed: Arc<AtomicBool>,
}

pub struct IpcServer {
    clients: Arc<Mutex<Vec<Client>>>,
    stop: Arc<AtomicBool>,
    handler: Arc<dyn Fn(ClientMessage) -> ServerMessage + Send + Sync>,
}

impl IpcServer {
    pub fn start(handler: Arc<dyn Fn(ClientMessage) -> ServerMessage + Send + Sync>) -> Arc<Self> {
        let server = Arc::new(Self {
            clients: Arc::new(Mutex::new(Vec::new())),
            stop: Arc::new(AtomicBool::new(false)),
            handler,
        });
        let weak = Arc::downgrade(&server);
        let _ = std::thread::Builder::new()
            .name("hy4-ipc".into())
            .spawn(move || {
                while let Some(server) = weak.upgrade() {
                    if server.stop.load(Ordering::Relaxed) {
                        break;
                    }
                    let handle = unsafe {
                        CreateNamedPipeW(
                            &windows::core::HSTRING::from(PIPE_NAME),
                            PIPE_ACCESS_DUPLEX,
                            PIPE_TYPE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS,
                            4,
                            64 * 1024,
                            64 * 1024,
                            0,
                            None,
                        )
                    };
                    if handle.is_invalid() {
                        std::thread::sleep(std::time::Duration::from_millis(250));
                        continue;
                    }
                    let connected = unsafe { ConnectNamedPipe(handle, None) }.is_ok();
                    if !connected || server.stop.load(Ordering::Relaxed) {
                        unsafe {
                            let _ = windows::Win32::Foundation::CloseHandle(handle);
                        }
                        continue;
                    }
                    // OwnedHandle closes the pipe when the client thread exits.
                    let owned = unsafe { OwnedHandle::from_raw_handle(handle.0 as *mut std::ffi::c_void) };
                    let file = File::from(owned);
                    let writer = Arc::new(Mutex::new(BufWriter::new(file)));
                    let subscribed = Arc::new(AtomicBool::new(false));
                    if let Ok(mut clients) = server.clients.lock() {
                        clients.push(Client {
                            writer: writer.clone(),
                            subscribed: subscribed.clone(),
                        });
                    }
                    let client_handler = server.handler.clone();
                    let client_clients = server.clients.clone();
                    let _ = std::thread::Builder::new()
                        .name("hy4-ipc-client".into())
                        .spawn(move || {
                            let reader_file = writer
                                .lock()
                                .ok()
                                .and_then(|w| w.get_ref().try_clone().ok());
                            let Some(reader_file) = reader_file else { return };
                            let reader = BufReader::new(reader_file);
                            for line in reader.lines() {
                                let Ok(line) = line else { break };
                                let response = match decode_client(&line) {
                                    Ok(ClientMessage::Hello { protocol_version }) => {
                                        if protocol_version == PROTOCOL_VERSION {
                                            subscribed.store(true, Ordering::Relaxed);
                                            client_handler(ClientMessage::Hello { protocol_version })
                                        } else {
                                            ServerMessage::Error {
                                                code: "protocol_mismatch".into(),
                                                message: format!(
                                                    "expected v{PROTOCOL_VERSION}, got v{protocol_version}"
                                                ),
                                            }
                                        }
                                    }
                                    Ok(msg) => client_handler(msg),
                                    Err(error) => ServerMessage::Error {
                                        code: "bad_json".into(),
                                        message: error.to_string(),
                                    },
                                };
                                if let Ok(mut out) = writer.lock() {
                                    let _ = out.write_all(encode(&response).unwrap_or_default().as_bytes());
                                    let _ = out.flush();
                                }
                            }
                            if let Ok(mut clients) = client_clients.lock() {
                                clients.retain(|c| !Arc::ptr_eq(&c.writer, &writer));
                            }
                        });
                }
            });
        server
    }

    pub fn broadcast(&self, message: &ServerMessage) {
        let Ok(mut clients) = self.clients.lock() else { return };
        let line = encode(message).unwrap_or_default();
        clients.retain(|client| {
            if !client.subscribed.load(Ordering::Relaxed) {
                return true;
            }
            if let Ok(mut out) = client.writer.lock() {
                out.write_all(line.as_bytes()).is_ok() && out.flush().is_ok()
            } else {
                false
            }
        });
    }

    pub fn client_count(&self) -> usize {
        self.clients.lock().map(|c| c.len()).unwrap_or(0)
    }

    pub fn stop(&self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

/// Suppress unused-import warning when GENERIC_READ/GENERIC_WRITE are unused.
const _: (u32, u32) = (GENERIC_READ.0, GENERIC_WRITE.0);

/// Suppress unused HANDLE import.
fn _handle_type(_: HANDLE) {}
