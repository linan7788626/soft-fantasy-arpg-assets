/**
 * Soft Fantasy ARPG — Pure-JS Runtime Diorama Wall Compiler & Phaser 4 Texture Baker.
 * Ports the rounded-orthographic 3/4 diorama wall projection (CELL=64, STEP=4, HALF=20, HEIGHT=128, RADIUS=12)
 * for arbitrary W x H floor masks and Tiled maps with zero Python runtime dependency.
 */

export const WALL_CONSTANTS = Object.freeze({
  CELL: 64,
  STEP: 4,
  HALF: 20,
  HEIGHT: 128,
  RADIUS: 12,
  TEXTURE_PERIOD: 256,
});

function keyXY(x, y) {
  return `${x},${y}`;
}

function buildGateSpec(passageCell, cell = WALL_CONSTANTS.CELL, half = WALL_CONSTANTS.HALF, height = WALL_CONSTANTS.HEIGHT) {
  const x = (passageCell + 0.5) * cell - 40;
  const y = half - 104;
  const w = 80;
  const h = 104;
  const r = 12;
  const opening = [[x, y + h], [x, y + r]];
  for (let j = 1; j <= 8; j++) {
    const t = j / 8;
    opening.push([
      (1 - t) ** 2 * x + 2 * (1 - t) * t * x + t * t * (x + r),
      (1 - t) ** 2 * (y + r) + 2 * (1 - t) * t * y + t * t * y,
    ]);
  }
  opening.push([x + w - r, y]);
  for (let j = 1; j <= 8; j++) {
    const t = j / 8;
    opening.push([
      (1 - t) ** 2 * (x + w - r) + 2 * (1 - t) * t * (x + w) + t * t * (x + w),
      (1 - t) ** 2 * y + 2 * (1 - t) * t * y + t * t * (y + r),
    ]);
  }
  opening.push([x + w, y + h]);
  const start = Math.max(0, passageCell - 1);
  const end = passageCell + 2;
  return {
    start,
    end,
    passage: passageCell,
    x: start * cell,
    y: -half - height,
    width: (end - start) * cell,
    height: height + 2 * half,
    baseline: half,
    opening: {
      rect: [x, y, w, h],
      contour: opening,
      leaf_rect: [x + 2, y + 2, w - 4, h - 4],
    },
    occlusion_rect: [start * cell - half, -half - height, (end - start) * cell + 2 * half, height + 2 * half],
  };
}

function boundaryLoops(maskMap, step = WALL_CONSTANTS.STEP, radiusMax = WALL_CONSTANTS.RADIUS) {
  const edges = new Map();
  for (const k of maskMap.keys()) {
    const [sx, sy] = k.split(',').map(Number);
    const checks = [
      [sx, sy - 1, [sx, sy], [sx + 1, sy]],
      [sx + 1, sy, [sx + 1, sy], [sx + 1, sy + 1]],
      [sx, sy + 1, [sx + 1, sy + 1], [sx, sy + 1]],
      [sx - 1, sy, [sx, sy + 1], [sx, sy]],
    ];
    for (const [nx, ny, a, b] of checks) {
      if (!maskMap.has(keyXY(nx, ny))) {
        const ak = keyXY(a[0], a[1]);
        const list = edges.get(ak);
        if (list) list.push(b);
        else edges.set(ak, [b]);
      }
    }
  }

  const loops = [];
  while (edges.size > 0) {
    const startKey = edges.keys().next().value;
    let curKey = startKey;
    const points = [];
    let guard = 0;
    while (guard++ < 200000) {
      const [px, py] = curKey.split(',').map(Number);
      points.push([px * step, py * step]);
      const nextList = edges.get(curKey);
      if (!nextList || nextList.length === 0) break;
      const nxt = nextList.pop();
      if (nextList.length === 0) edges.delete(curKey);
      curKey = keyXY(nxt[0], nxt[1]);
      if (curKey === startKey) break;
    }
    if (points.length < 3) continue;

    const simple = [];
    for (let i = 0; i < points.length; i++) {
      const prev = points[(i - 1 + points.length) % points.length];
      const p = points[i];
      const nxt = points[(i + 1) % points.length];
      if ((p[0] - prev[0]) * (nxt[1] - p[1]) !== (p[1] - prev[1]) * (nxt[0] - p[0])) {
        simple.push(p);
      }
    }
    if (simple.length < 3) continue;

    const rounded = [];
    for (let i = 0; i < simple.length; i++) {
      const prev = simple[(i - 1 + simple.length) % simple.length];
      const p = simple[i];
      const nxt = simple[(i + 1) % simple.length];
      const lp = Math.hypot(prev[0] - p[0], prev[1] - p[1]);
      const ln = Math.hypot(nxt[0] - p[0], nxt[1] - p[1]);
      const radius = Math.min(radiusMax, lp * 0.45, ln * 0.45);
      const a = [p[0] + ((prev[0] - p[0]) * radius) / lp, p[1] + ((prev[1] - p[1]) * radius) / lp];
      const b = [p[0] + ((nxt[0] - p[0]) * radius) / ln, p[1] + ((nxt[1] - p[1]) * radius) / ln];
      for (let j = 0; j < 7; j++) {
        const t = j / 6;
        rounded.push([
          Number(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * p[0] + t * t * b[0]).toFixed(4)),
          Number(((1 - t) ** 2 * a[1] + 2 * (1 - t) * t * p[1] + t * t * b[1]).toFixed(4)),
        ]);
      }
    }
    loops.push(rounded);
  }
  return loops;
}

function polygonArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

/**
 * Compile rounded diorama wall geometry + Arcade Physics colliders for any W x H room or Tiled floor mask.
 */
export function compileDioramaWallLayout({
  width,
  height,
  cutouts = [],
  floorMask = null,
  partitions = [],
  gates = [],
  nativeFaceSize = [1024, 512],
} = {}) {
  const {CELL, STEP, HALF, HEIGHT, RADIUS, TEXTURE_PERIOD} = WALL_CONSTANTS;
  const W = Math.max(1, Math.floor(width || 12));
  const H = Math.max(1, Math.floor(height || 8));

  const isFloor = (gx, gy) => {
    if (gx < 0 || gy < 0 || gx >= W || gy >= H) return false;
    if (typeof floorMask === 'function') return Boolean(floorMask(gx, gy));
    if (Array.isArray(floorMask)) {
      if (Array.isArray(floorMask[gy])) return Boolean(floorMask[gy][gx]);
      return Boolean(floorMask[gy * W + gx]);
    }
    for (const ct of cutouts || []) {
      if (gx >= ct.xMin && gx < ct.xMax && gy >= ct.yMin && gy < ct.yMax) return false;
    }
    return true;
  };

  const maskMap = new Map();
  const edges = [];
  const rawColliders = [];

  const addRect = (x0, y0, x1, y1, fg = false) => {
    const gx0 = Math.floor(x0 / STEP);
    const gx1 = Math.floor(x1 / STEP);
    const gy0 = Math.floor(y0 / STEP);
    const gy1 = Math.floor(y1 / STEP);
    for (let yy = gy0; yy < gy1; yy++) {
      for (let xx = gx0; xx < gx1; xx++) {
        const k = keyXY(xx, yy);
        maskMap.set(k, Boolean(maskMap.get(k)) || fg);
      }
    }
    rawColliders.push({x: x0, y: y0, width: x1 - x0, height: y1 - y0});
  };

  const southLipRows = new Map();
  const southWallEnds = new Set();

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!isFloor(x, y)) continue;
      const dirs = [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ];
      for (const [dx, dy] of dirs) {
        if (isFloor(x + dx, y + dy)) continue;
        if (dy !== 0) {
          const yy = (y + (dy === 1 ? 1 : 0)) * CELL;
          const isSouth = dy === 1;
          addRect(x * CELL, yy - HALF, (x + 1) * CELL, yy + HALF, isSouth);
          edges.push([[x * CELL, yy], [(x + 1) * CELL, yy], isSouth]);
          if (isSouth) {
            const set = southLipRows.get(yy) || new Set();
            set.add(x);
            southLipRows.set(yy, set);
          }
        } else {
          const xx = (x + (dx === 1 ? 1 : 0)) * CELL;
          addRect(xx - HALF, y * CELL, xx + HALF, (y + 1) * CELL, false);
          edges.push([[xx, y * CELL], [xx, (y + 1) * CELL], false]);
          if (!isFloor(x, y + 1)) {
            southWallEnds.add(keyXY(xx / CELL, y + 1));
          }
        }
      }
    }
  }

  for (const part of partitions || []) {
    const col = Number(part.col);
    const openStart = Number(part.openRowStart ?? 0);
    const openEnd = Number(part.openRowEnd ?? 0);
    if (openStart > 0) {
      addRect(col * CELL - HALF, 0, col * CELL + HALF, openStart * CELL, false);
    }
    if (openEnd < H) {
      addRect(col * CELL - HALF, openEnd * CELL, col * CELL + HALF, H * CELL, false);
      southWallEnds.add(keyXY(col, H));
    }
  }

  const vertices = new Map();
  for (const [a, b, fg] of edges) {
    const horiz = a[1] === b[1];
    for (const p of [a, b]) {
      const k = keyXY(p[0], p[1]);
      const list = vertices.get(k);
      if (list) list.push([horiz, fg]);
      else vertices.set(k, [[horiz, fg]]);
    }
  }
  for (const [k, ds] of vertices.entries()) {
    const hasH = ds.some(d => d[0]);
    const hasV = ds.some(d => !d[0]);
    if (hasH && hasV) {
      const [vx, vy] = k.split(',').map(Number);
      addRect(vx - HALF, vy - HALF, vx + HALF, vy + HALF, ds.some(d => d[1]));
    }
  }

  const contours = boundaryLoops(maskMap, STEP, RADIUS);
  const cap_contours = contours.map(loop => loop.map(([x, y]) => [x, y - HEIGHT]));

  const ysSet = new Set();
  const fgByY = new Map();
  for (const [k, isFg] of maskMap.entries()) {
    const [xx, yy] = k.split(',').map(Number);
    ysSet.add(yy);
    if (isFg) {
      const arr = fgByY.get(yy) || [];
      arr.push(xx);
      fgByY.set(yy, arr);
    }
  }
  const ys = Array.from(ysSet).sort((a, b) => a - b);
  const foreground_rects = [];
  for (const y of ys) {
    const xs = (fgByY.get(y) || []).sort((a, b) => a - b);
    if (xs.length === 0) continue;
    let start = xs[0];
    let prev = xs[0];
    for (let idx = 1; idx <= xs.length; idx++) {
      const x = idx < xs.length ? xs[idx] : null;
      if (x !== null && x === prev + 1) {
        prev = x;
        continue;
      }
      const rx = start * STEP;
      const rw = (prev + 1 - start) * STEP;
      const ry = y * STEP - HEIGHT;
      let merged = null;
      for (let rIdx = foreground_rects.length - 1; rIdx >= 0; rIdx--) {
        const r = foreground_rects[rIdx];
        if (r[0] === rx && r[2] === rw && r[1] + r[3] === ry) {
          merged = r;
          break;
        }
      }
      if (merged) merged[3] += STEP;
      else foreground_rects.push([rx, ry, rw, STEP]);
      start = prev = x;
    }
  }

  const faces = [];
  const outlines = [];
  const [faceW, faceH] = nativeFaceSize;

  for (const loop of contours) {
    const lineRuns = [];
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 0.0001) continue;
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const inX = Math.floor((mx - (dy / len) * 2) / STEP);
      const inY = Math.floor((my + (dx / len) * 2) / STEP);
      const fg = Boolean(maskMap.get(keyXY(inX, inY)));
      const aa = [a[0], a[1] - HEIGHT];
      const bb = [b[0], b[1] - HEIGHT];
      const last = lineRuns[lineRuns.length - 1];
      if (last && last.foreground === fg && last.points[last.points.length - 1][0] === aa[0] && last.points[last.points.length - 1][1] === aa[1]) {
        last.points.push(bb);
      } else {
        lineRuns.push({points: [aa, bb], foreground: fg});
      }
      if (dx >= -0.0001) continue; // Only south-facing faces visible
      const left = b;
      const right = a;
      let x = left[0];
      while (x < right[0] - 0.0001) {
        const end = Math.min(right[0], (Math.floor(x / TEXTURE_PERIOD) + 1) * TEXTURE_PERIOD);
        if (end - x < 0.0001) break;
        const y0 = left[1] + ((right[1] - left[1]) * (x - left[0])) / (right[0] - left[0]);
        const y1 = left[1] + ((right[1] - left[1]) * (end - left[0])) / (right[0] - left[0]);
        const uMod = ((x % TEXTURE_PERIOD) + TEXTURE_PERIOD) % TEXTURE_PERIOD;
        faces.push({
          asset: 'wall_face',
          src: [(uMod / TEXTURE_PERIOD) * faceW, 0, ((end - x) / TEXTURE_PERIOD) * faceW, faceH],
          transform: [end - x, y1 - y0, 0, HEIGHT, x, y0 - HEIGHT],
          foreground: fg,
        });
        x = end;
      }
    }
    outlines.push(...lineRuns);
  }

  // Merge contiguous south cutaway lips per row
  const cutaway_lips = [];
  for (const [yy, colsSet] of Array.from(southLipRows.entries()).sort((a, b) => a[0] - b[0])) {
    const cols = Array.from(colsSet).sort((a, b) => a - b);
    let s = cols[0];
    let p = cols[0];
    for (let i = 1; i <= cols.length; i++) {
      const c = i < cols.length ? cols[i] : null;
      if (c !== null && c === p + 1) {
        p = c;
        continue;
      }
      cutaway_lips.push([s * CELL, yy, (p + 1) * CELL]);
      s = p = c;
    }
  }

  const cutaway_ends = [];
  for (const k of southWallEnds) {
    const [cx, cy] = k.split(',').map(Number);
    const x = cx * CELL;
    const y = cy * CELL;
    const top = y - HEIGHT - HALF - 4;
    cutaway_ends.push([
      [x - HALF, top],
      [x + HALF, top],
      [x + HALF, y - 12],
      [x + 16, y - 5],
      [x + 9, y],
      [x - 9, y],
      [x - 16, y - 5],
      [x - HALF, y - 12],
    ]);
  }

  const compiledGates = (gates || []).map(g =>
    buildGateSpec(typeof g === 'number' ? g : Number(g.passageCell ?? g.cell ?? Math.floor(W / 2)), CELL, HALF, HEIGHT)
  );

  // Build compact axis-aligned collider boxes for Arcade Physics (split around carved north gates)
  const colliders = [];
  for (const rc of rawColliders) {
    let blocked = false;
    for (const gt of compiledGates) {
      const [ox, , ow] = gt.opening.rect;
      if (rc.y <= HALF && rc.y + rc.height >= -HALF && rc.x + rc.width > ox && rc.x < ox + ow) {
        blocked = true;
        break;
      }
    }
    if (!blocked) colliders.push(rc);
  }

  // Build floor cells list for painting flagstones + ambient occlusion
  const floorCells = [];
  for (let gy = 0; gy < H; gy++) {
    for (let gx = 0; gx < W; gx++) {
      if (isFloor(gx, gy)) floorCells.push([gx, gy]);
    }
  }

  return {
    width: W,
    height: H,
    thickness: 2 * HALF,
    wallHeight: HEIGHT,
    cornerRadius: RADIUS,
    texturePeriod: TEXTURE_PERIOD,
    bounds: [-HALF, -HALF - HEIGHT, W * CELL + 2 * HALF, H * CELL + 2 * HALF + HEIGHT],
    cap_contours,
    cap_outer_contours: cap_contours.filter(p => polygonArea(p) > 0),
    cap_hole_contours: cap_contours.filter(p => polygonArea(p) < 0),
    foreground_rects,
    faces,
    outlines,
    cutaway_lips,
    cutaway_ends,
    gates: compiledGates,
    floorCells,
    partitions: partitions || [],
    colliders,
  };
}

function getTintedCanvas(scene, textureKey, hexColor) {
  if (!scene.game.__tintedMaterials) {
    scene.game.__tintedMaterials = new Map();
  }
  const cache = scene.game.__tintedMaterials;
  const cacheKey = `${textureKey}:${hexColor || '#ffffff'}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const src = scene.textures.get(textureKey).getSourceImage();
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(src, 0, 0);
  if (hexColor && hexColor.toLowerCase() !== '#ffffff') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = hexColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(src, 0, 0);
  }
  cache.set(cacheKey, canvas);
  return canvas;
}

function buildPortalPathFromGate(gate, extend = 0) {
  const p = gate.opening.contour;
  const path = new Path2D();
  path.moveTo(p[0][0], p[0][1] + extend);
  for (let i = 1; i < p.length; i++) {
    path.lineTo(p[i][0], p[i][1] + (i === p.length - 1 ? extend : 0));
  }
  path.closePath();
  return path;
}

function drawWallLayer(ctx, compiled, {tintedFace, tintedCap, nativeFaceSize, foreground}) {
  const [nativeW, nativeH] = nativeFaceSize;
  const sxScale = tintedFace.width / nativeW;
  const syScale = tintedFace.height / nativeH;

  const faceMask = new Path2D();
  faceMask.rect(...compiled.bounds);
  for (const gt of compiled.gates) {
    faceMask.addPath(buildPortalPathFromGate(gt, 2));
  }

  ctx.save();
  ctx.clip(faceMask, 'evenodd');
  for (const q of compiled.faces) {
    if (Boolean(q.foreground) !== foreground) continue;
    ctx.save();
    ctx.transform(...q.transform);
    const [sx, sy, sw, sh] = q.src;
    ctx.drawImage(tintedFace, sx * sxScale, sy * syScale, sw * sxScale, sh * syScale, 0, 0, 1, 1);
    ctx.restore();

    const [a, , , d, e, f] = q.transform;
    const x0 = Math.min(e, e + a);
    const w = Math.abs(a);
    const h = Math.abs(d);
    if (w > 2 && h > 24) {
      const topShade = ctx.createLinearGradient(0, f, 0, f + 22);
      topShade.addColorStop(0, 'rgba(26,20,18,.44)');
      topShade.addColorStop(0.55, 'rgba(26,20,18,.16)');
      topShade.addColorStop(1, 'rgba(26,20,18,0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(x0, f, w, 22);

      const baseShade = ctx.createLinearGradient(0, f + h - 12, 0, f + h);
      baseShade.addColorStop(0, 'rgba(26,18,12,0)');
      baseShade.addColorStop(1, 'rgba(26,18,12,.26)');
      ctx.fillStyle = baseShade;
      ctx.fillRect(x0, f + h - 12, w, 12);
    }
  }
  ctx.restore();

  const cap = new Path2D();
  for (const p of compiled.cap_contours) {
    cap.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) cap.lineTo(p[i][0], p[i][1]);
    cap.closePath();
  }
  ctx.save();
  ctx.clip(cap, 'evenodd');
  const region = new Path2D();
  if (!foreground) region.rect(...compiled.bounds);
  for (const r of compiled.foreground_rects) region.rect(...r);
  ctx.clip(region, 'evenodd');
  const capPattern = ctx.createPattern(tintedCap, 'repeat');
  capPattern.setTransform(
    new DOMMatrix().scale(compiled.texturePeriod / tintedCap.width, compiled.texturePeriod / tintedCap.height)
  );
  ctx.fillStyle = capPattern;
  ctx.fill(cap, 'evenodd');
  ctx.restore();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const line of compiled.outlines) {
    if (Boolean(line.foreground) !== foreground) continue;
    ctx.beginPath();
    ctx.moveTo(line.points[0][0], line.points[0][1]);
    for (let i = 1; i < line.points.length; i++) ctx.lineTo(line.points[i][0], line.points[i][1]);
    ctx.strokeStyle = 'rgba(44,38,36,.42)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.save();
    ctx.translate(-0.6, -0.6);
    ctx.strokeStyle = 'rgba(255,248,228,.58)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawGenericFloorAO(ctx, compiled) {
  const {CELL, HALF} = WALL_CONSTANTS;
  const floorSet = new Set(compiled.floorCells.map(([x, y]) => keyXY(x, y)));
  const fillGrad = (x, y, w, h, x1, y1, x2, y2, stops) => {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [t, col] of stops) g.addColorStop(t, col);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  const aoNorth = [[0, 'rgba(32,20,12,.42)'], [0.45, 'rgba(32,20,12,.14)'], [1, 'rgba(32,20,12,0)']];
  const aoSide = [[0, 'rgba(32,20,12,.30)'], [0.5, 'rgba(32,20,12,.10)'], [1, 'rgba(32,20,12,0)']];

  for (const [gx, gy] of compiled.floorCells) {
    const x0 = gx * CELL;
    const y0 = gy * CELL;
    const isGateCol = gy === 0 && compiled.gates.some(gt => gt.passage === gx);
    if (!floorSet.has(keyXY(gx, gy - 1)) && !isGateCol) {
      fillGrad(x0, y0 + HALF, CELL, 30, 0, y0 + HALF, 0, y0 + HALF + 30, aoNorth);
    }
    if (!floorSet.has(keyXY(gx - 1, gy))) {
      fillGrad(x0 + HALF, y0, 22, CELL, x0 + HALF, 0, x0 + HALF + 22, 0, aoSide);
    }
    if (!floorSet.has(keyXY(gx + 1, gy))) {
      fillGrad(x0 + CELL - HALF - 22, y0, 22, CELL, x0 + CELL - HALF, 0, x0 + CELL - HALF - 22, 0, aoSide);
    }
    if (!floorSet.has(keyXY(gx, gy + 1))) {
      fillGrad(x0, y0 + CELL - 14, CELL, 14, 0, y0 + CELL, 0, y0 + CELL - 14, [
        [0, 'rgba(26,18,12,.20)'],
        [1, 'rgba(26,18,12,0)'],
      ]);
    }
  }
}

/**
 * Bake compiled diorama walls into cached Phaser 4 CanvasTextures (bgKey, fgKey, lintelKey).
 */
export function bakeDioramaWallTextures(
  scene,
  layoutKey,
  compiled,
  {
    palette = {},
    floorTextureKey = 'tile-floor',
    faceTextureKey = 'tile-wall-face',
    capTextureKey = 'tile-wall-cap',
    nativeFaceSize = [1024, 512],
    paintFloor = true,
  } = {}
) {
  const {CELL} = WALL_CONSTANTS;
  const [bx, by, bw, bh] = compiled.bounds;
  const bgKey = `diorama-bg-${layoutKey}`;
  const fgKey = `diorama-fg-${layoutKey}`;
  const primaryGate = compiled.gates[0] || null;
  const lintelKey = primaryGate ? `diorama-lintel-${layoutKey}` : null;

  const tintedFloor = paintFloor && scene.textures.exists(floorTextureKey)
    ? getTintedCanvas(scene, floorTextureKey, palette?.floor || '#ffffff')
    : null;
  const tintedFace = getTintedCanvas(scene, faceTextureKey, palette?.wallFace || '#ffffff');
  const tintedCap = getTintedCanvas(scene, capTextureKey, palette?.wallCap || '#ffffff');

  if (!scene.textures.exists(bgKey)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(bw);
    c.height = Math.ceil(bh);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(-bx, -by);

    if (tintedFloor) {
      ctx.save();
      ctx.beginPath();
      for (const [gx, gy] of compiled.floorCells) {
        ctx.rect(gx * CELL, gy * CELL, CELL, CELL);
      }
      for (const gt of compiled.gates) {
        ctx.rect(gt.passage * CELL, -CELL, CELL, CELL);
      }
      ctx.clip();
      const floorPat = ctx.createPattern(tintedFloor, 'repeat');
      floorPat.setTransform(
        new DOMMatrix().scale((CELL * 4) / tintedFloor.width, (CELL * 4) / tintedFloor.height)
      );
      ctx.fillStyle = floorPat;
      ctx.fillRect(0, -CELL, compiled.width * CELL, (compiled.height + 1) * CELL);
      drawGenericFloorAO(ctx, compiled);
      ctx.restore();
    } else {
      drawGenericFloorAO(ctx, compiled);
    }

    drawWallLayer(ctx, compiled, {tintedFace, tintedCap, nativeFaceSize, foreground: false});

    for (const [left, y, right] of compiled.cutaway_lips) {
      ctx.fillStyle = 'rgba(20,24,28,.76)';
      ctx.fillRect(left, y, right - left, 5);
      ctx.fillStyle = 'rgba(244,210,148,.62)';
      ctx.fillRect(left, y - 2, right - left, 2);
    }

    const capPat = ctx.createPattern(tintedCap, 'repeat');
    capPat.setTransform(
      new DOMMatrix().scale(compiled.texturePeriod / tintedCap.width, compiled.texturePeriod / tintedCap.height)
    );
    for (const pts of compiled.cutaway_ends) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = capPat;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(37,48,59,.28)';
      ctx.stroke();
    }

    for (const gt of compiled.gates) {
      const pPath = buildPortalPathFromGate(gt, 0);
      const [, oy0, , oh] = gt.opening.rect;
      ctx.save();
      ctx.clip(pPath);
      const archShade = ctx.createLinearGradient(0, oy0, 0, oy0 + oh);
      archShade.addColorStop(0, 'rgba(44,36,28,.48)');
      archShade.addColorStop(1, 'rgba(44,36,28,0)');
      ctx.fillStyle = archShade;
      ctx.fill(pPath);
      ctx.restore();

      const oc = gt.opening.contour;
      ctx.beginPath();
      ctx.moveTo(oc[0][0], oc[0][1]);
      for (let i = 1; i < oc.length; i++) ctx.lineTo(oc[i][0], oc[i][1]);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(65,49,31,.30)';
      ctx.stroke();
      ctx.save();
      ctx.translate(-0.5, -0.5);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,239,199,.45)';
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    scene.textures.addCanvas(bgKey, c);
  }

  if (!scene.textures.exists(fgKey)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(bw);
    c.height = Math.ceil(bh);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(-bx, -by);
    drawWallLayer(ctx, compiled, {tintedFace, tintedCap, nativeFaceSize, foreground: true});
    ctx.restore();
    scene.textures.addCanvas(fgKey, c);
  }

  if (lintelKey && primaryGate && !scene.textures.exists(lintelKey)) {
    const [lx, ly, lw, lh] = primaryGate.occlusion_rect;
    const c = document.createElement('canvas');
    c.width = Math.ceil(lw);
    c.height = Math.ceil(lh);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(-lx, -ly);
    drawWallLayer(ctx, compiled, {tintedFace, tintedCap, nativeFaceSize, foreground: false});
    ctx.restore();
    scene.textures.addCanvas(lintelKey, c);
  }

  return {
    bgKey,
    fgKey,
    lintelKey,
    bounds: compiled.bounds,
    occlusionRect: primaryGate ? primaryGate.occlusion_rect : null,
    primaryGate,
    colliders: compiled.colliders,
  };
}

/**
 * Create a Phaser 4 Arcade Physics staticGroup matching the compiled wall colliders.
 */
export function attachArcadeWallColliders(scene, compiled, offsetX = 0, offsetY = 0) {
  if (!scene.physics?.add?.staticGroup) {
    throw new Error('attachArcadeWallColliders requires Phaser Arcade Physics enabled on the scene.');
  }
  const group = scene.physics.add.staticGroup();
  for (const rect of compiled.colliders || []) {
    const cx = offsetX + rect.x + rect.width / 2;
    const cy = offsetY + rect.y + rect.height / 2;
    const zone = scene.add.zone(cx, cy, rect.width, rect.height);
    scene.physics.add.existing(zone, true);
    group.add(zone);
  }
  return group;
}
