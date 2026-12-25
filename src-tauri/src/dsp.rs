use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RustDspConfig {
    pub bass_gain_db: f32,
    pub mid_gain_db: f32,
    pub high_gain_db: f32,
    pub eq_bands_db: [f32; 10],
    pub filter_frequency_hz: f32,
    pub decay_sec: f32,
    pub pan: f32,
    pub pitch: f32,
    pub reverse: bool,
    pub echo_mix: f32,
    pub reverb_mix: f32,
    pub chorus_mix: f32,
    pub dolby_atmos: bool,
}

impl Default for RustDspConfig {
    fn default() -> Self {
        Self {
            bass_gain_db: 0.0,
            mid_gain_db: 0.0,
            high_gain_db: 0.0,
            eq_bands_db: [0.0; 10],
            filter_frequency_hz: 18500.0,
            decay_sec: 0.42,
            pan: 0.0,
            pitch: 1.0,
            reverse: false,
            echo_mix: 0.18,
            reverb_mix: 0.22,
            chorus_mix: 0.12,
            dolby_atmos: false,
        }
    }
}

impl RustDspConfig {
    pub fn clamp_safe(&mut self) {
        self.bass_gain_db = self.bass_gain_db.clamp(-12.0, 12.0);
        self.mid_gain_db = self.mid_gain_db.clamp(-12.0, 12.0);
        self.high_gain_db = self.high_gain_db.clamp(-12.0, 12.0);
        for band in &mut self.eq_bands_db {
            *band = band.clamp(-12.0, 12.0);
        }
        self.filter_frequency_hz = self.filter_frequency_hz.clamp(120.0, 20000.0);
        self.decay_sec = self.decay_sec.clamp(0.05, 1.0);
        self.pan = self.pan.clamp(-1.0, 1.0);
        self.pitch = self.pitch.clamp(0.5, 1.5);
        self.echo_mix = self.echo_mix.clamp(0.0, 1.0);
        self.reverb_mix = self.reverb_mix.clamp(0.0, 1.0);
        self.chorus_mix = self.chorus_mix.clamp(0.0, 1.0);
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalAudioEntry {
    pub path: String,
    pub file_name: String,
    pub extension: String,
}

const AUDIO_EXTS: &[&str] = &["flac", "wav", "mp3", "ogg", "opus", "m4a", "alac", "aac"];

pub fn scan_audio_directory(dir_path: &str) -> Vec<LocalAudioEntry> {
    let mut results = Vec::new();
    let root = Path::new(dir_path);
    if let Ok(entries) = std::fs::read_dir(root) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                    let lower = ext.to_ascii_lowercase();
                    if AUDIO_EXTS.contains(&lower.as_str()) {
                        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                            results.push(LocalAudioEntry {
                                path: path.to_string_lossy().to_string(),
                                file_name: name.to_string(),
                                extension: lower,
                            });
                        }
                    }
                }
            }
        }
    }
    results
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dsp_clamps_out_of_bounds_values() {
        let mut cfg = RustDspConfig::default();
        cfg.bass_gain_db = 42.0;
        cfg.pan = -4.0;
        cfg.pitch = 8.0;
        cfg.clamp_safe();
        assert_eq!(cfg.bass_gain_db, 12.0);
        assert_eq!(cfg.pan, -1.0);
        assert_eq!(cfg.pitch, 1.5);
    }
}
