import { createHistoryModel, travelTailLength } from './location-history-model.js';
import { createFlightTrail } from './flight-trail.js';
import { createTravelPlayback } from './travel-playback.js';
const EMPTY = { type: 'FeatureCollection', features: [] };
const MAX_CONTINUOUS_SEEK_MS = 48 * 3_600_000;
const TAIL_DRAIN_SECONDS = .55;

/** One presented clock drives the tail, point and camera; sunlight follows the ruler. */
export function createLocationHistoryLayer({ controller, history, onPosition = () => {}, animate = true,
  requestFrame = callback => requestAnimationFrame(callback), cancelFrame = id => cancelAnimationFrame(id),
  reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true }) {
  const map = controller.map, container = map.getContainer(), screen = container.closest('.screen');
  const model = createHistoryModel(history), trails = createFlightTrail(map);
  const playback = createTravelPlayback({ initialCursor: model.cursorAtTime(null) });
  let time = null, targetTime = null, position = model.atTime(null), targetPosition = position;
  let cachedTailKey = null, cachedTail = EMPTY;
  let direction = 1, tailTravel = 0, drain = null, tailOpacity = 1;
  let frame = 0, lastFrame = null, disposed = false, ready = false, lastVisibility = null;
  const shown = () => container.dataset.mapScope !== 'friends' && !screen?.classList.contains('creation-open');

  function renderTrail() {
    if (!disposed && position && ready && shown()) {
      const length = Math.min(tailTravel, travelTailLength(position, map.getZoom?.() ?? 12));
      const key = time === null || length <= .1 ? 'empty' : `${time}/${direction}/${length}`;
      if (key !== cachedTailKey) {
        cachedTail = key === 'empty' ? EMPTY : model.tail(time, { direction, lengthMeters: length });
        cachedTailKey = key;
      }
      const route = cachedTail;
      trails.setFrame(route, position, { opacity: tailOpacity });
      container.dataset.routeSegmentCount = String(route.features.length);
      container.dataset.routePointCount = String(route.features.reduce((count, feature) => count + feature.geometry.coordinates.length, 0));
      container.dataset.trailDirection = String(direction);
      container.dataset.trailTravel = String(tailTravel);
      container.dataset.trailDraining = String(Boolean(drain));
    }
  }
  function publishPosition(cameraFrom) {
    if (!position) return;
    renderTrail();
    const state = playback.getState();
    onPosition({ ...position }, { ...state, targetPosition, reducedMotion: reducedMotion(),
      ...(cameraFrom ? { cameraFrom } : {}) });
    container.dataset.locationHistoryTime = time === null ? 'current' : new Date(position.timestamp).toISOString();
    container.dataset.locationHistoryMode = position.mode;
    container.dataset.locationHistoryLongitude = position.longitude.toFixed(6);
    container.dataset.locationHistoryLatitude = position.latitude.toFixed(6);
    container.dataset.locationHistoryAltitude = String(Math.round(position.altitude || 0));
    container.dataset.locationHistorySettling = String(!state.settled);
  }
  function present(nextTime, cameraFrom, resetTail = false) {
    if (resetTail || nextTime === null || time === null) { direction = 1; tailTravel = 0; drain = null; tailOpacity = 1; }
    else {
      const delta = model.cursorAtTime(nextTime) - model.cursorAtTime(time);
      if (Math.abs(delta) > .01) {
        const nextDirection = Math.sign(delta);
        // A reversal grows a new tail from the distance actually travelled.
        // Never flip a full-length ribbon to the opposite side of a stationary head.
        tailTravel = Math.min(1_600_000, nextDirection === direction ? tailTravel + Math.abs(delta) : Math.abs(delta));
        direction = nextDirection;
      }
    }
    time = nextTime; position = model.atTime(time); publishPosition(cameraFrom);
  }
  function startDrain() {
    if (drain || tailTravel <= .1 || time === null) return;
    drain = { elapsed: 0, length: Math.min(tailTravel, travelTailLength(position, map.getZoom?.() ?? 12)) };
  }
  function tick(timestamp) {
    frame = 0;
    if (disposed) return;
    const dt = lastFrame === null ? 1 / 60 : Math.max(1 / 240, Math.min(.05, (timestamp - lastFrame) / 1000));
    lastFrame = timestamp;
    if (!playback.getState().settled) {
      const state = playback.update(dt);
      present(state.settled ? targetTime : model.timeAtCursor(state.cursor));
      if (state.settled) startDrain();
    } else if (drain) {
      drain.elapsed += dt;
      const progress = Math.min(1, drain.elapsed / TAIL_DRAIN_SECONDS);
      // The oldest end catches up to the parked dot; the point itself never fades.
      tailTravel = drain.length * (1 - progress) ** 2;
      tailOpacity = 1 - progress * progress * (3 - 2 * progress);
      if (progress === 1) { tailTravel = 0; drain = null; }
      renderTrail();
    }
    if (!playback.getState().settled || drain) frame = requestFrame(tick); else lastFrame = null;
  }
  function setTime(nextTime, { immediate = false, scrubVelocity = 0, interacting = false } = {}) {
    if (disposed || (nextTime !== null && !Number.isFinite(nextTime))) return;
    const destination = model.atTime(nextTime);
    const bypassMotion = immediate || !animate || reducedMotion() || !shown();
    // A date jump is a new view, not a request to tour every intervening trip.
    // Publish the exact destination path and dot together; the camera can frame
    // these two endpoints without following irrelevant intermediate countries.
    const discontinuous = !bypassMotion && position && destination
      && Math.abs(destination.timestamp - position.timestamp) > MAX_CONTINUOUS_SEEK_MS;
    const cameraFrom = discontinuous ? { ...position } : undefined;
    targetTime = nextTime; targetPosition = destination;
    const state = playback.setTarget(model.cursorAtTime(nextTime), {
      scrubVelocity, interacting, immediate: bypassMotion || discontinuous,
    });
    if (state.settled) {
      if (discontinuous || bypassMotion || nextTime === null) {
        if (frame) cancelFrame(frame);
        frame = 0; lastFrame = null;
        present(nextTime, cameraFrom, true);
      } else {
        present(nextTime, cameraFrom); startDrain();
        if (drain && !frame) frame = requestFrame(tick);
      }
      return;
    }
    drain = null; tailOpacity = 1;
    if (!frame) { lastFrame = null; frame = requestFrame(tick); }
  }
  function syncVisibility() {
    if (disposed || !ready) return;
    const visible = shown();
    container.dataset.locationHistoryVisible = String(visible);
    if (visible !== lastVisibility) {
      trails.setVisible(visible); lastVisibility = visible;
      if (!visible && frame) setTime(targetTime, { immediate: true });
      if (visible) publishPosition();
    }
  }
  function addLayers() {
    if (disposed) return;
    trails.install(map.getStyle().layers.find(layer => layer.type === 'symbol')?.id);
    ready = true; lastVisibility = null; syncVisibility();
  }
  map.on('style.load', addLayers);
  map.on('zoom', renderTrail);
  container.addEventListener('map-scope-change', syncVisibility);
  const observer = screen ? new MutationObserver(syncVisibility) : null;
  observer?.observe(screen, { attributes: true, attributeFilter: ['class'] });
  if (map.isStyleLoaded()) addLayers(); else publishPosition();
  function destroy() {
    if (disposed) return;
    disposed = true; if (frame) cancelFrame(frame); frame = 0;
    observer?.disconnect(); container.removeEventListener('map-scope-change', syncVisibility);
    map.off('style.load', addLayers); map.off('zoom', renderTrail); trails.destroy();
  }
  return { setTime, getPlayback: playback.getState, getPosition: () => position ? { ...position } : null, destroy };
}
