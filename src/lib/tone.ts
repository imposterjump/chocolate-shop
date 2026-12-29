let audio: AudioContext | undefined;
const open = () => {
  audio ??= new AudioContext();
  return audio;
};

/** One short, soft tone. Made here, so that no file has to be loaded. */
export async function play() {
  try {
    const context = open();
    await context.resume();
    const [voice, loudness, now] = [context.createOscillator(), context.createGain(), context.currentTime];
    voice.frequency.value = 660;
    loudness.gain.setValueAtTime(0.0001, now);
    loudness.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    loudness.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    voice.connect(loudness).connect(context.destination);
    voice.start(now);
    voice.stop(now + 0.6);
  } catch {} // no sound on this device. The row is marked all the same
}

/** Lets the next tap anywhere allow the sound. Returns how to stop waiting for it. */
export function wake() {
  const allow = () => void open().resume();
  addEventListener('pointerdown', allow, { once: true });
  return () => removeEventListener('pointerdown', allow);
}
