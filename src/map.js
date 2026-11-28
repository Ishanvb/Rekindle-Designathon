import { Map, AttributionControl, setWorkerUrl } from '../assets/vendor/maplibre-gl.mjs';
import { DEFAULT_CAMERA, MIN_ZOOM, MAX_ZOOM, cameraOptions } from './camera.js';
import { installSunlight } from './sun.js';
import { installAutoTilt, viewForZoom } from './tilt.js';
import { installGlobeZoomLimit, minimumGlobeZoomForMap, globeViewForMap } from './globe-view.js';

setWorkerUrl(new URL('../assets/vendor/maplibre-gl-worker.mjs', import.meta.url).href);

/** Creates one persistent worldwide map; content modules can add geographic sources later. */
export function createMemoryMap(container) {
  const map = new Map({
    container,
    style: new URL('../assets/map-style-night.json', import.meta.url).href,
    ...cameraOptions(DEFAULT_CAMERA),
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxPitch: 70,
    attributionControl: false,
    maplibreLogo: false,
    canvasContextAttributes: { antialias: true },
    // Render at the display's own resolution (3× on iPhone). Supersampling at 1.5× DPR
    // cost 2.25× the pixels on every frame and made the tray motion stutter.
    pixelRatio: Math.min(3, Math.max(1, window.devicePixelRatio || 1)),
    trackResize: true,
    fadeDuration: 220,
    transformRequest(url, type) {
      // Allo is drawn locally. Scripts outside its Latin coverage use the
      // provider's Noto glyphs, rather than requesting an unavailable Allo PBF.
      if (type === 'Glyphs' && url.startsWith('https://tiles.openfreemap.org/fonts/')) {
        return { url: url.replace(/\/fonts\/[^/]+\//, '/fonts/Noto%20Sans%20Regular/') };
      }
      return { url };
    },
  });
  map.addControl(new AttributionControl({ compact: true, customAttribution: '<a href="https://photon.komoot.io" target="_blank" rel="noopener">Photon search</a>' }), 'bottom-right');
  // Keep credits behind the info button from the first frame. Marking compact
  // now also prevents the SDK expanding them when source metadata first arrives.
  const attribution = container.querySelector('.maplibregl-ctrl-attrib');
  attribution.classList.add('maplibregl-compact');
  attribution.classList.remove('maplibregl-compact-show');
  attribution.removeAttribute('open');
  // Atmosphere glow and night shade follow the real sun.
  const sunlight = installSunlight(map);
  // Pinch, double-tap and keyboard zooms settle onto the same tilt curve.
  const stopAutoTilt = installAutoTilt(map);
  const stopZoomLimit = installGlobeZoomLimit(map);
  // Native wheel zoom caps large bursts to one zoom level per frame. Accumulate
  // an explicit target so a deliberate swipe can traverse several levels smoothly.
  map.scrollZoom.disable();
  let targetZoom = null;
  let lastWheelTime = 0;
  const onWheel = event => {
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheelTime > 220 || targetZoom === null) targetZoom = map.getZoom();
    lastWheelTime = now;
    const pixels = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 400 : 1);
    const delta = Math.max(-4.5, Math.min(4.5, -pixels * (event.ctrlKey ? .025 : .014)));
    targetZoom = Math.max(minimumGlobeZoomForMap(map), Math.min(MAX_ZOOM, targetZoom + delta));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Centre anchoring works continuously on the globe; `around` is unsupported
    // by MapLibre's globe camera and produces inconsistent intercontinental zoom.
    // Tilt and the isometric turn follow zoom continuously (src/tilt.js).
    const view = viewForZoom({ zoom: targetZoom, fromZoom: map.getZoom(), bearing: map.getBearing() });
    map.easeTo({ zoom: targetZoom, ...view, duration: reducedMotion ? 0 : 150, easing: t => 1 - (1 - t) ** 3 }, { autoTilt: true });
  };
  map.getCanvasContainer().addEventListener('wheel', onWheel, { passive: false });
  map.touchZoomRotate.setZoomRate(1.3);
  map.touchPitch.enable();
  const canvas = map.getCanvas();
  canvas.setAttribute('aria-label', 'Interactive world map. Arrows pan; plus and minus zoom; Shift and arrows tilt or rotate. Drag or pinch to explore. Right-drag or use two fingers to tilt into 3D.');
  canvas.setAttribute('role', 'region');
  canvas.addEventListener('keydown', event => {
    if (!['Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    map.stop();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.flyTo(event.key === 'Home'
      ? { center: [map.getCenter().lng, 20], zoom: 1.15, pitch: 0, bearing: 0, duration: 900, animate: !reducedMotion }
      : cameraOptions(DEFAULT_CAMERA, reducedMotion));
  });

  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  const recordCamera = () => {
    const center = map.getCenter();
    container.dataset.zoom = map.getZoom().toFixed(3);
    container.dataset.longitude = center.lng.toFixed(5);
    container.dataset.latitude = center.lat.toFixed(5);
    container.dataset.projection = map.getProjection()?.type || 'globe';
    container.closest('.screen').classList.toggle('globe-view', map.getZoom() < 6);
    container.dataset.pitch = map.getPitch().toFixed(2);
    const globe = globeViewForMap(map);
    container.dataset.globeVisibility = globe.visibility.toFixed(3);
    container.dataset.globeRadius = globe.apparentRadius.toFixed(1);
    container.dataset.cityLightScale = globe.cityScale.toFixed(3);
    container.dataset.cityLightOpacity = globe.cityOpacity.toFixed(3);
    container.dataset.minZoom = minimumGlobeZoomForMap(map).toFixed(3);
    container.dataset.sdkMinZoom = map.getMinZoom().toFixed(3);
  };
  map.on('move', recordCamera);
  map.on('movestart', () => { container.dataset.moving = 'true'; });
  map.on('moveend', () => { container.dataset.moving = 'false'; });
  map.on('style.load', () => { map.setProjection({ type: 'globe' }); recordCamera(); });
  map.once('load', () => {
    container.dataset.state = 'ready';
    container.setAttribute('aria-busy', 'false');
    recordCamera(); resolveReady();
  });
  map.on('error', event => {
    console.warn('Map resource unavailable:', event.error?.message || event.error);
    if (!event.sourceId && !map.isStyleLoaded()) rejectReady(event.error);
  });
  map.on('webglcontextlost', () => { container.dataset.state = 'context-lost'; });
  map.on('webglcontextrestored', () => { container.dataset.state = 'ready'; });

  return {
    map,
    ready,
    /** Interruptible geographic movement, e.g. Toronto → Barcelona, for timeline integration. */
    async flyTo(location) {
      const options = cameraOptions(location, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      await ready;
      map.stop();
      map.flyTo(options);
    },
    setTimelineTime: (date, options) => sunlight.setTimelineTime(date, options),
    destroy() { sunlight.destroy(); stopAutoTilt(); stopZoomLimit(); map.getCanvasContainer().removeEventListener('wheel', onWheel); map.remove(); },
  };
}
