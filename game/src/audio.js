export function createAudio() {
  let context = null;

  function blip(frequency, duration, volume, slide = 0) {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context ??= new Audio();
      if (context.state === 'suspended') context.resume();
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency + slide), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch {
      context = null;
    }
  }

  return {
    shoot: () => blip(520, 0.045, 0.025, 190),
    hit: () => blip(115, 0.15, 0.07, -55),
    kill: () => blip(260, 0.08, 0.035, 240),
    over: () => blip(170, 0.55, 0.075, -120),
  };
}
