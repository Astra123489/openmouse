use std::ffi::c_void;
use std::os::windows::ffi::OsStrExt;
use std::path::PathBuf;

use windows::Win32::Graphics::Gdi::{
    BI_RGB, BITMAP, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, CreateDIBSection,
    DIB_RGB_COLORS, DeleteDC, DeleteObject, GetDC, GetObjectW, ReleaseDC, SelectObject,
};
use windows::Win32::Storage::FileSystem::FILE_ATTRIBUTE_NORMAL;
use windows::Win32::UI::Shell::{SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON, SHGetFileInfoW};
use windows::Win32::UI::WindowsAndMessaging::{
    DI_NORMAL, DestroyIcon, DrawIconEx, GetIconInfo, HICON, ICONINFO,
};
use windows::core::PCWSTR;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppIcon {
    pub width: u32,
    pub height: u32,
    /// Top-down RGBA pixels.
    pub rgba: Vec<u8>,
}

/// Extracts the shell icon for an executable. `process` may be a full path or
/// an executable name that belongs to a currently running window.
pub fn application_icon(process: &str) -> Option<AppIcon> {
    let path = resolve_executable(process)?;
    unsafe { icon_from_path(&path) }
}

fn resolve_executable(process: &str) -> Option<PathBuf> {
    let trimmed = process.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }
    let direct = PathBuf::from(trimmed);
    if direct.is_file() {
        return Some(direct);
    }

    let file = trimmed.rsplit(['\\', '/']).next().unwrap_or(trimmed);
    let mut names = vec![file.to_string()];
    if !file.to_ascii_lowercase().ends_with(".exe") {
        names.push(format!("{file}.exe"));
    }
    crate::foreground::running().into_iter().find_map(|app| {
        let matches_name = names
            .iter()
            .any(|name| app.process_name.eq_ignore_ascii_case(name));
        if !matches_name && !app.process_path.eq_ignore_ascii_case(trimmed) {
            return None;
        }
        let path = PathBuf::from(app.process_path);
        path.is_file().then_some(path)
    })
}

unsafe fn icon_from_path(path: &PathBuf) -> Option<AppIcon> {
    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut info = SHFILEINFOW::default();
    let result = unsafe {
        SHGetFileInfoW(
            PCWSTR(wide.as_ptr()),
            FILE_ATTRIBUTE_NORMAL,
            Some(&mut info),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_ICON | SHGFI_LARGEICON,
        )
    };
    if result == 0 || info.hIcon.is_invalid() {
        return None;
    }
    let icon = unsafe { render_icon(info.hIcon) };
    let _ = unsafe { DestroyIcon(info.hIcon) };
    icon
}

unsafe fn render_icon(hicon: HICON) -> Option<AppIcon> {
    let mut info = ICONINFO::default();
    if unsafe { GetIconInfo(hicon, &mut info) }.is_err() || info.hbmColor.is_invalid() {
        cleanup_icon_info(&info);
        return None;
    }

    let mut bitmap = BITMAP::default();
    let read = unsafe {
        GetObjectW(
            info.hbmColor.into(),
            std::mem::size_of::<BITMAP>() as i32,
            Some(&mut bitmap as *mut BITMAP as *mut c_void),
        )
    };
    if read == 0 || bitmap.bmWidth <= 0 || bitmap.bmHeight <= 0 {
        cleanup_icon_info(&info);
        return None;
    }
    let width = (bitmap.bmWidth as u32).min(256);
    let height = (bitmap.bmHeight as u32).min(256);

    let screen = unsafe { GetDC(None) };
    let dc = unsafe { CreateCompatibleDC(Some(screen)) };
    let mut header = BITMAPINFO::default();
    header.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    header.bmiHeader.biWidth = width as i32;
    header.bmiHeader.biHeight = -(height as i32);
    header.bmiHeader.biPlanes = 1;
    header.bmiHeader.biBitCount = 32;
    header.bmiHeader.biCompression = BI_RGB.0;

    let mut bits: *mut c_void = std::ptr::null_mut();
    let dib =
        match unsafe { CreateDIBSection(Some(dc), &header, DIB_RGB_COLORS, &mut bits, None, 0) } {
            Ok(bitmap) => bitmap,
            Err(_) => {
                unsafe {
                    let _ = DeleteDC(dc);
                    ReleaseDC(None, screen);
                }
                cleanup_icon_info(&info);
                return None;
            }
        };
    if bits.is_null() {
        unsafe {
            let _ = DeleteObject(dib.into());
            let _ = DeleteDC(dc);
            ReleaseDC(None, screen);
        }
        cleanup_icon_info(&info);
        return None;
    }

    let old = unsafe { SelectObject(dc, dib.into()) };
    let len = (width * height * 4) as usize;
    unsafe { std::slice::from_raw_parts_mut(bits as *mut u8, len).fill(0) };
    let _ = unsafe {
        DrawIconEx(
            dc,
            0,
            0,
            hicon,
            width as i32,
            height as i32,
            0,
            None,
            DI_NORMAL,
        )
    };

    let mut rgba = vec![0u8; len];
    let bgra = unsafe { std::slice::from_raw_parts(bits as *const u8, len) };
    for (destination, source) in rgba.chunks_exact_mut(4).zip(bgra.chunks_exact(4)) {
        destination[0] = source[2];
        destination[1] = source[1];
        destination[2] = source[0];
        destination[3] = source[3];
    }
    if rgba.chunks_exact(4).all(|pixel| pixel[3] == 0) {
        for pixel in rgba.chunks_exact_mut(4) {
            pixel[3] = 255;
        }
    }

    unsafe {
        SelectObject(dc, old);
        let _ = DeleteObject(dib.into());
        let _ = DeleteDC(dc);
        ReleaseDC(None, screen);
    }
    cleanup_icon_info(&info);

    Some(AppIcon {
        width,
        height,
        rgba,
    })
}

fn cleanup_icon_info(info: &ICONINFO) {
    unsafe {
        if !info.hbmColor.is_invalid() {
            let _ = DeleteObject(info.hbmColor.into());
        }
        if !info.hbmMask.is_invalid() {
            let _ = DeleteObject(info.hbmMask.into());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_a_shell_icon_for_an_existing_executable() {
        let icon = application_icon(r"C:\Windows\explorer.exe").expect("explorer icon");
        assert!(icon.width >= 16, "unexpected icon width {}", icon.width);
        assert!(icon.height >= 16, "unexpected icon height {}", icon.height);
        assert_eq!(icon.rgba.len(), (icon.width * icon.height * 4) as usize);
        assert!(
            icon.rgba.chunks_exact(4).any(|pixel| pixel[3] > 0),
            "icon has no visible pixels"
        );
    }

    #[test]
    fn missing_executable_has_no_icon() {
        assert!(application_icon(r"C:\definitely-not-here\nothing.exe").is_none());
    }
}
