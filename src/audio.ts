let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(next: boolean): void {
  muted = next;
}

export function isMuted(): boolean {
  return muted;
}

export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slide = 0): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, gain: number, delay = 0): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const length = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const amp = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  amp.gain.setValueAtTime(gain, t);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(t);
}

export function playSfx(id: string): void {
  unlockAudio();
  if (muted || !ctx) return;
  switch (id) {
    case "hit":
      noise(0.08, 0.2);
      tone(210, 0.08, "square", 0.08);
      tone(120, 0.1, "square", 0.05, 0.04);
      break;
    case "crit":
      noise(0.1, 0.25);
      tone(440, 0.08, "square", 0.09);
      tone(660, 0.12, "square", 0.07, 0.06);
      break;
    case "miss":
      tone(180, 0.06, "triangle", 0.04, 0, -80);
      break;
    case "heal":
      tone(523, 0.08, "square", 0.06);
      tone(659, 0.1, "square", 0.06, 0.07);
      tone(784, 0.14, "square", 0.05, 0.14);
      break;
    case "mine":
      noise(0.05, 0.22);
      tone(160, 0.05, "square", 0.05);
      break;
    case "break":
      noise(0.12, 0.28);
      tone(240, 0.08, "square", 0.07);
      tone(480, 0.1, "square", 0.04, 0.06);
      break;
    case "deny":
      tone(90, 0.1, "square", 0.05);
      break;
    case "level":
      tone(523, 0.08, "square", 0.07);
      tone(659, 0.08, "square", 0.07, 0.08);
      tone(784, 0.08, "square", 0.07, 0.16);
      tone(1046, 0.16, "square", 0.06, 0.24);
      break;
    case "death":
    case "ascension":
      tone(392, 0.12, "square", 0.07);
      tone(311, 0.12, "square", 0.07, 0.12);
      tone(247, 0.14, "square", 0.07, 0.24);
      tone(196, 0.22, "triangle", 0.08, 0.38);
      tone(155, 0.3, "sawtooth", 0.04, 0.55);
      break;
    default:
      tone(880, 0.04, "square", 0.04);
  }
}
