// Round, ball-shaped tree canopies (DECISIONS, "Cartoon city at street zoom").
// MapLibre extrusions are flat-sided prisms, so canopies are drawn by a small
// custom WebGL layer: each ball is a shaded sphere impostor (point sprite)
// that shares the depth buffer with the 3D buildings, so they hide it correctly.
// Shading follows the same sun direction as the buildings (src/sun.js light).
// Trunks stay as fill-extrusions in city.js.

const TAU = Math.PI * 2;
const R = 6378137;
const WORLD = TAU * R;              // mercator metres across the world

/** Canopy shapes, in metres relative to the trunk: [dx, dy, height, radius, aspect]. */
const SHAPES = [
  [[0, 0, 3.4, 2.0, 1]],                                                        // one ball
  [[0, 0, 4.0, 2.7, .64]],                                                      // tall ellipsoid
  [[0, 0, 3.2, 1.9, 1], [.6, .3, 4.9, 1.3, 1]],                                 // two balls
  [[-.9, 0, 3.2, 1.5, 1], [.9, .2, 3.3, 1.5, 1], [0, -.1, 4.7, 1.4, 1]],        // three
  [[-.9, -.4, 3.1, 1.4, 1], [.9, -.3, 3.2, 1.4, 1], [0, .8, 3.3, 1.4, 1], [.1, 0, 4.6, 1.4, 1]], // four
];

/**
 * Converts the map's local light ([r, azimuth clockwise from north, polar from
 * overhead], degrees) into the impostor's screen frame: x right, y up, z toward the viewer.
 */
export function screenLight([, azimuth = 315, polar = 35] = [], bearing = 0, pitch = 0) {
  const d = Math.PI / 180;
  const a = Math.sin((azimuth - bearing) * d) * Math.sin(polar * d);   // screen right
  const b = Math.cos((azimuth - bearing) * d) * Math.sin(polar * d);   // ground direction toward screen top
  const c = Math.cos(polar * d);                                        // up
  const v = [a, b * Math.cos(pitch * d) + c * Math.sin(pitch * d), -b * Math.sin(pitch * d) + c * Math.cos(pitch * d)];
  const len = Math.hypot(...v) || 1;
  return v.map(x => x / len);
}

const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/**
 * Ball list for a set of trees: { x, y, z } in MapLibre mercator units (0–1),
 * radius in the same units, aspect (horizontal/vertical), colour and sway phase.
 */
export function canopyBalls(trees, colours, scale = 1, hash = Math.random) {
  const balls = [];
  for (const [i, t] of trees.entries()) {
    const shape = SHAPES[t.shape ?? 0];
    const turn = (t.turn ?? 0) * TAU;
    const base = hexToRgb(colours[t.tone] || colours.green);
    for (const [j, [dx, dy, h, r, aspect]] of shape.entries()) {
      const s = t.size;
      const ox = (dx * Math.cos(turn) - dy * Math.sin(turn)) * s * scale;
      const oy = (dx * Math.sin(turn) + dy * Math.cos(turn)) * s * scale;
      const tint = .9 + .2 * hash(i, j);                                       // each ball a slightly different shade
      balls.push({
        x: (t.x + ox) / WORLD + .5, y: .5 - (t.y + oy) / WORLD, z: h * s * scale / WORLD,
        radius: r * s * scale / WORLD, aspect,
        colour: base.map(c => Math.min(1, c * tint)), phase: (t.group ?? 0) * 1.9 + j * .4,
      });
    }
  }
  return balls;
}

const VERTEX = `
attribute vec3 a_pos; attribute vec2 a_shape; attribute vec3 a_colour; attribute float a_phase;
uniform mat4 u_matrix; uniform vec2 u_viewport; uniform float u_time; uniform float u_sway;
varying vec3 v_colour; varying float v_aspect;
void main() {
  vec4 c = u_matrix * vec4(a_pos, 1.0);
  vec4 cx = u_matrix * vec4(a_pos + vec3(a_shape.x, 0.0, 0.0), 1.0);
  vec4 cz = u_matrix * vec4(a_pos + vec3(0.0, 0.0, a_shape.x), 1.0);
  vec2 s = c.xy / c.w;
  float px = length((cx.xy / cx.w - s) * u_viewport * 0.5);
  float pz = length((cz.xy / cz.w - s) * u_viewport * 0.5);
  gl_PointSize = clamp(2.0 * max(px, pz), 1.0, 256.0);
  c.x += sin(u_time * 2.3 + a_phase) * u_sway * gl_PointSize * 0.04 * 2.0 / u_viewport.x * c.w;
  gl_Position = c;
  v_colour = a_colour; v_aspect = a_shape.y;
}`;

const FRAGMENT = `
precision mediump float;
uniform vec3 u_light;
varying vec3 v_colour; varying float v_aspect;
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  uv.y = -uv.y;
  vec2 e = vec2(uv.x / v_aspect, uv.y);
  float d = dot(e, e);
  if (d > 1.0) discard;
  vec3 n = vec3(e, sqrt(1.0 - d));
  float diffuse = max(dot(n, u_light), 0.0);
  float shade = 0.5 + 0.62 * diffuse - 0.12 * pow(d, 3.0);
  float edge = 1.0 - smoothstep(0.92, 1.0, d);
  gl_FragColor = vec4(v_colour * shade * edge, edge);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

/** Custom layer drawing canopy balls. Call `layer.setBalls(balls)` to replace them. */
export function createCanopyLayer({ id = 'tree-canopies', minzoom = 15.5 } = {}) {
  let gl, program, buffer, count = 0, pending = null, map;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const upload = balls => {
    const data = new Float32Array(balls.length * 9);
    balls.forEach((b, i) => data.set([b.x, b.y, b.z, b.radius, b.aspect, ...b.colour, b.phase], i * 9));
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    count = balls.length;
  };
  return {
    id, type: 'custom', renderingMode: '3d',
    onAdd(m, context) {
      map = m; gl = context;
      program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      buffer = gl.createBuffer();
      if (pending) { upload(pending); pending = null; }
    },
    onRemove() { if (gl) { gl.deleteBuffer(buffer); gl.deleteProgram(program); } gl = null; },
    setBalls(balls) { if (gl) { upload(balls); map?.triggerRepaint(); } else pending = balls; },
    render(context, args) {
      if (!count || map.getZoom() < minzoom) return;
      const matrix = args?.defaultProjectionData?.mainMatrix || args;
      gl.useProgram(program);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'u_matrix'), false, matrix);
      gl.uniform2f(gl.getUniformLocation(program, 'u_viewport'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(gl.getUniformLocation(program, 'u_time'), performance.now() / 1000);
      gl.uniform3fv(gl.getUniformLocation(program, 'u_light'), screenLight(map.getLight()?.position, map.getBearing(), map.getPitch()));
      gl.uniform1f(gl.getUniformLocation(program, 'u_sway'), reducedMotion.matches ? 0 : 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const attribute = (name, size, offset) => {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 36, offset * 4);
      };
      attribute('a_pos', 3, 0); attribute('a_shape', 2, 3); attribute('a_colour', 3, 5); attribute('a_phase', 1, 8);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, count);
    },
  };
}
