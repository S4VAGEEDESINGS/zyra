use base64::{engine::general_purpose::STANDARD, Engine as _};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{ShortcutState};
use tauri_plugin_sql::{Migration, MigrationKind};

fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "create_items_outbox_meta",
        sql: "CREATE TABLE IF NOT EXISTS items (
                collection TEXT NOT NULL,
                id TEXT NOT NULL,
                data TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER,
                PRIMARY KEY (collection, id)
              );
              CREATE INDEX IF NOT EXISTS idx_items_updated ON items (updated_at);
              CREATE TABLE IF NOT EXISTS outbox (
                collection TEXT NOT NULL,
                item_id TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (collection, item_id)
              );
              CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
              );",
        kind: MigrationKind::Up,
    }]
}

#[tauri::command]
fn save_to_downloads(
    app: tauri::AppHandle,
    filename: String,
    data_base64: String,
) -> Result<String, String> {
    let bytes = STANDARD
        .decode(data_base64.as_bytes())
        .map_err(|e| e.to_string())?;
    let dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().document_dir())
        .or_else(|_| app.path().home_dir())
        .map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let cleaned: String = filename
        .chars()
        .map(|c| {
            if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || (c as u32) < 32 {
                '_'
            } else {
                c
            }
        })
        .collect();
    let safe = cleaned.trim().trim_end_matches(['.', ' ']).to_string();
    let safe = if safe.is_empty() {
        "archivo".to_string()
    } else {
        safe
    };
    let mut target = dir.join(&safe);
    if target.exists() {
        let path = std::path::Path::new(&safe);
        let stem = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("archivo");
        let ext = path.extension().and_then(|s| s.to_str());
        for i in 1..10000 {
            let name = match ext {
                Some(e) => format!("{stem} ({i}).{e}"),
                None => format!("{stem} ({i})"),
            };
            let candidate = dir.join(name);
            if !candidate.exists() {
                target = candidate;
                break;
            }
        }
    }
    std::fs::write(&target, bytes).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[cfg(windows)]
fn dpapi_crypt(data: &[u8], protect: bool) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN,
    };
    let input = CRYPT_INTEGER_BLOB {
        cbData: data.len() as u32,
        pbData: data.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: std::ptr::null_mut(),
    };
    let ok = unsafe {
        if protect {
            CryptProtectData(
                &input,
                std::ptr::null(),
                std::ptr::null(),
                std::ptr::null(),
                std::ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &input,
                std::ptr::null_mut(),
                std::ptr::null(),
                std::ptr::null(),
                std::ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        }
    };
    if ok == 0 {
        return Err(std::io::Error::last_os_error().to_string());
    }
    let result = unsafe {
        std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec()
    };
    unsafe {
        LocalFree(output.pbData as *mut core::ffi::c_void);
    }
    Ok(result)
}

#[tauri::command]
fn protect_secret(data: String) -> Result<String, String> {
    let raw = STANDARD
        .decode(data.as_bytes())
        .map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        let protected = dpapi_crypt(&raw, true)?;
        Ok(STANDARD.encode(protected))
    }
    #[cfg(not(windows))]
    {
        let _ = raw;
        Err("DPAPI is only available on Windows".to_string())
    }
}

#[tauri::command]
fn unprotect_secret(data: String) -> Result<String, String> {
    let raw = STANDARD
        .decode(data.as_bytes())
        .map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        let plain = dpapi_crypt(&raw, false)?;
        Ok(STANDARD.encode(plain))
    }
    #[cfg(not(windows))]
    {
        let _ = raw;
        Err("DPAPI is only available on Windows".to_string())
    }
}

#[tauri::command]
fn read_legacy_data() -> Result<String, String> {
    let appdata = std::env::var("APPDATA").map_err(|e| e.to_string())?;
    let dir = std::path::Path::new(&appdata).join("zyra").join("data");
    if !dir.exists() {
        return Ok("{}".to_string());
    }
    let mut map = serde_json::Map::new();
    let entries = std::fs::read_dir(&dir).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                if let Ok(content) = std::fs::read_to_string(&path) {
                    map.insert(name.to_string(), serde_json::Value::String(content));
                }
            }
        }
    }
    serde_json::to_string(&map).map_err(|e| e.to_string())
}

fn show_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_shortcut("ctrl+shift+space")
                .expect("failed to register quick capture shortcut")
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        show_main(app);
                        let _ = app.emit("zyra://quick-capture", ());
                    }
                })
                .build(),
        )
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:zyra.db", migrations())
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            #[cfg(desktop)]
            {
                show_main(app.handle());

                let updater = tauri_plugin_updater::Builder::new().build();
                app.handle().plugin(updater)?;

                let show_item = MenuItem::with_id(app, "show", "Mostrar ZYRA", true, None::<&str>)?;
                let quit_item = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&show_item, &quit_item])?;
                TrayIconBuilder::new()
                    .icon(app.default_window_icon().unwrap().clone())
                    .tooltip("ZYRA")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "show" => show_main(app),
                        "quit" => app.exit(0),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            show_main(tray.app_handle());
                        }
                    })
                    .build(app)?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_legacy_data,
            save_to_downloads,
            protect_secret,
            unprotect_secret
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
