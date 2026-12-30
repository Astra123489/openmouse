import type { Macro, MacroPlayback, MacroSequences } from "./types";

export function sequenceKeyForPlayback(
  playback: MacroPlayback,
): keyof MacroSequences {
  if (playback === "while_held") return "held";
  if (playback === "toggle" || playback === "loop") return "toggle";
  if (playback === "sequence") return "press";
  return "simple";
}

export function macroStepCount(macro: Macro): number {
  if (macro.playback === "sequence") {
    return (
      macro.sequences.press.length +
      macro.sequences.held.length +
      macro.sequences.release.length
    );
  }
  const key = sequenceKeyForPlayback(macro.playback);
  const count = macro.sequences[key]?.length ?? 0;
  return count > 0 ? count : macro.steps.length;
}
