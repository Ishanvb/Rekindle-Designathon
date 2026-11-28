/** Connected groups of overlapping 56px memory frames in viewport pixels. */
export function groupMemoryPoints(points, radius = 68) {
  const parents = points.map((_, index) => index);
  const root = index => {
    while (parents[index] !== index) { parents[index] = parents[parents[index]]; index = parents[index]; }
    return index;
  };
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < radius) parents[root(j)] = root(i);
    }
  }
  const groups = new Map();
  points.forEach((point, index) => {
    const key = root(index);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(point);
  });
  return [...groups.values()];
}

/** Viewport-only offsets reveal co-located objects without changing their GPS. */
export function memoryFanOffsets(count) {
  const columns = Math.min(3, count);
  const rows = Math.ceil(count / columns);
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const rowCount = Math.min(columns, count - row * columns);
    return [(index % columns - (rowCount - 1) / 2) * 74, -14 - (rows - 1 - row) * 76];
  });
}

/** Exclude the hidden hemisphere before clustering projected globe points. */
export function facesCamera(location, center) {
  const radians = Math.PI / 180;
  const latitude = location.latitude * radians, cameraLatitude = center.lat * radians;
  return Math.sin(latitude) * Math.sin(cameraLatitude)
    + Math.cos(latitude) * Math.cos(cameraLatitude) * Math.cos((location.longitude - center.lng) * radians) > .06;
}

/**
 * Largest link needed to keep a group connected (the longest edge of its
 * minimum spanning tree). A single-link group breaks apart once this gap,
 * measured on screen, reaches the overlap radius.
 */
export function splitDistance(points) {
  if (points.length < 2) return 0;
  const inTree = new Array(points.length).fill(false);
  const best = new Array(points.length).fill(Infinity);
  best[0] = 0;
  let longest = 0;
  for (let step = 0; step < points.length; step++) {
    let next = -1;
    for (let index = 0; index < points.length; index++) {
      if (!inTree[index] && (next < 0 || best[index] < best[next])) next = index;
    }
    inTree[next] = true;
    longest = Math.max(longest, best[next]);
    for (let index = 0; index < points.length; index++) {
      if (inTree[index]) continue;
      const distance = Math.hypot(points[index].x - points[next].x, points[index].y - points[next].y);
      if (distance < best[index]) best[index] = distance;
    }
  }
  return longest;
}

/**
 * Zoom at which a stack of screen points (measured at `zoom`) splits into at
 * least two groups: on-screen distances double with each zoom level.
 */
export function splitZoom(points, zoom, radius = 68, margin = .2) {
  const gap = splitDistance(points);
  if (!(gap > 0)) return Infinity;
  return zoom + Math.max(0, Math.log2(radius / gap)) + margin;
}
