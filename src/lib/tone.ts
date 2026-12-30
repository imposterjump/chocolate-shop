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

const KEY = 'sound';
/** Whether this device sounds for a new order: the switch in "You and this device". */
export const wantsSound = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const rememberSound = (isOn: boolean) => {
  try {
    localStorage.setItem(KEY, isOn ? '1' : '0');
  } catch {}
};

/**
 * Lets every tap allow the sound, if it is wanted: the switch may be turned in another tab meanwhile. Returns how to stop.
 * A click, because the pointerdown of a finger is no permission (HTML standard, "activation triggering input event").
 */
export function wake() {
  const allow = () => {
    if (wantsSound()) void open().resume();
  };
  addEventListener('click', allow);
  return () => removeEventListener('click', allow);
}
