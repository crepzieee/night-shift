// A planked, arched door set into the watch room wall, with warm light leaking under it from the cottage side.
import * as THREE from 'three';

const PI = Math.PI;
function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}

function archShape(hw, rectH, y0 = 0) {
  const s = new THREE.Shape();
  s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(hw, rectH);
  s.absarc(0, rectH, hw, 0, PI, false);
  s.lineTo(-hw, y0);
  return s;
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2618'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${90 + (i % 5) * 8},${60 + (i % 3) * 6},40,0.18)`; g.fillRect(0, (i * 1.6) % 64, 256, 1); }
  g.fillStyle = '#e9dcc0';
  g.font = '700 30px Georgia, "Times New Roman", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('COTTAGE', 118, 34);
  // a little painted arrow pointing through the door
  g.strokeStyle = '#e9dcc0'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(196, 34); g.lineTo(232, 34); g.moveTo(222, 24); g.lineTo(232, 34); g.lineTo(222, 44); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// a: angle from the window along the wall (same convention as onWall: positive = left), r: wall radius
export function buildDoor(M, T, a = -0.52, r = 6) {
  const g = new THREE.Group();
  const R0 = r - 0.035;
  g.position.set(-Math.sin(a) * R0, 0, -Math.cos(a) * R0);
  g.rotation.y = a;

  const HW = 0.46, RECT = 1.74, GAP = 0.04;
  // the door sits in the shadow of the stair: a touch of self-light keeps the grain readable
  const tint = (base, r, gg, b) => { const m = base.clone(); m.emissive = new THREE.Color(r, gg, b); m.emissiveMap = base.map; return m; };
  const oak = tint(M.wood, 0.34, 0.2, 0.11), oakDark = tint(M.woodDark, 0.3, 0.17, 0.09);
  // planked leaf, grain running up the boards
  const leafGeo = new THREE.ExtrudeGeometry(archShape(HW, RECT, GAP), { depth: 0.05, bevelEnabled: false, curveSegments: 24 });
  {
    const uv = leafGeo.attributes.uv, p = leafGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) * 0.55, p.getX(i) * 0.9 + 0.3 + p.getZ(i));
  }
  const leaf = mesh(leafGeo, oak);
  leaf.position.z = 0.0; g.add(leaf);
  // board seams
  for (const x of [-0.23, 0, 0.23]) {
    const top = RECT + Math.sqrt(HW * HW - x * x) - 0.03;
    const s = mesh(new THREE.BoxGeometry(0.007, top - GAP, 0.004), oakDark, false, true);
    s.position.set(x, GAP + (top - GAP) / 2, 0.051); g.add(s);
  }
  // iron strap hinges with nail heads
  const nailGeo = new THREE.SphereGeometry(0.009, 8, 6);
  for (const y of [0.36, 1.8]) {
    const strap = mesh(new THREE.BoxGeometry(0.62, 0.045, 0.006), M.iron, false, true);
    strap.position.set(-HW + 0.31, y, 0.054); g.add(strap);
    const end = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 16).rotateX(PI / 2), M.iron, false, true);
    end.position.set(-HW + 0.62, y, 0.054); g.add(end);
    const knuckle = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), M.iron);
    knuckle.position.set(-HW - 0.005, y, 0.03); g.add(knuckle);
    for (let i = 0; i < 4; i++) { const n = mesh(nailGeo, M.iron, false, false); n.position.set(-HW + 0.08 + i * 0.16, y, 0.058); g.add(n); }
  }
  // brass ring pull and a keyhole that glows
  const plate = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 20).rotateX(PI / 2), M.brassDark);
  plate.position.set(HW - 0.11, 1.02, 0.055); g.add(plate);
  const ring = mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 24), M.brass);
  ring.position.set(HW - 0.11, 0.975, 0.066); ring.rotation.x = -0.25; g.add(ring);
  const khPlate = mesh(new THREE.BoxGeometry(0.04, 0.08, 0.006), M.brassDark, false, true);
  khPlate.position.set(HW - 0.11, 0.84, 0.054); g.add(khPlate);
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 2.6, 1.0) });
  const kh = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.022), warm);
  kh.position.set(HW - 0.11, 0.835, 0.0575); g.add(kh);

  // frame: an arched casing in dark wood, deep enough to hide the curve of the wall behind
  const FW = 0.1, IN = HW + 0.013;
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-HW - FW, 0); frameShape.lineTo(-HW - FW, RECT);
  frameShape.absarc(0, RECT, HW + FW, PI, 0, true);
  frameShape.lineTo(HW + FW, 0); frameShape.lineTo(IN, 0); frameShape.lineTo(IN, RECT);
  frameShape.absarc(0, RECT, IN, 0, PI, false);
  frameShape.lineTo(-IN, 0); frameShape.closePath();
  const fgeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 24 });
  fgeo.translate(0, 0, -0.07);
  const frame = mesh(fgeo, oakDark);
  g.add(frame);
  // lamplight from the cottage side, seen round the edges of the leaf
  const rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.75, 0.28) });
  const back = new THREE.Mesh(new THREE.ShapeGeometry(archShape(HW + 0.02, RECT, 0), 24), rimMat);
  back.position.set(0, 0, -0.012); g.add(back);
  // the crack of light under the door
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.01, GAP), new THREE.MeshBasicMaterial({ color: new THREE.Color(7.0, 3.6, 1.3) }));
  crack.position.set(0, GAP / 2, -0.004); g.add(crack);
  // and its spill across the floorboards
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({
    map: T.glow, color: new THREE.Color(0.75, 0.38, 0.12), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  spill.rotation.x = -PI / 2; spill.scale.set(1, 0.7, 1); spill.position.set(0, 0.011, 0.12); spill.renderOrder = 1;
  g.add(spill);
  // hand-painted sign above
  const sign = mesh(new THREE.BoxGeometry(0.34, 0.085, 0.014), [M.woodDark, M.woodDark, M.woodDark, M.woodDark,
    new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.8 }), M.woodDark], false, true);
  sign.position.set(0.0, 1.4, 0.064); sign.rotation.z = -0.025;
  g.add(sign);

  let tt = 0;
  return {
    group: g,
    update(dt) {
      tt += dt;
      // someone moving about on the other side now and then
      const f = 1 - 0.18 * Math.max(0, Math.sin(tt * 0.37)) ** 8 + 0.04 * Math.sin(tt * 9.1) * Math.sin(tt * 2.3);
      crack.material.color.setRGB(7.0 * f, 3.6 * f, 1.3 * f);
      spill.material.color.setRGB(0.75 * f, 0.38 * f, 0.12 * f);
      rimMat.color.setRGB(1.5 * f, 0.75 * f, 0.28 * f);
    },
  };
}
