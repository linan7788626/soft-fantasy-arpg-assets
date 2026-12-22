import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

import {createDungeonSimulation, routeSimEvents} from '../../Prototypes/PhaserDungeon/sim.js';
import {createWebAudioAdapter} from '../../Prototypes/PhaserDungeon/audio.js';
import {
  formatDialog,
  formatObjective,
  formatPopup,
  formatRoomLabel,
  formatToast,
} from '../../Prototypes/PhaserDungeon/strings.js';

const ROOT = resolve(import.meta.dirname, '../..');
const worldSpec = JSON.parse(
  readFileSync(resolve(ROOT, 'Assets/NLI_Prototype_Kit/Documentation/world-spec.json'), 'utf8')
);
const sfxCues = JSON.parse(
  readFileSync(resolve(ROOT, 'Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json'), 'utf8')
);
const dungeonConfig = JSON.parse(
  readFileSync(resolve(ROOT, 'Prototypes/PhaserDungeon/assets/dungeon-config.json'), 'utf8')
);

function makeSim(startRoomId) {
  return createDungeonSimulation(worldSpec, {
    startRoomId,
    calibration: dungeonConfig.calibration,
  });
}

function stepFor(sim, totalSeconds, input = {}, dt = 1 / 60) {
  const events = [];
  let remaining = totalSeconds;
  while (remaining > 1e-6) {
    const stepDt = Math.min(dt, remaining);
    const res = sim.step(stepDt, input);
    events.push(...res.events);
    remaining -= stepDt;
  }
  return events;
}

function stepUntil(sim, predicate, maxSeconds = 8, inputFn = () => ({}), dt = 1 / 60) {
  const events = [];
  let elapsed = 0;
  while (elapsed < maxSeconds) {
    if (predicate(sim.room, sim.run)) return {met: true, elapsed, events};
    const res = sim.step(dt, inputFn(elapsed, sim.room, sim.run));
    events.push(...res.events);
    elapsed += dt;
  }
  return {met: predicate(sim.room, sim.run), elapsed, events};
}

function inRoomBounds(room, x, y) {
  const {width, height, cutouts = []} = room.grid;
  if (!(x >= 0 && y >= 0 && x < width && y < height)) return false;
  for (const c of cutouts) {
    if (x >= c.xMin && x < c.xMax && y >= c.yMin && y < c.yMax) return false;
  }
  return true;
}

test('Overworld: Boss Golem chase -> windup -> slam VFX/SFX -> double loot_coin drop & stairs to hall', () => {
  const sim = makeSim('overworld');
  assert.equal(sim.room.id, 'overworld');
  assert.equal(sim.room.enclosure, 'open_overworld');

  // Solid village props block movement (cottage near [2.3, 2.05])
  const golem0 = sim.room.enemies.find(e => e.id === 'overworld_golem');
  assert(golem0 && golem0.profile === 'golem_boss' && golem0.hp === 6);

  // Move hero east past village well into golem aggro & attack range
  const approach = stepUntil(
    sim,
    r => {
      const g = r.enemies.find(e => e.id === 'overworld_golem');
      return Math.hypot(g.x - r.hero.x, g.y - r.hero.y) <= 1.3;
    },
    6,
    () => ({move: {x: 1, y: 0}})
  );
  assert(approach.met, 'hero should approach golem cleanly');

  // Verify golem enters windup and slams with slam SFX + rock/ground impact VFX + shake + hero damage
  const slamWait = stepUntil(
    sim,
    () => false,
    1.2,
    () => ({})
  );
  const slamSfx = slamWait.events.filter(e => e.type === 'sfx' && e.cue === 'slam');
  const slamVfx = slamWait.events.filter(
    e => e.type === 'vfx' && (e.assetId === 'vfx_rock_impact_01' || e.assetId === 'vfx_ground_impact')
  );
  const slamShake = slamWait.events.filter(e => e.type === 'shake');
  assert(slamSfx.length >= 1, 'golem slam should emit slam SFX');
  assert(slamVfx.length >= 2, 'golem slam should emit rock & ground impact VFX');
  assert(slamShake.length >= 1, 'golem slam should trigger camera shake');
  assert(sim.run.hp < sim.run.maxHp, 'golem slam within slamRadius should damage hero');

  // Defeat golem via spin attacks & arrows/sword swings
  const combatEvents = [];
  for (let i = 0; i < 6; i++) {
    const g = sim.room.enemies.find(e => e.id === 'overworld_golem');
    if (!g.alive) break;
    // Wait out hurt/cooldowns and position just west of golem facing east
    combatEvents.push(...stepFor(sim, 0.9, {intents: [{type: 'face', direction: 'east'}]}));
    // Re-close gap if knocked slightly
    const closeRes = stepUntil(
      sim,
      r => {
        const gm = r.enemies.find(e => e.id === 'overworld_golem');
        return !gm.alive || Math.hypot(gm.x - r.hero.x, gm.y - r.hero.y) <= 1.25;
      },
      2,
      () => ({move: {x: 1, y: 0}})
    );
    combatEvents.push(...closeRes.events);
    if (!sim.room.enemies.find(e => e.id === 'overworld_golem').alive) break;
    combatEvents.push(...stepFor(sim, 0.02, {intents: [{type: 'face', direction: 'east'}, {type: 'attack'}]}));
    combatEvents.push(...stepFor(sim, 0.4));
  }

  const golemEnd = sim.room.enemies.find(e => e.id === 'overworld_golem');
  assert.equal(golemEnd.alive, false, 'golem should be defeated after 6 hits');
  assert.equal(golemEnd.hp, 0);

  const coinDrops = sim.room.loots.filter(l => l.assetId === 'loot_coin');
  assert.equal(coinDrops.length, 2, 'golem must drop exactly 2 loot_coin items');
  for (const drop of coinDrops) {
    assert(Number.isFinite(drop.x) && Number.isFinite(drop.y), 'drop coords must be finite');
    assert(inRoomBounds(sim.room, drop.x, drop.y), `drop (${drop.x}, ${drop.y}) must be in room bounds`);
  }
  assert(
    Math.hypot(coinDrops[0].x - coinDrops[1].x, coinDrops[0].y - coinDrops[1].y) > 0.1,
    'double coin drops must sit at distinct coordinates'
  );

  // Wait loot pickup delay and collect both coins (+20 gems)
  stepFor(sim, 0.25);
  const gemsBefore = sim.run.gems;
  for (const target of [...sim.room.loots]) {
    stepUntil(
      sim,
      r => !r.loots.some(l => l.id === target.id),
      3,
      (_, r) => ({
        move: {
          x: Math.sign(target.x - r.hero.x),
          y: Math.sign(target.y - r.hero.y),
        },
      })
    );
  }
  assert.equal(sim.run.gems, gemsBefore + 20, 'collecting 2 coins should award +20 gems');

  // Walk to overworld dungeon stairs [6.0, 2.55] and press interact -> transitions to hall
  const walkStairs = stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 6.0, r.hero.y - 2.55) <= 0.75,
    8,
    (_, r) => ({
      move: {
        x: Math.abs(6.0 - r.hero.x) > 0.08 ? Math.sign(6.0 - r.hero.x) : 0,
        y: Math.abs(2.55 - r.hero.y) > 0.08 ? Math.sign(2.55 - r.hero.y) : 0,
      },
    })
  );
  assert(walkStairs.met, 'hero should walk around well to overworld stairs');
  const stairRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'hall');
  assert(stairRes.events.some(e => e.type === 'sfx' && e.cue === 'stairs'));
  assert(stairRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'hall'));
});

test('Hall -> Elbow -> Hall -> Arena full quest loop: 3-phase push, northGateLatch, key, chest, Elder shop, portal', () => {
  const sim = makeSim('hall');
  assert.equal(sim.room.id, 'hall');
  assert.equal(sim.run.questMilestone, 'gate');
  assert.equal(sim.room.door, false);

  // Chest locked notice before key
  stepUntil(sim, r => r.hero.x >= 9.0, 5, () => ({move: {x: 1, y: 0}}));
  stepUntil(sim, r => r.hero.y <= 2.9, 5, () => ({move: {x: 0, y: -1}}));
  const lockedRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.questMilestone, 'gate');
  assert(lockedRes.events.some(e => e.type === 'toast' && e.key === 'notice.chest_locked'));

  // Walk to west side of hall crate [5, 4] and push twice onto plate [7, 4]
  stepUntil(sim, r => r.hero.y >= 4.48, 5, () => ({move: {x: 0, y: 1}}));
  stepUntil(sim, r => r.hero.x <= 4.5, 5, () => ({move: {x: -1, y: 0}}));

  // Push #1: verify 3 phases (approach -> push -> release)
  const p1 = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert(sim.room.pushing, 'push #1 should enter pushing state');
  assert.equal(sim.room.hero.pushPhase, 'approach');
  let sawPushPhase = false;
  let sawReleasePhase = false;
  const pushEvents = [...p1.events];
  for (let i = 0; i < 60 && sim.room.pushing; i++) {
    const r = sim.step(0.02);
    pushEvents.push(...r.events);
    if (sim.room.hero.pushPhase === 'push') sawPushPhase = true;
    if (sim.room.hero.pushPhase === 'release') sawReleasePhase = true;
  }
  assert(sawPushPhase && sawReleasePhase, '3-phase push must pass through push and release');
  assert.equal(sim.room.crate.x, 6);
  assert.equal(sim.room.door, false);
  assert(pushEvents.some(e => e.type === 'sfx' && e.cue === 'push'));

  // Push #2 onto plate [7, 4]
  sim.step(1 / 60, {intents: [{type: 'interact'}]});
  const p2Events = stepFor(sim, 0.8);
  assert.equal(sim.room.crate.x, 7);
  assert.equal(sim.room.plateDown, true);
  assert.equal(sim.room.door, true);
  assert.equal(sim.run.questMilestone, 'key');
  assert(p2Events.some(e => e.type === 'sfx' && e.cue === 'door'));

  // Walk north through open gate into elbow and verify northGateLatch prevents bounce-back
  stepUntil(sim, r => r.hero.y <= 1.2, 5, () => ({move: {x: 0, y: -1}}));
  stepUntil(sim, r => Math.abs(r.hero.x - 6.5) <= 0.15, 5, (_, r) => ({
    move: {x: Math.sign(6.5 - r.hero.x), y: 0},
  }));
  const gateCross = stepUntil(sim, r => r.id === 'elbow', 4, () => ({move: {x: 0, y: -1}}));
  assert(gateCross.met, 'hero should cross open north gate into elbow');
  assert.equal(sim.room.door, true, 'elbow north door opens on arrival via gate');

  // Keep holding north (y: -1): northGateLatch must hold hero inside elbow
  stepFor(sim, 0.5, {move: {x: 0, y: -1}});
  assert.equal(sim.room.id, 'elbow', 'northGateLatch must prevent bouncing back to hall while holding north');
  assert.equal(sim.snapshot().latches.northGateLatch, true);
  assert.equal(sim.snapshot().rooms.elbow.arrivedViaGate, true);

  // Manual toggle_door must stay disabled while arrivedViaGate in elbow
  sim.step(1 / 60, {intents: [{type: 'toggle_door'}]});
  assert.equal(sim.room.door, true);

  // Release north input -> latch clears
  sim.step(1 / 60, {move: {x: 0, y: 0}});
  assert.equal(sim.snapshot().latches.northGateLatch, false);

  // Elbow bat orbit & arrow snipe
  const bat0 = sim.room.enemies.find(e => e.id === 'elbow_bat_0');
  assert(bat0 && bat0.profile === 'bat_orbit' && bat0.alive);
  const bx0 = bat0.x;
  stepFor(sim, 0.25);
  assert.notEqual(sim.room.enemies.find(e => e.id === 'elbow_bat_0').x, bx0, 'bat should orbit deterministically');

  // Collect quest key in elbow [9.5, 1.8]
  stepUntil(sim, r => r.hero.y >= 1.75, 3, () => ({move: {x: 0, y: 1}}));
  const keyPick = stepUntil(
    sim,
    (_, run) => run.questMilestone === 'chest',
    4,
    (_, r) => ({move: {x: Math.sign(9.5 - r.hero.x), y: Math.sign(1.8 - r.hero.y)}})
  );
  assert(keyPick.met, 'picking up quest key should advance questMilestone to chest');
  assert(keyPick.events.some(e => e.type === 'sfx' && e.cue === 'key'));

  // Return through elbow north gate back to hall
  stepUntil(sim, r => Math.abs(r.hero.x - 6.5) <= 0.12, 4, (_, r) => ({
    move: {x: Math.sign(6.5 - r.hero.x), y: 0},
  }));
  const backHall = stepUntil(sim, r => r.id === 'hall', 4, () => ({move: {x: 0, y: -1}}));
  assert(backHall.met, 'hero should return to hall via north gate');
  assert.equal(sim.room.crate.x, 7, 'hall crate progress must persist');
  assert.equal(sim.room.door, true, 'hall door remains open');
  sim.step(1 / 60, {move: {x: 0, y: 0}});

  // Open Hall chest [9.5, 2.5] -> questMilestone === 'complete'
  stepUntil(sim, r => r.hero.y >= 2.4, 4, () => ({move: {x: 0, y: 1}}));
  stepUntil(sim, r => r.hero.x >= 8.8, 4, () => ({move: {x: 1, y: 0}}));
  const chestRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.questMilestone, 'complete');
  assert(chestRes.events.some(e => e.type === 'sfx' && e.cue === 'chest'));
  assert(sim.room.loots.some(l => l.assetId === 'loot_coin'));

  // Collect coin from chest so hero has >= 10 gems, then test Elder dialog & shop
  stepFor(sim, 0.25);
  const chestCoin = sim.room.loots[0];
  stepUntil(sim, r => r.loots.length === 0, 3, (_, r) => ({
    move: {
      x: Math.abs(chestCoin.x - r.hero.x) > 0.08 ? Math.sign(chestCoin.x - r.hero.x) : 0,
      y: Math.abs(chestCoin.y - r.hero.y) > 0.08 ? Math.sign(chestCoin.y - r.hero.y) : 0,
    },
  }));
  assert(sim.run.gems >= 10);

  // Move near Elder [3.65, 1.55] and interact + buy bombs (slot 1) and arrows (slot 2)
  stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 3.65, r.hero.y - 2.35) <= 0.35,
    6,
    (_, r) => ({
      move: {
        x: Math.abs(3.65 - r.hero.x) > 0.1 ? Math.sign(3.65 - r.hero.x) : 0,
        y: Math.abs(2.35 - r.hero.y) > 0.1 ? Math.sign(2.35 - r.hero.y) : 0,
      },
    })
  );
  const talkRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert(sim.run.dialog && sim.run.dialog.lineKey === 'dialog.elder.complete');
  assert(talkRes.events.some(e => e.type === 'sfx' && e.cue === 'talk'));

  const gems0 = sim.run.gems;
  const bombs0 = sim.run.bombs;
  const arrows0 = sim.run.arrows;
  const buy1 = sim.step(1 / 60, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.gems, gems0 - 5);
  assert.equal(sim.run.bombs, bombs0 + 2);
  assert(buy1.events.some(e => e.type === 'sfx' && e.cue === 'buy'));

  const buy2 = sim.step(1 / 60, {intents: [{type: 'shop_buy', slot: 2}]});
  assert.equal(sim.run.gems, gems0 - 10);
  assert.equal(sim.run.arrows, arrows0 + 5);
  assert(buy2.events.some(e => e.type === 'sfx' && e.cue === 'buy'));

  // Close dialog, test insufficient gems branch via reset_run + shop_buy, then restore
  const snapBeforeReset = sim.snapshot();
  sim.step(1 / 60, {intents: [{type: 'reset_run', roomId: 'hall'}]});
  assert.equal(sim.run.gems, 0);
  assert.equal(sim.run.questMilestone, 'gate');
  stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 3.65, r.hero.y - 2.35) <= 0.35,
    6,
    (_, r) => ({
      move: {
        x: Math.abs(3.65 - r.hero.x) > 0.1 ? Math.sign(3.65 - r.hero.x) : 0,
        y: Math.abs(2.35 - r.hero.y) > 0.1 ? Math.sign(2.35 - r.hero.y) : 0,
      },
    })
  );
  sim.step(1 / 60, {intents: [{type: 'interact'}]});
  const poorBuy = sim.step(1 / 60, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.dialog.lineKey, 'dialog.elder.not_enough_gems');
  assert(poorBuy.events.some(e => e.type === 'sfx' && e.cue === 'talk'));
  sim.restore(snapBeforeReset);

  // Close dialog, test Hall portal [9.5, 5.7] -> Arena
  sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog, null);

  stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 9.5, r.hero.y - 5.7) <= 0.65,
    8,
    (_, r) => ({
      move: {
        x: Math.abs(9.5 - r.hero.x) > 0.1 ? Math.sign(9.5 - r.hero.x) : 0,
        y: Math.abs(5.7 - r.hero.y) > 0.1 ? Math.sign(5.7 - r.hero.y) : 0,
      },
    })
  );
  const portalRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'arena');
  assert(portalRes.events.some(e => e.type === 'sfx' && e.cue === 'portal'));
});

test('Hall: breakable barrel sword smash, charge spin attack, bombable rock, dash, and Elbow secret stairs', () => {
  const sim = makeSim('hall');

  // Smash barrel near [1.46, 1.02]
  stepUntil(sim, r => r.hero.x <= 1.5, 4, () => ({move: {x: -1, y: 0}}));
  stepUntil(sim, r => r.hero.y <= 1.85, 4, () => ({move: {x: 0, y: -1}}));
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'north'}, {type: 'attack'}]});
  const smashEvents = stepFor(sim, 0.35);
  assert(smashEvents.some(e => e.type === 'sfx' && e.cue === 'smash'));
  assert(sim.room.props.some(p => p.broken), 'barrel should be marked broken');
  assert(sim.room.loots.length >= 1, 'smashed barrel should drop loot');

  // Bomb the SW bombable rock at [0.92, 7.55]
  stepUntil(sim, r => r.hero.y >= 6.8, 5, () => ({move: {x: 0, y: 1}}));
  stepUntil(sim, r => r.hero.x <= 1.35, 3, () => ({move: {x: -1, y: 0}}));
  const bombsBefore = sim.run.bombs;
  const placeBombRes = sim.step(1 / 60, {intents: [{type: 'face', direction: 'south'}, {type: 'bomb'}]});
  assert.equal(sim.run.bombs, bombsBefore - 1);
  assert.equal(sim.room.bombs.length, 1);
  assert(placeBombRes.events.some(e => e.type === 'sfx' && e.cue === 'fuse'));
  const boomEvents = stepFor(sim, 1.2);
  assert(boomEvents.some(e => e.type === 'sfx' && e.cue === 'boom'));
  assert.equal(sim.room.bombs.length, 0);
  const rock = sim.room.props.find(p => p.bombable);
  assert.equal(rock.broken, true, 'bomb should destroy bombable rock');

  // Charge spin attack & dash
  const chargeEvents = stepFor(sim, 0.5, {chargeHold: true});
  assert(chargeEvents.some(e => e.type === 'sfx' && e.cue === 'charge_ready'));
  assert.equal(sim.run.chargeRatio, 1);
  const spinRes = sim.step(1 / 60, {chargeHold: false, intents: [{type: 'spin_release'}]});
  assert(spinRes.events.some(e => e.type === 'sfx' && e.cue === 'spin'));
  assert.equal(sim.room.hero.activity, 'spin');
  stepFor(sim, 0.4);

  const xBeforeDash = sim.room.hero.x;
  const dashRes = sim.step(1 / 60, {intents: [{type: 'face', direction: 'east'}, {type: 'dash'}]});
  assert(dashRes.events.some(e => e.type === 'sfx' && e.cue === 'dash'));
  stepFor(sim, 0.2);
  assert(sim.room.hero.x > xBeforeDash + 0.6, 'dash should propel hero cleanly');

  // Jump to elbow and take secret stairs -> arena
  sim.step(1 / 60, {intents: [{type: 'jump_room', roomId: 'elbow', preserveRun: true}]});
  assert.equal(sim.room.id, 'elbow');
  const stepStairs = stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 10.25, r.hero.y - 2.85) <= 0.85,
    8,
    (_, r) => ({
      move: {
        x: Math.abs(10.25 - r.hero.x) > 0.1 ? Math.sign(10.25 - r.hero.x) : 0,
        y: Math.abs(2.85 - r.hero.y) > 0.1 ? Math.sign(2.85 - r.hero.y) : 0,
      },
    })
  );
  assert(stepStairs.met);
  const sRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'arena');
  assert(sRes.events.some(e => e.type === 'sfx' && e.cue === 'stairs'));
});

test('Puzzle: crystal switch barriers toggle blue/red, arrow snipes bat, periodic spikes deal 0.5 heart damage', () => {
  const sim = makeSim('puzzle');
  assert.equal(sim.run.crystalState, 'blue');

  // Move to crystal switch [5.2, 1.55] and strike north
  stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 5.2, r.hero.y - 2.2) <= 0.25,
    6,
    (_, r) => ({
      move: {
        x: Math.abs(5.2 - r.hero.x) > 0.08 ? Math.sign(5.2 - r.hero.x) : 0,
        y: Math.abs(2.2 - r.hero.y) > 0.08 ? Math.sign(2.2 - r.hero.y) : 0,
      },
    })
  );
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'north'}, {type: 'attack'}]});
  const crystalEvents = stepFor(sim, 0.35);
  assert.equal(sim.run.crystalState, 'red');
  assert(crystalEvents.some(e => e.type === 'sfx' && e.cue === 'crystal'));

  // Blue barrier at [9.5, 4.5] is now lowered, red barrier at [9.5, 5.5] is raised
  stepUntil(sim, r => r.hero.y >= 4.45 && r.hero.y <= 4.55, 5, () => ({move: {x: 0, y: 1}}));
  stepUntil(sim, r => r.hero.x >= 9.45, 6, () => ({move: {x: 1, y: 0}}));
  assert(sim.room.hero.x >= 9.45, 'hero should pass lowered blue barrier at [9.5, 4.5]');
  // Moving south into raised red barrier at [9.5, 5.5] must be blocked (< 5.06)
  stepFor(sim, 0.4, {move: {x: 0, y: 1}});
  assert(sim.room.hero.y < 5.1, 'raised red barrier at [9.5, 5.5] must block hero');

  const batBefore = sim.room.enemies.find(e => e.id === 'puzzle_bat_0');
  assert(batBefore && batBefore.alive);
  stepUntil(
    sim,
    r => {
      const b = r.enemies.find(e => e.id === 'puzzle_bat_0');
      return Math.abs(r.hero.y - b.y) <= 0.25 && r.hero.x <= b.x - 0.8;
    },
    6,
    (_, r) => {
      const b = r.enemies.find(e => e.id === 'puzzle_bat_0');
      const tx = Math.max(8.6, b.x - 1.5);
      return {
        move: {
          x: Math.abs(tx - r.hero.x) > 0.08 ? Math.sign(tx - r.hero.x) : 0,
          y: Math.abs(b.y - r.hero.y) > 0.08 ? Math.sign(b.y - r.hero.y) : 0,
        },
      };
    }
  );
  const arrowRes = sim.step(1 / 60, {intents: [{type: 'face', direction: 'east'}, {type: 'arrow'}]});
  assert(arrowRes.events.some(e => e.type === 'sfx' && e.cue === 'bow'));
  const batKill = stepUntil(sim, r => !r.enemies.find(e => e.id === 'puzzle_bat_0').alive, 2);
  assert(batKill.met, 'arrow should snipe puzzle cave bat');
  assert(sim.room.loots.some(l => l.assetId === 'loot_gem_blue'), 'defeated bat should drop blue gem');

  // Walk to periodic spike trap [6.5, 5.5] and wait for active phase (< 1.1s of 2.4s period)
  stepUntil(sim, r => r.hero.x <= 6.6, 4, () => ({move: {x: -1, y: 0}}));
  stepUntil(
    sim,
    r => Math.hypot(r.hero.x - 6.5, r.hero.y - 5.5) <= 0.25,
    4,
    (_, r) => ({
      move: {
        x: Math.abs(6.5 - r.hero.x) > 0.06 ? Math.sign(6.5 - r.hero.x) : 0,
        y: Math.abs(5.5 - r.hero.y) > 0.06 ? Math.sign(5.5 - r.hero.y) : 0,
      },
    })
  );
  const hpBefore = sim.run.hp;
  const spikeHit = stepUntil(sim, (_, run) => run.hp < hpBefore, 3.0);
  assert(spikeHit.met, 'active spike trap should deal 0.5 heart damage');
  assert.equal(sim.run.hp, hpBefore - 0.5);
  assert(spikeHit.events.some(e => e.type === 'sfx' && e.cue === 'hurt'));
});

test('Arena: Slime directional cone, windup attack, potion drop & heal, retry, defeat, gate escape & rank', () => {
  const sim = makeSim('arena');
  assert.equal(sim.room.door, false);
  const slime = sim.room.enemies.find(e => e.id === 'arena_slime');
  assert(slime && slime.profile === 'slime_boss' && slime.hp === 3);

  // Move just west of slime and face AWAY (west) -> swing must miss
  stepUntil(
    sim,
    r => {
      const s = r.enemies.find(e => e.id === 'arena_slime');
      return Math.hypot(r.hero.x - (s.x - 1.05), r.hero.y - s.y) <= 0.25;
    },
    6,
    (_, r) => {
      const s = r.enemies.find(e => e.id === 'arena_slime');
      const tx = s.x - 1.05;
      return {
        move: {
          x: Math.abs(tx - r.hero.x) > 0.06 ? Math.sign(tx - r.hero.x) : 0,
          y: Math.abs(s.y - r.hero.y) > 0.06 ? Math.sign(s.y - r.hero.y) : 0,
        },
      };
    }
  );
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'west'}, {type: 'attack'}]});
  stepFor(sim, 0.36);
  assert.equal(sim.room.enemies.find(e => e.id === 'arena_slime').hp, 3, 'swing away from slime must miss');

  // Face EAST toward slime and hit twice (3 -> 2 -> 1), verifying potion drop at 1 HP
  for (const expectedHp of [2, 1]) {
    stepUntil(
      sim,
      r => {
        const s = r.enemies.find(e => e.id === 'arena_slime');
        return !r.hero.hurtTimer && !r.hero.attack && Math.hypot(s.x - r.hero.x, s.y - r.hero.y) <= 1.25;
      },
      2,
      (_, r) => {
        const s = r.enemies.find(e => e.id === 'arena_slime');
        return {move: {x: Math.sign(s.x - r.hero.x), y: Math.sign(s.y - r.hero.y)}};
      }
    );
    const sNow = sim.room.enemies.find(e => e.id === 'arena_slime');
    const faceDir = Math.abs(sNow.x - sim.room.hero.x) >= Math.abs(sNow.y - sim.room.hero.y)
      ? (sNow.x >= sim.room.hero.x ? 'east' : 'west')
      : (sNow.y >= sim.room.hero.y ? 'south' : 'north');
    sim.step(1 / 60, {intents: [{type: 'face', direction: faceDir}, {type: 'attack'}]});
    stepFor(sim, 0.36);
    assert.equal(sim.room.enemies.find(e => e.id === 'arena_slime').hp, expectedHp);
  }
  assert.equal(sim.room.potions.length, 1, 'slime at 1 HP should drop a red health potion');

  // Wait for slime windup attack to hurt hero (hero hp 3 -> 2), then pick up potion -> heals back to 3!
  const hurtWait = stepUntil(sim, (_, run) => run.hp < 3, 4);
  assert(hurtWait.met, 'slime should wind up and damage hero');
  assert.equal(sim.run.hp, 2);
  const pot = sim.room.potions[0];
  const healRes = stepUntil(
    sim,
    r => r.potions.length === 0,
    4,
    (_, r) => ({
      move: {
        x: Math.abs(pot.x - r.hero.x) > 0.05 ? Math.sign(pot.x - r.hero.x) : 0,
        y: Math.abs(pot.y - r.hero.y) > 0.05 ? Math.sign(pot.y - r.hero.y) : 0,
      },
    })
  );
  assert(healRes.met, 'injured hero should pick up potion');
  assert.equal(sim.run.hp, 3);
  assert(healRes.events.some(e => e.type === 'sfx' && e.cue === 'heal'));

  // Defeat slime -> door opens
  stepUntil(
    sim,
    r => {
      const s = r.enemies.find(e => e.id === 'arena_slime');
      return Math.hypot(s.x - r.hero.x, s.y - r.hero.y) <= 1.25;
    },
    3,
    (_, r) => {
      const s = r.enemies.find(e => e.id === 'arena_slime');
      return {move: {x: Math.sign(s.x - r.hero.x), y: Math.sign(s.y - r.hero.y)}};
    }
  );
  const sFinal = sim.room.enemies.find(e => e.id === 'arena_slime');
  const dirFinal = Math.abs(sFinal.x - sim.room.hero.x) >= Math.abs(sFinal.y - sim.room.hero.y)
    ? (sFinal.x >= sim.room.hero.x ? 'east' : 'west')
    : (sFinal.y >= sim.room.hero.y ? 'south' : 'north');
  sim.step(1 / 60, {intents: [{type: 'face', direction: dirFinal}, {type: 'attack'}]});
  const killEvents = stepFor(sim, 0.36);
  assert.equal(sim.room.enemies.find(e => e.id === 'arena_slime').alive, false);
  assert.equal(sim.room.door, true);
  assert(killEvents.some(e => e.type === 'sfx' && e.cue === 'door'));

  // Walk north through open arena exit -> cleared & victory & rank S (< 25s)
  stepUntil(sim, r => Math.abs(r.hero.x - 6.5) <= 0.12, 4, (_, r) => ({
    move: {x: Math.sign(6.5 - r.hero.x), y: 0},
  }));
  const esc = stepUntil(sim, (_, run) => run.cleared, 5, () => ({move: {x: 0, y: -1}}));
  assert(esc.met, 'exiting arena north gate should clear the run');
  assert.equal(sim.run.rank, 'S');
  assert(sim.run.bestTime > 0);
  assert(esc.events.some(e => e.type === 'sfx' && e.cue === 'victory'));

  // Verify retry_room resets Arena battle cleanly and emits room_changed (reason: 'retry')
  const retryRes = sim.step(1 / 60, {intents: [{type: 'retry_room'}]});
  assert.equal(sim.run.hp, 3);
  assert.equal(sim.room.door, false);
  assert.equal(sim.room.enemies.find(e => e.id === 'arena_slime').hp, 3);
  assert(
    retryRes.events.some(
      e => e.type === 'room_changed' && e.fromRoomId === 'arena' && e.toRoomId === 'arena' && e.reason === 'retry'
    ),
    'retry_room must emit room_changed (reason: retry)'
  );
});

test('Best speedrun time survives reset_run unless clearBestTime is true', () => {
  const sim = makeSim('arena');
  // Defeat slime boss
  for (let i = 0; i < 3; i++) {
    stepUntil(
      sim,
      r => {
        const s = r.enemies.find(e => e.id === 'arena_slime');
        return !r.hero.hurtTimer && !r.hero.attack && Math.hypot(s.x - r.hero.x, s.y - r.hero.y) <= 1.25;
      },
      4,
      (_, r) => {
        const s = r.enemies.find(e => e.id === 'arena_slime');
        return {move: {x: Math.sign(s.x - r.hero.x), y: Math.sign(s.y - r.hero.y)}};
      }
    );
    const s = sim.room.enemies.find(e => e.id === 'arena_slime');
    const dir = Math.abs(s.x - sim.room.hero.x) >= Math.abs(s.y - sim.room.hero.y)
      ? (s.x >= sim.room.hero.x ? 'east' : 'west')
      : (s.y >= sim.room.hero.y ? 'south' : 'north');
    sim.step(1 / 60, {intents: [{type: 'face', direction: dir}, {type: 'attack'}]});
    stepFor(sim, 0.36);
  }
  assert.equal(sim.room.door, true);

  stepUntil(sim, r => Math.abs(r.hero.x - 6.5) <= 0.12, 4, (_, r) => ({
    move: {x: Math.sign(6.5 - r.hero.x), y: 0},
  }));
  const cleared = stepUntil(sim, (_, run) => run.cleared, 5, () => ({move: {x: 0, y: -1}}));
  assert(cleared.met, 'run should clear on arena gate exit');
  const firstBest = sim.run.bestTime;
  assert(typeof firstBest === 'number' && firstBest > 0, 'first clear must record bestTime');

  sim.step(1 / 60, {intents: [{type: 'reset_run'}]});
  assert.equal(sim.run.cleared, false);
  assert.equal(sim.run.runTime, 0);
  assert.equal(sim.run.bestTime, firstBest, 'reset_run must preserve bestTime');

  sim.step(1 / 60, {intents: [{type: 'reset_run', clearBestTime: true}]});
  assert.equal(sim.run.bestTime, null, 'clearBestTime: true should clear bestTime');
});

test('Arena defeat: jump_room revives hero without soft-lock and interact emits retry room_changed', () => {
  const sim = makeSim('arena');
  // Approach slime and let it defeat hero (3 HP -> 0 HP)
  stepUntil(
    sim,
    (_, run) => run.hp === 0,
    12,
    (_, r) => {
      const s = r.enemies.find(e => e.id === 'arena_slime');
      return {move: {x: Math.sign(s.x - r.hero.x), y: Math.sign(s.y - r.hero.y)}};
    }
  );
  assert.equal(sim.run.hp, 0, 'hero should reach 0 HP in arena');

  // Movement is locked while defeated
  const lockedX = sim.room.hero.x;
  stepFor(sim, 0.25, {move: {x: 1, y: 0}});
  assert.equal(sim.room.hero.x, lockedX, 'defeated hero cannot move before retry/jump');

  const defeatedSnap = sim.snapshot();

  // Branch A: interact (E) while defeated retries Arena and emits room_changed
  const retryInteract = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.hp, sim.run.maxHp);
  assert(
    retryInteract.events.some(
      e => e.type === 'room_changed' && e.fromRoomId === 'arena' && e.toRoomId === 'arena' && e.reason === 'retry'
    ),
    'defeated-arena interact must emit room_changed (reason: retry)'
  );

  // Branch B: jump_room while defeated revives hero and restores movement
  sim.restore(defeatedSnap);
  assert.equal(sim.run.hp, 0);
  const jumpRes = sim.step(1 / 60, {intents: [{type: 'jump_room', roomId: 'hall'}]});
  assert.equal(sim.room.id, 'hall');
  assert.equal(sim.run.hp, sim.run.maxHp, 'jump_room after defeat must revive hero to maxHp');
  assert.equal(sim.room.hero.invulnTimer, 0);
  assert.equal(sim.room.hero.hurtTimer, 0);
  assert(
    jumpRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'hall' && e.reason === 'jump')
  );

  const hallStartX = sim.room.hero.x;
  stepFor(sim, 0.25, {move: {x: 1, y: 0}});
  assert(sim.room.hero.x > hallStartX + 0.2, 'revived hero after jump_room must move normally');
});

test('Overworld: Boss Golem defeated flush against east border/tree drops 2 separated walkable loot_coins', () => {
  for (const pos of [
    {golemX: 11.4, golemY: 2.42, heroX: 10.35, heroY: 2.42},
    {golemX: 11.4, golemY: 4.9, heroX: 10.35, heroY: 4.9},
  ]) {
    const sim = makeSim('overworld');
    const snap = sim.snapshot();
    const g = snap.rooms.overworld.enemies.find(e => e.id === 'overworld_golem');
    g.x = pos.golemX;
    g.y = pos.golemY;
    g.hp = 1;
    g.aggroed = true;
    snap.hero.x = pos.heroX;
    snap.hero.y = pos.heroY;
    snap.hero.facing = 'east';
    sim.restore(snap);

    sim.step(1 / 60, {intents: [{type: 'face', direction: 'east'}, {type: 'attack'}]});
    stepFor(sim, 0.36);

    const golemAfter = sim.room.enemies.find(e => e.id === 'overworld_golem');
    assert.equal(golemAfter.alive, false, `golem at (${pos.golemX}, ${pos.golemY}) should be defeated`);

    const coins = sim.room.loots.filter(l => l.assetId === 'loot_coin');
    assert.equal(coins.length, 2, 'must drop 2 loot_coin items');
    for (const c of coins) {
      assert(inRoomBounds(sim.room, c.x, c.y), `coin (${c.x}, ${c.y}) must be in room bounds`);
    }
    const sep = Math.hypot(coins[0].x - coins[1].x, coins[0].y - coins[1].y);
    assert(sep >= 0.35, `expected coin separation >= 0.35, got ${sep} at (${pos.golemX}, ${pos.golemY})`);

    // Wait pickup delay and walk hero to each coin to prove both landed in walkable cells
    stepFor(sim, 0.25);
    const gems0 = sim.run.gems;
    for (const c of [...coins]) {
      const picked = stepUntil(
        sim,
        r => !r.loots.some(l => l.id === c.id),
        4,
        (_, r) => ({
          move: {
            x: Math.abs(c.x - r.hero.x) > 0.05 ? Math.sign(c.x - r.hero.x) : 0,
            y: Math.abs(c.y - r.hero.y) > 0.05 ? Math.sign(c.y - r.hero.y) : 0,
          },
        })
      );
      assert(picked.met, `dropped coin at (${c.x}, ${c.y}) should be walkable & collectable`);
    }
    assert.equal(sim.run.gems, gems0 + 20);
  }
});

test('Coarse dt sub-stepping, JSON snapshot/restore determinism, cached frozen views, routeSimEvents, sfx-cues & strings', () => {
  const simA = makeSim('hall');
  // Sub-stepping coarse dt=0.5s does not tunnel past walls or fail bomb fuse
  stepFor(simA, 0.5, {move: {x: -1, y: 0}}, 0.5);
  assert(simA.room.hero.x >= 0, 'coarse dt sub-stepping must respect west wall');

  // Cached frozen view invariants
  const r1 = simA.room;
  const r2 = simA.room;
  assert.strictEqual(r1, r2, 'repeated sim.room getter must return cached frozen view');
  assert.ok(Object.isFrozen(r1) && Object.isFrozen(simA.run), 'views must be frozen');

  // Advance into elbow with northGateLatch active, then snapshot -> JSON round-trip -> restore
  stepUntil(simA, r => r.hero.y >= 4.48, 5, () => ({move: {x: 0, y: 1}}));
  stepUntil(simA, r => r.hero.x <= 4.5, 5, () => ({move: {x: -1, y: 0}}));
  simA.step(1 / 60, {intents: [{type: 'interact'}]});
  stepFor(simA, 0.8);
  simA.step(1 / 60, {intents: [{type: 'interact'}]});
  stepFor(simA, 0.8);
  stepUntil(simA, r => r.hero.y <= 1.2, 5, () => ({move: {x: 0, y: -1}}));
  stepUntil(simA, r => Math.abs(r.hero.x - 6.5) <= 0.15, 5, (_, r) => ({
    move: {x: Math.sign(6.5 - r.hero.x), y: 0},
  }));
  stepUntil(simA, r => r.id === 'elbow', 4, () => ({move: {x: 0, y: -1}}));

  const jsonSnap = JSON.parse(JSON.stringify(simA.snapshot()));
  const simB = createDungeonSimulation(worldSpec, {
    calibration: dungeonConfig.calibration,
    initialSnapshot: jsonSnap,
  });

  // Step identically for 2 seconds and verify exact equality
  const evA = stepFor(simA, 0.4, {move: {x: 0, y: -1}}); // tests northGateLatch preservation
  const evB = stepFor(simB, 0.4, {move: {x: 0, y: -1}});
  assert.deepEqual(evB, evA);
  assert.deepEqual(simB.room, simA.room);
  assert.deepEqual(simB.run, simA.run);
  assert.deepEqual(simB.snapshot(), simA.snapshot());

  // routeSimEvents coverage
  const routed = [];
  routeSimEvents(
    [
      {type: 'sfx', cue: 'slam'},
      {type: 'vfx', assetId: 'vfx_rock_impact_01', x: 5, y: 5},
      {type: 'shake', mag: 5, duration: 0.2},
      {type: 'popup', key: 'popup.gem', params: {amount: 10}, x: 5, y: 5},
      {type: 'dialog', dialog: {speakerKey: 'npc.elder', lineKey: 'dialog.elder.gate', params: {}}},
      {type: 'toast', key: 'toast.golem_defeated', params: {}},
      {type: 'room_changed', fromRoomId: 'overworld', toRoomId: 'hall', reason: 'stairs'},
    ],
    {
      onEvent: ev => routed.push(`ev:${ev.type}`),
      onSfx: cue => routed.push(`sfx:${cue}`),
      onVfx: ev => routed.push(`vfx:${ev.assetId}`),
      onShake: ev => routed.push(`shake:${ev.mag}`),
      onPopup: ev => routed.push(`popup:${ev.key}`),
      onDialog: ev => routed.push(`dialog:${ev.dialog.lineKey}`),
      onToast: ev => routed.push(`toast:${ev.key}`),
      onRoomChanged: ev => routed.push(`room:${ev.toRoomId}`),
    }
  );
  assert.deepEqual(routed, [
    'ev:sfx', 'sfx:slam',
    'ev:vfx', 'vfx:vfx_rock_impact_01',
    'ev:shake', 'shake:5',
    'ev:popup', 'popup:popup.gem',
    'ev:dialog', 'dialog:dialog.elder.gate',
    'ev:toast', 'toast:toast.golem_defeated',
    'ev:room_changed', 'room:hall',
  ]);

  // sfx-cues.json key completeness & audio adapter smoke (safe in Node without AudioContext)
  const expectedSfx = [
    'slash', 'hit', 'smash', 'gem', 'key', 'chest', 'heal', 'door', 'hurt',
    'portal', 'push', 'dash', 'talk', 'charge_ready', 'spin', 'fuse', 'boom',
    'bow', 'buy', 'crystal', 'stairs', 'victory', 'slam', 'pit',
    'block', 'lift', 'throw', 'jump', 'swim', 'brazier_light', 'mage_cast',
    'boomerang', 'pot_smash', 'floor_crumble', 'switch_tick', 'mimic_chomp', 'boss_roar',
  ];
  assert.deepEqual(Object.keys(sfxCues).sort(), [...expectedSfx].sort());
  for (const cue of expectedSfx) {
    assert(Array.isArray(sfxCues[cue]) && sfxCues[cue].length >= 1, `Invalid cue: ${cue}`);
    for (const tuple of sfxCues[cue]) {
      assert.equal(tuple.length, 6, `Cue ${cue} tone tuple must have 6 elements`);
    }
  }
  const audio = createWebAudioAdapter(sfxCues, {enabled: true});
  assert.equal(audio.isEnabled(), true);
  audio.setEnabled(false);
  assert.equal(audio.isEnabled(), false);
  assert.equal(audio.play('slam'), false);

  // strings.js formatter completeness
  for (const roomId of ['overworld', 'wilds', 'hall', 'elbow', 'puzzle', 'arena', 'crypt']) {
    const label = formatRoomLabel(roomId, worldSpec);
    assert(typeof label === 'string' && label.length > 0 && label !== roomId);
  }
  for (const lineKey of [
    'dialog.elder.gate',
    'dialog.elder.key',
    'dialog.elder.chest',
    'dialog.elder.complete',
    'dialog.elder.victory',
    'dialog.elder.not_enough_gems',
    'dialog.elder.bought_bombs',
    'dialog.elder.bought_arrows',
  ]) {
    const dlg = formatDialog({speakerKey: 'npc.elder', lineKey, params: {gems: 10, cost: 5, count: 2}});
    assert(dlg.speaker && dlg.text && !dlg.text.includes('undefined'));
  }
  for (const [k, p] of [
    ['popup.damage', {amount: 1}],
    ['popup.damage_crit', {amount: 2}],
    ['popup.gem', {amount: 10}],
    ['popup.heal', {amount: 1}],
    ['popup.key_acquired', {}],
    ['popup.crystal_blue', {}],
    ['popup.crystal_red', {}],
    ['popup.bombs_added', {count: 2}],
    ['popup.arrows_added', {count: 5}],
    ['popup.blocked', {}],
  ]) {
    const txt = formatPopup({key: k, params: p});
    assert(txt && !txt.includes('undefined'));
  }
  for (const [k, p] of [
    ['toast.crystal_blue', {}],
    ['toast.crystal_red', {}],
    ['toast.golem_defeated', {}],
    ['toast.slime_defeated', {}],
    ['toast.crimson_knight_defeated', {}],
    ['toast.braziers_lit', {}],
    ['toast.victory', {runTime: 12.3, rank: 'S', gems: 25}],
    ['toast.revived', {}],
    ['notice.chest_locked', {}],
  ]) {
    const txt = formatToast({key: k, params: p});
    assert(txt && !txt.includes('undefined'));
  }
  for (const [k, p] of [
    ['objective.overworld_golem', {hp: 6, maxHp: 6}],
    ['objective.overworld_cleared', {}],
    ['objective.wilds', {remaining: 3, total: 3}],
    ['objective.crypt', {hp: 8, maxHp: 8, cleared: false}],
    ['objective.arena_escaped', {}],
    ['objective.arena_defeated', {}],
    ['objective.arena_slime_defeated', {}],
    ['objective.arena_fight', {heroHp: 3, maxHp: 3, enemyHp: 2, enemyMaxHp: 3, hasPotion: false}],
    ['objective.puzzle', {crystalState: 'blue', plateDown: false}],
    ['objective.quest_complete', {}],
    ['objective.quest_chest_hall', {}],
    ['objective.quest_chest_elbow', {}],
    ['objective.quest_key_elbow', {}],
    ['objective.quest_key_hall', {}],
    ['objective.quest_gate', {}],
  ]) {
    const txt = formatObjective({key: k, params: p});
    assert(txt && !txt.includes('undefined'));
  }
});

test('P0.3 Puzzle: abyssal pit fall respawns with 0.5 damage, dash clears pit safely, bomb breaks cracked wall', () => {
  const sim = makeSim('puzzle');
  assert.equal(sim.room.pits.length, 1);
  const pit = sim.room.pits[0];

  // Position hero just west of puzzle pit [9.85..11.3, 6.3..7.25] and walk into pit -> 0.5 dmg + pit SFX + respawn
  const snap = sim.snapshot();
  snap.hero.x = 9.65;
  snap.hero.y = 6.75;
  snap.hero.facing = 'east';
  sim.restore(snap);

  const hpBefore = sim.run.hp;
  const fallEvents = stepFor(sim, 0.35, {move: {x: 1, y: 0}});
  assert(fallEvents.some(e => e.type === 'sfx' && e.cue === 'pit'), 'falling into pit should emit pit SFX');
  assert.equal(sim.run.hp, hpBefore - 0.5, 'pit fall should deal 0.5 heart damage');
  assert(
    Math.hypot(sim.room.hero.x - pit.respawn[0], sim.room.hero.y - pit.respawn[1]) < 0.7,
    'hero should respawn near pit.respawn ledge'
  );

  // Dash cleanly across the pit without falling or taking damage
  const dashSnap = sim.snapshot();
  dashSnap.hero.x = 9.75;
  dashSnap.hero.y = 6.75;
  dashSnap.hero.facing = 'east';
  dashSnap.hero.invulnTimer = 0;
  dashSnap.hero.dashCooldown = 0;
  sim.restore(dashSnap);
  const hpDashBefore = sim.run.hp;
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'east'}, {type: 'dash'}]});
  const dashEvents = stepFor(sim, 0.22);
  assert(!dashEvents.some(e => e.type === 'sfx' && e.cue === 'pit'), 'dashing over pit must not trigger pit fall');
  assert.equal(sim.run.hp, hpDashBefore, 'dashing over pit must deal 0 damage');

  // Bomb the north cracked secret wall [2.6, 0.3] -> broken + loot_coin drop
  const wallSnap = sim.snapshot();
  wallSnap.hero.x = 2.6;
  wallSnap.hero.y = 1.05;
  wallSnap.hero.facing = 'north';
  sim.restore(wallSnap);
  sim.step(1 / 60, {intents: [{type: 'bomb'}]});
  const bombEvents = stepFor(sim, 1.15);
  assert(bombEvents.some(e => e.type === 'sfx' && e.cue === 'boom'));
  const cracked = sim.room.props.find(p => p.assetId === 'prop_wall_cracked');
  assert(cracked && cracked.broken === true, 'bomb must breach prop_wall_cracked');
  assert(sim.room.loots.some(l => l.assetId === 'loot_coin'), 'breached cracked wall must drop loot_coin');
});

test('Hero Shield Block & Lift/Carry/Throw mechanics', () => {
  // 1) Frontal Shield Block in Arena vs Slime Boss strike (0 HP lost + block SFX + popup.blocked)
  const sim = makeSim('arena');
  const snap = sim.snapshot();
  const slime = snap.rooms.arena.enemies.find(e => e.id === 'arena_slime');
  slime.x = 6.5;
  slime.y = 3.5;
  slime.phase = 'windup';
  slime.timer = 0.05;
  snap.hero.x = 5.75;
  snap.hero.y = 3.5;
  snap.hero.facing = 'east';
  sim.restore(snap);

  const blockEvents = stepFor(sim, 0.12, {shieldHold: true});
  assert.equal(sim.room.hero.activity, 'shield', 'holding shieldHold should put hero in shield activity');
  assert.equal(sim.run.hp, 3, 'frontal shield block must prevent damage');
  assert(blockEvents.some(e => e.type === 'sfx' && e.cue === 'block'), 'frontal block must emit block SFX');
  assert(blockEvents.some(e => e.type === 'popup' && e.key === 'popup.blocked'), 'frontal block must emit popup.blocked');

  // Facing AWAY while holding shield -> rear hit is NOT blocked
  const rearSnap = sim.snapshot();
  const slimeRear = rearSnap.rooms.arena.enemies.find(e => e.id === 'arena_slime');
  slimeRear.x = 6.5;
  slimeRear.y = 3.5;
  slimeRear.phase = 'windup';
  slimeRear.timer = 0.05;
  rearSnap.hero.x = 5.75;
  rearSnap.hero.y = 3.5;
  rearSnap.hero.facing = 'west';
  rearSnap.hero.invulnTimer = 0;
  rearSnap.hero.hurtTimer = 0;
  sim.restore(rearSnap);
  stepFor(sim, 0.12, {shieldHold: true});
  assert.equal(sim.run.hp, 2, 'rear hit while shielding facing away must still deal damage');

  // 2) Lift -> Walk while Carrying -> Throw projectile into enemy (2 damage + loot drop)
  const liftSim = makeSim('puzzle');
  const lSnap = liftSim.snapshot();
  // Position near liftable prop_barrel at [0.88, 1.1] and also place bat near east throw line
  lSnap.hero.x = 0.88;
  lSnap.hero.y = 1.65;
  lSnap.hero.facing = 'north';
  liftSim.restore(lSnap);

  const liftRes = liftSim.step(1 / 60, {intents: [{type: 'lift_throw'}]});
  assert(liftRes.events.some(e => e.type === 'sfx' && e.cue === 'lift'), 'lift must emit lift SFX');
  assert.equal(liftSim.room.hero.activity, 'lift');
  assert.equal(liftSim.room.hero.carrying?.assetId, 'prop_barrel');

  // Walk east while carrying overhead
  const xStart = liftSim.room.hero.x;
  stepFor(liftSim, 0.25, {move: {x: 1, y: 0}});
  assert(liftSim.room.hero.x > xStart + 0.3, 'hero should move while carrying overhead');
  assert.equal(liftSim.room.hero.activity, 'lift', 'activity must stay lift while carrying');

  // Place a throw target enemy in arena via snapshot to test 2-damage thrown prop hit + loot drop
  const arenaThrow = makeSim('arena');
  const aSnap = arenaThrow.snapshot();
  aSnap.hero.x = 5.5;
  aSnap.hero.y = 3.5;
  aSnap.hero.facing = 'east';
  aSnap.hero.carrying = {propId: 'hall:prop:0', assetId: 'prop_barrel', width: 40, loot: 'loot_gem_blue'};
  const aSlime = aSnap.rooms.arena.enemies.find(e => e.id === 'arena_slime');
  aSlime.x = 7.0;
  aSlime.y = 3.5;
  aSlime.hp = 3;
  arenaThrow.restore(aSnap);

  const throwRes = arenaThrow.step(1 / 60, {intents: [{type: 'lift_throw'}]});
  assert(throwRes.events.some(e => e.type === 'sfx' && e.cue === 'throw'), 'throwing prop must emit throw SFX');
  assert.equal(arenaThrow.room.hero.carrying, null);
  assert.equal(arenaThrow.room.thrownProps.length, 1);

  const impactEvents = stepFor(arenaThrow, 0.35);
  assert(impactEvents.some(e => e.type === 'sfx' && e.cue === 'smash'), 'thrown prop impact must emit smash SFX');
  assert.equal(arenaThrow.room.thrownProps.length, 0);
  assert.equal(arenaThrow.room.enemies.find(e => e.id === 'arena_slime').hp, 1, 'thrown prop must deal 2 damage');
  assert(arenaThrow.room.loots.some(l => l.assetId === 'loot_gem_blue'), 'thrown prop impact must drop carried loot');
});

test('P2.1 Wilds: Boar charge (shield-blockable), Goblin patrol & melee, Mushroom spore puff AI', () => {
  const sim = makeSim('wilds');
  assert.equal(sim.room.id, 'wilds');
  assert.equal(sim.room.enemies.length, 3);

  // Goblin patrols horizontally even before aggro
  const gob0 = sim.room.enemies.find(e => e.id === 'wilds_goblin');
  const gx0 = gob0.x;
  stepFor(sim, 0.35);
  assert.notEqual(sim.room.enemies.find(e => e.id === 'wilds_goblin').x, gx0, 'goblin must patrol before aggro');

  // Boar enters windup -> charge -> blocked by Hero frontal shield (0 dmg + block SFX + boar enters recover)
  const boarSnap = sim.snapshot();
  boarSnap.hero.x = 7.4;
  boarSnap.hero.y = 2.8;
  boarSnap.hero.facing = 'west';
  const boar = boarSnap.rooms.wilds.enemies.find(e => e.id === 'wilds_boar');
  boar.x = 5.8;
  boar.y = 2.8;
  boar.aggroed = true;
  boar.phase = 'chase';
  sim.restore(boarSnap);

  const boarEvents = stepFor(sim, 1.1, {shieldHold: true});
  assert(boarEvents.some(e => e.type === 'sfx' && e.cue === 'block'), 'shield must block charging boar');
  assert.equal(sim.run.hp, 3, 'shielded hero must take 0 damage from boar charge');

  // Mushroom spore puff AoE damages unshielded hero within slamRadius
  const mushSnap = sim.snapshot();
  mushSnap.hero.x = 6.6;
  mushSnap.hero.y = 5.9;
  mushSnap.hero.facing = 'east';
  mushSnap.hero.invulnTimer = 0;
  const mush = mushSnap.rooms.wilds.enemies.find(e => e.id === 'wilds_mushroom');
  mush.x = 7.4;
  mush.y = 5.9;
  mush.aggroed = true;
  mush.phase = 'windup';
  mush.timer = 0.05;
  sim.restore(mushSnap);
  const mushEvents = stepFor(sim, 0.12);
  assert(mushEvents.some(e => e.type === 'vfx' && e.assetId === 'vfx_dust'), 'mushroom puff must emit spore dust VFX');
  assert.equal(sim.run.hp, 2.5, 'unshielded mushroom spore puff must deal 0.5 damage');
});

test('P2.1 Crypt: Skeleton guard, Crimson Knight shield-guard deflection, spin guard-break, double coin & boss gate', () => {
  const sim = makeSim('crypt');
  assert.equal(sim.room.id, 'crypt');
  assert.equal(sim.room.door, false);

  // Set Crimson Knight to guard facing west; Hero basic frontal sword swing must clang off shield (0 dmg)
  const snap = sim.snapshot();
  const skel = snap.rooms.crypt.enemies.find(e => e.id === 'crypt_skeleton');
  skel.alive = false;
  skel.hp = 0;
  const ck = snap.rooms.crypt.enemies.find(e => e.id === 'crypt_crimson_knight');
  ck.x = 7.4;
  ck.y = 3.4;
  ck.hp = 4;
  ck.aggroed = true;
  ck.phase = 'guard';
  ck.timer = 0.65;
  ck.facing = 'west';
  snap.hero.x = 6.2;
  snap.hero.y = 3.4;
  snap.hero.facing = 'east';
  sim.restore(snap);

  sim.step(1 / 60, {intents: [{type: 'face', direction: 'east'}, {type: 'attack'}]});
  const blockEvents = stepFor(sim, 0.25);
  assert(blockEvents.some(e => e.type === 'sfx' && e.cue === 'block'), 'Crimson Knight guard must deflect frontal sword');
  assert.equal(sim.room.enemies.find(e => e.id === 'crypt_crimson_knight').hp, 4, 'guarded Crimson Knight takes 0 dmg from basic frontal swing');

  // Spin Attack breaks Crimson Knight guard and deals 2 damage (4 -> 2)
  const spinSnap = sim.snapshot();
  const ck2 = spinSnap.rooms.crypt.enemies.find(e => e.id === 'crypt_crimson_knight');
  ck2.phase = 'guard';
  ck2.timer = 0.65;
  spinSnap.hero.attack = null;
  spinSnap.hero.chargeTime = 0.5;
  sim.restore(spinSnap);

  sim.step(1 / 60, {intents: [{type: 'spin_release'}]});
  stepFor(sim, 0.25);
  const ckAfterSpin = sim.room.enemies.find(e => e.id === 'crypt_crimson_knight');
  assert.equal(ckAfterSpin.hp, 2, 'Spin Attack must break guard and deal 2 damage');
  assert.equal(ckAfterSpin.phase, 'recover', 'breaking guard should stagger Crimson Knight into recover');

  // Finish Crimson Knight with another spin attack (2 -> 0) -> double loot_coin + toast + boss gate unlocks
  const finishSnap = sim.snapshot();
  finishSnap.hero.spinAttack = null;
  finishSnap.hero.chargeTime = 0.5;
  sim.restore(finishSnap);
  sim.step(1 / 60, {intents: [{type: 'spin_release'}]});
  const killEvents = stepFor(sim, 0.25);
  assert.equal(sim.room.enemies.find(e => e.id === 'crypt_crimson_knight').alive, false);
  assert.equal(sim.room.door, true, 'defeating Crypt enemies must unlock boss gate');
  assert(killEvents.some(e => e.type === 'toast' && e.key === 'toast.crimson_knight_defeated'));
  assert.equal(sim.room.loots.filter(l => l.assetId === 'loot_coin').length, 2, 'Crimson Knight must drop 2 loot_coin');
});

test('P2.3 Walkable Cottage Interior & Town NPCs: door entry, multi-NPC talk/shop, walk-away close & doormat exit', () => {
  const sim = makeSim('overworld');
  assert.equal(sim.room.id, 'overworld');

  // Position hero at cottage front doormat [2.3, 3.15] and press interact -> enters walkable interior
  const snap = sim.snapshot();
  snap.hero.x = 2.3;
  snap.hero.y = 3.18;
  snap.run.gems = 12;
  sim.restore(snap);

  const enterRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'interior', 'interacting at cottage doormat must enter interior room');
  assert.equal(sim.room.npcs.length, 3, 'interior must host 3 Town NPCs');
  assert(enterRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'interior'));

  // Talk & buy bombs from Town Shopkeeper across counter
  const shopSnap = sim.snapshot();
  shopSnap.hero.x = 3.1;
  shopSnap.hero.y = 3.6;
  sim.restore(shopSnap);
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.npcId, 'cottage_shopkeeper');
  assert.equal(sim.run.dialog?.speakerKey, 'npc.shopkeeper');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.shopkeeper.welcome');
  const shopFormatted = formatDialog(sim.run.dialog);
  assert.equal(shopFormatted.speaker, '杂货店老板');
  assert(shopFormatted.shopHint.includes('[1]'));

  const bombsBefore = sim.run.bombs;
  sim.step(0, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.bombs, bombsBefore + 2, 'buying slot 1 from Shopkeeper adds 2 bombs');
  assert.equal(sim.run.gems, 7, 'buying slot 1 deducts 5 gems');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.shopkeeper.bought_bombs');

  // Close dialog and talk to Blacksmith & Villager
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog, null);

  const bsSnap = sim.snapshot();
  bsSnap.hero.x = 6.0;
  bsSnap.hero.y = 3.4;
  sim.restore(bsSnap);
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.npcId, 'cottage_blacksmith');
  assert.equal(formatDialog(sim.run.dialog).speaker, '铁匠大师');
  assert.equal(formatDialog(sim.run.dialog).shopHint, '[E] 关闭对话');

  // Walk far away from Blacksmith -> dialog auto-closes
  stepFor(sim, 1.4, {move: {x: 0, y: 1}});
  assert.equal(sim.run.dialog, null, 'walking away from Town NPC must auto-close dialog');

  // Talk to Villager
  const vilSnap = sim.snapshot();
  vilSnap.hero.x = 7.6;
  vilSnap.hero.y = 3.2;
  sim.restore(vilSnap);
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.npcId, 'cottage_villager');
  assert.equal(formatDialog(sim.run.dialog).speaker, '村口旅人');
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog, null);

  // Exit interior via south doormat back to overworld cottage exterior
  const exitSnap = sim.snapshot();
  exitSnap.hero.x = 6.0;
  exitSnap.hero.y = 7.15;
  sim.restore(exitSnap);
  const exitRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'overworld', 'interacting on interior doormat must return to overworld');
  assert(exitRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'overworld'));
});

test('P2.4 Blacksmith Forge interior, 4-way wandering Town NPCs (patrol/yield/dialog pause), & Forge shop services', () => {
  const sim = makeSim('overworld');

  // Position hero on blue house front doormat [8.9, 2.85] and interact -> enters "forge"
  const snap = sim.snapshot();
  snap.hero.x = 8.9;
  snap.hero.y = 2.88;
  snap.hero.hp = 1.5;
  snap.run.gems = 12;
  sim.restore(snap);

  const enterRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'forge', 'interacting on blue house doormat must enter forge room');
  assert.equal(sim.room.npcs.length, 2, 'forge room must host master_blacksmith + forge_guard');
  assert(enterRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'forge'));
  assert.equal(formatRoomLabel('forge', worldSpec), '铁匠工坊 Forge');
  assert(formatObjective(sim.run.objective).includes('铁匠工坊'));

  // 1) forge_guard deterministically patrols east along waypoint loop
  const guard0 = sim.room.npcs.find(n => n.id === 'forge_guard');
  const gx0 = guard0.x;
  stepFor(sim, 1.0);
  const guard1 = sim.room.npcs.find(n => n.id === 'forge_guard');
  assert(guard1.x > gx0 + 0.8, `forge_guard should patrol east from ${gx0}, got ${guard1.x}`);
  assert.equal(guard1.facing, 'east', 'forge_guard should face east while marching east');
  assert.equal(guard1.moving, true, 'forge_guard should report moving=true mid-leg');

  // 2) Polite yield: hero standing within 0.5 cells causes forge_guard to stop & face hero
  const yieldSnap = sim.snapshot();
  const gNow = yieldSnap.rooms.forge.npcs.find(n => n.id === 'forge_guard');
  yieldSnap.hero.x = gNow.x;
  yieldSnap.hero.y = gNow.y + 0.45;
  sim.restore(yieldSnap);
  const gxBeforeYield = sim.room.npcs.find(n => n.id === 'forge_guard').x;
  stepFor(sim, 0.4);
  const gAfterYield = sim.room.npcs.find(n => n.id === 'forge_guard');
  assert.equal(gAfterYield.x, gxBeforeYield, 'forge_guard must yield politely and pause when hero is within 0.62 cells');
  assert.equal(gAfterYield.moving, false);
  assert.equal(gAfterYield.facing, 'south', 'yielding forge_guard must face hero to the south');

  // 3) Talking to forge_guard opens Guard dialog & keeps guard paused facing hero even outside yield radius
  const talkSnap = sim.snapshot();
  const gTalk = talkSnap.rooms.forge.npcs.find(n => n.id === 'forge_guard');
  talkSnap.hero.x = gTalk.x - 1.0;
  talkSnap.hero.y = gTalk.y;
  sim.restore(talkSnap);
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.npcId, 'forge_guard');
  assert.equal(sim.run.dialog?.speakerKey, 'npc.guard');
  const guardDlg = formatDialog(sim.run.dialog);
  assert.equal(guardDlg.speaker, '城镇卫兵');
  assert(guardDlg.text.includes('巡逻'));
  const gxDialog0 = sim.room.npcs.find(n => n.id === 'forge_guard').x;
  stepFor(sim, 0.4);
  const gAfterDialogStep = sim.room.npcs.find(n => n.id === 'forge_guard');
  assert.equal(gAfterDialogStep.x, gxDialog0, 'forge_guard must stay paused while dialog is open');
  assert.equal(gAfterDialogStep.facing, 'west', 'talking forge_guard must face hero to the west');
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog, null);

  // 4) Master Blacksmith Forge shop services: slot 1 = full HP armor repair, slot 2 = forged ammo bundle (+3 bombs, +5 arrows)
  const forgeShopSnap = sim.snapshot();
  forgeShopSnap.hero.x = 7.2;
  forgeShopSnap.hero.y = 3.2;
  forgeShopSnap.hero.hp = 1.5;
  forgeShopSnap.run.gems = 12;
  sim.restore(forgeShopSnap);
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.npcId, 'master_blacksmith');
  assert.equal(sim.run.dialog?.shopType, 'forge');
  const forgeDlg = formatDialog(sim.run.dialog);
  assert.equal(forgeDlg.speaker, '铁匠大师');
  assert(forgeDlg.shopHint.includes('满血修整'), `Expected Forge shopHint to describe repair, got ${forgeDlg.shopHint}`);

  sim.step(0, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.hp, 3, 'Forge slot 1 must restore hero HP to full maxHp (3)');
  assert.equal(sim.run.maxHp, 3, 'Forge slot 1 must preserve 3-heart HUD cap');
  assert.equal(sim.run.gems, 7, 'Forge slot 1 deducts 5 gems');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.blacksmith.bought_repair');

  const bombs0 = sim.run.bombs;
  const arrows0 = sim.run.arrows;
  sim.step(0, {intents: [{type: 'shop_buy', slot: 2}]});
  assert.equal(sim.run.bombs, bombs0 + 3, 'Forge slot 2 grants +3 bombs');
  assert.equal(sim.run.arrows, arrows0 + 5, 'Forge slot 2 grants +5 arrows');
  assert.equal(sim.run.gems, 2, 'Forge slot 2 deducts 5 gems');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.blacksmith.bought_bundle');

  // Insufficient gems check (2 < 5)
  sim.step(0, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.dialog?.lineKey, 'dialog.blacksmith.not_enough_gems');
  sim.step(0, {intents: [{type: 'interact'}]});

  // 5) Exit Forge back to Overworld via south doormat
  const exitSnap = sim.snapshot();
  exitSnap.hero.x = 6.0;
  exitSnap.hero.y = 7.15;
  sim.restore(exitSnap);
  const exitRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'overworld', 'interacting on forge doormat must return to overworld');
  assert(exitRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'overworld'));
});

test('P2.5 Village Inn interior, evening ambientPreset, 4-way Shopkeeper/Blacksmith walks & Inn stew/rations shop', () => {
  const sim = makeSim('tiled_overworld');
  assert.equal(sim.room.ambientPreset, 'day');

  // Position hero on Sunset Village Inn doormat [4.5, 10.0] in tiled_overworld and interact -> enters "inn"
  const snap = sim.snapshot();
  snap.hero.x = 4.5;
  snap.hero.y = 10.05;
  snap.hero.hp = 1.5;
  snap.run.gems = 10;
  sim.restore(snap);

  const enterRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'inn', 'interacting on tiled_overworld inn doormat must enter inn room');
  assert.equal(sim.room.ambientPreset, 'evening', 'inn room must declare evening ambient lighting preset');
  assert.equal(sim.room.npcs.length, 2, 'inn room must host inn_host + inn_patron_smith');
  assert(enterRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'inn'));
  assert.equal(formatRoomLabel('inn', worldSpec), '暮光旅店 Inn');
  assert(formatObjective(sim.run.objective).includes('暮光旅店'));

  // Step 1.0s: inn_host patrols east (shopkeeper-walk) and inn_patron_smith patrols north (blacksmith-walk)
  const host0 = sim.room.npcs.find(n => n.id === 'inn_host');
  const smith0 = sim.room.npcs.find(n => n.id === 'inn_patron_smith');
  stepFor(sim, 1.0);
  const host1 = sim.room.npcs.find(n => n.id === 'inn_host');
  const smith1 = sim.room.npcs.find(n => n.id === 'inn_patron_smith');
  assert(host1.x > host0.x + 0.7, `inn_host should patrol east from ${host0.x}, got ${host1.x}`);
  assert.equal(host1.facing, 'east');
  assert.equal(host1.moving, true);
  assert(smith1.y < smith0.y - 0.7, `inn_patron_smith should patrol north from ${smith0.y}, got ${smith1.y}`);
  assert.equal(smith1.facing, 'north');
  assert.equal(smith1.moving, true);

  // Talk to Inn Host & buy slot 1 (Hot Hearth Stew -> full HP + 1 bomb, 4 gems) and slot 2 (+5 arrows & +1 bomb, 4 gems)
  const shopSnap = sim.snapshot();
  const curHost = shopSnap.rooms.inn.npcs.find(n => n.id === 'inn_host');
  shopSnap.hero.x = curHost.x;
  shopSnap.hero.y = curHost.y + 0.85;
  shopSnap.hero.hp = 1.5;
  shopSnap.run.gems = 10;
  sim.restore(shopSnap);

  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.npcId, 'inn_host');
  assert.equal(sim.run.dialog?.shopType, 'inn');
  const innDlg = formatDialog(sim.run.dialog);
  assert.equal(innDlg.speaker, '旅店老板');
  assert(innDlg.shopHint.includes('热汤满血'), `Expected Inn shopHint to describe stew, got ${innDlg.shopHint}`);

  const bombs0 = sim.run.bombs;
  const arrows0 = sim.run.arrows;
  sim.step(0, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.hp, 3, 'Inn slot 1 stew must restore full HP (3)');
  assert.equal(sim.run.bombs, bombs0 + 1, 'Inn slot 1 stew grants +1 bomb');
  assert.equal(sim.run.gems, 6, 'Inn slot 1 deducts 4 gems');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.innkeeper.bought_stew');

  sim.step(0, {intents: [{type: 'shop_buy', slot: 2}]});
  assert.equal(sim.run.arrows, arrows0 + 5, 'Inn slot 2 rations grants +5 arrows');
  assert.equal(sim.run.bombs, bombs0 + 2, 'Inn slot 2 rations grants +1 bomb');
  assert.equal(sim.run.gems, 2, 'Inn slot 2 deducts 4 gems');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.innkeeper.bought_rations');

  // Insufficient gems (2 < 4)
  sim.step(0, {intents: [{type: 'shop_buy', slot: 1}]});
  assert.equal(sim.run.dialog?.lineKey, 'dialog.innkeeper.not_enough_gems');
  sim.step(0, {intents: [{type: 'interact'}]});

  // Exit Inn via south doormat back to tiled_overworld
  const exitSnap = sim.snapshot();
  exitSnap.hero.x = 6.0;
  exitSnap.hero.y = 7.15;
  sim.restore(exitSnap);
  const exitRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'tiled_overworld', 'interacting on inn doormat must return to tiled_overworld');
  assert(exitRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'tiled_overworld'));
});

test('P2.7 Hero bow/jump/swim actions, ranged Arcane Mage orbs + shield block, and dungeon brazier puzzle', () => {
  // 1) Hero bow draw pose + Roc's Feather jump clearing pit & spikes in puzzle
  const sim = makeSim('puzzle');
  assert.equal(sim.room.braziersTotal, 2, 'puzzle must host 2 unlit braziers');
  assert.equal(sim.room.braziersLit, 0);

  // Shoot an arrow east (clear of braziers) -> triggers hero bowTimer & activity='bow'
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'east'}, {type: 'arrow'}]});
  assert.equal(sim.room.hero.activity, 'bow', 'firing an arrow must enter bow draw activity');
  assert(sim.room.hero.bowTimer > 0.15);

  // Roc's Feather jump across puzzle_pit_0 (x: 9.85..11.0, y: 6.3..7.25) without falling/taking damage
  const pitSnap = sim.snapshot();
  pitSnap.hero.x = 9.7;
  pitSnap.hero.y = 6.75;
  pitSnap.hero.hp = 3;
  pitSnap.hero.bowTimer = 0;
  sim.restore(pitSnap);
  sim.step(1 / 60, {intents: [{type: 'jump'}], move: {x: 1, y: 0}});
  assert.equal(sim.room.hero.activity, 'jump');
  assert.equal(sim.room.hero.jumping, true);
  assert(sim.room.hero.jumpZ > 0);
  stepFor(sim, 0.2, {move: {x: 1, y: 0}});
  assert.equal(sim.run.hp, 3, 'jumping over abyss pit must not deal fall damage');

  // Light both puzzle braziers with arrows -> spawns bonus loot_gem_blue & emits toast.braziers_lit
  const bSnap = sim.snapshot();
  bSnap.hero.x = 3.5;
  bSnap.hero.y = 2.2;
  bSnap.hero.facing = 'west';
  bSnap.hero.jump = null;
  bSnap.hero.jumpCooldown = 0;
  bSnap.hero.arrowCooldown = 0;
  bSnap.run.arrows = 5;
  sim.restore(bSnap);
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'west'}, {type: 'arrow'}]});
  stepFor(sim, 0.25);
  assert.equal(sim.room.braziersLit, 1, 'arrow hitting first brazier must ignite it');

  const bSnap2 = sim.snapshot();
  bSnap2.hero.x = 4.2;
  bSnap2.hero.y = 3.8;
  bSnap2.hero.arrowCooldown = 0;
  sim.restore(bSnap2);
  sim.step(1 / 60, {intents: [{type: 'face', direction: 'west'}, {type: 'arrow'}]});
  const litEvents = stepFor(sim, 0.3);
  assert.equal(sim.room.braziersLit, 2, 'igniting second brazier completes puzzle');
  assert(litEvents.some(e => e.type === 'toast' && e.key === 'toast.braziers_lit'), 'must emit toast.braziers_lit');
  assert(sim.room.loots.some(l => l.assetId === 'loot_gem_blue'), 'lighting all braziers must spawn bonus gem');

  // 2) Hero shallow-water swimming in beach
  const beachSim = makeSim('beach');
  const wSnap = beachSim.snapshot();
  wSnap.hero.x = 4.5;
  wSnap.hero.y = 6.7;
  beachSim.restore(wSnap);
  const swimEvents = stepFor(beachSim, 0.55, {move: {x: 1, y: 0}});
  assert.equal(beachSim.room.hero.swimming, true, 'Hero inside beach waterZones must swim');
  assert.equal(beachSim.room.hero.activity, 'swim');
  assert(
    swimEvents.some(e => e.type === 'vfx' && e.assetId === 'vfx_water_splash'),
    'swimming must periodically emit vfx_water_splash'
  );

  // 3) Ranged Arcane Mage fires orb in tiled_dungeon & Hero shield deflects it cleanly
  const dgSim = makeSim('tiled_dungeon');
  const mSnap = dgSim.snapshot();
  mSnap.hero.x = 9.5;
  mSnap.hero.y = 6.8;
  mSnap.hero.facing = 'east';
  mSnap.hero.hp = 3;
  dgSim.restore(mSnap);
  const fired = stepUntil(dgSim, r => r.enemyProjectiles.length > 0, 2.5, () => ({shieldHold: true}));
  assert.equal(fired.met, true, 'arcane_mage must fire an arcane orb projectile when hero is in range');
  // Hold shield facing east until the orb reaches hero and gets deflected with 0 damage
  const deflected = stepUntil(dgSim, r => r.enemyProjectiles.length === 0, 2.5, () => ({shieldHold: true}));
  assert.equal(deflected.met, true, 'shield should deflect incoming arcane orb');
  assert.equal(dgSim.run.hp, 3, 'shielding east against arcane orb must take 0 damage');
});

test('P2.8 Royal Shrine Sanctum interior, weatherPreset propagation, patrolling Elder/Guard & speakerKey dialog formatting', () => {
  const sim = makeSim('forest');
  assert.equal(sim.room.weatherPreset, 'fireflies');

  // Position hero on Forest Shrine doormat [6.0, 2.65] -> enters sanctum
  const snap = sim.snapshot();
  snap.hero.x = 6.0;
  snap.hero.y = 2.65;
  sim.restore(snap);

  const enterRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'sanctum', 'interacting on forest shrine doormat must enter sanctum');
  assert.equal(sim.room.weatherPreset, 'sunmotes', 'sanctum must declare sunmotes weatherPreset');
  assert.equal(sim.room.npcs.length, 2, 'sanctum must host sanctum_elder + sanctum_guard');
  assert(enterRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'sanctum'));
  assert.equal(formatRoomLabel('sanctum', worldSpec), '圣域神殿 Sanctum');
  assert(formatObjective(sim.run.objective).includes('圣域神殿'));

  // Step 1.0s: sanctum_elder patrols east & sanctum_guard patrols west
  const elder0 = sim.room.npcs.find(n => n.id === 'sanctum_elder');
  const guard0 = sim.room.npcs.find(n => n.id === 'sanctum_guard');
  stepFor(sim, 1.0);
  const elder1 = sim.room.npcs.find(n => n.id === 'sanctum_elder');
  const guard1 = sim.room.npcs.find(n => n.id === 'sanctum_guard');
  assert(elder1.x > elder0.x + 0.6, `sanctum_elder should patrol east from ${elder0.x}, got ${elder1.x}`);
  assert.equal(elder1.facing, 'east');
  assert.equal(elder1.moving, true);
  assert(guard1.x < guard0.x - 0.6, `sanctum_guard should patrol west from ${guard0.x}, got ${guard1.x}`);
  assert.equal(guard1.facing, 'west');

  // Talk to sanctum_elder -> formatted dialog includes speakerKey 'npc.elder'
  const talkSnap = sim.snapshot();
  const curElder = talkSnap.rooms.sanctum.npcs.find(n => n.id === 'sanctum_elder');
  talkSnap.hero.x = curElder.x;
  talkSnap.hero.y = curElder.y + 0.85;
  sim.restore(talkSnap);
  sim.step(0, {intents: [{type: 'interact'}]});
  const elderDlg = formatDialog(sim.run.dialog);
  assert.equal(elderDlg.speakerKey, 'npc.elder');
  assert(elderDlg.text.includes('圣域神殿'));

  // Exit sanctum via south doormat -> returns to forest
  const exitSnap = sim.snapshot();
  exitSnap.run.dialog = null;
  exitSnap.hero.x = 6.0;
  exitSnap.hero.y = 7.15;
  sim.restore(exitSnap);
  const exitRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.room.id, 'forest');
  assert(exitRes.events.some(e => e.type === 'room_changed' && e.toRoomId === 'forest'));
});

test('v1.1 Highlands: 1-way south cliff ledge hop, uphill block, and dry rope bridge crossings over river & creek', () => {
  const sim = makeSim('highlands');
  assert.equal(sim.room.id, 'highlands');
  assert.equal(sim.room.grid.width, 20);
  assert.equal(sim.room.grid.height, 14);
  assert.equal(sim.room.weatherPreset, 'leaves');
  assert.equal(formatRoomLabel('highlands', worldSpec), '高地断崖 Highlands');
  assert(formatObjective(sim.run.objective).includes('高地断崖'));

  // 1) Walk south from spawn [8.0, 3.6] onto prop_cliff_ledge_south -> triggers parabolic 1-way ledge hop
  const hopRes = stepUntil(sim, r => r.hero.jumping === true, 3, () => ({move: {x: 0, y: 1}}));
  assert.equal(hopRes.met, true, 'Walking south onto prop_cliff_ledge_south must initiate 1-way ledge hop');
  assert(hopRes.events.some(e => e.type === 'sfx' && e.cue === 'jump'), 'Ledge hop must emit jump SFX');
  const landEvents = stepFor(sim, 0.5);
  assert.equal(sim.room.hero.jumping, false, 'Ledge hop must land within 0.5s');
  assert(sim.room.hero.y > 6.2, `Hero should land south of cliff ledge (> 6.2), got y=${sim.room.hero.y}`);
  assert(landEvents.some(e => e.type === 'vfx' && e.assetId === 'vfx_dust'), 'Landing must emit dust VFX');

  // 2) Walking north back into the 1-way south ledge must be blocked (cannot climb south ledge uphill)
  stepFor(sim, 1.5, {move: {x: 0, y: -1}});
  assert(sim.room.hero.y > 5.3, `1-way south ledge must block climbing north, got y=${sim.room.hero.y}`);

  // 3) Crossing prop_bridge_rope_h over highlands_river keeps hero completely dry (swimming === false)
  const bSnap = sim.snapshot();
  bSnap.hero.x = 12.6;
  bSnap.hero.y = 8.5;
  bSnap.hero.jump = null;
  sim.restore(bSnap);
  let everSwamOnBridge = false;
  for (let i = 0; i < 120 && sim.room.hero.x < 16.0; i++) {
    sim.step(1 / 60, {move: {x: 1, y: 0}});
    if (sim.room.hero.swimming) everSwamOnBridge = true;
  }
  assert(sim.room.hero.x >= 15.8, `Hero should walk cleanly across horizontal rope bridge, got x=${sim.room.hero.x}`);
  assert.equal(everSwamOnBridge, false, 'Hero walking across prop_bridge_rope_h over river must stay dry');

  // Stepping into unbridged river water at [14.5, 6.5] enters swimming state
  const wSnap = sim.snapshot();
  wSnap.hero.x = 14.5;
  wSnap.hero.y = 6.5;
  sim.restore(wSnap);
  sim.step(1 / 60, {move: {x: 0, y: 1}});
  assert.equal(sim.room.hero.swimming, true, 'Unbridged highlands_river must trigger swimming');

  // 4) Crossing prop_bridge_rope_v over highlands_creek keeps hero completely dry
  const vSnap = sim.snapshot();
  vSnap.hero.x = 3.5;
  vSnap.hero.y = 9.1;
  sim.restore(vSnap);
  let everSwamOnVBridge = false;
  for (let i = 0; i < 120 && sim.room.hero.y < 11.8; i++) {
    sim.step(1 / 60, {move: {x: 0, y: 1}});
    if (sim.room.hero.swimming) everSwamOnVBridge = true;
  }
  assert(sim.room.hero.y >= 11.6, `Hero should walk cleanly across vertical rope bridge, got y=${sim.room.hero.y}`);
  assert.equal(everSwamOnVBridge, false, 'Hero walking across prop_bridge_rope_v over creek must stay dry');
});

test('v1.2 Dungeon Gadgets: Boomerang (switch/pot/loot/stun), Cracked Floor collapse, Movable Statue + Timed Switch, and Hero Item-Get', () => {
  // 1) Boomerang smashes prop_clay_pot with vfx_pot_shards + pot_smash, toggles crystal switch, and snags loot back
  const sim = makeSim('puzzle');
  assert.equal(sim.room.pits.length, 1, 'puzzle initial pits.length must stay 1 (crackedFloors tracked separately)');
  assert.equal(sim.room.crackedFloors.length, 1);
  assert.equal(sim.room.pushBlocks.length, 1);
  assert.equal(sim.room.timedSwitches.length, 1);

  const bSnap = sim.snapshot();
  bSnap.hero.x = 2.6;
  bSnap.hero.y = 4.8;
  bSnap.hero.facing = 'west';
  sim.restore(bSnap);
  const boomRes = sim.step(1 / 60, {intents: [{type: 'boomerang'}]});
  assert(boomRes.events.some(e => e.type === 'sfx' && e.cue === 'boomerang'), 'Boomerang launch must emit boomerang SFX');
  assert.equal(sim.room.boomerangs.length, 1);
  const gemsBefore = sim.run.gems;
  const flightEvents = stepFor(sim, 1.3);
  assert(flightEvents.some(e => e.type === 'vfx' && e.assetId === 'vfx_pot_shards'), 'Clay pot smash must emit vfx_pot_shards');
  assert(flightEvents.some(e => e.type === 'sfx' && e.cue === 'pot_smash'), 'Clay pot smash must emit pot_smash SFX');
  assert.equal(sim.room.boomerangs.length, 0, 'Boomerang must return cleanly to Hero');
  assert(sim.run.gems > gemsBefore, 'Returning boomerang must snag clay pot loot back to Hero');

  // Boomerang toggles crystal switch from afar
  const swSnap = sim.snapshot();
  swSnap.hero.x = 5.2;
  swSnap.hero.y = 3.5;
  swSnap.hero.facing = 'north';
  sim.restore(swSnap);
  const beforeCrystal = sim.run.crystalState;
  sim.step(1 / 60, {intents: [{type: 'boomerang'}]});
  stepFor(sim, 1.2);
  assert.notEqual(sim.run.crystalState, beforeCrystal, 'Boomerang must toggle crystalSwitch remotely');

  // 2) Cracked collapsing floor: step on -> crumbling -> collapses under Hero -> pit fall & respawn
  const cfSnap = sim.snapshot();
  cfSnap.hero.x = 4.5;
  cfSnap.hero.y = 6.8;
  sim.restore(cfSnap);
  const hpBeforePit = sim.run.hp;
  const crumbleEvents = stepFor(sim, 0.12);
  assert.equal(sim.room.crackedFloors[0].state, 'crumbling');
  assert(crumbleEvents.some(e => e.type === 'sfx' && e.cue === 'floor_crumble'));
  const collapseEvents = stepFor(sim, 0.55);
  assert.equal(sim.room.crackedFloors[0].state, 'collapsed', 'Cracked floor must collapse into pit after crumbleDuration');
  assert(collapseEvents.some(e => e.type === 'sfx' && e.cue === 'pit'), 'Standing on collapsed cracked floor must trigger pit fall');
  assert.equal(sim.run.hp, hpBeforePit - 0.5);

  // 3) Movable Statue pushed East onto Timed Switch permanently weights it & spawns rewardLoot
  const stSnap = sim.snapshot();
  stSnap.hero.x = 0.7;
  stSnap.hero.y = 6.5;
  stSnap.hero.facing = 'east';
  sim.restore(stSnap);
  const pushRes = sim.step(1 / 60, {intents: [{type: 'interact'}]});
  assert(pushRes.events.some(e => e.type === 'sfx' && e.cue === 'push'), 'Pushing movable statue must emit push SFX');
  assert.equal(sim.room.pushBlocks[0].x, 2, 'Movable statue must slide east onto x=2');
  const tsEvents = [...pushRes.events, ...stepFor(sim, 0.4)];
  assert(tsEvents.some(e => e.type === 'sfx' && e.cue === 'switch_tick'), 'Weighted timed switch must emit switch_tick');
  assert.equal(sim.room.timedSwitches[0].weighted, true);
  assert.equal(sim.room.timedSwitches[0].active, true);
  assert(sim.room.loots.some(l => l.assetId === 'loot_gem_blue'), 'Timed switch must spawn rewardLoot once');
  // Even after 5 seconds (> duration 4.5s), statue keeps switch active
  stepFor(sim, 5.0);
  assert.equal(sim.room.timedSwitches[0].active, true, 'Weighted timed switch must stay active while statue rests on it');

  // 4) 2f Hero Item-Get Hold-Overhead on opening Hall Quest Chest + early move cancel
  const hallSim = makeSim('hall');
  const hSnap = hallSim.snapshot();
  hSnap.run.questStage = 'chest';
  hSnap.hero.x = 9.5;
  hSnap.hero.y = 3.0;
  hallSim.restore(hSnap);
  hallSim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(hallSim.room.hero.activity, 'item_get', 'Opening Quest Chest must trigger item_get pose');
  assert.equal(hallSim.room.hero.itemGetAssetId, 'loot_coin');
  assert.equal(hallSim.room.hero.facing, 'south');
  stepFor(hallSim, 0.2, {move: {x: -1, y: 0}});
  assert.notEqual(hallSim.room.hero.activity, 'item_get', 'Movement input after 0.12s must cancel item_get cleanly');
});

test('v1.2 Bosses & Miniboss: Forest Moss Guardian (slam + 3-way burst + double coins) and Mimic Chest ambush + boomerang stun', () => {
  // 1) Forest Moss Guardian boss
  const fSim = makeSim('forest');
  const mg0 = fSim.room.enemies.find(e => e.id === 'forest_moss_guardian');
  assert(mg0 && mg0.profile === 'moss_guardian_boss' && mg0.hp === 7);

  // Trigger Cycle 1 (root-quake slam)
  const s1 = fSim.snapshot();
  const boss1 = s1.rooms.forest.enemies.find(e => e.id === 'forest_moss_guardian');
  s1.hero.x = boss1.x - 1.2;
  s1.hero.y = boss1.y;
  s1.hero.facing = 'east';
  boss1.aggroed = true;
  boss1.phase = 'windup';
  boss1.cycleCount = 1;
  boss1.timer = 0.05;
  fSim.restore(s1);
  const slamEv = stepFor(fSim, 0.12);
  assert(slamEv.some(e => e.type === 'sfx' && e.cue === 'slam'), 'Moss Guardian cycle 1 must root-quake slam');
  assert(slamEv.some(e => e.type === 'vfx' && e.assetId === 'vfx_leaves'), 'Moss Guardian slam must emit leaf VFX');

  // Trigger Cycle 2 (3-way projectile burst)
  const s2 = fSim.snapshot();
  const boss2 = s2.rooms.forest.enemies.find(e => e.id === 'forest_moss_guardian');
  boss2.phase = 'windup';
  boss2.cycleCount = 2;
  boss2.timer = 0.05;
  fSim.restore(s2);
  const burstEv = stepFor(fSim, 0.12);
  assert(burstEv.some(e => e.type === 'sfx' && e.cue === 'mage_cast'), 'Moss Guardian cycle 2 must cast 3-way orb burst');
  assert(fSim.room.enemyProjectiles.length >= 3, 'Moss Guardian cycle 2 must spawn 3 enemyProjectiles');

  // Defeat Moss Guardian -> 2 loot_coin + toast.moss_guardian_defeated
  const s3 = fSim.snapshot();
  const boss3 = s3.rooms.forest.enemies.find(e => e.id === 'forest_moss_guardian');
  boss3.hp = 1;
  s3.hero.x = boss3.x - 1.1;
  s3.hero.y = boss3.y;
  s3.hero.facing = 'east';
  s3.hero.hurtTimer = 0;
  fSim.restore(s3);
  fSim.step(1 / 60, {intents: [{type: 'attack'}]});
  const killEv = stepFor(fSim, 0.35);
  assert.equal(fSim.room.enemies.find(e => e.id === 'forest_moss_guardian').alive, false);
  assert(killEv.some(e => e.type === 'toast' && e.key === 'toast.moss_guardian_defeated'));
  assert.equal(fSim.room.loots.filter(l => l.assetId === 'loot_coin').length, 2);

  // 2) Mimic Chest disguise -> ambush -> boomerang stun -> gold gem drop in tiled_dungeon
  const dSim = makeSim('tiled_dungeon');
  const mimic0 = dSim.room.enemies.find(e => e.id === 'tiled_dg_mimic');
  assert(mimic0 && mimic0.profile === 'mimic_ambush' && mimic0.phase === 'disguise' && mimic0.aggroed === false);
  stepFor(dSim, 0.5);
  assert.equal(dSim.room.enemies.find(e => e.id === 'tiled_dg_mimic').phase, 'disguise', 'Disguised mimic stays still when hero is far');

  const mSnap = dSim.snapshot();
  mSnap.hero.x = mimic0.x - 1.8;
  mSnap.hero.y = mimic0.y;
  mSnap.hero.facing = 'east';
  dSim.restore(mSnap);
  const ambushEv = stepFor(dSim, 0.08);
  const mimicAwake = dSim.room.enemies.find(e => e.id === 'tiled_dg_mimic');
  assert.equal(mimicAwake.aggroed, true, 'Approaching within 2.1 cells must wake Mimic Chest');
  assert(ambushEv.some(e => e.type === 'sfx' && e.cue === 'mimic_chomp'));
  assert(ambushEv.some(e => e.type === 'popup' && e.key === 'popup.ambush'));

  // Boomerang hits & stuns awake Mimic Chest
  dSim.step(1 / 60, {intents: [{type: 'boomerang'}]});
  const stunEv = stepFor(dSim, 0.5);
  assert(stunEv.some(e => e.type === 'popup' && e.key === 'popup.stunned'), 'Boomerang must stun non-boss enemies');
  assert(dSim.room.enemies.find(e => e.id === 'tiled_dg_mimic').hp < 3);

  // Finish off Mimic Chest -> loot_gem_gold drop
  const mKillSnap = dSim.snapshot();
  const mk = mKillSnap.rooms.tiled_dungeon.enemies.find(e => e.id === 'tiled_dg_mimic');
  mk.hp = 1;
  mKillSnap.hero.x = mk.x - 0.9;
  mKillSnap.hero.y = mk.y;
  mKillSnap.hero.facing = 'east';
  mKillSnap.hero.hurtTimer = 0;
  dSim.restore(mKillSnap);
  dSim.step(1 / 60, {intents: [{type: 'attack'}]});
  stepFor(dSim, 0.35);
  assert.equal(dSim.room.enemies.find(e => e.id === 'tiled_dg_mimic').alive, false);
  assert(dSim.room.loots.some(l => l.assetId === 'loot_gem_gold'), 'Defeated Mimic Chest must drop loot_gem_gold');
});

test('v1.4 Boss & Musical Stings: Crag Astral Archmage (boss_intro sting, 5-way cast, ward block, double coins) + chest item_fanfare sting', () => {
  const cSim = makeSim('crag');
  const am0 = cSim.room.enemies.find(e => e.id === 'crag_astral_archmage');
  assert(am0 && am0.profile === 'astral_archmage_boss' && am0.hp === 7);

  // Approach within 4.2 cells -> aggro emits sting_boss_intro
  const s0 = cSim.snapshot();
  const boss0 = s0.rooms.crag.enemies.find(e => e.id === 'crag_astral_archmage');
  s0.hero.x = boss0.x - 3.4;
  s0.hero.y = boss0.y;
  s0.hero.facing = 'east';
  cSim.restore(s0);
  const introEv = stepFor(cSim, 0.08);
  assert(introEv.some(e => e.type === 'sfx' && e.cue === 'sting_boss_intro'), 'Aggroing Astral Archmage must emit sting_boss_intro');

  // Cycle 1 windup -> 5-way astral projectile volley
  const s1 = cSim.snapshot();
  const boss1 = s1.rooms.crag.enemies.find(e => e.id === 'crag_astral_archmage');
  boss1.aggroed = true;
  boss1.phase = 'windup';
  boss1.cycleCount = 1;
  boss1.timer = 0.05;
  cSim.restore(s1);
  const castEv = stepFor(cSim, 0.12);
  assert(castEv.some(e => e.type === 'sfx' && e.cue === 'mage_cast'), 'Astral Archmage cycle 1 must cast astral volley');
  assert(cSim.room.enemyProjectiles.length >= 5, 'Astral Archmage cycle 1 must spawn 5 astral orbs');

  // Ward phase deflects frontal melee sword slash
  const s2 = cSim.snapshot();
  const boss2 = s2.rooms.crag.enemies.find(e => e.id === 'crag_astral_archmage');
  boss2.aggroed = true;
  boss2.phase = 'ward';
  boss2.timer = 0.6;
  boss2.hp = 7;
  s2.hero.x = boss2.x - 1.1;
  s2.hero.y = boss2.y;
  s2.hero.facing = 'east';
  cSim.restore(s2);
  cSim.step(1 / 60, {intents: [{type: 'attack'}]});
  const wardEv = stepFor(cSim, 0.25);
  assert(wardEv.some(e => e.type === 'sfx' && e.cue === 'block'), 'Astral Archmage ward phase must block basic sword slash');
  assert.equal(cSim.room.enemies.find(e => e.id === 'crag_astral_archmage').hp, 7);

  // Defeat Astral Archmage -> 2 loot_coin + toast.astral_archmage_defeated
  const s3 = cSim.snapshot();
  const boss3 = s3.rooms.crag.enemies.find(e => e.id === 'crag_astral_archmage');
  boss3.hp = 1;
  boss3.phase = 'recover';
  boss3.timer = 0.8;
  s3.hero.x = boss3.x - 1.55;
  s3.hero.y = boss3.y;
  s3.hero.facing = 'east';
  s3.hero.hurtTimer = 0;
  s3.hero.attack = null;
  cSim.restore(s3);
  cSim.step(1 / 60, {intents: [{type: 'attack'}]});
  const killEv = stepFor(cSim, 0.35);
  assert.equal(cSim.room.enemies.find(e => e.id === 'crag_astral_archmage').alive, false);
  assert(killEv.some(e => e.type === 'toast' && e.key === 'toast.astral_archmage_defeated'));
  assert.equal(cSim.room.loots.filter(l => l.assetId === 'loot_coin').length, 2);

  // Opening Hall Quest Chest emits sting_item_fanfare
  const hallSim = makeSim('hall');
  const hSnap = hallSim.snapshot();
  hSnap.run.questStage = 'chest';
  hSnap.hero.x = 9.5;
  hSnap.hero.y = 3.0;
  hallSim.restore(hSnap);
  const chestRes = hallSim.step(0, {intents: [{type: 'interact'}]});
  assert(chestRes.events.some(e => e.type === 'sfx' && e.cue === 'sting_item_fanfare'), 'Opening Quest Chest must emit sting_item_fanfare');
});

test('v1.5 Boss & Collectibles: Beach Moldorm Serpent (aggro sting, 4-segment slither, lunge, 2x tail crit, defeat & Heart Container pickup)', () => {
  const bSim = makeSim('beach');
  const sInit = bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm');
  assert(sInit && sInit.profile === 'serpent_moldorm_boss' && sInit.hp === 6);
  assert.equal(sInit.segments?.length, 4, 'Moldorm Serpent must initialize 4 trailing segments');
  assert.equal(sInit.segments[3].kind, 'tail', 'Final Moldorm segment must be glowing tail weakpoint');

  // 1) Approach within 3.6 cells -> aggro emits sting_boss_intro & slithers with trailing segments
  const snap0 = bSim.snapshot();
  const boss0 = snap0.rooms.beach.enemies.find(e => e.id === 'beach_serpent_moldorm');
  snap0.hero.x = boss0.x - 3.1;
  snap0.hero.y = boss0.y;
  snap0.hero.facing = 'east';
  bSim.restore(snap0);
  const headXBefore = bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm').x;
  const tailXBefore = bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm').segments[3].x;
  const aggroEv = stepFor(bSim, 0.45);
  assert(aggroEv.some(e => e.type === 'sfx' && e.cue === 'sting_boss_intro'), 'Aggroing Moldorm Serpent must emit sting_boss_intro');
  const afterSlither = bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm');
  assert(afterSlither.x < headXBefore - 0.1, 'Moldorm Serpent head should slither toward hero');
  assert(afterSlither.segments[3].x < tailXBefore - 0.05, 'Moldorm Serpent tail segment must follow head along trail');

  // 2) Windup -> lunge -> recover cycle
  const snap1 = bSim.snapshot();
  const boss1 = snap1.rooms.beach.enemies.find(e => e.id === 'beach_serpent_moldorm');
  boss1.aggroed = true;
  boss1.phase = 'windup';
  boss1.timer = 0.05;
  boss1.lungeDir = [-1, 0];
  snap1.hero.x = boss1.x - 3.2;
  snap1.hero.y = boss1.y;
  bSim.restore(snap1);
  const lungeEv = stepFor(bSim, 0.15);
  assert(lungeEv.some(e => e.type === 'sfx' && e.cue === 'slash'), 'Moldorm Serpent windup->lunge must emit slash cue');
  assert.equal(bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm').phase, 'lunge');

  // 3) Strike glowing tail weakpoint -> 2x critical damage (6 -> 4 HP) + popup.tail_crit
  const snap2 = bSim.snapshot();
  const boss2 = snap2.rooms.beach.enemies.find(e => e.id === 'beach_serpent_moldorm');
  boss2.aggroed = true;
  boss2.phase = 'recover';
  boss2.timer = 0.8;
  boss2.hp = 6;
  const tail2 = boss2.segments[3];
  snap2.hero.x = tail2.x + 0.75;
  snap2.hero.y = tail2.y;
  snap2.hero.facing = 'west';
  snap2.hero.hurtTimer = 0;
  snap2.hero.attack = null;
  bSim.restore(snap2);
  bSim.step(1 / 60, {intents: [{type: 'attack'}]});
  const critEv = stepFor(bSim, 0.35);
  assert(critEv.some(e => e.type === 'popup' && e.key === 'popup.tail_crit'), 'Striking Moldorm tail bulb must emit popup.tail_crit');
  assert.equal(bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm').hp, 4, 'Tail critical hit must deal 2 damage (6 -> 4)');

  // 4) Defeat Moldorm -> toast.serpent_moldorm_defeated + item_heart_container drop -> pickup raises maxHp to 4 & heals full
  const snap3 = bSim.snapshot();
  const boss3 = snap3.rooms.beach.enemies.find(e => e.id === 'beach_serpent_moldorm');
  boss3.hp = 2;
  boss3.phase = 'recover';
  boss3.timer = 0.8;
  const tail3 = boss3.segments[3];
  snap3.hero.x = tail3.x + 0.75;
  snap3.hero.y = tail3.y;
  snap3.hero.facing = 'west';
  snap3.hero.hp = 2;
  snap3.hero.maxHp = 3;
  snap3.hero.hurtTimer = 0;
  snap3.hero.attack = null;
  bSim.restore(snap3);
  bSim.step(1 / 60, {intents: [{type: 'attack'}]});
  const killEv = stepFor(bSim, 0.35);
  assert.equal(bSim.room.enemies.find(e => e.id === 'beach_serpent_moldorm').alive, false);
  assert(killEv.some(e => e.type === 'toast' && e.key === 'toast.serpent_moldorm_defeated'));
  const heartLoot = bSim.room.loots.find(l => l.assetId === 'item_heart_container');
  assert(heartLoot, 'Defeated Moldorm Serpent must drop item_heart_container');

  // Walk onto Heart Container after pickup delay -> maxHp increments to 4, full heal, sting_item_fanfare
  const snap4 = bSim.snapshot();
  snap4.hero.x = heartLoot.x;
  snap4.hero.y = heartLoot.y;
  bSim.restore(snap4);
  const pickupEv = stepFor(bSim, 0.4);
  assert.equal(bSim.run.maxHp, 4, 'Heart Container pickup must raise hero maxHp from 3 to 4');
  assert.equal(bSim.run.hp, 4, 'Heart Container pickup must restore hero to full maxHp');
  assert(pickupEv.some(e => e.type === 'sfx' && e.cue === 'sting_item_fanfare'), 'Heart Container pickup must emit sting_item_fanfare');
});

test('v1.6 Town Plaza: Owl Statue E lore dialog, Royal Crowned Slime King leap-slam & defeat loot', () => {
  const sim = makeSim('town_plaza');
  assert.equal(sim.room.id, 'town_plaza');
  const owlProp = sim.room.props.find(p => p.assetId === 'prop_owl_statue');
  assert(owlProp && owlProp.dialogKey === 'dialog.owl.plaza_hint', 'town_plaza must contain interactive Owl Statue');

  // 1) Interact with Owl Statue from west side (clear of villager) -> opens non-shop hint dialog
  const snap0 = sim.snapshot();
  snap0.hero.x = owlProp.x - 0.85;
  snap0.hero.y = owlProp.y;
  sim.restore(snap0);
  const dlgRes = sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog?.speakerKey, 'npc.owl_statue');
  assert.equal(sim.run.dialog?.lineKey, 'dialog.owl.plaza_hint');
  assert(dlgRes.events.some(e => e.type === 'sfx' && e.cue === 'talk'));
  const formatted = formatDialog(sim.run.dialog);
  assert.equal(formatted.speaker, '星枭石像');
  assert.equal(formatted.shopHint, '[E] 关闭对话');
  sim.step(0, {intents: [{type: 'interact'}]});
  assert.equal(sim.run.dialog, null);

  // 2) Royal Crowned Slime King aggro -> windup -> leap -> slam (emits boss_roar + slam + radial droplets at <= 50% HP)
  const snap1 = sim.snapshot();
  const king = snap1.rooms.town_plaza.enemies.find(e => e.id === 'plaza_slime_king');
  assert(king && king.profile === 'slime_king_boss');
  king.aggroed = true;
  king.phase = 'windup';
  king.timer = 0.05;
  king.hp = 3;
  king.lungeDir = [-1, 0];
  snap1.hero.x = king.x - 3.2;
  snap1.hero.y = king.y;
  sim.restore(snap1);
  const leapEv = stepFor(sim, 0.46);
  assert(leapEv.some(e => e.type === 'sfx' && e.cue === 'jump'), 'Slime King windup->leap must emit jump cue');
  assert(leapEv.some(e => e.type === 'sfx' && e.cue === 'boss_roar'), 'Slime King slam must emit boss_roar cue');
  assert(leapEv.some(e => e.type === 'sfx' && e.cue === 'slam'), 'Slime King slam must emit slam cue');
  assert(sim.room.enemyProjectiles.length >= 4, 'Enraged Slime King slam (<= 50% HP) must spawn radial gel droplets');

  // 3) Defeat Slime King -> toast.slime_king_defeated + 3 coins
  const snap2 = sim.snapshot();
  const king2 = snap2.rooms.town_plaza.enemies.find(e => e.id === 'plaza_slime_king');
  king2.hp = 1;
  king2.phase = 'slam';
  king2.timer = 0.8;
  snap2.hero.x = king2.x - 1.0;
  snap2.hero.y = king2.y;
  snap2.hero.facing = 'east';
  snap2.hero.attack = null;
  snap2.hero.hurtTimer = 0;
  sim.restore(snap2);
  sim.step(1 / 60, {intents: [{type: 'attack'}]});
  const killEv = stepFor(sim, 0.22);
  assert.equal(sim.room.enemies.find(e => e.id === 'plaza_slime_king').alive, false);
  assert(killEv.some(e => e.type === 'toast' && e.key === 'toast.slime_king_defeated'));
  assert.equal(sim.room.loots.filter(l => l.assetId === 'loot_coin').length, 3);
});

test('v1.6 Volcanic Sanctum: Celestial Astral Dragon starfire breath fan, sweep & Heart Container drop', () => {
  const sim = makeSim('volcanic_sanctum');
  assert.equal(sim.room.id, 'volcanic_sanctum');

  // 1) Long-range windup -> 3-orb starfire breath fan + boss_roar + mage_cast
  const snap0 = sim.snapshot();
  const dragon = snap0.rooms.volcanic_sanctum.enemies.find(e => e.id === 'volcanic_astral_dragon');
  assert(dragon && dragon.profile === 'astral_dragon_boss' && dragon.hp === 8);
  dragon.aggroed = true;
  dragon.phase = 'windup';
  dragon.timer = 0.05;
  dragon.cycleCount = 1;
  snap0.hero.x = dragon.x;
  snap0.hero.y = dragon.y + 3.2;
  sim.restore(snap0);
  const breathEv = stepFor(sim, 0.14);
  assert(breathEv.some(e => e.type === 'sfx' && e.cue === 'boss_roar'), 'Astral Dragon breath must emit boss_roar');
  assert(breathEv.some(e => e.type === 'sfx' && e.cue === 'mage_cast'), 'Astral Dragon breath must emit mage_cast');
  assert.equal(sim.room.enemyProjectiles.length, 3, 'Astral Dragon breath must fire a 3-orb starfire fan');
  assert.equal(sim.room.enemies.find(e => e.id === 'volcanic_astral_dragon').phase, 'breath');

  // 2) Close-range windup -> sweep arc
  const snap1 = sim.snapshot();
  const dragon1 = snap1.rooms.volcanic_sanctum.enemies.find(e => e.id === 'volcanic_astral_dragon');
  dragon1.phase = 'windup';
  dragon1.timer = 0.05;
  snap1.hero.x = dragon1.x;
  snap1.hero.y = dragon1.y + 1.5;
  snap1.hero.invulnTimer = 0;
  sim.restore(snap1);
  const sweepEv = stepFor(sim, 0.14);
  assert(sweepEv.some(e => e.type === 'sfx' && e.cue === 'slash'), 'Close-range Astral Dragon must execute claw sweep');
  assert.equal(sim.room.enemies.find(e => e.id === 'volcanic_astral_dragon').phase, 'sweep');

  // 3) Defeat Astral Dragon -> toast.astral_dragon_defeated + item_heart_container drop
  const snap2 = sim.snapshot();
  const dragon2 = snap2.rooms.volcanic_sanctum.enemies.find(e => e.id === 'volcanic_astral_dragon');
  dragon2.hp = 1;
  dragon2.phase = 'breath';
  dragon2.timer = 0.8;
  snap2.hero.x = dragon2.x;
  snap2.hero.y = dragon2.y + 1.1;
  snap2.hero.facing = 'north';
  snap2.hero.attack = null;
  snap2.hero.hurtTimer = 0;
  sim.restore(snap2);
  sim.step(1 / 60, {intents: [{type: 'attack'}]});
  const killEv = stepFor(sim, 0.35);
  assert.equal(sim.room.enemies.find(e => e.id === 'volcanic_astral_dragon').alive, false);
  assert(killEv.some(e => e.type === 'toast' && e.key === 'toast.astral_dragon_defeated'));
  assert(sim.room.loots.some(l => l.assetId === 'item_heart_container'));
});
