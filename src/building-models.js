// Original, editable mesh sculptures. No photographs or image billboards are used.
// Dimensions are art direction, not surveyed measurements. See assets/models/README.md.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const PALETTE = {
  porcelain: '#b9bdbe', edge: '#737c82', stone: '#b5aca0', lightstone: '#d0cdc5',
  brick: '#855547', rose: '#9c7761', teal: '#405a60', glass: '#253b4b',
  ink: '#202a31', blue: '#54717e', gold: '#b09658', cream: '#d0d2cf',
  green: '#526b54', leaf: '#3d6150', water: '#3e8993', purple: '#554d64',
  red: '#ad392f', yellow: '#c8b587', dark: '#454e55', white: '#e2e4e1',
  'window-warm': '#b4ac8d', 'window-white': '#aab9c2', 'window-cool': '#819ba9',
};

class Sculpture {
  constructor(font) {
    this.root = new THREE.Group();
    this.font = font;
    this.materials = new Map();
    this.windowIndex = 0;
  }
  material(color, metalness = 0) {
    const key = `${color}:${metalness}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshStandardMaterial({
      color: PALETTE[color] || color, roughness: metalness ? .32 : .73, metalness,
      });
      material.name = color;
      if (color.startsWith('window-')) {
        material.emissive.set(color === 'window-warm' ? '#f3dfae' : color === 'window-white' ? '#e0e9ed' : '#b9d5e5');
        material.emissiveIntensity = 1.35;
        material.roughness = .28;
      }
      this.materials.set(key, material);
    }
    return this.materials.get(key);
  }
  mesh(geometry, color, position = [0, 0, 0], rotation = [0, 0, 0], metalness = 0) {
    const mesh = new THREE.Mesh(geometry, this.material(color, metalness));
    mesh.position.set(...position); mesh.rotation.set(...rotation);
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh); return mesh;
  }
  box(w, h, d, x, y, z, color, radius = .035) {
    return this.mesh(radius ? new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d), color, [x, y, z]);
  }
  cylinder(rt, rb, h, x, y, z, color, segments = 24) {
    return this.mesh(new THREE.CylinderGeometry(rt, rb, h, segments), color, [x, y, z]);
  }
  sphere(r, x, y, z, color, scale = [1, 1, 1]) {
    const m = this.mesh(new THREE.SphereGeometry(r, 16, 12), color, [x, y, z]); m.scale.set(...scale); return m;
  }
  roof(w, d, h, x, y, z, color) {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0); shape.lineTo(0, h); shape.lineTo(w / 2, 0); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .025, bevelThickness: .025 });
    geo.translate(0, 0, -d / 2); return this.mesh(geo, color, [x, y, z]);
  }
  arch(w, h, depth, x, y, z, color, thickness = .12) {
    const shape = new THREE.Shape();
    const r = w / 2, shoulder = h - r;
    shape.moveTo(-r, 0); shape.lineTo(-r, shoulder); shape.absarc(0, shoulder, r, Math.PI, 0, true); shape.lineTo(r, 0);
    shape.lineTo(r - thickness, 0); shape.lineTo(r - thickness, shoulder);
    shape.absarc(0, shoulder, r - thickness, 0, Math.PI, false); shape.lineTo(-r + thickness, 0); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 2, bevelThickness: .018, bevelSize: .018, curveSegments: 12 });
    return this.mesh(geo, color, [x, y, z]);
  }
  text(label, x, y, z, width, color = 'cream') {
    if (!this.font) return;
    const geo = new TextGeometry(label, { font: this.font, size: .2, depth: .012, curveSegments: 2, bevelEnabled: false });
    geo.computeBoundingBox(); const bounds = geo.boundingBox;
    const span = bounds.max.x - bounds.min.x;
    const scale = Math.min(1, width / Math.max(span, .001));
    geo.translate(-(bounds.max.x + bounds.min.x) / 2, 0, 0); geo.scale(scale, scale, scale);
    this.mesh(geo, color, [x, y, z]);
  }
  base() {} // Geographic models sit on the actual map ground, without a plinth.
  pane(w, h, d, x, y, z) {
    const n = this.windowIndex++;
    const color = n % 7 === 0 || n % 7 === 3 ? 'glass' : ['window-white', 'window-warm', 'window-cool'][n % 3];
    return this.box(w, h, d, x, y, z, color, 0);
  }
  window(x, y, z, w = .42, h = .66, color = 'glass') {
    this.box(w + .1, h + .1, .065, x, y, z, 'lightstone', .025);
    this.pane(w, h, .075, x, y, z + .02);
  }
  grid({ cols, rows, x, y, z, dx, dy, w = .42, h = .66, color = 'glass' }) {
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) this.window(x + col * dx, y + row * dy, z, w, h, color);
  }
  tree(x, z, size = .7) {
    this.cylinder(.035, .055, size * .8, x, size * .4, z, 'edge');
    this.sphere(size * .36, x, size * .9, z, 'green', [1, 1.3, 1]);
    this.sphere(size * .25, x + size * .18, size * 1.1, z, 'leaf');
  }
  storefront({ wall = 'brick', sign = 'ink', name, width = 4.1, depth = 2.7, height = 3, levels = 1 }) {
    this.base(width + 1.2, depth + 1.3);
    this.box(width, height, depth, 0, height / 2, 0, wall, .07);
    this.box(width + .16, .16, depth + .12, 0, height, 0, 'cream');
    this.box(width + .22, .13, depth + .2, 0, height + .19, 0, 'edge');
    this.box(width - .38, 1.2, .08, 0, .82, depth / 2 + .04, 'glass');
    for (let pane=0;pane<4;pane++) this.pane((width-.6)/4-.08,.82,.04,-width/2+.5+pane*(width-.6)/4,.82,depth/2+.095);
    for (const x of [-width / 2 + .2, 0, width / 2 - .2]) this.box(.12, 1.48, .16, x, .84, depth / 2 + .1, 'cream');
    this.box(width - .2, .5, .2, 0, 1.72, depth / 2 + .16, sign);
    this.text(name, 0, 1.66, depth / 2 + .275, width - .6);
    for (let level = 0; level < levels; level++) this.grid({ cols: 3, rows: 1, x: -1.25, y: 2.42 + level * .9, z: depth / 2 + .04, dx: 1.25, dy: 1, h: .6, w: .6 });
    this.box(.72, .07, .5, 0, .09, depth / 2 + .35, 'lightstone');
    // Architectural relief carries around the volume, so turning a storefront
    // reveals a modelled building rather than an unfinished back of a facade.
    for (const side of [-1, 1]) {
      this.box(.08, .15, depth + .06, side * (width / 2 + .02), height - .4, 0, 'edge');
      for (let row = 0; row < levels + 1; row++) for (const z of [-.75, .65]) {
        const y = .78 + row * .96;
        if (y > height - .55) continue;
        this.box(.06, .67, .6, side * (width / 2 + .02), y, z, 'lightstone', .018);
        this.pane(.07, .56, .49, side * (width / 2 + .05), y, z);
        this.box(.12, .07, .69, side * (width / 2 + .055), y - .34, z, 'edge', .012);
      }
    }
    this.box(width - .28, .1, .09, 0, height - .38, -depth / 2 - .025, 'edge');
    this.grid({ cols: 3, rows: levels + 1, x: -1.25, y: .8, z: -depth / 2 - .07, dx: 1.25, dy: .96, h: .5, w: .5 });
    // Rear windows face outward, with framed relief on the full rear elevation.
    for (const object of this.root.children.slice(-6 * (levels + 1))) {
      if (object.position.z < -depth / 2) object.rotation.y = Math.PI;
    }
    this.box(.7, .32, .65, -.8, height + .43, -.35, 'dark');
    this.cylinder(.12, .15, .35, .7, height + .42, -.6, 'edge', 16);
    this.box(.09, height - .3, .09, width / 2 - .07, (height - .3) / 2, depth / 2 + .08, 'edge');
  }
  finish(id) {
    // Bake all transformations and merge by material: keep the sculpture detailed,
    // without paying one GPU draw call for every window, arch and railing.
    const buckets = new Map(); this.root.updateMatrixWorld(true);
    for (const mesh of this.root.children) {
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      geometry.deleteAttribute('uv');
      if (geometry.index) geometry.setIndex([...geometry.index.array]);
      const list = buckets.get(mesh.material) || []; list.push(geometry); buckets.set(mesh.material, list);
      mesh.geometry.dispose();
    }
    this.root.clear();
    for (const [material, geometries] of buckets) {
      // Text and extrusions can have non-indexed buffers; normalise before merging.
      const buffers = geometries.map(geo => geo.index ? geo.toNonIndexed() : geo);
      const merged = mergeGeometries(buffers, false);
      const geometry = mergeVertices(merged, .00001); merged.dispose();
      for (const buffer of new Set([...geometries, ...buffers])) buffer.dispose();
      const mesh = new THREE.Mesh(geometry, material); mesh.name = `architecture-${material.name}`;
      mesh.castShadow = mesh.receiveShadow = true; this.root.add(mesh);
    }
    this.root.name = id; this.root.userData = { placeId: id, style: 'map-architecture-v2', architecturalStudy: true, geographic: true };
    return this.root;
  }
}

function sagrada(s) {
  s.base(6, 5.8);
  s.box(3.5, 2.3, 4.3, 0, 1.15, -.15, 'stone');
  s.roof(3.5, 4.3, 1.2, 0, 2.3, -.15, 'lightstone');
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = -1.9 + i * .62;
    s.box(.21, 2.55, .2, side * 1.82, 1.3, z, 'lightstone');
    s.box(.045, 1.2, .3, side * 1.84, 1.55, z, i % 2 ? 'teal' : 'blue', .015);
    s.cylinder(0, .14, .65, side * 1.83, 2.8, z, 'stone', 8);
  }
  for (const [x, h] of [[-1.38, 4.7], [-.48, 5.55], [.48, 5.55], [1.38, 4.7]]) {
    const z = 1.6;
    s.cylinder(.13, .34, h, x, h / 2, z, 'stone', 24);
    for (let y = 1.65; y < h - .5; y += .39) for (const a of [-.7, 0, .7]) {
      s.box(.055, .24, .03, x + Math.sin(a) * .23, y, z + Math.cos(a) * (.33 - y / h * .16), 'dark', .015);
    }
    s.cylinder(.08, .16, .42, x, h + .1, z, 'gold', 8);
    for (let a = 0; a < 5; a++) s.sphere(.1, x + Math.cos(a * Math.PI * .4) * .11, h + .37 + Math.sin(a * Math.PI * .4) * .11, z, a % 2 ? 'rose' : 'cream');
  }
  s.cylinder(.1, .45, 3.5, 0, 4.6, -.6, 'lightstone', 12);
  s.cylinder(.035, .16, 1, 0, 6.7, -.6, 'gold', 8);
  s.box(.52, .1, .12, 0, 7.03, -.6, 'cream');
  s.box(.1, .6, .12, 0, 7.03, -.6, 'cream');
  for (const x of [-1, 0, 1]) {
    s.arch(.75, 1.35, .12, x, .08, 2.17, 'lightstone', .15);
    s.cylinder(0, .36, 1.6, x, 2.2, 2.05, 'stone', 8);
    s.arch(.38, .8, .12, x, 1.5, 2.21, 'cream', .09);
  }
  for (let i = 0; i < 4; i++) s.box(2.8 + i * .2, .065, .2, 0, .04 + i * .05, 2.65 - i * .17, 'lightstone');
}

function park(s) {
  s.base(6, 5); s.box(5.6, .08, 4.5, 0, .07, 0, 'green', .16);
  s.box(4.8, .035, .7, 0, .13, 1.45, 'cream', .12);
  for (const [x, z, h, r] of [[-.9, .3, 3.7, .72], [1.15, -.9, 2.7, .53]]) {
    s.cylinder(r * .85, r, h - .5, x, (h - .5) / 2 + .12, z, 'cream', 48);
    s.sphere(r * .85, x, h - .38, z, 'cream', [1, .65, 1]);
    // Radial slot relief gives these two distinct park towers their identity.
    for (let a = 0; a < 18; a++) {
      const angle = a / 18 * Math.PI * 2;
      const slot = s.box(.085, h * .64, .04, x + Math.sin(angle) * r * .94, h * .5, z + Math.cos(angle) * r * .94, 'edge', .035);
      slot.rotation.y = angle;
    }
  }
  for (let i = 0; i < 15; i++) s.box(.075, .42, .07, -2.45 + i * .35, .35, 1.02, 'stone');
  s.box(5, .06, .07, 0, .45, 1.02, 'stone');
  for (const [x, z] of [[-2, -1.5], [2.1, .1], [-2, .3], [1.9, -1.8]]) s.tree(x, z, .65);
}

function tower(s) {
  s.base(4.8, 4.8); s.box(3.7, .9, 3.2, 0, .45, 0, 'dark');
  s.box(2.4, 7.2, 2.5, .2, 4.45, -.2, 'glass');
  for (let i = 0; i < 25; i++) {
    const y = 1 + i * .28;
    s.box(2.5, .045, 2.6, .2, y, -.2, i % 4 ? 'blue' : 'cream', .012);
    s.box(1.22, .06, .37, .72, y, 1.18, 'porcelain', .015);
  }
  for (let row=0;row<24;row++) for(let col=0;col<5;col++) {
    const y=1.12+row*.28;
    for(const side of [-1,1]) {
      s.pane(.39,.19,.04,-.75+col*.47,y,-.2+side*1.27);
      s.pane(.04,.19,.39,.2+side*1.22,y,-1.15+col*.47);
    }
  }
  for (let i = 0; i < 6; i++) s.box(.03, 7.15, .035, -.85 + i * .42, 4.45, 1.08, 'teal', .005);
  s.box(1.4, .45, 1.6, .2, 8.22, -.3, 'dark');
  s.box(2, .12, .8, 0, .9, 1.72, 'gold'); s.text('77 MUTUAL', 0, .45, 1.635, 2.7);
  s.grid({ cols: 4, rows: 1, x: -1.3, y: .46, z: 1.64, dx: .85, dy: 1, w: .6, h: .55 });
}

function stc(s) {
  // ZAS Architects' exterior reference: five-storey glazed teaching block,
  // pale metal spandrels, a tall brown-brick service core and a low glass wing.
  s.box(4.7, 4.3, 2.8, -.3, 2.15, 0, 'edge', .018);
  for (const side of [-1, 1]) {
    const z = side * 1.43;
    s.box(4.6, 4.1, .06, -.3, 2.16, z, 'glass', .008);
    for (let floor = 0; floor < 5; floor++) {
      const y = .44 + floor * .84;
      for (let col = 0; col < 13; col++) {
        const x = -2.43 + col * .355;
        s.pane(.29, .44, .055, x, y, z + side * .025);
        s.box(.025, .76, .08, x + .17, y + .12, z + side * .05, 'porcelain', 0);
      }
      s.box(4.7, .29, .075, -.3, y + .38, z + side * .025, 'porcelain', .005);
    }
  }
  s.box(1.04, 4.85, 2.95, 2.25, 2.425, 0, 'rose', .018);
  s.box(1.12, .09, 3.04, 2.25, 4.88, 0, 'dark', .01);
  s.box(4.8, .12, 2.95, -.3, 4.37, 0, 'porcelain', .016);
  s.box(1.4, .58, 1.7, -1.4, 4.68, -.2, 'cream', .025);
  for (let i=0;i<5;i++) s.box(.84,.018,.03,-1.4,4.5+i*.075,.67,'edge',0);
  s.box(1.6, 1.85, 3.0, 3.5, .925, -.5, 'lightstone', .018);
  s.box(1.6, 1.4, .08, 3.5, 1.05, 1.03, 'glass');
  for(let i=0;i<4;i++) s.pane(.31,1.14,.06,2.96+i*.36,1,1.08);
  s.box(3.9, .13, .8, -.35, 1.02, 1.82, 'porcelain', .015);
  for(const x of [-2.1, .2, 1.4]) s.cylinder(.035,.035,1,x,.5,2.12,'edge',12);
  s.text('SCIENCE TEACHING COMPLEX', -.2, 1.12, 2.24, 3.7, 'dark');
  s.text('UNIVERSITY OF WATERLOO', -.2, .87, 1.51, 3.3, 'white');
}

function encants(s) {
  s.base(6, 5.2);
  for (let i = 0; i < 3; i++) s.box(4.9, .22 + i * .17, 1.35, 0, (.22 + i * .17) / 2, -1.35 + i * 1.35, 'cream');
  for (const x of [-2.15, 0, 2.15]) for (const z of [-1.6, 1.6]) s.cylinder(.045, .055, 3, x, 1.5, z, 'gold', 12);
  const points = [[-2.65, 2.9, -2], [0, 3.9, -2], [2.65, 3.1, -2], [-2.65, 3.6, 0], [0, 2.95, 0], [2.65, 3.7, 0], [-2.65, 3.0, 2], [0, 3.7, 2], [2.65, 3.0, 2]];
  for (const [i, face] of [[0, [0, 1, 3]], [1, [1, 4, 3]], [2, [1, 2, 4]], [3, [2, 5, 4]], [4, [3, 4, 6]], [5, [4, 7, 6]], [6, [4, 5, 7]], [7, [5, 8, 7]]]) {
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(face.flatMap(v => points[v]), 3)); shape.computeVertexNormals();
    const top = s.mesh(shape, i % 3 === 0 ? 'gold' : i % 2 ? 'cream' : 'stone', [0, .03, 0], [0, 0, 0], .65);
    top.material.side = THREE.DoubleSide;
  }
  for (let i = 0; i < 7; i++) {
    s.box(.52, .4, .45, -1.95 + i * .65, .49, 1.5, i % 2 ? 'rose' : 'teal');
    s.box(.65, .06, .65, -1.95 + i * .65, .72, 1.5, 'cream');
  }
}

function quadriga(s) {
  s.base(6, 5.2); s.box(5.1, .18, 2.2, 0, .14, 1.2, 'stone', .5);
  s.box(4.7, .04, 1.8, 0, .25, 1.2, 'water', .48);
  s.box(3.3, 1.65, 1.25, 0, 1.02, -.6, 'lightstone');
  s.box(3.9, .2, 1.6, 0, 1.95, -.6, 'cream');
  for (const x of [-1.15, 0, 1.15]) { s.box(.7, 1.1, .06, x, .9, .06, 'dark'); s.arch(.9, 1.3, .18, x, .28, .12, 'cream'); }
  s.box(2.6, .3, 1.1, 0, 2.2, -.6, 'stone');
  for (const side of [-1, 1]) for (let i = 0; i < 8; i++) s.box(.8, .12 + i * .17, .24, side * (1.7 + i * .08), (.12 + i * .17) / 2, 1 - i * .26, 'lightstone');
  s.box(.95, .45, .65, 0, 2.58, -.85, 'gold');
  for (const x of [-.6, -.2, .2, .6]) {
    s.sphere(.22, x, 2.76, -.05, 'gold', [.6, .85, 1.5]);
    s.sphere(.12, x, 3.02, .12, 'gold', [.7, 1.5, .8]);
    for (const z of [-.2, .15]) { s.cylinder(.028, .032, .4, x - .07, 2.44, z, 'gold', 8); s.cylinder(.028, .032, .4, x + .07, 2.44, z, 'gold', 8); }
  }
  for (const x of [-.48, .48]) { const wheel = s.mesh(new THREE.TorusGeometry(.22, .035, 8, 24), 'gold', [x, 2.4, -.85]); wheel.rotation.y = Math.PI / 2; }
  s.cylinder(.07, .09, .65, 0, 3.04, -1, 'gold'); s.sphere(.12, 0, 3.47, -1, 'gold');
  s.box(.07, .65, .07, .18, 3.42, -1, 'gold');
  for (let i = 0; i < 3; i++) s.box(1.15 - i * .2, .035, .16, 0, .3 + i * .22, .65 - i * .25, 'water');
}

const BUILDERS = {
  'sagrada-familia': sagrada,
  'biidaasige-park': park,
  '77-mutual-street': tower,
  'stc-waterloo': stc,
  'encants-flea-market': encants,
  'quadriga-aurora': quadriga,
  'pho-tien-thanh'(s) {
    s.storefront({ wall: 'yellow', name: 'PHO TIEN THANH', sign: 'teal', height: 3.3 });
    s.box(3.6, .3, .45, 0, 1.4, 1.58, 'yellow');
    s.text('I LOVE PHO', -.75, .95, 1.48, 1.2, 'rose'); s.text('FOREVER', -.75, .72, 1.48, 1.1, 'rose');
    s.grid({ cols: 2, rows: 2, x: -1.1, y: 2.3, z: 1.39, dx: 2.2, dy: .5, w: .6, h: .32 });
  },
  'basecamp-bloor-west'(s) {
    s.storefront({ wall: 'brick', name: 'BASECAMP', sign: 'ink', height: 3.5, width: 4.6 });
    s.box(4.5, .55, .75, 0, 1.87, 1.55, 'red'); s.text('BASECAMP', 0, 1.79, 1.94, 3.6);
    s.box(1.2, .52, .12, 0, 3.62, 1.3, 'cream'); s.text('CLIMB', 0, 3.57, 1.38, .95, 'ink');
    for (let i = 0; i < 7; i++) s.box(.075, .22 + (3 - Math.abs(3 - i)) * .12, .13, -1.8 + i * .6, 3.48, 1.3, 'lightstone');
  },
  'glen-baillie'(s) {
    s.base(5.2, 4.8); s.box(3.6, 3.1, 2.8, 0, 1.55, 0, 'brick'); s.roof(3.85, 3.1, 1.05, 0, 3.1, 0, 'dark');
    for (const x of [-1.1, 1.1]) { s.grid({ cols: 1, rows: 2, x, y: .95, z: 1.44, dx: 1, dy: 1.3, w: .65, h: .85 }); s.box(.85, .1, .25, x, 1.7, 1.5, 'cream'); }
    s.box(.65, 1.4, .12, 0, .76, 1.44, 'teal'); s.text('8', 0, 1.8, 1.5, .3);
    s.box(.35, .8, .45, 1.1, 3.7, -.6, 'brick');
    for (let i = 0; i < 4; i++) s.box(.9 + .12 * i, .1, .2, 0, .08 + (3 - i) * .1, 1.58 + i * .18, 'stone');
  },
  'kinton-ramen-waterloo'(s) {
    s.storefront({ wall: 'stone', sign: 'ink', name: 'KINTON RAMEN', height: 3.5, width: 4.4 });
    for (let i = 0; i < 19; i++) s.box(.05, 1.35, .08, -1.9 + i * .21, .8, 1.46, 'edge', .008);
    s.box(4.1, .35, .12, 0, 1.93, 1.5, 'ink'); s.text('KINTON RAMEN', 0, 1.85, 1.58, 3.4);
    s.box(.9, .9, .08, -1.35, 2.95, 1.4, 'ink'); s.text('K', -1.35, 2.77, 1.46, .48, 'gold');
  },
  'princess-cinemas'(s) {
    s.storefront({ wall: 'rose', sign: 'purple', name: 'PRINCESS', height: 3.4 });
    s.box(4.45, .6, .75, 0, 1.9, 1.5, 'purple');
    s.box(4.18, .34, .07, 0, 1.87, 1.91, 'cream'); s.text('PRINCESS CINEMAS', 0, 1.81, 1.96, 3.6, 'ink');
    for (let i = 0; i < 15; i++) s.sphere(.035, -1.95 + i * .28, 2.15, 1.91, 'gold');
    s.box(.65, 1.65, .16, 1.6, 3.25, 1.45, 'purple');
    for (let i = 0; i < 4; i++) s.text('FILM'[i], 1.6, 3.77 - i * .34, 1.55, .23);
  },
  'nevermind-pub'(s) {
    s.storefront({ wall: 'edge', sign: 'ink', name: 'NEVERMIND', height: 4.15, levels: 2, width: 3.4 });
    s.box(1.35, 1.7, .15, 0, .95, 1.42, 'ink'); s.arch(1.6, 1.95, .22, 0, .08, 1.47, 'stone');
    s.box(1.4, .36, .1, 0, 1.3, 1.77, 'red'); s.text('NEVERMIND', 0, 1.25, 1.83, 1.2);
    for (const x of [-1.1, 1.1]) s.box(.65, .06, .38, x, 2.8, 1.55, 'ink');
  },
  'dlf-emporio'(s) {
    s.base(6.2, 5); s.box(5.2, 2.8, 3.2, 0, 1.4, -.1, 'lightstone', .22);
    s.box(4.9, 1.5, .12, 0, 1.8, 1.54, 'glass', .12);
    for (let i = 0; i < 13; i++) s.box(.07, 1.55, .13, -2.3 + i * .38, 1.8, 1.65, 'gold');
    s.box(5.45, .24, 3.5, 0, 2.85, -.1, 'cream', .16);
    s.box(2.5, .22, 1.2, 0, 1.05, 1.98, 'stone');
    for (const x of [-1, 1]) s.cylinder(.065, .08, 1, x, .53, 2.3, 'gold');
    s.text('DLF EMPORIO', 0, 3.05, 1.5, 3.2, 'gold');
    for (const x of [-2.4, 2.4]) { s.box(.5, .28, .6, x, .18, 1.8, 'edge'); s.tree(x, 1.8, .65); }
  },
  'palm-green'(s) {
    s.base(6.2, 5.3); s.box(5.1, 2.3, 2.6, 0, 1.15, -.3, 'rose');
    s.box(5.4, .2, 2.9, 0, 2.4, -.3, 'cream');
    for (const x of [-2, -1, 0, 1, 2]) { s.box(.65, 1.5, .07, x, .9, 1.05, 'teal'); s.arch(.85, 1.85, .2, x, .12, 1.1, 'lightstone'); }
    s.box(2.1, .2, 1.05, 0, 2.75, 1.3, 'cream');
    for (const x of [-.85, .85]) s.cylinder(.08, .11, 2.7, x, 1.4, 1.7, 'lightstone');
    s.roof(2.2, 1.2, .65, 0, 2.86, 1.3, 'rose'); s.text('PALM GREEN', 0, 2.5, 1.87, 1.8, 'gold');
    for (const x of [-2.6, 2.6]) {
      s.cylinder(.045, .085, 2.6, x, 1.3, 1.5, 'stone');
      for (let i = 0; i < 7; i++) { const angle = i / 7 * Math.PI * 2; const leaf = s.sphere(.5, x + Math.sin(angle) * .33, 2.64, 1.5 + Math.cos(angle) * .33, 'leaf', [.3, .15, 1]); leaf.rotation.y = angle; }
    }
  },
  'gola-sizzlers'(s) {
    s.storefront({ wall: 'dark', sign: 'ink', name: 'GOLA SIZZLERS', width: 4.4, height: 3.7 });
    s.box(4.1, .65, .16, 0, 2.25, 1.46, 'ink'); s.text('GOLA', 0, 2.35, 1.56, 2, 'red'); s.text('SIZZLERS', 0, 2.1, 1.56, 2.4, 'gold');
    for (const x of [-1.9, 1.9]) s.box(.12, 2.45, .12, x, 1.3, 1.48, 'gold');
    s.box(4.3, .15, .8, 0, 1.7, 1.7, 'red');
    s.grid({ cols: 4, rows: 1, x: -1.55, y: 3.25, z: 1.39, dx: 1, dy: 1, w: .55, h: .5, color: 'blue' });
  },
};

export const MODEL_IDS = Object.freeze(Object.keys(BUILDERS));
export function parseModelFont(json) { return new FontLoader().parse(json); }
export function createBuildingModel(place, { font } = {}) {
  const builder = BUILDERS[place.id];
  if (!builder) throw new Error(`No building sculpture for ${place.id}`);
  const sculpture = new Sculpture(font); builder(sculpture); return sculpture.finish(place.id);
}

export function disposeBuilding(root) {
  const materials = new Set();
  root.traverse(object => { if (object.isMesh) { object.geometry.dispose(); materials.add(object.material); } });
  for (const material of materials) material.dispose();
}
