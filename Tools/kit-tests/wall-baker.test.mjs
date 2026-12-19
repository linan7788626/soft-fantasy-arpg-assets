import test from 'node:test';
import assert from 'node:assert/strict';
import {compileDioramaWallLayout, WALL_CONSTANTS} from '../../Prototypes/PhaserDungeon/sdk/wall-baker.js';

test('compileDioramaWallLayout: standard 12x8 room with north gate', () => {
  const layout = compileDioramaWallLayout({
    width: 12,
    height: 8,
    gates: [6],
  });
  assert.equal(layout.width, 12);
  assert.equal(layout.height, 8);
  assert.deepEqual(layout.bounds, [
    -WALL_CONSTANTS.HALF,
    -WALL_CONSTANTS.HALF - WALL_CONSTANTS.HEIGHT,
    12 * WALL_CONSTANTS.CELL + 2 * WALL_CONSTANTS.HALF,
    8 * WALL_CONSTANTS.CELL + 2 * WALL_CONSTANTS.HALF + WALL_CONSTANTS.HEIGHT,
  ]);
  assert(layout.cap_contours.length >= 2, 'Expected outer + inner hole contours');
  assert(layout.cap_outer_contours.length >= 1, 'Expected >= 1 outer contour');
  assert(layout.cap_hole_contours.length >= 1, 'Expected >= 1 hole contour');
  assert(layout.faces.length > 0, 'Expected south-facing ashlar faces');
  assert(layout.foreground_rects.length > 0, 'Expected south foreground cutaway rects');
  assert.equal(layout.gates.length, 1);
  assert.equal(layout.gates[0].passage, 6);
  assert(layout.colliders.length >= 30, 'Expected wall colliders around perimeter');
  assert.equal(layout.floorCells.length, 96);
});

test('compileDioramaWallLayout: arbitrary 16x12 room with SE cutout and internal divider', () => {
  const layout = compileDioramaWallLayout({
    width: 16,
    height: 12,
    cutouts: [{xMin: 11, xMax: 16, yMin: 8, yMax: 12}],
    partitions: [{col: 9, openRowStart: 4, openRowEnd: 7}],
    gates: [7],
  });
  assert.equal(layout.floorCells.length, 16 * 12 - 5 * 4);
  assert(layout.cutaway_lips.length >= 2, 'Expected split cutaway lips for L-shaped south perimeter');
  assert(layout.cutaway_ends.length >= 3, 'Expected cutaway ends at south vertical walls & divider');
  assert(layout.faces.some(f => f.foreground === false), 'Expected background wall faces');
  assert(layout.faces.some(f => f.foreground === true), 'Expected foreground south wall faces');
});

test('compileDioramaWallLayout: custom boolean floorMask grid', () => {
  const w = 10;
  const h = 6;
  const floorMask = Array.from({length: h}, (_, y) =>
    Array.from({length: w}, (_, x) => !(x >= 4 && x <= 5 && y >= 2 && y <= 3))
  );
  const layout = compileDioramaWallLayout({width: w, height: h, floorMask});
  assert.equal(layout.floorCells.length, w * h - 4);
  assert(layout.cap_contours.length >= 3, 'Expected outer + room hole + interior pillar contours');
  assert(layout.colliders.length > 0);
});
