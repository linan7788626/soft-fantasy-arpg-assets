/**
 * Soft Fantasy ARPG — Copy-Paste Phaser 4.3.0 Starter Scene (for pyquest & external consumers).
 * Demonstrates:
 *  1. Loading the standalone WebP MultiAtlas + seamless tiles via preloadDioramaPack()
 *  2. One-call Tiled room building + 3/4 rounded diorama walls + Arcade Physics colliders
 *  3. Switch Link's Awakening miniature Tilt-Shift + batched PointLight glow rig
 *  4. Calibrated Arcade Hero movement, Y-sorting, and painted NineSlice HUD
 *
 * Copy dist/phaser/ into your public/assets/diorama/ folder (or run `npm run sync:pyquest`),
 * then import this module or adapt it into your Phaser 4 Scene.
 */

import {
  DIORAMA_ATLAS_KEY,
  createActorSprite,
  loadDioramaTilesFromPack,
  preloadDioramaPack,
  registerDioramaAnims,
} from './diorama-phaser.js';
import {buildDioramaTiledRoom} from './tiled-loader.js';
import {applyDioramaCameraFX, createDioramaPointLightRig} from './fx-kit.js';
import {createDioramaHud} from './hud-kit.js';

export function createStarterGameConfig(PhaserRef, {assetBaseUrl = '/assets/diorama', mapName = 'sample-dungeon'} = {}) {
  class DioramaStarterScene extends PhaserRef.Scene {
    constructor() {
      super('DioramaStarterScene');
    }

    preload() {
      preloadDioramaPack(this, {baseUrl: assetBaseUrl});
      this.load.image('diorama-terrain', `${assetBaseUrl}/tiled/diorama-terrain.png`);
      this.load.tilemapTiledJSON(mapName, `${assetBaseUrl}/tiled/${mapName}.tmj`);
    }

    create() {
      this.pack = this.cache.json.get('diorama-pack');
      loadDioramaTilesFromPack(this, this.pack, {
        baseUrl: assetBaseUrl,
        start: true,
        onComplete: () => this.buildPlayableRoom(),
      });
    }

    buildPlayableRoom() {
      registerDioramaAnims(this, this.pack, {atlasKey: DIORAMA_ATLAS_KEY});

      this.lightRig = createDioramaPointLightRig(this, {depth: 6.5});
      this.cameraFx = applyDioramaCameraFX(this.cameras.main, {enabled: true});

      this.room = buildDioramaTiledRoom(this, this.pack, {
        mapKey: mapName,
        atlasKey: DIORAMA_ATLAS_KEY,
        pointLightRig: this.lightRig,
        createColliders: true,
      });

      const spawn = this.room.playerSpawn || {x: 384, y: 384, facing: 'south'};
      this.hero = createActorSprite(this, this.pack, spawn.x, spawn.y, `hero_idle_${spawn.facing}_0`);
      this.physics.add.existing(this.hero);
      this.hero.body.setSize(34, 24).setOffset(this.hero.width * 0.5 - 17, this.hero.height - 26);

      if (this.room.wallColliders) this.physics.add.collider(this.hero, this.room.wallColliders);
      if (this.room.propColliders) this.physics.add.collider(this.hero, this.room.propColliders);
      if (this.room.triggerZones) {
        this.physics.add.overlap(this.hero, this.room.triggerZones, (_hero, zone) => {
          const trigger = zone.getData('trigger');
          if (trigger?.targetRoom) this.hud?.showToast(`Trigger: ${trigger.name} -> ${trigger.targetRoom}`);
        });
      }

      this.cameras.main.setBounds(0, 0, this.room.bounds.width, this.room.bounds.height);
      this.cameras.main.startFollow(this.hero, true, 0.14, 0.14);
      this.cursors = this.input.keyboard.createCursorKeys();
      this.facing = spawn.facing || 'south';

      this.hud = createDioramaHud(this, {
        atlasKey: DIORAMA_ATLAS_KEY,
        stageWidth: this.scale.width,
        stageHeight: this.scale.height,
      });
    }

    update(time) {
      if (!this.hero?.body) return;
      const speed = 210;
      const vx = (this.cursors.right.isDown ? 1 : 0) - (this.cursors.left.isDown ? 1 : 0);
      const vy = (this.cursors.down.isDown ? 1 : 0) - (this.cursors.up.isDown ? 1 : 0);
      const len = Math.hypot(vx, vy);
      this.hero.body.setVelocity(len ? (vx / len) * speed : 0, len ? (vy / len) * speed : 0);

      if (len > 0) {
        this.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'east' : 'west') : vy > 0 ? 'south' : 'north';
        this.hero.play(`hero-walk-${this.facing}`, true);
      } else {
        this.hero.play(`hero-idle-${this.facing}`, true);
      }
      this.hero.setOriginFromFrame();
      this.hero.setDepth(10 + this.hero.y * 0.01);
      this.lightRig?.update(time / 1000);
    }
  }

  return {
    type: PhaserRef.AUTO,
    width: 960,
    height: 720,
    physics: {default: 'arcade', arcade: {debug: false}},
    scene: [DioramaStarterScene],
  };
}
