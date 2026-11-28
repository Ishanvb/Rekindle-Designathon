// Opt-in local diagnostics (?perf=1). No observer, timer or frame loop runs in
// ordinary use. Read #map[data-performance] in devtools while testing gestures.
export function monitorPerformance(map) {
  const container = map.getContainer(), screen = container.closest('.screen');
  const samples = [];
  let frame = 0, previous = 0, previousActive = false, renders = 0, longTasks = 0, longestTask = 0;
  let disposed = false, lastReport = 0;
  const render = () => { renders++; };
  const observer = typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes?.includes('longtask')
    ? new PerformanceObserver(list => {
      for (const entry of list.getEntries()) { longTasks++; longestTask = Math.max(longestTask, entry.duration); }
    }) : null;
  observer?.observe({ type: 'longtask' });
  map.on('render', render);
  function tick(now) {
    if (disposed) return;
    const active = map.isMoving() || container.dataset.locationHistorySettling === 'true'
      || container.dataset.trailDraining === 'true' || screen?.classList.contains('creation-moving')
      || screen?.classList.contains('creation-dragging');
    if (active && previousActive && previous) {
      samples.push(now - previous);
      if (samples.length > 900) samples.shift();
    }
    previous = now; previousActive = active;
    if (now - lastReport > 500) {
      const ordered = [...samples].sort((a,b) => a-b);
      const percentile = t => Math.round((ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * t))] || 0) * 10) / 10;
      container.dataset.performance = JSON.stringify({ gestureFrames: samples.length, medianFrameMs: percentile(.5),
        p95FrameMs: percentile(.95), renderFrames: renders, longTasks, longestTaskMs: Math.round(longestTask),
        canvas: `${map.getCanvas().width}×${map.getCanvas().height}` });
      lastReport = now;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return { destroy() { disposed = true; cancelAnimationFrame(frame); observer?.disconnect(); map.off('render', render); } };
}
