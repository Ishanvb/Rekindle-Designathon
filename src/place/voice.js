/**
 * Voice line for an entry's voice memo. Plays the memo's real audio through a
 * Web Audio analyser, estimates the voice's pitch each frame (autocorrelation),
 * and draws a smooth line that scrolls left, rising with higher pitch and
 * falling with lower, settling to a flat centre line in silence. Without a
 * recording, the line stays flat and the play control only toggles its icon.
 */
const PITCH_MIN = 70;    // Hz: low speaking voice
const PITCH_MAX = 450;   // Hz: high speaking voice
const HISTORY = 72;      // points across the line
const SILENCE_RMS = .012;

/**
 * Fundamental frequency of a mono buffer in Hz, or null for silence or
 * unvoiced sound. Normalised autocorrelation over the speaking range; the
 * first peak within 90% of the strongest (avoids octave errors), refined by
 * parabolic interpolation.
 */
export function detectPitch(buffer, sampleRate, { min = PITCH_MIN, max = PITCH_MAX } = {}) {
  const size = buffer.length;
  let energy = 0;
  for (let i = 0; i < size; i++) energy += buffer[i] * buffer[i];
  if (Math.sqrt(energy / size) < SILENCE_RMS) return null;
  const minLag = Math.max(2, Math.floor(sampleRate / max));
  const maxLag = Math.min(Math.floor(sampleRate / min), Math.floor(size / 2));
  const correlation = new Float32Array(maxLag + 2);
  let bestLag = 0;
  let best = 0;
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let sum = 0;
    let left = 0;
    let right = 0;
    for (let i = 0; i < size - lag; i++) {
      sum += buffer[i] * buffer[i + lag];
      left += buffer[i] * buffer[i];
      right += buffer[i + lag] * buffer[i + lag];
    }
    correlation[lag] = sum / (Math.sqrt(left * right) || 1);
    if (lag <= maxLag && correlation[lag] > best) best = correlation[lag];
  }
  if (best < .5) return null;
  // Take the first peak close to the strongest one: multiples of the true
  // period correlate almost as well, and picking them halves the pitch.
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (correlation[lag] >= best * .9 && correlation[lag] >= correlation[lag - 1] && correlation[lag] >= correlation[lag + 1]) { bestLag = lag; break; }
  }
  if (!bestLag) return null;
  const a = correlation[bestLag - 1] || 0;
  const b = correlation[bestLag];
  const c = correlation[bestLag + 1] || 0;
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sampleRate / (bestLag + (Number.isFinite(shift) ? Math.max(-1, Math.min(1, shift)) : 0));
}

/** Pitch → vertical position: -1 (low) … 1 (high), on a log scale like hearing. */
export function pitchToLevel(hz) {
  const t = Math.log(hz / PITCH_MIN) / Math.log(PITCH_MAX / PITCH_MIN);
  return Math.max(-1, Math.min(1, t * 2 - 1));
}

export function createVoiceLine({ canvas, button, src, playIcon, pauseIcon }) {
  const history = new Array(HISTORY).fill(0);
  let target = 0;
  let level = 0;
  let audio = null;
  let context = null;
  let analyser = null;
  let samples = null;
  let frame = 0;
  let playing = false;
  let tick = 0;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    if (canvas.width !== Math.round(width * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const mid = height / 2;
    const amplitude = height / 2 - 3;
    const step = width / (HISTORY - 1);
    // Older pitch fades towards the left; the newest point sits at the right.
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, 'rgba(232,237,241,.12)');
    gradient.addColorStop(.6, 'rgba(232,237,241,.55)');
    gradient.addColorStop(1, playing ? '#f2f4f6' : 'rgba(232,237,241,.55)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < HISTORY; i++) {
      const x = i * step;
      const y = mid - history[i] * amplitude;
      if (i === 0) ctx.moveTo(x, y);
      else {
        const px = (i - 1) * step;
        const py = mid - history[i - 1] * amplitude;
        ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      }
    }
    ctx.lineTo(width, mid - history[HISTORY - 1] * amplitude);
    ctx.stroke();
  }

  function loop() {
    frame = requestAnimationFrame(loop);
    if (analyser && playing && (tick++ & 1) === 0) {
      analyser.getFloatTimeDomainData(samples);
      const hz = detectPitch(samples, context.sampleRate);
      target = hz ? pitchToLevel(hz) : 0;
    } else if (!playing) target = 0;
    level += (target - level) * .3;
    history.shift();
    history.push(level);
    draw();
    // Once paused and settled flat, stop drawing.
    if (!playing && history.every(value => Math.abs(value) < .002)) { cancelAnimationFrame(frame); frame = 0; draw(); }
  }

  function setPlaying(next) {
    playing = next;
    button.setAttribute('aria-pressed', String(next));
    button.setAttribute('aria-label', src ? (next ? 'Pause voice memo' : 'Play voice memo') : 'No voice memo yet');
    button.innerHTML = next ? pauseIcon : playIcon;
    if (!frame && !reducedMotion()) frame = requestAnimationFrame(loop);
  }

  async function toggle() {
    if (!src) { setPlaying(!playing); return; }
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      audio.addEventListener('ended', () => setPlaying(false));
      context = new AudioContext();
      const source = context.createMediaElementSource(audio);
      analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      samples = new Float32Array(analyser.fftSize);
      source.connect(analyser);
      analyser.connect(context.destination);
    }
    if (playing) { audio.pause(); setPlaying(false); return; }
    try {
      await context.resume();
      await audio.play();
      setPlaying(true);
    } catch (error) {
      console.warn('Voice memo could not play:', error);
      setPlaying(false);
    }
  }

  button.addEventListener('click', toggle);
  button.setAttribute('aria-label', src ? 'Play voice memo' : 'No voice memo yet');
  requestAnimationFrame(draw);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      audio?.pause();
      context?.close().catch(() => {});
    },
  };
}
