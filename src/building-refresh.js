/** Coalesce tile/camera/idle notifications without re-entering source queries. */
export function createBuildingRefresh(refresh, {
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
} = {}) {
  let frame = 0, dirty = false, running = false, disposed = false;
  function schedule() {
    if (disposed) return;
    dirty = true;
    if (!frame && !running) frame = requestFrame(flush);
  }
  function flush() {
    frame = 0;
    if (disposed || !dirty) return;
    dirty = false; running = true;
    try { refresh(); } finally {
      running = false;
      if (dirty && !disposed) schedule();
    }
  }
  return {
    schedule,
    destroy() { disposed = true; dirty = false; if (frame) cancelFrame(frame); frame = 0; },
  };
}
