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
