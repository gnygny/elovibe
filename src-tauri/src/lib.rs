mod dsp;

use dsp::{scan_audio_directory, LocalAudioEntry, RustDspConfig};
use serde::Serialize;
use std::sync::Mutex;
use tauri::State;

struct AppAudioState {
    dsp: Mutex<RustDspConfig>,
}

#[derive(Serialize)]
struct PlatformInfo {
    os: &'static str,
    arch: &'static str,
    offline_first: bool,
}

#[tauri::command]
fn get_platform_info() -> PlatformInfo {
    PlatformInfo {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        offline_first: true,
    }
}

#[tauri::command]
fn get_dsp_state(state: State<'_, AppAudioState>) -> RustDspConfig {
    state.dsp.lock().map(|g| g.clone()).unwrap_or_default()
}

#[tauri::command]
fn update_dsp_state(mut config: RustDspConfig, state: State<'_, AppAudioState>) -> RustDspConfig {
    config.clamp_safe();
    if let Ok(mut guard) = state.dsp.lock() {
        *guard = config.clone();
    }
    config
}

#[tauri::command]
fn scan_local_folder(path: String) -> Vec<LocalAudioEntry> {
    scan_audio_directory(&path)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppAudioState {
            dsp: Mutex::new(RustDspConfig::default()),
        })
        .invoke_handler(tauri::generate_handler![
            get_platform_info,
            get_dsp_state,
            update_dsp_state,
            scan_local_folder
        ])
        .run(tauri::generate_context!())
        .expect("error while running Elovibe Tauri application");
}
