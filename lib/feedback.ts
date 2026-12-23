import { Platform } from "react-native";

let sharedCtx: any = null;

/**
 * Plays a tiny, satisfying mechanical UI click (~28ms) using the Web Audio API.
 * Zero external audio assets needed; gracefully no-ops if unavailable or blocked.
 */
export function playClickSound(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    const AudioCtx =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }

    const now = sharedCtx.currentTime;
    const osc = sharedCtx.createOscillator();
    const gain = sharedCtx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.028);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    osc.connect(gain);
    gain.connect(sharedCtx.destination);
    osc.start(now);
    osc.stop(now + 0.034);
  } catch {
    // Ignore audio errors on restricted browsers/devices
  }
}
