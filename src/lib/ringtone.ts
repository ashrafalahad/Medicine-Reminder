import { useState, useEffect } from "react";

export type RingtoneIdea = "gentle" | "chime" | "alert" | "pulse";

const RINGTONE_KEY = "medimind_ringtone";

export function playRingtone(type: RingtoneIdea) {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    const playOscillator = (
      freq: number,
      type: OscillatorType,
      startTime: number,
      duration: number,
      volStart = 0.5,
      volEnd = 0.01,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(volStart, startTime);
      gain.gain.exponentialRampToValueAtTime(volEnd, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const now = ctx.currentTime;

    if (type === "gentle") {
      playOscillator(440, "sine", now, 0.5, 0.3);
      playOscillator(554.37, "sine", now + 0.5, 0.8, 0.3);
    } else if (type === "chime") {
      playOscillator(523.25, "triangle", now, 0.2, 0.4);
      playOscillator(659.25, "triangle", now + 0.2, 0.2, 0.4);
      playOscillator(783.99, "triangle", now + 0.4, 0.6, 0.4);
    } else if (type === "alert") {
      playOscillator(880, "square", now, 0.1, 0.2);
      playOscillator(880, "square", now + 0.2, 0.1, 0.2);
      playOscillator(880, "square", now + 0.4, 0.4, 0.2);
    } else if (type === "pulse") {
      for (let i = 0; i < 4; i++) {
        playOscillator(600, "sine", now + i * 0.15, 0.1, 0.2);
      }
    }
  } catch (err) {
    console.error("Audio error:", err);
  }
}

export function getRingtone(): RingtoneIdea {
  if (typeof window === "undefined") return "gentle";
  return (localStorage.getItem(RINGTONE_KEY) as RingtoneIdea) || "gentle";
}

export function useRingtone() {
  const [ringtone, setRingtoneState] = useState<RingtoneIdea>("gentle");

  useEffect(() => {
    const saved = localStorage.getItem(RINGTONE_KEY) as RingtoneIdea;
    if (saved) setRingtoneState(saved);
  }, []);

  const setRingtone = (t: RingtoneIdea) => {
    localStorage.setItem(RINGTONE_KEY, t);
    setRingtoneState(t);
  };

  return { ringtone, setRingtone };
}
