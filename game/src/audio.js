// Generated sound for Sky Courier: Ring Run.
// Every noise is synthesised with WebAudio at run time: the engine hum
// follows the throttle, wind rises with speed, rings chime, the parcel
// whistles down, and landings thump or crunch. No audio files ship.

export function createAudio() {
  let context = null;
  let engineOscillator = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    engineOscillator = context.createOscillator();
    engineOscillator.type = 'sawtooth';
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    engineOscillator.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(context.destination);
    engineOscillator.start();

    const noiseLength = context.sampleRate * 2;
    const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noiseLength; index += 1) data[index] = Math.random() * 2 - 1;
    windSource = context.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = context.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(context.destination);
    windSource.start();
    return true;
  }

  function setEngine(throttle, speed, flying) {
    if (!context || muted) return;
    const now = context.currentTime;
    engineOscillator.frequency.setTargetAtTime(52 + throttle * 88, now, 0.08);
    engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0.012, now, 0.1);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speed / 900) : 0, now, 0.15);
  }

  function tone(frequency, seconds, type = 'sine', volume = 0.12, slideTo = null) {
    if (!ensureContext() || muted) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  function ringChime(centred) {
    tone(centred ? 1046 : 784, 0.22, 'sine', 0.14);
    tone(centred ? 1568 : 1175, 0.3, 'sine', 0.09);
  }

  function fuelChime() {
    tone(523, 0.16, 'triangle', 0.12);
    tone(659, 0.16, 'triangle', 0.12);
    tone(784, 0.24, 'triangle', 0.12);
  }

  function parcelWhistle() {
    tone(1400, 0.7, 'sine', 0.06, 420);
  }

  function deliveryFanfare() {
    tone(659, 0.14, 'triangle', 0.13);
    tone(784, 0.14, 'triangle', 0.13);
    tone(988, 0.28, 'triangle', 0.14);
  }

  function landingThump(smooth) {
    tone(smooth ? 120 : 74, 0.28, 'sine', 0.2, 48);
  }

  function crashCrunch() {
    tone(58, 0.5, 'sawtooth', 0.22, 30);
    tone(180, 0.22, 'square', 0.1, 60);
  }

  function stallWarning() {
    tone(440, 0.12, 'square', 0.05);
  }

  function setMuted(value) {
    muted = value;
    if (muted && engineGain) {
      engineGain.gain.value = 0;
      windGain.gain.value = 0;
    }
  }

  return {
    ensureContext,
    setEngine,
    ringChime,
    fuelChime,
    parcelWhistle,
    deliveryFanfare,
    landingThump,
    crashCrunch,
    stallWarning,
    setMuted,
  };
}
