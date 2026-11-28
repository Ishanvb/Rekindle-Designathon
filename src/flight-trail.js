// Raised flight ribbons in the existing MapLibre WebGL context. No second
// canvas, external renderer or idle repaint loop. Projection follows the SDK's
// custom-layer API: https://maplibre.org/maplibre-gl-js/docs/examples/add-a-simple-custom-layer-on-a-globe/
const RAD = Math.PI / 180;
const mercator = ([longitude, latitude, altitude = 0]) => [(longitude + 180) / 360,
  (1 - Math.log(Math.tan(Math.PI / 4 + latitude * RAD / 2)) / Math.PI) / 2, altitude];
const LAYER = 'personal-flight-arcs';

export function createFlightTrail(map) {
  let data = new Float32Array(), point = null, dirty = true, pointDirty = true, visible = true;
  let context, buffer, pointBuffer, mapRef;
  const container = map.getContainer();
  const shaders = new Map();
  function shader(gl, description) {
    if (shaders.has(description.variantName)) return shaders.get(description.variantName);
    const vertex = `#version 300 es
      ${description.vertexShaderPrelude}
      ${description.define}
      in vec3 a_pos;
      in vec3 a_other;
      in float a_side;
      in float a_progress;
      uniform vec2 u_viewport;
      uniform float u_width;
      uniform float u_lift;
      uniform float u_ratio;
      out float v_progress;
      vec4 raised(vec3 p) {
        float altitude = p.z * u_lift;
        #ifndef GLOBE
          float latitude = atan(sinh(3.14159265359 * (1.0 - 2.0 * p.y)));
          altitude /= 40075016.68557849 * cos(latitude);
        #endif
        return projectTileFor3D(p.xy, altitude);
      }
      void main() {
        vec4 position = raised(a_pos);
        vec4 other = raised(a_other);
        vec2 tangent = (other.xy / other.w - position.xy / position.w) * u_viewport;
        float length = max(length(tangent), 0.00001);
        vec2 normal = vec2(-tangent.y, tangent.x) / length;
        position.xy += normal * a_side * u_width / u_viewport * position.w;
        gl_Position = position;
        gl_PointSize = 16.0 * u_ratio;
        v_progress = a_progress;
      }`;
    const fragment = `#version 300 es
      precision highp float;
      uniform float u_alpha;
      uniform bool u_point;
      in float v_progress;
      out vec4 fragColor;
      void main() {
        if (u_point) {
          float radius = length(gl_PointCoord - 0.5) * 2.0;
          float alpha = 1.0 - smoothstep(0.9, 1.0, radius);
          vec3 color = mix(vec3(0.055,0.49,1.0),vec3(1.0),smoothstep(0.62,0.72,radius));
          fragColor = vec4(color * alpha * u_alpha,alpha * u_alpha);
        } else {
          float alpha = u_alpha * v_progress;
          fragColor = vec4(vec3(0.22,0.64,1.0) * alpha,alpha);
        }
      }`;
    const compile = (type, source) => {
      const value = gl.createShader(type);
      gl.shaderSource(value, source); gl.compileShader(value);
      if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(value));
      return value;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const entry = { program, attributes: ['a_pos', 'a_other', 'a_side', 'a_progress'].map(name => gl.getAttribLocation(program, name)),
      uniforms: Object.fromEntries(['u_projection_fallback_matrix', 'u_projection_matrix', 'u_projection_tile_mercator_coords',
        'u_projection_clipping_plane', 'u_projection_transition', 'u_viewport', 'u_width', 'u_lift', 'u_ratio', 'u_alpha', 'u_point']
        .map(name => [name, gl.getUniformLocation(program, name)])) };
    shaders.set(description.variantName, entry);
    return entry;
  }
  const layer = {
    id: LAYER, type: 'custom', renderingMode: '3d',
    onAdd(value, gl) {
      mapRef = value; context = gl; buffer = gl.createBuffer(); pointBuffer = gl.createBuffer();
      dirty = true; pointDirty = true;
    },
    render(gl, args) {
      const airborne = visible && point !== null && mapRef.getZoom() < 7;
      container.dataset.airborneRender = String(airborne);
      if (!visible || (!data.length && !point) || mapRef.getZoom() >= 7) return;
      const { program, uniforms: u, attributes } = shader(gl, args.shaderData);
      gl.useProgram(program);
      const projection = args.defaultProjectionData;
      gl.uniformMatrix4fv(u.u_projection_fallback_matrix, false, projection.fallbackMatrix);
      gl.uniformMatrix4fv(u.u_projection_matrix, false, projection.mainMatrix);
      gl.uniform4fv(u.u_projection_tile_mercator_coords, projection.tileMercatorCoords);
      gl.uniform4fv(u.u_projection_clipping_plane, projection.clippingPlane);
      gl.uniform1f(u.u_projection_transition, projection.projectionTransition);
      const ratio = gl.drawingBufferWidth / mapRef.getContainer().clientWidth;
      gl.uniform2f(u.u_viewport, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(u.u_ratio, ratio);
      // A readable globe-scale illustration; true 11km cruise altitude would be
      // below a pixel at this distance. Exaggeration fades on approach to land.
      gl.uniform1f(u.u_lift, 1 + 38 * Math.max(0, Math.min(1, (6 - mapRef.getZoom()) / 3)));
      const bind = target => {
        gl.bindBuffer(gl.ARRAY_BUFFER, target);
        [3, 3, 1, 1].forEach((size, index) => {
          gl.enableVertexAttribArray(attributes[index]);
          gl.vertexAttribPointer(attributes[index], size, gl.FLOAT, false, 32, [0, 12, 24, 28][index]);
        });
      };
      bind(buffer);
      if (dirty) { gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); dirty = false; }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const fade = Math.max(0, Math.min(1, 7 - mapRef.getZoom()));
      const vertices = data.length / 8;
      gl.uniform1i(u.u_point, 0);
      gl.uniform1f(u.u_width, 9 * ratio); gl.uniform1f(u.u_alpha, .13 * fade);
      gl.drawArrays(gl.TRIANGLES, 0, vertices);
      gl.uniform1f(u.u_width, 2.4 * ratio); gl.uniform1f(u.u_alpha, .95 * fade);
      gl.drawArrays(gl.TRIANGLES, 0, vertices);
      if (point) {
        bind(pointBuffer);
        if (pointDirty) {
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...point, point[0] + .000001, point[1], point[2], 0, 1]), gl.DYNAMIC_DRAW);
          pointDirty = false;
        }
        gl.uniform1i(u.u_point, 1); gl.uniform1f(u.u_alpha, 1);
        gl.drawArrays(gl.POINTS, 0, 1);
      }
    },
    onRemove(_, gl) {
      container.dataset.airborneRender = 'false';
      gl.deleteBuffer(buffer); gl.deleteBuffer(pointBuffer);
      for (const { program } of shaders.values()) gl.deleteProgram(program);
      shaders.clear();
    },
  };
  return {
    install(before) { if (!map.getLayer(LAYER)) map.addLayer(layer, before); },
    setData(route) {
      const values = [];
      for (const feature of route.features.filter(feature => feature.properties.mode === 'flight')) {
        const coordinates = feature.geometry.coordinates.map(mercator);
        for (let index = 1; index < coordinates.length; index++) {
          const a = coordinates[index - 1], b = coordinates[index];
          const recency = feature.properties.recency ?? 1;
          const first = (index - 1) / (coordinates.length - 1) * recency, last = index / (coordinates.length - 1) * recency;
          for (const [p, other, side, progress] of [[a,b,-1,first],[a,b,1,first],[b,a,1,last],[b,a,1,last],[a,b,1,first],[b,a,-1,last]]) {
            values.push(...p, ...other, side, progress);
          }
        }
      }
      data = new Float32Array(values); dirty = true;
      map.triggerRepaint?.();
    },
    setPosition(position) {
      point = position?.historical && position.mode === 'flight' ? mercator([position.longitude, position.latitude, position.altitude || 0]) : null;
      pointDirty = true;
      if (!point) container.dataset.airborneRender = 'false';
      map.triggerRepaint?.();
    },
    setVisible(value) {
      visible = value;
      if (!visible) container.dataset.airborneRender = 'false';
      map.triggerRepaint?.();
    },
    destroy() { if (map.getLayer(LAYER)) map.removeLayer(LAYER); else if (context && buffer) layer.onRemove(map, context); },
  };
}
