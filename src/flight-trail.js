import { buildTrailGeometry, trailMercator, TRAIL_STRIDE } from './trail-geometry.js';
// Ground paths, raised flights, their dark ground shadow and the current dot all
// render from one snapshot in MapLibre's existing context. No asynchronous
// GeoJSON worker or separate DOM animation can put the line ahead of the dot.
const LAYER = 'personal-travel-trail';
export function createFlightTrail(map) {
  let snapshot = { route: { features: [] }, position: null, opacity: 1 };
  let geometry = buildTrailGeometry(snapshot.route, snapshot.position), tileKey = '', dirty = true, visible = true;
  let context, buffers, mapRef, pointVertices = new Float32Array(0), pointKey = '';
  let capacities = {}, uploadedValues = {};
  const container = map.getContainer(), shaders = new Map();
  function shader(gl, description) {
    if (shaders.has(description.variantName)) return shaders.get(description.variantName);
    const vertex = `#version 300 es
      ${description.vertexShaderPrelude}
      ${description.define}
      in vec3 a_pos; in vec3 a_prev; in vec3 a_next;
      in float a_side; in float a_progress;
      uniform vec2 u_viewport;
      uniform float u_width; uniform float u_lift; uniform float u_ratio; uniform bool u_point; uniform bool u_overlay;
      out float v_progress; out float v_side; out vec2 v_corner;
      vec4 raised(vec3 p) {
        float altitude = p.z * u_lift;
        // Symbol projection clips the far hemisphere in clip space, allowing
        // the blue overlay to clear roads/buildings without showing through Earth.
        return u_overlay ? projectTileWithElevation(p.xy, altitude) : projectTileFor3D(p.xy, altitude);
      }
      void main() {
        if (u_point) {
          // A billboard clips at its edges, unlike GL_POINTS which discards the
          // whole circle as soon as its centre leaves the frustum. Symbol-style
          // projection still hides the far side of the globe without depth
          // fighting against terrain or letting buildings cut into the dot.
          vec4 point = projectTileWithElevation(a_pos.xy, a_pos.z * u_lift);
          v_corner = vec2(a_side, a_progress);
          point.xy += v_corner * 22.0 * u_ratio / u_viewport * point.w;
          gl_Position = point; v_progress = 1.0; v_side = 0.0; return;
        }
        v_corner = vec2(0.0);
        vec4 position = raised(a_pos), previous = raised(a_prev), next = raised(a_next);
        vec2 incoming = (position.xy / position.w - previous.xy / previous.w) * u_viewport;
        vec2 outgoing = (next.xy / next.w - position.xy / position.w) * u_viewport;
        if (length(incoming) < 0.00001) incoming = outgoing;
        if (length(outgoing) < 0.00001) outgoing = incoming;
        incoming /= max(length(incoming), 0.00001);
        outgoing /= max(length(outgoing), 0.00001);
        vec2 tangent = incoming + outgoing;
        tangent = length(tangent) < 0.00001 ? outgoing : normalize(tangent);
        vec2 normal = vec2(-tangent.y, tangent.x);
        float miter = min(1.65, 1.0 / max(0.2, dot(normal, vec2(-incoming.y, incoming.x))));
        float taper = mix(0.06, 1.0, pow(clamp(a_progress, 0.0, 1.0), 0.7));
        position.xy += normal * miter * a_side * u_width * taper / u_viewport * position.w;
        gl_Position = position;
        v_progress = a_progress; v_side = a_side;
      }`;
    const fragment = `#version 300 es
      precision highp float;
      uniform float u_alpha; uniform bool u_point; uniform vec3 u_color;
      in float v_progress; in float v_side; in vec2 v_corner; out vec4 fragColor;
      void main() {
        if (u_point) {
          float radius = length(v_corner);
          float core = 1.0 - smoothstep(0.77, 0.87, radius);
          float halo = (1.0 - smoothstep(0.8, 1.0, radius)) * 0.14;
          float alpha = max(core, halo) * u_alpha;
          vec3 color = mix(vec3(0.055, 0.49, 1.0), vec3(1.0), smoothstep(0.55, 0.65, radius));
          fragColor = vec4(color * alpha, alpha);
        } else {
          float edge = 1.0 - smoothstep(0.64, 1.0, abs(v_side));
          float alpha = u_alpha * pow(clamp(v_progress, 0.0, 1.0), 1.25) * edge;
          fragColor = vec4(u_color * alpha, alpha);
        }
      }`;
    const compile = (type, source) => {
      const value = gl.createShader(type); gl.shaderSource(value, source); gl.compileShader(value);
      if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(value));
      return value;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment), program = gl.createProgram();
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const entry = { program, attributes: ['a_pos', 'a_prev', 'a_next', 'a_side', 'a_progress'].map(name => gl.getAttribLocation(program, name)),
      uniforms: Object.fromEntries(['u_projection_fallback_matrix', 'u_projection_matrix', 'u_projection_tile_mercator_coords',
        'u_projection_clipping_plane', 'u_projection_tile_origin', 'u_projection_tile_origin_position', 'u_projection_transition', 'u_viewport', 'u_width', 'u_lift', 'u_ratio', 'u_alpha', 'u_point', 'u_overlay', 'u_color'].map(name => [name, gl.getUniformLocation(program, name)])) };
    shaders.set(description.variantName, entry); return entry;
  }
  const setDot = (shown, airborne = false) => {
    const rendered = String(shown), raised = String(airborne);
    if (container.dataset.trailDotRender !== rendered) container.dataset.trailDotRender = rendered;
    if (container.dataset.airborneRender !== raised) container.dataset.airborneRender = raised;
  };
  const clearDot = () => setDot(false);
  const layer = {
    id: LAYER, type: 'custom', renderingMode: '3d',
    onAdd(value, gl) { mapRef = value; context = gl; buffers = { ground: gl.createBuffer(), flight: gl.createBuffer(), point: gl.createBuffer() }; capacities = {}; uploadedValues = {}; dirty = true; },
    render(gl, args) {
      if (!visible || (!snapshot.position?.historical && !snapshot.route.features.length)) { clearDot(); return; }
      // Tile-local coordinates retain subpixel precision at street zoom. The
      // SDK supplies globe-origin and fallback matrices for the same tile.
      const center = mapRef.getCenter(), world = trailMercator([center.lng, center.lat]);
      const z = Math.max(0, Math.min(12, Math.floor(mapRef.getZoom()) - 4)), count = 2 ** z;
      const tile = { x: Math.max(0, Math.min(count - 1, Math.floor(world[0] * count))), y: Math.max(0, Math.min(count - 1, Math.floor(world[1] * count))), z };
      const key = `${z}/${tile.x}/${tile.y}`;
      if (dirty || key !== tileKey) {
        geometry = buildTrailGeometry(snapshot.route, snapshot.position, tile); tileKey = key;
        const nextPointKey = geometry.point?.join('/') || '';
        if (nextPointKey !== pointKey) {
          pointKey = nextPointKey;
          const p = geometry.point;
          pointVertices = new Float32Array(p ? [[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]].flatMap(corner => [...p, ...p, ...p, ...corner]) : []);
        }
      }
      const { program, uniforms: u, attributes } = shader(gl, args.shaderData);
      const projection = args.getProjectionData({ tileID: { wrap: 0, canonical: tile }, applyGlobeMatrix: true });
      gl.useProgram(program);
      gl.uniformMatrix4fv(u.u_projection_fallback_matrix, false, projection.fallbackMatrix);
      gl.uniformMatrix4fv(u.u_projection_matrix, false, projection.mainMatrix);
      gl.uniform4fv(u.u_projection_tile_mercator_coords, projection.tileMercatorCoords);
      gl.uniform4fv(u.u_projection_clipping_plane, projection.clippingPlane);
      gl.uniform4fv(u.u_projection_tile_origin, projection.tileOrigin);
      gl.uniform2fv(u.u_projection_tile_origin_position, projection.tileOriginPosition);
      gl.uniform1f(u.u_projection_transition, projection.projectionTransition);
      const ratio = gl.drawingBufferWidth / Math.max(1, container.clientWidth);
      gl.uniform2f(u.u_viewport, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.uniform1f(u.u_ratio, ratio);
      const lift = 1 + 30 * Math.max(0, Math.min(1, (6 - mapRef.getZoom()) / 3));
      const bind = name => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
        [3,3,3,1,1].forEach((size, index) => {
          gl.enableVertexAttribArray(attributes[index]);
          gl.vertexAttribPointer(attributes[index], size, gl.FLOAT, false, TRAIL_STRIDE * 4, [0,12,24,36,40][index]);
        });
        const values = name === 'point' ? pointVertices : geometry[name];
        if (uploadedValues[name] !== values) {
          if ((capacities[name] || 0) < values.byteLength) {
            capacities[name] = Math.max(256, 2 ** Math.ceil(Math.log2(values.byteLength)));
            gl.bufferData(gl.ARRAY_BUFFER, capacities[name], gl.DYNAMIC_DRAW);
          }
          if (values.byteLength) gl.bufferSubData(gl.ARRAY_BUFFER, 0, values);
          uploadedValues[name] = values;
        }
      };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(u.u_point, 0); gl.uniform1i(u.u_overlay, 0);
      const draw = (name, width, alpha, height, color) => {
        if (!geometry[name].length) return;
        bind(name); gl.uniform1f(u.u_width, width * ratio); gl.uniform1f(u.u_alpha, alpha * snapshot.opacity); gl.uniform1f(u.u_lift, height);
        gl.uniform3fv(u.u_color, color); gl.drawArrays(gl.TRIANGLES, 0, geometry[name].length / TRAIL_STRIDE);
      };
      // The projected flight shadow is neutral black, never a second blue path.
      draw('flight', 8, .18, 0, [0.005,0.008,0.015]);
      draw('flight', 4.5, .42, 0, [0.005,0.008,0.015]);
      // The trail is map UI, like the location dot. Depth from bridges, roads or
      // building meshes must not punch holes through its screen-width ribbon.
      gl.disable(gl.DEPTH_TEST); gl.uniform1i(u.u_overlay, 1);
      draw('ground', 7, .12, 1, [.04,.35,.8]);
      draw('ground', 4.6, .96, 1, [.08,.55,1]);
      draw('flight', 8, .12, lift, [.08,.48,1]);
      draw('flight', 4.8, .96, lift, [.18,.64,1]);
      if (geometry.point) {
        bind('point'); gl.uniform1i(u.u_point, 1); gl.uniform1f(u.u_alpha, 1); gl.uniform1f(u.u_lift, geometry.airborne ? lift : 1);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        setDot(true, geometry.airborne);
      } else clearDot();
      dirty = false;
    },
    onRemove(_, gl) {
      clearDot(); if (buffers) for (const buffer of Object.values(buffers)) gl.deleteBuffer(buffer);
      buffers = null; for (const { program } of shaders.values()) gl.deleteProgram(program); shaders.clear();
    },
  };
  const keepAboveMap = () => {
    if (!map.getLayer(LAYER) || !map.moveLayer) return;
    // The SDK's lightweight order API avoids serializing every paint expression
    // and source on each styledata event (including sunlight updates).
    const ids = map.getLayersOrder?.() || map.getStyle().layers.map(item => item.id);
    const index = ids.indexOf(LAYER), labels = ids.findIndex(id => map.getLayer(id)?.type === 'symbol');
    const desired = labels < 0 ? ids.length - 1 : labels - 1;
    if (index !== desired) map.moveLayer(LAYER, labels < 0 ? undefined : ids[labels]);
  };
  // Model layers can finish loading after history. Keep the overlay after them
  // while leaving native labels above it, without doing work on animation frames.
  map.on('styledata', keepAboveMap);
  return {
    install(before) { if (!map.getLayer(LAYER)) map.addLayer(layer, before); keepAboveMap(); },
    setFrame(route, position, { opacity = 1 } = {}) {
      opacity = Number.isFinite(opacity) ? Math.max(0, Math.min(1, opacity)) : 1;
      const previous = snapshot.position;
      const moved = ['longitude', 'latitude', 'altitude', 'mode', 'historical'].some(key => previous?.[key] !== position?.[key]);
      const changed = route !== snapshot.route || moved;
      const repaint = changed || opacity !== snapshot.opacity;
      snapshot = { route, position, opacity }; dirty ||= changed;
      container.dataset.trailOpacity = opacity.toFixed(4);
      container.dataset.trailFrameTime = position?.historical ? String(position.timestamp) : 'current';
      const end = route.features.at(-1)?.geometry.coordinates.at(-1);
      container.dataset.trailEndLongitude = end ? String(end[0]) : '';
      container.dataset.trailEndLatitude = end ? String(end[1]) : '';
      if (!position?.historical) clearDot();
      if (repaint) map.triggerRepaint?.();
    },
    setVisible(value) { if (visible === value) return; visible = value; if (!visible) clearDot(); map.triggerRepaint?.(); },
    destroy() { map.off('styledata', keepAboveMap); if (map.getLayer(LAYER)) map.removeLayer(LAYER); else if (context && buffers) layer.onRemove(map, context); clearDot(); },
  };
}
