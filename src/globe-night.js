import { NIGHT_CITIES } from './night-cities.js';
import { globeViewForMap } from './globe-view.js';

const LAYER = 'globe-night-lighting';
const RAD = Math.PI / 180;
const EXTENT = 8192;
const STRIDE = 7;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export function globeNormal(longitude, latitude) {
  const cosine = Math.cos(latitude * RAD);
  return [cosine * Math.cos(longitude * RAD), cosine * Math.sin(longitude * RAD), Math.sin(latitude * RAD)];
}
function vertex(longitude, latitude, size = 0, strength = 1) {
  // MapLibre recognizes these special tile Y values as exact globe poles.
  const y = latitude >= 90 ? -32768 : latitude <= -90 ? 32767
    : (1 - Math.log(Math.tan(Math.PI / 4 + latitude * RAD / 2)) / Math.PI) * EXTENT / 2;
  return [(longitude + 180) / 360 * EXTENT, y, ...globeNormal(longitude, latitude), size, strength];
}
export function createNightMesh(step = 2) {
  const columns = Math.max(36, Math.round(360 / step)), rows = Math.max(18, Math.round(180 / step));
  const values = [];
  for (let row = 0; row < rows; row++) {
    const north = 90 - row / rows * 180, south = 90 - (row + 1) / rows * 180;
    for (let column = 0; column < columns; column++) {
      const west = -180 + column / columns * 360, east = -180 + (column + 1) / columns * 360;
      const nw = vertex(west, north), sw = vertex(west, south), ne = vertex(east, north), se = vertex(east, south);
      if (row > 0) values.push(...nw, ...sw, ...ne);
      if (row < rows - 1) values.push(...ne, ...sw, ...se);
    }
  }
  return new Float32Array(values);
}
/** Identical triangles with shared vertices: six times less vertex projection work. */
export function createNightSurface(step = 2) {
  const columns = Math.max(36, Math.round(360 / step)), rows = Math.max(18, Math.round(180 / step));
  const values = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) values.push(...vertex(-180 + column / columns * 360, 90 - row / rows * 180));
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const nw = row * (columns + 1) + column, ne = nw + 1, sw = nw + columns + 1, se = sw + 1;
      if (row > 0) indices.push(nw, sw, ne);
      if (row < rows - 1) indices.push(ne, sw, se);
    }
  }
  const IndexArray = values.length / STRIDE > 65535 ? Uint32Array : Uint16Array;
  return { vertices: new Float32Array(values), indices: new IndexArray(indices) };
}
export function createCityLights(cities = NIGHT_CITIES) {
  const values = [];
  for (const city of cities) {
    const longitude = city.longitude ?? city.lng, latitude = city.latitude ?? city.lat;
    if (![longitude, latitude, city.population].every(Number.isFinite) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) continue;
    const weight = clamp(Math.log2(Math.max(100_000, city.population) / 100_000) / 8, 0, 1);
    values.push(...vertex(longitude, latitude, 2.1 + weight * 4.4, .3 + weight * .7));
  }
  return new Float32Array(values);
}

/** Analytic sunlight and static city lights in the existing MapLibre WebGL context. */
export function createGlobeNight(map) {
  let sun = globeNormal(0, 0), context = null, buffers = null, disposed = false;
  const surface = createNightSurface(), mesh = surface.vertices, cities = createCityLights(), programs = new Map();
  const uniforms = ['u_projection_fallback_matrix', 'u_projection_matrix', 'u_projection_tile_mercator_coords',
    'u_projection_clipping_plane', 'u_projection_tile_origin', 'u_projection_tile_origin_position', 'u_projection_transition',
    'u_sun', 'u_camera', 'u_horizon', 'u_ratio', 'u_opacity', 'u_city', 'u_city_scale', 'u_city_opacity'];
  function shader(gl, description) {
    if (programs.has(description.variantName)) return programs.get(description.variantName);
    const vertexSource = `#version 300 es
      ${description.vertexShaderPrelude}
      ${description.define}
      in vec2 a_pos; in vec3 a_normal; in float a_size; in float a_strength;
      uniform vec3 u_camera; uniform float u_horizon; uniform float u_ratio; uniform float u_city_scale; uniform bool u_city;
      out vec3 v_normal; out float v_visibility; out float v_strength;
      void main() {
        gl_Position = projectTileFor3D(a_pos, 0.0);
        v_normal = a_normal; v_strength = a_strength;
        v_visibility = smoothstep(u_horizon, u_horizon + 0.035, dot(a_normal, u_camera));
        if (u_city && dot(a_normal, u_camera) <= u_horizon) gl_Position.z = gl_Position.w * 2.0;
        gl_PointSize = a_size * u_ratio * u_city_scale;
      }`;
    const fragmentSource = `#version 300 es
      precision highp float;
      uniform vec3 u_sun; uniform float u_opacity; uniform float u_city_opacity; uniform bool u_city;
      in vec3 v_normal; in float v_visibility; in float v_strength; out vec4 fragColor;
      void main() {
        float sunlight = dot(normalize(v_normal), u_sun);
        if (u_city) {
          float night = 1.0 - smoothstep(-0.18, -0.015, sunlight);
          float radius = length(gl_PointCoord - 0.5) * 2.0;
          float core = exp(-radius * radius * 42.0);
          float glow = exp(-radius * radius * 4.6) * (1.0 - smoothstep(0.75, 1.0, radius));
          float alpha = (core * 0.95 + glow * 0.38) * v_strength * night * v_visibility * u_city_opacity;
          vec3 color = mix(vec3(1.0, 0.58, 0.22), vec3(1.0, 0.91, 0.72), core);
          fragColor = vec4(color * alpha, alpha);
        } else {
          float night = 1.0 - smoothstep(-0.22, 0.10, sunlight);
          float alpha = 0.64 * night * u_opacity;
          fragColor = vec4(vec3(0.003, 0.006, 0.014) * alpha, alpha);
        }
      }`;
    const compile = (type, source) => {
      const value = gl.createShader(type); gl.shaderSource(value, source); gl.compileShader(value);
      if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) { const error = gl.getShaderInfoLog(value); gl.deleteShader(value); throw new Error(error); }
      return value;
    };
    const vs = compile(gl.VERTEX_SHADER, vertexSource), fs = compile(gl.FRAGMENT_SHADER, fragmentSource), program = gl.createProgram();
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { const error = gl.getProgramInfoLog(program); gl.deleteProgram(program); throw new Error(error); }
    const result = { program, attributes: ['a_pos', 'a_normal', 'a_size', 'a_strength'].map(name => gl.getAttribLocation(program, name)),
      uniforms: Object.fromEntries(uniforms.map(name => [name, gl.getUniformLocation(program, name)])) };
    programs.set(description.variantName, result); return result;
  }
  function release(gl) {
    if (buffers) for (const value of Object.values(buffers)) gl.deleteBuffer(value);
    buffers = null;
    for (const { program } of programs.values()) gl.deleteProgram(program);
    programs.clear();
  }
  const layer = {
    id: LAYER, type: 'custom', renderingMode: '3d',
    onAdd(_, gl) {
      context = gl; buffers = {};
      // Index bindings belong to the current VAO. Installation can occur between
      // native map draws, so never replace a native tile's element buffer.
      const previousVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      gl.bindVertexArray(null);
      for (const [name, data] of Object.entries({ mesh, cities, indices: surface.indices })) {
        const target = name === 'indices' ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
        buffers[name] = gl.createBuffer(); gl.bindBuffer(target, buffers[name]);
        gl.bufferData(target, data, gl.STATIC_DRAW);
      }
      gl.bindVertexArray(previousVAO);
    },
    render(gl, args) {
      const view = globeViewForMap(map);
      if (disposed || !buffers || view.visibility <= 0) return;
      const projection = args.getProjectionData({ tileID: { wrap: 0, canonical: { x: 0, y: 0, z: 0 } }, applyGlobeMatrix: true });
      const { program, uniforms: u, attributes } = shader(gl, args.shaderData);
      gl.useProgram(program);
      gl.uniformMatrix4fv(u.u_projection_fallback_matrix, false, projection.fallbackMatrix);
      gl.uniformMatrix4fv(u.u_projection_matrix, false, projection.mainMatrix);
      gl.uniform4fv(u.u_projection_tile_mercator_coords, projection.tileMercatorCoords);
      gl.uniform4fv(u.u_projection_clipping_plane, projection.clippingPlane);
      gl.uniform4fv(u.u_projection_tile_origin, projection.tileOrigin);
      gl.uniform2fv(u.u_projection_tile_origin_position, projection.tileOriginPosition);
      gl.uniform1f(u.u_projection_transition, projection.projectionTransition);
      const container = map.getContainer(), center = map.getCenter();
      const radius = view.radius;
      const distance = container.clientHeight / (2 * Math.tan((map.getVerticalFieldOfView?.() || 36.87) * RAD / 2));
      gl.uniform3fv(u.u_camera, globeNormal(center.lng, center.lat)); gl.uniform3fv(u.u_sun, sun);
      gl.uniform1f(u.u_horizon, radius / (radius + distance));
      gl.uniform1f(u.u_ratio, gl.drawingBufferWidth / container.clientWidth);
      gl.uniform1f(u.u_opacity, view.visibility);
      gl.uniform1f(u.u_city_scale, view.cityScale);
      gl.uniform1f(u.u_city_opacity, view.cityOpacity);
      const bind = buffer => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        [2, 3, 1, 1].forEach((size, index) => {
          gl.enableVertexAttribArray(attributes[index]);
          gl.vertexAttribPointer(attributes[index], size, gl.FLOAT, false, STRIDE * 4, [0, 8, 20, 24][index]);
        });
      };
      // Overlay the front surface without depth fighting against raster terrain.
      // Winding culls the rear hemisphere; points have their own horizon mask.
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.depthMask(false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
      bind(buffers.mesh); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indices); gl.uniform1i(u.u_city, 0);
      gl.drawElements(gl.TRIANGLES, surface.indices.length, surface.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.CULL_FACE);
      bind(buffers.cities); gl.uniform1i(u.u_city, 1); gl.drawArrays(gl.POINTS, 0, cities.length / STRIDE);
    },
    onRemove(_, gl) { release(gl); },
  };
  return {
    install(beforeId) { if (!disposed && !map.getLayer(LAYER)) map.addLayer(layer, beforeId); },
    setSun(position) {
      if (disposed || !position || ![position.longitude, position.latitude].every(Number.isFinite)) return;
      const next = globeNormal(position.longitude, position.latitude);
      if (sun.every((value, index) => Math.abs(value - next[index]) < 1e-12)) return;
      sun = next;
      if (globeViewForMap(map).visibility > 0) map.triggerRepaint?.();
    },
    destroy() { if (disposed) return; disposed = true; if (map.getLayer(LAYER)) map.removeLayer(LAYER); else if (context) release(context); },
  };
}
