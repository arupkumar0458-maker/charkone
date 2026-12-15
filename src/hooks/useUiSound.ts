import { useCallback } from "react";
import { usePersisted } from "@/services/supabase/sync";

export type UiSoundKind = "add" | "click" | "remove" | "error";

/**
 * Optional customer UI sounds: short generated tones (no audio assets),
 * off by default, remembered in the same persisted-preference mechanism as
 * the rest of the app. Playback only ever happens from user gestures
 * (button clicks), so browser autoplay rules are respected, and every
 * flow works identically with sound disabled.
 */
export function useUiSound() {
  const [enabled, setEnabled] = usePersisted("rc2.uiSound", false);

  const play = useCallback(
    (kind: UiSoundKind) => {
      // Read the persisted preference at call time so every mounted card
      // hears a toggle made elsewhere on the same page immediately.
      let on = enabled;
      try {
        const raw = window.localStorage.getItem("rc2.uiSound");
        if (raw !== null) on = JSON.parse(raw) === true;
      } catch {
        // fall back to hook state
      }
      if (!on) return;
      try {
        const Ctx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const now = ctx.currentTime;
        const tone = (
          freqFrom: number,
          freqTo: number,
          start: number,
          dur: number,
          type: OscillatorType,
          gainVal: number,
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freqFrom, now + start);
          osc.frequency.exponentialRampToValueAtTime(
            Math.max(1, freqTo),
            now + start + dur,
          );
          gain.gain.setValueAtTime(gainVal, now + start);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
          osc.connect(gain).connect(ctx.destination);
          osc.start(now + start);
          osc.stop(now + start + dur + 0.02);
        };
        if (kind === "add") {
          tone(880, 1318, 0, 0.09, "sine", 0.06);
        } else if (kind === "click") {
          tone(1175, 1175, 0, 0.045, "sine", 0.04);
        } else if (kind === "remove") {
          tone(523, 349, 0, 0.09, "sine", 0.05);
        } else {
          tone(220, 196, 0, 0.13, "triangle", 0.06);
        }
        window.setTimeout(() => void ctx.close(), 400);
      } catch {
        // Sound is decorative only — never surface failures.
      }
    },
    [enabled],
  );

  const toggle = useCallback(() => setEnabled(!enabled), [enabled, setEnabled]);

  return { enabled, toggle, play };
}
