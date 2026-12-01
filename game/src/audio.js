// Emberfall Vale: small generated sounds, made with the Web Audio API and
// no audio files. Sounds start only after the player's first gesture, so
// the browser never blocks them; a game with no audio device just stays
// silent instead of failing.

let audioContext = null;
let masterGain = null;

export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  try {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioClass) return;
    audioContext = new AudioClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.12;
    masterGain.connect(audioContext.destination);
  } catch (error) {
    audioContext = null;
  }
}

export function playGatherSound() {
  playTone(520, 0.09, 'triangle', 0.5);
  setTimeout(() => playTone(760, 0.08, 'triangle', 0.4), 60);
}

export function playHitSound() {
  playTone(180, 0.1, 'sawtooth', 0.5);
  playTone(90, 0.14, 'square', 0.3);
}

export function playBuildSound() {
  playTone(300, 0.12, 'triangle', 0.5);
  setTimeout(() => playTone(420, 0.12, 'triangle', 0.5), 90);
  setTimeout(() => playTone(560, 0.16, 'triangle', 0.5), 180);
}

export function playHurtSound() {
  playTone(140, 0.18, 'sawtooth', 0.6);
}

export function playTone(frequency, duration, shape, volume) {
  if (!audioContext || !masterGain) return;
  try {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = shape;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    // Sound is decoration; never let it break the game.
  }
}
