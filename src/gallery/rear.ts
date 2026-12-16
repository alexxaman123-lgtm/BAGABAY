import { CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, type BufferAttribute, type BufferGeometry, type DataTexture } from 'three';

/**
 * The back of a stretched canvas: canvas folded over four mitred pine bars, plain on the inside. The depth and the pine
 * come from the product specification. Bar width and fold are typical of a 0.75 inch stretcher and are not a photograph
 * of the supplier's frame, so nothing more specific (fixings, hooks, labels) is drawn.
 */
const BAR = 3.8, FOLD = 2.2;

function painted(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const sheet = document.createElement('canvas');
  sheet.width = width; sheet.height = height;
  draw(sheet.getContext('2d')!);
  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

let wood: CanvasTexture | null = null;
/** Straight pine grain, generated once. */
function pine(): CanvasTexture {
  if (wood) return wood;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  wood = painted(512, 128, pen => {
    pen.fillStyle = '#d8b88a'; pen.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 90; i++) {
      const y = random() * 128, bend = (random() - .5) * 5;
      pen.strokeStyle = random() > .4 ? `rgba(150,104,58,${.05 + random() * .16})` : `rgba(244,220,178,${.08 + random() * .2})`;
      pen.lineWidth = .5 + random() * 1.8;
      pen.beginPath(); pen.moveTo(0, y); pen.bezierCurveTo(170, y + bend, 340, y - bend, 512, y); pen.stroke();
    }
  });
  wood.wrapS = wood.wrapT = RepeatWrapping;
  return wood;
}

const facingBack = <T extends BufferGeometry>(geometry: T, z: number): T => { geometry.rotateY(Math.PI); geometry.translate(0, 0, z); return geometry; };
/** Pattern coordinates in centimetres, along the grain. */
function grain(geometry: BufferGeometry, along: 'x' | 'y', shift: number) {
  const position = geometry.attributes.position as BufferAttribute, uv = geometry.attributes.uv as BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    uv.setXY(i, (along === 'x' ? x : y) / 46 + shift, ((along === 'x' ? y : x) + z) / 11 + shift);
  }
}

export function makeRear(width: number, height: number, depth: number, weave: DataTexture): { group: Group; dispose: () => void } {
  const group = new Group(), back = -depth / 2, hw = width / 2, hh = height / 2;
  const linen = weave.clone(); linen.repeat.set(1 / 1.6, 1 / 1.6); linen.needsUpdate = true;

  // The canvas turned over the edge of the bars.
  const rim = new Shape(); rim.moveTo(-hw + .05, -hh + .05); rim.lineTo(hw - .05, -hh + .05); rim.lineTo(hw - .05, hh - .05); rim.lineTo(-hw + .05, hh - .05); rim.closePath();
  const hole = new Shape(); const fw = hw - FOLD, fh = hh - FOLD; hole.moveTo(-fw, -fh); hole.lineTo(-fw, fh); hole.lineTo(fw, fh); hole.lineTo(fw, -fh); hole.closePath();
  rim.holes.push(hole);
  const cloth = new MeshLambertMaterial({ color: 0xd0c3ab, normalMap: linen });
  group.add(new Mesh(facingBack(new ShapeGeometry(rim), back - .02), cloth));

  // Four bars, mitred at the corners.
  const timber = new MeshLambertMaterial({ map: pine() }), ow = hw - .2, oh = hh - .2, iw = hw - BAR, ih = hh - BAR, seam = .05;
  const bars: [number, number][][] = [
    [[-ow + seam, -oh], [ow - seam, -oh], [iw - seam, -ih], [-iw + seam, -ih]],
    [[-ow + seam, oh], [-iw + seam, ih], [iw - seam, ih], [ow - seam, oh]],
    [[-ow, -oh + seam], [-iw, -ih + seam], [-iw, ih - seam], [-ow, oh - seam]],
    [[ow, -oh + seam], [ow, oh - seam], [iw, ih - seam], [iw, -ih + seam]],
  ];
  bars.forEach((points, i) => {
    const shape = new Shape(); points.forEach(([x, y], n) => n ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath();
    const bar = new ExtrudeGeometry(shape, { depth: depth - .35, bevelEnabled: false });
    bar.translate(0, 0, back + .03);
    grain(bar, i < 2 ? 'x' : 'y', i * .37);
    group.add(new Mesh(bar, timber));
  });

  // The reverse of the printed cloth, in the shade of the bars.
  const inside = painted(384, Math.max(64, Math.round(384 * height / width)), pen => {
    const { width: w, height: h } = pen.canvas, reach = 384 * 2.6 / width;
    pen.fillStyle = '#e3d9c6'; pen.fillRect(0, 0, w, h);
    for (const [x0, y0, x1, y1] of [[0, 0, reach, 0], [w, 0, w - reach * .6, 0], [0, 0, 0, reach * 1.3], [0, h, 0, h - reach * .5]]) {
      const shade = pen.createLinearGradient(x0, y0, x1, y1); shade.addColorStop(0, 'rgba(70,50,30,.5)'); shade.addColorStop(.4, 'rgba(70,50,30,.16)'); shade.addColorStop(1, 'rgba(70,50,30,0)');
      pen.fillStyle = shade; pen.fillRect(0, 0, w, h);
    }
  });
  const reverse = new MeshLambertMaterial({ map: inside });
  group.add(new Mesh(facingBack(new PlaneGeometry(iw * 2, ih * 2), depth / 2 - .3), reverse));

  return { group, dispose: () => { group.children.forEach(child => (child as Mesh).geometry.dispose()); inside.dispose(); linen.dispose(); cloth.dispose(); timber.dispose(); reverse.dispose(); } };
}
