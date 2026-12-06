import { useEffect, useRef, useState } from 'react';
import type { MidiState } from '../types/music';

interface UseMidiOptions {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

/**
 * Silent, zero-nag Web MIDI hook supporting hot-plugging and sustain pedal (CC 64).
 * Automatically falls back to touch/keyboard mode when unsupported or disconnected.
 */
export function useMidi({ onNoteOn, onNoteOff }: UseMidiOptions): MidiState {
  const [midiState, setMidiState] = useState<MidiState>({
    supported:
      typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator,
    connected: false,
    deviceNames: [],
  });

  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);
  onNoteOnRef.current = onNoteOn;
  onNoteOffRef.current = onNoteOff;

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
      return;
    }

    let cancelled = false;
    let accessRef: MIDIAccess | null = null;
    let sustainDown = false;
    const physicallyHeld = new Set<number>();
    const sustainedPendingRelease = new Set<number>();

    const handleMidiMessage = (event: MIDIMessageEvent) => {
      const data = event.data;
      if (!data || data.length < 2) return;

      const status = data[0] & 0xf0;
      const data1 = data[1];
      const data2 = data.length > 2 ? data[2] : 0;

      // Note On
      if (status === 0x90 && data2 > 0) {
        physicallyHeld.add(data1);
        sustainedPendingRelease.delete(data1);
        onNoteOnRef.current(data1, data2);
        return;
      }

      // Note Off
      if (status === 0x80 || (status === 0x90 && data2 === 0)) {
        physicallyHeld.delete(data1);
        if (sustainDown) {
          sustainedPendingRelease.add(data1);
        } else {
          onNoteOffRef.current(data1);
        }
        return;
      }

      // Sustain Pedal CC 64
      if (status === 0xb0 && data1 === 64) {
        const nextSustain = data2 >= 64;
        if (sustainDown && !nextSustain) {
          // Release all notes that were held only by sustain pedal
          sustainedPendingRelease.forEach((midi) => {
            if (!physicallyHeld.has(midi)) {
              onNoteOffRef.current(midi);
            }
          });
          sustainedPendingRelease.clear();
        }
        sustainDown = nextSustain;
      }
    };

    const syncDevices = (access: MIDIAccess) => {
      if (cancelled) return;
      const names: string[] = [];
      access.inputs.forEach((input) => {
        if (input.state === 'connected') {
          names.push(input.name || 'MIDI Keyboard');
          input.onmidimessage = handleMidiMessage;
        }
      });
      setMidiState({
        supported: true,
        connected: names.length > 0,
        deviceNames: names,
      });
    };

    navigator
      .requestMIDIAccess({ sysex: false })
      .then((access) => {
        if (cancelled) return;
        accessRef = access;
        syncDevices(access);
        access.onstatechange = () => syncDevices(access);
      })
      .catch(() => {
        // Silently stay in touch/keyboard mode without popping annoying warnings
        if (!cancelled) {
          setMidiState({
            supported: false,
            connected: false,
            deviceNames: [],
          });
        }
      });

    return () => {
      cancelled = true;
      if (accessRef) {
        accessRef.onstatechange = null;
        accessRef.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, []);

  return midiState;
}
