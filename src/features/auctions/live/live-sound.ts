import type { LiveSoundCue } from "./live-feedback";

/** The draw's own sounds: a peg passing the pointer, and the wheel stopping. */
export type LiveTone = "drawn" | "tick";

function tone(
  context: AudioContext,
  {
    at = 0,
    frequency,
    length,
    type = "sine",
    volume = 0.05,
  }: {
    at?: number;
    frequency: number;
    length: number;
    type?: OscillatorType;
    volume?: number;
  },
) {
  const start = context.currentTime + at;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  // A short fade keeps each note from ending in a click.
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

export function playLiveSound(
  context: AudioContext,
  sound: LiveSoundCue | LiveTone,
) {
  // A browser starts audio suspended until the page has been used.
  if (context.state === "suspended") void context.resume();
  switch (sound) {
    case "tick":
      tone(context, {
        frequency: 1500,
        length: 0.03,
        type: "triangle",
        volume: 0.09,
      });
      return;
    case "drawn":
      tone(context, { frequency: 659, length: 0.18, volume: 0.08 });
      tone(context, { at: 0.12, frequency: 880, length: 0.2, volume: 0.08 });
      tone(context, { at: 0.24, frequency: 1319, length: 0.45, volume: 0.08 });
      return;
    case "sold":
      tone(context, { frequency: 880, length: 0.12 });
      return;
    case "close":
      tone(context, { frequency: 440, length: 0.12 });
      return;
    case "bid":
      tone(context, { frequency: 660, length: 0.12 });
      return;
    case "unsold":
      tone(context, { frequency: 220, length: 0.12 });
      return;
  }
}
