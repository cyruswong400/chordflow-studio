import { useEffect, useRef } from 'react';

/**
 * 2-octave computer keyboard layout mapped to semitone offsets 0..24
 * Lower octave: Z S X D C V G B H N J M
 * Upper octave: Q 2 W 3 E R 5 T 6 Y 7 U I
 */
export const KEY_TO_SEMITONE_OFFSET: Record<string, number> = {
  z: 0,
  s: 1,
  x: 2,
  d: 3,
  c: 4,
  v: 5,
  g: 6,
  b: 7,
  h: 8,
  n: 9,
  j: 10,
  m: 11,
  q: 12,
  '2': 13,
  w: 14,
  '3': 15,
  e: 16,
  r: 17,
  '5': 18,
  t: 19,
  '6': 20,
  y: 21,
  '7': 22,
  u: 23,
  i: 24,
};

export const SEMITONE_OFFSET_TO_KEY: Record<number, string> = Object.fromEntries(
  Object.entries(KEY_TO_SEMITONE_OFFSET).map(([k, offset]) => [
    offset,
    k.toUpperCase(),
  ])
);

interface UseComputerKeyboardOptions {
  minMidi: number;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  onPlayDemo: () => void;
  onPrevChord?: () => void;
  onNextChord?: () => void;
  enabled?: boolean;
}

export function useComputerKeyboard({
  minMidi,
  onNoteOn,
  onNoteOff,
  onPlayDemo,
  onPrevChord,
  onNextChord,
  enabled = true,
}: UseComputerKeyboardOptions) {
  const heldKeysRef = useRef<Map<string, number>>(new Map());
  const callbacksRef = useRef({
    onNoteOn,
    onNoteOff,
    onPlayDemo,
    onPrevChord,
    onNextChord,
  });
  callbacksRef.current = {
    onNoteOn,
    onNoteOff,
    onPlayDemo,
    onPrevChord,
    onNextChord,
  };

  useEffect(() => {
    if (!enabled) return;

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          callbacksRef.current.onPlayDemo();
        }
        return;
      }

      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (!e.repeat) callbacksRef.current.onPrevChord?.();
        return;
      }

      if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (!e.repeat) callbacksRef.current.onNextChord?.();
        return;
      }

      const key = e.key.toLowerCase();
      const offset = KEY_TO_SEMITONE_OFFSET[key];
      if (offset === undefined || e.repeat) return;

      if (!heldKeysRef.current.has(key)) {
        const midi = minMidi + offset;
        heldKeysRef.current.set(key, midi);
        callbacksRef.current.onNoteOn(midi);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const midi = heldKeysRef.current.get(key);
      if (midi !== undefined) {
        heldKeysRef.current.delete(key);
        callbacksRef.current.onNoteOff(midi);
      }
    };

    const handleBlur = () => {
      heldKeysRef.current.forEach((midi) => {
        callbacksRef.current.onNoteOff(midi);
      });
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [minMidi, enabled]);
}
