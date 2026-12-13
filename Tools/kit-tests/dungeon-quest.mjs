import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport: {width: 1200, height: 1040}});
  await page.goto(pathToFileURL(resolve('Prototypes/DungeonWalk/index.html')).href);
  await page.waitForFunction(() => window.KIT_TEST);
  const state = () => page.evaluate(() => KIT_TEST.state);
  const place = (x, y) => page.evaluate(([x, y]) => KIT_TEST.setPlayer(x, y), [x, y]);
  const walkUntil = async (key, condition) => {
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(condition, undefined, {timeout: 7000});
    } finally {
      await page.keyboard.up(key);
    }
  };
  const interact = async () => {
    await page.keyboard.press('e');
    await page.waitForFunction(() => !KIT_TEST.state.pushing);
  };

  // Use actual movement and interactions for the entire solution.
  await walkUntil('ArrowUp', () => KIT_TEST.state.player.y <= 2.8);
  await walkUntil('ArrowRight', () => KIT_TEST.state.player.x >= 9.45);
  await interact();
  assert.equal((await state()).questStage, 'gate');
  await page.waitForFunction(() => document.querySelector('#objective').textContent.includes('锁着'));
  await walkUntil('ArrowLeft', () => KIT_TEST.state.player.x <= 4.5);
  await walkUntil('ArrowDown', () => KIT_TEST.state.player.y >= 4.48);
  await interact();
  await interact();
  assert.equal((await state()).questStage, 'key');
  assert.equal((await state()).plateDown, true);

  await walkUntil('ArrowUp', () => KIT_TEST.state.player.y <= 1.1);
  await walkUntil('ArrowRight', () => KIT_TEST.state.player.x >= 6.4);
  await walkUntil('ArrowUp', () => KIT_TEST.state.layout === 'elbow');
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/quest-key.png'});
  await walkUntil('ArrowDown', () => KIT_TEST.state.player.y >= 1.7);
  await walkUntil('ArrowRight', () => KIT_TEST.state.questStage === 'chest');
  await walkUntil('ArrowLeft', () => KIT_TEST.state.player.x <= 6.57);
  await walkUntil('ArrowUp', () => KIT_TEST.state.layout === 'hall');
  await walkUntil('ArrowDown', () => KIT_TEST.state.player.y >= 2.55);
  await walkUntil('ArrowRight', () => KIT_TEST.state.player.x >= 8.65);
  await interact();
  assert.equal((await state()).questStage, 'complete');
  await interact();
  await page.waitForFunction(() => document.querySelector('#objective').textContent.includes('谜题完成'));
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/quest-complete.png'});

  const cutaway = await page.evaluate(() => {
    const c = document.querySelector('#stage').getContext('2d');
    draw();
    return {
      bottom: [...c.getImageData(300, 724, 1, 1).data],
      side: [...c.getImageData(89, 650, 1, 1).data],
    };
  });
  assert.deepEqual(cutaway.bottom, [37, 52, 61, 255], 'south wall facade should be absent');
  assert.notDeepEqual(cutaway.side, cutaway.bottom, 'side wall should reach the cutaway edge');

  await walkUntil('ArrowDown', () => KIT_TEST.state.player.y >= 5.45);
  await interact();
  assert.equal((await state()).layout, 'arena');
  assert.equal((await state()).door, false);
  await place(6.5, .06);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(210);
  await page.keyboard.up('ArrowUp');
  assert((await state()).player.y >= 0, 'slime must block the north exit');

  const faceSlime = side => page.evaluate(side => {
    const {enemy} = KIT_TEST.state.battle;
    KIT_TEST.setPlayer(enemy.x - 1.08, enemy.y);
    KIT_TEST.move(side * .001, 0);
  }, side);
  await faceSlime(-1);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !KIT_TEST.state.battle.attack);
  assert.equal((await state()).battle.enemyHp, 3, 'a swing away from the slime must miss');
  await page.waitForFunction(() => KIT_TEST.state.battle.heroHp < 3);
  await page.waitForFunction(() => KIT_TEST.state.battle.heroHp === 0, undefined, {timeout: 10000});
  await page.keyboard.press('r');
  assert.equal((await state()).battle.heroHp, 3);
  assert.equal((await state()).questStage, 'complete', 'retry keeps the solved room puzzle');

  const aimCase = async (dir, offset) => {
    await page.evaluate(([dx, dy]) => {
      retryBattle();
      KIT_TEST.setPlayer(6.5, 3.5);
      battle.enemy = {x:6.5 + dx, y:3.5 + dy};
      battle.enemyPhase = 'recover';
      battle.enemyTimer = 5;
    }, offset);
    await page.locator('#direction').selectOption(dir);
  };
  for (const [dir, [dx, dy]] of Object.entries({east:[1,0], south:[0,1], west:[-1,0], north:[0,-1]})) {
    await aimCase(dir, [dx, dy]);
    await page.keyboard.press('Space');
    await page.waitForFunction(d => {
      const {battle} = KIT_TEST.state;
      return battle.enemyHp === 2 && battle.swingDirection === d &&
        JSON.stringify(battle.pose) === JSON.stringify(KIT.combat.hero_actions[d].attack[1]);
    }, dir);
    if (dir === 'south' || dir === 'north') {
      await page.locator('#stage').screenshot({path: `Prototypes/DungeonWalk/Validation/directional-attack-${dir}.png`});
    }

    for (const offset of [[-dx, -dy], [dx * 1.65, dy * 1.65], [dy, -dx]]) {
      await aimCase(dir, offset);
      await page.keyboard.press('Space');
      await page.waitForFunction(() => !KIT_TEST.state.battle.attack);
      assert.equal((await state()).battle.enemyHp, 3, `${dir}: outside sector must miss`);
    }

    await aimCase(dir, [dx * .85, dy * .85]);
    await page.evaluate(() => {
      battle.enemyPhase = 'windup';
      battle.enemyTimer = .02;
    });
    await page.waitForFunction(d => {
      const {battle} = KIT_TEST.state;
      return battle.heroHp === 2 && battle.hurtDirection === d &&
        JSON.stringify(battle.pose) === JSON.stringify(KIT.combat.hero_actions[d].hurt[0]);
    }, dir);
  }
  await page.evaluate(() => retryBattle());

  // Aiming with the movement direction should connect exactly once per swing.
  assert.equal((await state()).decorCount, 4, 'arena north wall should place torches and banners');
  for (const hp of [2, 1]) {
    await faceSlime(1);
    await page.keyboard.press('Space');
    await page.waitForFunction(target => KIT_TEST.state.battle.enemyHp === target, hp);
    if (hp === 2) {
      assert((await state()).vfxCount > 0, 'sword hit should spawn impact spark VFX');
      await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/arena-attack.png'});
    }
    await page.waitForFunction(() => !KIT_TEST.state.battle.attack);
    assert.equal((await state()).battle.enemyHp, hp);
  }
  const dropped = (await state()).battle.potion;
  assert(dropped && (await state()).battle.potionDropped, 'slime should drop a red health potion at 1 HP');
  await place(dropped.x, dropped.y);
  await page.waitForTimeout(60);
  assert((await state()).battle.potion !== null, 'full-HP hero should leave the potion on the floor');
  await page.evaluate(() => {
    battle.heroHp = 2;
    battle.enemyPhase = 'recover';
    battle.enemyTimer = 5;
    KIT_TEST.setPlayer(battle.potion.x - 1.1, battle.potion.y);
  });
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/arena-potion.png'});
  await walkUntil('ArrowRight', () => KIT_TEST.state.battle.potionCollected);
  assert.equal((await state()).battle.heroHp, 3, 'picking up the red potion should heal +1 HP');
  assert.equal((await state()).battle.potion, null, 'collected potion should disappear from the floor');

  await faceSlime(1);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => KIT_TEST.state.battle.enemyHp === 0);
  await page.waitForFunction(() => !KIT_TEST.state.battle.attack);
  assert.equal((await state()).battle.enemyHp, 0);
  assert.equal((await state()).door, true);
  await place(6.5, .1);
  await walkUntil('ArrowUp', () => KIT_TEST.state.battle.escaped);
  await page.waitForFunction(() => document.querySelector('#objective').textContent.includes('地牢通关'));
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/arena-cleared.png'});

  await page.locator('#restart').click();
  await place(2.5, 7.95);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(250);
  await page.keyboard.up('ArrowDown');
  assert((await state()).player.y < 8, 'south collision must remain');

  await page.locator('#restart').click();
  assert.equal((await state()).questStage, 'gate');
  assert.equal((await state()).door, false);
  assert.equal((await state()).gems, 0);
  assert.equal((await state()).brokenCount, 0);

  // Interactive Link's Awakening breakable barrels & gem drops in the Hall
  await place(1.45, 1.85);
  await page.locator('#direction').selectOption('north');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => KIT_TEST.state.brokenCount >= 1 && KIT_TEST.state.lootCount >= 1);
  await page.waitForTimeout(160);
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/hall-smash-loot.png'});
  await walkUntil('ArrowUp', () => KIT_TEST.state.gems >= 1);
  assert((await state()).gems >= 1, 'collecting gem dropped from smashed barrel should increment gem counter');

  // Talk to the Hall Dungeon Elder NPC, test Elder Shop (buy +2 bombs with 5 gems) & Shift dash
  await place(3.65, 2.35);
  await page.locator('#direction').selectOption('north');
  await page.keyboard.press('e');
  await page.waitForFunction(() => KIT_TEST.state.elderOpen);
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/hall-elder-dialog.png'});
  const gemsBeforeShop = (await state()).gems;
  const bombsBeforeShop = (await state()).bombs;
  if (gemsBeforeShop >= 5) {
    await page.keyboard.press('1');
    await page.waitForFunction(([g0, b0]) => KIT_TEST.state.gems === g0 - 5 && KIT_TEST.state.bombs === b0 + 2, [gemsBeforeShop, bombsBeforeShop]);
  }
  await page.keyboard.press('e');
  await page.waitForFunction(() => !KIT_TEST.state.elderOpen);
  const beforeDashX = (await state()).player.x;
  await page.locator('#direction').selectOption('east');
  await page.keyboard.press('Shift');
  await page.waitForFunction(x0 => KIT_TEST.state.player.x > x0 + 0.5, beforeDashX);

  // Hold Space for 360-degree Charge Spin Attack & B to bomb the SW secret stone cluster
  await place(5.2, 4.5);
  await page.keyboard.down('Space');
  await page.waitForFunction(() => KIT_TEST.state.chargeRatio >= 1);
  await page.keyboard.up('Space');
  await page.waitForFunction(() => KIT_TEST.state.spinning);
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/hall-spin-attack.png'});
  await page.waitForFunction(() => !KIT_TEST.state.spinning);

  await place(1.6, 7.0);
  await page.locator('#direction').selectOption('west');
  const bombsBefore = (await state()).bombs;
  const brokenBeforeBomb = (await state()).brokenCount;
  await page.keyboard.press('b');
  assert.equal((await state()).bombs, bombsBefore - 1, 'pressing B should place a bomb');
  assert.equal((await state()).activeBombCount, 1);
  await page.waitForFunction(prev => KIT_TEST.state.activeBombCount === 0 && KIT_TEST.state.brokenCount > prev, brokenBeforeBomb);
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/hall-bomb-blast.png'});

  // Test F ranged bow & arrow sniping the Cave Bat + Crystal Switch toggle + Half-Heart Spike Trap in Puzzle
  await page.locator('#layout').selectOption('puzzle');
  assert.equal((await state()).batCount, 1, 'puzzle room should spawn a cave bat');
  assert.equal((await state()).crystalState, 'blue', 'crystal switch starts blue');
  await page.evaluate(() => {
    const bp = batPosition(KIT.bats.puzzle[0], 0);
    KIT_TEST.setPlayer(Math.max(1.5, bp.x - 1.6), bp.y + 0.1);
  });
  await page.locator('#direction').selectOption('east');
  await page.keyboard.press('f');
  await page.waitForFunction(() => KIT_TEST.state.arrows === 4);
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/puzzle-arrow-bat.png'});
  await page.waitForFunction(() => KIT_TEST.state.batCount === 0 && KIT_TEST.state.lootCount >= 1);

  // Strike the Crystal Switch in Puzzle to toggle Blue -> Red & inspect Floor Spikes + Half-Heart HUD
  await place(5.2, 2.35);
  await page.locator('#direction').selectOption('north');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => KIT_TEST.state.crystalState === 'red');
  await page.evaluate(() => { battle.heroHp = 2.5; });
  await page.waitForTimeout(80);
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/puzzle-crystal-spikes.png'});

  // Verify Descending Stairs in Elbow room
  await page.locator('#layout').selectOption('elbow');
  assert.equal((await state()).stairsCount, 1, 'elbow room should render descending stairs');
  await page.locator('#stage').screenshot({path: 'Prototypes/DungeonWalk/Validation/elbow-stairs.png'});

  await page.locator('#restart').click();
  assert.equal((await state()).bombs, 3, 'restart should restore bombs');
  assert.equal((await state()).arrows, 5, 'restart should restore arrows');
  assert.equal((await state()).gems, 0, 'restart should reset gem counter');
  assert.equal((await state()).brokenCount, 0, 'restart should restore breakable barrels and bushes');
  await page.locator('#door').click();
  await place(6.5, .1);
  await walkUntil('ArrowUp', () => KIT_TEST.state.layout === 'elbow');
  await place(9, 1.8);
  await walkUntil('ArrowRight', () => KIT_TEST.state.player.x >= 9.5);
  assert.equal((await state()).questStage, 'gate', 'the preview door toggle cannot grant the quest key');
  await page.locator('#direction').selectOption('north');
  await page.locator('#action').selectOption('attack');
  await page.locator('#step').click();
  assert.equal((await state()).action, 'attack');
  await page.locator('#action').selectOption('hurt');
  await page.locator('#step').click();
  assert.equal((await state()).action, 'hurt');
  console.log('Treasure quest, directional poses and hit sectors, retry, exit, and cutaway walls passed.');
} finally {
  await browser.close();
}
