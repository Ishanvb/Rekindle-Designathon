/**
 * Voice line for an entry's voice memo. Plays the memo's real audio through a
 * Web Audio analyser, estimates the voice's pitch each frame (autocorrelation),
 * and draws a smooth line that scrolls left, rising with higher pitch and
 * falling with lower, settling to a flat centre line in silence. Without a
 * recording, the line stays flat and the play control is disabled.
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
  const history = new Array(HISTORY).fill(0), ctx = canvas.getContext('2d');
  let target = 0, level = 0, tick = 0, frame = 0, initialFrame = 0;
  let audio = null, context = null, analyser = null, mediaSource = null, samples = null;
  let playing = false, wantsPlayback = false, disposed = false, request = 0;
  let width = 0, height = 0, ratio = 1, gradients = null;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw() {
    if (disposed || !ctx || !width || !height) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const mid = height / 2, amplitude = height / 2 - 3, step = width / (HISTORY - 1);
    ctx.strokeStyle = gradients[playing ? 1 : 0];
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i < HISTORY; i++) {
      const x = i * step, y = mid - history[i] * amplitude;
      if (i === 0) ctx.moveTo(x, y);
      else {
        const px = (i - 1) * step, py = mid - history[i - 1] * amplitude;
        ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      }
    }
    ctx.lineTo(width, mid - history[HISTORY - 1] * amplitude); ctx.stroke();
  }
  function measure(rect) {
    if (disposed) return;
    const nextWidth = Number.isFinite(rect?.width) ? rect.width : canvas.clientWidth;
    const nextHeight = Number.isFinite(rect?.height) ? rect.height : canvas.clientHeight;
    const nextRatio = window.devicePixelRatio || 1;
    if (width === nextWidth && height === nextHeight && ratio === nextRatio && gradients) return;
    width = nextWidth; height = nextHeight; ratio = nextRatio;
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    if (ctx) gradients = [false, true].map(active => {
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, 'rgba(232,237,241,.12)'); gradient.addColorStop(.6, 'rgba(232,237,241,.55)');
      gradient.addColorStop(1, active ? '#f2f4f6' : 'rgba(232,237,241,.55)'); return gradient;
    });
    draw();
    if (playing && !frame && width && height && !reducedMotion()) frame = requestAnimationFrame(loop);
  }
  function loop() {
    frame = 0;
    if (disposed || !width || !height || !ctx) return;
    if (reducedMotion()) { draw(); return; }
    if (analyser && playing && (tick++ & 1) === 0) {
      analyser.getFloatTimeDomainData(samples);
      const hz = detectPitch(samples, context.sampleRate);
      target = hz ? pitchToLevel(hz) : 0;
    } else if (!playing) target = 0;
    level += (target - level) * .3;
    history.shift(); history.push(level); draw();
    if (playing || history.some(value => Math.abs(value) >= .002)) frame = requestAnimationFrame(loop);
  }
  function setPlaying(next) {
    if (disposed) return;
    playing = next;
    button.setAttribute('aria-pressed', String(next));
    button.setAttribute('aria-label', src ? (next ? 'Pause voice memo' : 'Play voice memo') : 'No voice memo yet');
    button.innerHTML = next ? pauseIcon : playIcon;
    if (!frame && !reducedMotion() && width && height && ctx && (playing || history.some(value => Math.abs(value) >= .002)))
      frame = requestAnimationFrame(loop);
    else draw();
  }
  const onEnded = () => { if (!disposed) { request++; wantsPlayback = false; setPlaying(false); } };
  async function toggle() {
    if (disposed || !src) return;
    const token = ++request;
    wantsPlayback = !wantsPlayback;
    if (!wantsPlayback) { audio?.pause(); setPlaying(false); return; }
    try {
      if (!audio) { audio = new Audio(src); audio.preload = 'auto'; audio.addEventListener('ended', onEnded); }
      if (!context) {
        context = new AudioContext();
        mediaSource = context.createMediaElementSource(audio); analyser = context.createAnalyser(); analyser.fftSize = 2048;
        samples = new Float32Array(analyser.fftSize); mediaSource.connect(analyser); analyser.connect(context.destination);
      }
      await context.resume();
      if (disposed || token !== request) return;
      await audio.play();
      if (disposed || token !== request) { if (disposed || !wantsPlayback) audio.pause(); return; }
      setPlaying(true);
    } catch (error) {
      if (disposed || token !== request) return;
      wantsPlayback = false; console.warn('Voice memo could not play:', error); setPlaying(false);
    }
  }
  button.addEventListener('click', toggle); button.disabled = !src;
  button.setAttribute('aria-label', src ? 'Play voice memo' : 'No voice memo yet');
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    const entry = entries.find(value => value.target === canvas); if (entry) measure(entry.contentRect);
  }) : null;
  observer?.observe(canvas); window.addEventListener?.('resize', measure);
  measure();
  initialFrame = requestAnimationFrame(() => { initialFrame = 0; measure(); });
  return {
    dispose() {
      if (disposed) return;
      disposed = true; request++; wantsPlayback = playing = false;
      button.removeEventListener('click', toggle); audio?.removeEventListener('ended', onEnded);
      observer?.disconnect(); window.removeEventListener?.('resize', measure);
      cancelAnimationFrame(initialFrame); cancelAnimationFrame(frame); initialFrame = frame = 0;
      audio?.pause(); mediaSource?.disconnect(); analyser?.disconnect(); context?.close().catch(() => {});
    },
  };
}
