// Soft Fantasy ARPG — Phaser 3 Vertical Slice (v0.15)
// Loads the packed single-page 2048x2048 MultiAtlas (4.35 MB vs 60.94 MB raw kit).
// Run via any static HTTP server, e.g.: `npx serve Prototypes/PhaserDungeon` or `python3 -m http.server`.

const CELL = 64;
const OX = 96;
const OY = 152;
const ROOM_W = 12 * CELL;
const ROOM_H = 8 * CELL;
const STAGE_W = OX * 2 + ROOM_W; // 960
const STAGE_H = OY + ROOM_H + 56; // 720

function hexToInt(hex) {
  return parseInt(String(hex || '#ffffff').replace('#', ''), 16);
}

// Lightweight Web Audio retro ARPG SFX (no external audio files required)
const SFX = (() => {
  let ctx = null;
  function tone(freq, dur, type = 'triangle', vol = 0.08, slide = 1) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), ctx.currentTime + dur);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch {}
  }
  return {
    sword: () => tone(380, 0.09, 'sawtooth', 0.06, 0.45),
    spin: () => { tone(520, 0.16, 'sawtooth', 0.07, 1.4); tone(760, 0.18, 'triangle', 0.05, 0.7); },
    arrow: () => tone(740, 0.08, 'triangle', 0.05, 0.4),
    bomb: () => tone(110, 0.28, 'sawtooth', 0.11, 0.35),
    crystal: () => { tone(660, 0.12, 'sine', 0.09, 1.5); setTimeout(() => tone(990, 0.14, 'sine', 0.07, 1.2), 70); },
    hurt: () => tone(190, 0.18, 'square', 0.08, 0.55),
    loot: () => { tone(780, 0.08, 'sine', 0.06, 1.25); setTimeout(() => tone(1040, 0.1, 'sine', 0.06, 1.1), 65); },
    stairs: () => { tone(440, 0.09, 'triangle', 0.06, 0.8); setTimeout(() => tone(330, 0.14, 'triangle', 0.06, 0.75), 90); },
  };
})();

class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const barBg = this.add.rectangle(STAGE_W / 2, STAGE_H / 2, 320, 18, 0x162128).setStrokeStyle(2, 0x5c7c8d);
    const bar = this.add.rectangle(STAGE_W / 2 - 156, STAGE_H / 2, 4, 12, 0xf6d365).setOrigin(0, 0.5);
    const label = this.add.text(STAGE_W / 2, STAGE_H / 2 - 28, 'Loading Phaser 3 MultiAtlas...', {
      fontSize: '15px',
      color: '#eef4f7',
    }).setOrigin(0.5);

    this.load.on('progress', p => {
      bar.width = Math.max(4, Math.round(312 * p));
    });
    this.load.on('complete', () => {
      barBg.destroy();
      bar.destroy();
      label.destroy();
    });

    this.load.json('dungeon-config', 'assets/dungeon-config.json');
    this.load.multiatlas('dungeon', 'assets/dungeon-atlas.json', 'assets');
    this.load.image('tile-floor', 'assets/floor.jpg');
    this.load.image('tile-grass', 'assets/grass.jpg');
    this.load.image('tile-wall-cap', 'assets/wall_cap.jpg');
    this.load.image('tile-wall-face', 'assets/wall_face.jpg');
  }

  create() {
    const cfg = this.cache.json.get('dungeon-config');
    for (const anim of cfg.anims) {
      if (this.anims.exists(anim.key)) continue;
      this.anims.create({
        key: anim.key,
        frames: anim.frames.map(frame => ({key: 'dungeon', frame})),
        frameRate: anim.frameRate,
        repeat: anim.repeat,
      });
    }
    this.scene.start('DungeonScene', {room: 'hall'});
    this.scene.launch('HudScene');
  }
}

class DungeonScene extends Phaser.Scene {
  constructor() {
    super('DungeonScene');
  }

  init(data) {
    this.roomId = (data && data.room) || 'hall';
    this.heroHp = data && typeof data.heroHp === 'number' ? data.heroHp : 3;
    this.maxHp = 3;
    this.gems = (data && data.gems) || 0;
    this.bombs = data && typeof data.bombs === 'number' ? data.bombs : 3;
    this.arrows = data && typeof data.arrows === 'number' ? data.arrows : 5;
    this.crystalState = (data && data.crystalState) || 'blue';
  }

  create() {
    this.cfg = this.cache.json.get('dungeon-config');
    this.facing = 'south';
    this.attackTimer = 0;
    this.spinTimer = 0;
    this.chargeTime = 0;
    this.invulnTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.arrowCooldown = 0;
    this.elderOpen = false;
    this.elapsed = 0;

    this.cameras.main.setBackgroundColor('#25343d');
    this.drawDioramaShell();
    this.buildEntities();
    this.setupInputs();
    this.syncHud();

    window.__PHASER_DUNGEON__ = this;
  }

  cellToWorld(cx, cy) {
    return {x: OX + cx * CELL, y: OY + cy * CELL};
  }

  drawDioramaShell() {
    if (this.roomId === 'overworld') {
      this.cameras.main.setBackgroundColor('#2e5932');
      this.floorTile = this.add.tileSprite(0, 0, STAGE_W, STAGE_H, 'tile-grass')
        .setOrigin(0, 0)
        .setTileScale(0.35, 0.35)
        .setDepth(0);
      // Warm flagstone courtyard path linking Cottage -> Dungeon Entrance Stairs
      this.add.tileSprite(OX + 2.2 * CELL, OY + 2.2 * CELL, 4.4 * CELL, 1.4 * CELL, 'tile-floor')
        .setOrigin(0, 0)
        .setTileScale(0.22, 0.22)
        .setAlpha(0.88)
        .setDepth(1);
      this.torchGlows = [];
      return;
    }
    const pal = this.cfg.palette[this.roomId] || this.cfg.palette.hall;
    const isElbow = this.roomId === 'elbow';

    // Seamless diorama floor TileSprite tinted by room biome palette
    this.floorTile = this.add.tileSprite(OX, OY, ROOM_W, ROOM_H, 'tile-floor')
      .setOrigin(0, 0)
      .setTileScale(0.25, 0.25)
      .setTint(hexToInt(pal.floor))
      .setDepth(0);

    // Sculpted north wall face + top ceramic cap
    this.add.tileSprite(OX, OY - 98, ROOM_W, 98, 'tile-wall-face')
      .setOrigin(0, 0)
      .setTileScale(0.35, 0.35)
      .setTint(hexToInt(pal.wall_face))
      .setDepth(1);
    this.add.tileSprite(OX - 40, OY - 138, ROOM_W + 80, 42, 'tile-wall-cap')
      .setOrigin(0, 0)
      .setTileScale(0.25, 0.25)
      .setTint(hexToInt(pal.wall_cap))
      .setDepth(2);

    // Left & right ceramic wall caps + south cutaway edge
    this.add.tileSprite(OX - 40, OY - 96, 40, ROOM_H + 108, 'tile-wall-cap')
      .setOrigin(0, 0)
      .setTileScale(0.25, 0.25)
      .setTint(hexToInt(pal.wall_cap))
      .setDepth(2);
    this.add.tileSprite(OX + ROOM_W, OY - 96, 40, ROOM_H + 108, 'tile-wall-cap')
      .setOrigin(0, 0)
      .setTileScale(0.25, 0.25)
      .setTint(hexToInt(pal.wall_cap))
      .setDepth(2);

    // Wall-base AO shadow & sculpted cutaway border
    const g = this.add.graphics().setDepth(3);
    g.fillStyle(0x1b242c, 0.28);
    g.fillRect(OX, OY, ROOM_W, 18);
    g.fillRect(OX, OY, 12, ROOM_H);
    g.fillRect(OX + ROOM_W - 12, OY, 12, ROOM_H);
    g.lineStyle(3, 0x3b2f26, 0.85);
    g.strokeRect(OX, OY, ROOM_W, ROOM_H);

    // Elbow room SE cutout wall block (x >= 6, y >= 4)
    if (isElbow) {
      this.add.tileSprite(OX + 6 * CELL, OY + 4 * CELL, 6 * CELL + 40, 4 * CELL + 12, 'tile-wall-cap')
        .setOrigin(0, 0)
        .setTileScale(0.25, 0.25)
        .setTint(hexToInt(pal.wall_cap))
        .setDepth(25);
    }

    // North wall banners & flickering torches
    this.torchGlows = [];
    for (const d of (this.cfg.decor[this.roomId] || [])) {
      const wx = OX + d.cell_x * CELL;
      const wy = OY + d.wall_y + 12;
      const sp = this.add.sprite(wx, wy, 'dungeon', d.id).setDepth(4);
      sp.setScale(d.width / sp.width);
      if (d.glow) {
        const glow = this.add.circle(wx, wy - 6, 36, 0xffb347, 0.24)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(5);
        this.torchGlows.push(glow);
      }
    }

    // Floor props: stone grates & royal runner rugs
    for (const fp of (this.cfg.floor_props[this.roomId] || [])) {
      const pos = this.cellToWorld(fp.x, fp.y);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', fp.id).setDepth(4);
      sp.setScale(fp.width / sp.width);
    }
  }

  buildEntities() {
    this.breakables = [];
    this.loots = [];
    this.arrowsActive = [];
    this.bombsActive = [];
    this.bats = [];
    this.crystalSwitches = [];
    this.barriers = [];
    this.spikes = [];
    this.stairs = [];

    // Corner dressing props (breakable barrels/bushes, bombable rocks, lanterns, banners)
    for (const rp of (this.cfg.room_props[this.roomId] || [])) {
      const pos = this.cellToWorld(rp.x, rp.y);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', rp.id).setOriginFromFrame();
      sp.setScale(rp.width / sp.width);
      if (rp.flip) sp.setFlipX(true);
      sp.setDepth(10 + pos.y * 0.01);
      if (rp.breakable || rp.bombable) {
        this.breakables.push({cfg: rp, sprite: sp, broken: false, x: pos.x, y: pos.y});
      }
    }

    // Room-specific interactive landmarks
    if (this.roomId === 'hall') {
      const ep = this.cellToWorld(...this.cfg.npc.elder_pos);
      this.elder = this.add.sprite(ep.x, ep.y, 'dungeon', 'npc_elder').setOriginFromFrame();
      this.elder.setScale(58 / this.elder.width).setDepth(10 + ep.y * 0.01);

      const pp = this.cellToWorld(...this.cfg.combat.hall_portal);
      this.portal = this.add.sprite(pp.x, pp.y, 'dungeon', 'arena_portal');
      this.portal.setScale(68 / this.portal.width).setDepth(6);
      this.tweens.add({targets: this.portal, scaleX: this.portal.scaleX * 1.06, scaleY: this.portal.scaleY * 1.06, duration: 900, yoyo: true, repeat: -1});
    }

    if (this.roomId === 'puzzle') {
      const platePos = this.cellToWorld(7.5, 3.5);
      this.plate = this.add.sprite(platePos.x, platePos.y, 'dungeon', 'plate');
      this.plate.setScale(60 / this.plate.width).setDepth(5);

      const cratePos = this.cellToWorld(4.5, 3.5);
      this.crate = this.add.sprite(cratePos.x, cratePos.y, 'dungeon', 'crate');
      this.crate.setScale(56 / this.crate.width).setDepth(10 + cratePos.y * 0.01);

      const chestPos = this.cellToWorld(...this.cfg.quest.chest_pos);
      this.chest = this.add.sprite(chestPos.x, chestPos.y, 'dungeon', 'chest_closed').setOriginFromFrame();
      this.chest.setScale(58 / this.chest.width).setDepth(10 + chestPos.y * 0.01);
    }

    // P0 Crystal Switches & color-toggled Barrier Blocks
    const swList = (this.cfg.mechanisms_v2 && this.cfg.mechanisms_v2.crystal_switches && this.cfg.mechanisms_v2.crystal_switches[this.roomId]) || [];
    for (const sw of swList) {
      const pos = this.cellToWorld(sw.x, sw.y);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'crystal_switch').setOriginFromFrame();
      sp.setScale(sw.width / sp.width).setDepth(10 + pos.y * 0.01);
      if (this.crystalState === 'red') sp.setTint(0xff6b7a);
      this.crystalSwitches.push({cfg: sw, sprite: sp, x: pos.x, y: pos.y, cooldown: 0});

      for (const b of (sw.barriers || [])) {
        const bp = this.cellToWorld(b.x, b.y);
        const rect = this.add.rectangle(bp.x, bp.y, 48, 48, b.color === 'blue' ? 0x4ba8ff : 0xff6b7a, 0.85)
          .setStrokeStyle(3, 0x222933)
          .setDepth(9);
        this.barriers.push({color: b.color, x: bp.x, y: bp.y, node: rect});
      }
    }
    this.refreshBarriers();

    // P0 Retractable Floor Spike Traps (0.5 heart damage → showcases HUD_Heart_Half!)
    const spikeList = (this.cfg.mechanisms_v2 && this.cfg.mechanisms_v2.spike_traps && this.cfg.mechanisms_v2.spike_traps[this.roomId]) || [];
    for (const st of spikeList) {
      const pos = this.cellToWorld(st.x, st.y);
      const plate = this.add.sprite(pos.x, pos.y, 'dungeon', 'plate').setDepth(4);
      plate.setScale(st.width / plate.width).setTint(0x9b9286);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'floor_spikes').setDepth(5);
      sp.setScale(st.width / sp.width);
      this.spikes.push({cfg: st, base: plate, sprite: sp, x: pos.x, y: pos.y, active: true});
    }

    // P0 Descending Dungeon Stairs
    const stairList = (this.cfg.mechanisms_v2 && this.cfg.mechanisms_v2.stairs && this.cfg.mechanisms_v2.stairs[this.roomId]) || [];
    for (const st of stairList) {
      const pos = this.cellToWorld(st.x, st.y);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'stairs_down').setDepth(5);
      sp.setScale(st.width / sp.width);
      this.stairs.push({cfg: st, sprite: sp, x: pos.x, y: pos.y});
    }

    // Cave Bats
    for (const b of (this.cfg.bats[this.roomId] || [])) {
      const pos = this.cellToWorld(b.x, b.y);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'enemy_bat').setDepth(18);
      sp.setScale(44 / sp.width);
      this.bats.push({cfg: b, sprite: sp, alive: true, x: pos.x, y: pos.y});
    }

    // Overworld Village: Cottage, Fairytale Trees, Dungeon Entrance Stairs & Ancient Stone Golem Boss
    this.golem = null;
    if (this.roomId === 'overworld' && this.cfg.overworld) {
      const ow = this.cfg.overworld;
      for (const c of (ow.cottages || [])) {
        const pos = this.cellToWorld(c.x, c.y);
        this.add.ellipse(pos.x, pos.y - 6, c.width * 0.45, 22, 0x000000, 0.28).setDepth(5);
        const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'prop_cottage').setOriginFromFrame();
        sp.setScale(c.width / sp.width).setDepth(10 + pos.y * 0.01);
      }
      for (const tr of (ow.trees || [])) {
        const pos = this.cellToWorld(tr.x, tr.y);
        this.add.ellipse(pos.x, pos.y - 4, tr.width * 0.36, 14, 0x000000, 0.26).setDepth(5);
        const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'prop_tree').setOriginFromFrame();
        sp.setScale(tr.width / sp.width).setDepth(10 + pos.y * 0.01);
      }
      if (ow.dungeon_stairs) {
        const st = ow.dungeon_stairs;
        const pos = this.cellToWorld(st.x, st.y);
        const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'stairs_down').setDepth(5);
        sp.setScale(st.width / sp.width);
        this.stairs.push({cfg: st, sprite: sp, x: pos.x, y: pos.y});
      }
      if (ow.golem) {
        const gcfg = ow.golem;
        const pos = this.cellToWorld(gcfg.x, gcfg.y);
        const shadow = this.add.ellipse(pos.x, pos.y - 6, 60, 20, 0x000000, 0.36).setDepth(8);
        const sp = this.add.sprite(pos.x, pos.y, 'dungeon', 'boss_golem').setOriginFromFrame();
        sp.setScale(gcfg.width / sp.width).setDepth(10 + pos.y * 0.01);
        this.tweens.add({targets: sp, scaleY: sp.scaleY * 0.95, duration: 520, yoyo: true, repeat: -1});
        this.golem = {sprite: sp, shadow, cfg: gcfg, hp: gcfg.hp, maxHp: gcfg.hp, alive: true};
      }
    }

    // Arena Slime Boss
    this.slime = null;
    if (this.roomId === 'arena') {
      const spPos = this.cellToWorld(...this.cfg.combat.enemy_spawn);
      const sp = this.add.sprite(spPos.x, spPos.y, 'dungeon', 'slime_1').setOriginFromFrame();
      sp.setScale(68 / sp.width).setDepth(10 + spPos.y * 0.01);
      sp.play('slime-idle');
      this.slime = {sprite: sp, hp: this.cfg.combat.enemy_hp, maxHp: this.cfg.combat.enemy_hp, alive: true};
    }

    // Hero sprite using calibrated boot-anchor origin from atlas!
    const startCell = this.roomId === 'puzzle' ? [2.5, 5.5] : [2.5, 4.5];
    const hPos = this.cellToWorld(...startCell);
    this.heroShadow = this.add.ellipse(hPos.x, hPos.y - 2, 34, 12, 0x000000, 0.34).setDepth(9);
    this.hero = this.physics.add.sprite(hPos.x, hPos.y, 'dungeon', 'hero_idle_south_0');
    this.hero.setOriginFromFrame();
    this.hero.setScale(0.55);
    this.hero.setDepth(10 + hPos.y * 0.01);
    this.hero.play('hero-idle-south');
  }

  refreshBarriers() {
    for (const b of this.barriers) {
      const raised = b.color === this.crystalState;
      b.raised = raised;
      b.node.setAlpha(raised ? 0.92 : 0.22);
      b.node.setScale(raised ? 1.0 : 0.86);
    }
  }

  setupInputs() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE,E,F,B,SHIFT,ONE,TWO');

    this.keys.SPACE.on('down', () => {
      this.chargeTime = 0;
      this.triggerSword();
    });
    this.keys.SPACE.on('up', () => {
      if (this.chargeTime >= this.cfg.abilities.spin_charge) {
        this.triggerSpinAttack();
      }
      this.chargeTime = 0;
    });
    this.keys.F.on('down', () => this.fireArrow());
    this.keys.B.on('down', () => this.placeBomb());
    this.keys.SHIFT.on('down', () => this.triggerDash());
    this.keys.E.on('down', () => this.triggerInteract());
    this.keys.ONE.on('down', () => this.buyFromElder('bombs'));
    this.keys.TWO.on('down', () => this.buyFromElder('arrows'));
  }

  dirVec(dir = this.facing) {
    if (dir === 'north') return {x: 0, y: -1};
    if (dir === 'south') return {x: 0, y: 1};
    if (dir === 'west') return {x: -1, y: 0};
    return {x: 1, y: 0};
  }

  triggerSword() {
    if (this.attackTimer > 0) return;
    this.attackTimer = 0.28;
    SFX.sword();
    this.hero.play(`hero-attack-${this.facing}`, true);
    const v = this.dirVec();
    const sx = this.hero.x + v.x * 46;
    const sy = this.hero.y - 16 + v.y * 46;
    const slash = this.add.sprite(sx, sy, 'dungeon', 'vfx_slash').setDepth(22);
    slash.setScale(0.45).setRotation(Math.atan2(v.y, v.x));
    this.tweens.add({targets: slash, alpha: 0, scale: 0.6, duration: 180, onComplete: () => slash.destroy()});
    this.hitArea(sx, sy, 66, 1);
  }

  triggerSpinAttack() {
    this.spinTimer = this.cfg.abilities.spin_duration;
    SFX.spin();
    const ring = this.add.sprite(this.hero.x, this.hero.y - 12, 'dungeon', 'vfx_spin_ring').setDepth(22);
    ring.setScale(0.85);
    this.tweens.add({targets: ring, angle: 360, alpha: 0, scale: 1.15, duration: 360, onComplete: () => ring.destroy()});
    this.hitArea(this.hero.x, this.hero.y - 10, this.cfg.abilities.spin_range * CELL, this.cfg.abilities.spin_damage);
  }

  fireArrow() {
    if (this.arrows <= 0 || this.arrowCooldown > 0) return;
    this.arrows -= 1;
    this.arrowCooldown = this.cfg.abilities.arrow_cooldown;
    SFX.arrow();
    const v = this.dirVec();
    const sp = this.add.sprite(this.hero.x + v.x * 26, this.hero.y - 18 + v.y * 26, 'dungeon', 'item_arrow').setDepth(20);
    sp.setScale(0.36).setRotation(Math.atan2(v.y, v.x) + Math.PI / 4);
    this.arrowsActive.push({sprite: sp, vx: v.x * this.cfg.abilities.arrow_speed * CELL, vy: v.y * this.cfg.abilities.arrow_speed * CELL});
    this.syncHud();
  }

  placeBomb() {
    if (this.bombs <= 0) return;
    this.bombs -= 1;
    const v = this.dirVec();
    const bx = this.hero.x + v.x * 34;
    const by = this.hero.y - 6 + v.y * 34;
    const sp = this.add.sprite(bx, by, 'dungeon', 'item_bomb').setDepth(15);
    sp.setScale(0.36);
    this.tweens.add({targets: sp, scale: 0.44, duration: 150, yoyo: true, repeat: -1});
    this.bombsActive.push({sprite: sp, x: bx, y: by, fuse: this.cfg.abilities.bomb_fuse});
    this.syncHud();
  }

  triggerDash() {
    if (this.dashCooldown > 0) return;
    this.dashTimer = this.cfg.dash.duration;
    this.dashCooldown = this.cfg.dash.cooldown;
    this.invulnTimer = Math.max(this.invulnTimer, this.cfg.dash.duration + 0.08);
    const dust = this.add.sprite(this.hero.x, this.hero.y, 'dungeon', 'vfx_dust').setDepth(9).setScale(0.4);
    this.tweens.add({targets: dust, alpha: 0, scale: 0.6, duration: 240, onComplete: () => dust.destroy()});
  }

  triggerInteract() {
    if (this.elder && Phaser.Math.Distance.Between(this.hero.x, this.hero.y, this.elder.x, this.elder.y) < 92) {
      this.elderOpen = !this.elderOpen;
      this.events.emit('toast', this.elderOpen ? '长老商店：[1] 5宝石→+2炸弹  [2] 5宝石→+5箭矢' : '');
      return;
    }
    if (this.portal && Phaser.Math.Distance.Between(this.hero.x, this.hero.y, this.portal.x, this.portal.y) < 76) {
      this.switchRoom('arena');
      return;
    }
    for (const st of this.stairs) {
      if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, st.x, st.y) < 74) {
        SFX.stairs();
        this.switchRoom(st.cfg.target || 'arena');
        return;
      }
    }
  }

  buyFromElder(kind) {
    if (!this.elderOpen) return;
    const cost = this.cfg.npc.shop_cost || 5;
    if (this.gems < cost) {
      this.events.emit('toast', '宝石不足（打破木桶可掉落宝石）');
      return;
    }
    this.gems -= cost;
    if (kind === 'bombs') this.bombs += this.cfg.npc.shop_bombs || 2;
    else this.arrows += this.cfg.npc.shop_arrows || 5;
    SFX.loot();
    this.syncHud();
  }

  hitArea(x, y, radius, dmg, isBomb = false) {
    // Toggle Crystal Switches
    for (const sw of this.crystalSwitches) {
      if (sw.cooldown <= 0 && Phaser.Math.Distance.Between(x, y, sw.x, sw.y) <= radius) {
        sw.cooldown = 0.45;
        this.crystalState = this.crystalState === 'blue' ? 'red' : 'blue';
        SFX.crystal();
        if (this.crystalState === 'red') sw.sprite.setTint(0xff6b7a);
        else sw.sprite.clearTint();
        this.refreshBarriers();
        this.spawnSparks(sw.x, sw.y - 16);
        this.events.emit('toast', `水晶切换 → ${this.crystalState === 'blue' ? '蓝方格升起' : '红方格升起'}`);
      }
    }

    // Breakable barrels/bushes & bombable rocks
    for (const b of this.breakables) {
      if (b.broken) continue;
      if (b.cfg.bombable && !isBomb) continue;
      if (Phaser.Math.Distance.Between(x, y, b.x, b.y) <= radius) {
        b.broken = true;
        b.sprite.destroy();
        this.spawnSparks(b.x, b.y - 12);
        if (b.cfg.loot) this.spawnLoot(b.x, b.y, b.cfg.loot);
      }
    }

    // Cave Bats
    for (const bat of this.bats) {
      if (!bat.alive) continue;
      if (Phaser.Math.Distance.Between(x, y, bat.x, bat.y) <= radius) {
        bat.alive = false;
        bat.sprite.destroy();
        this.spawnSparks(bat.x, bat.y);
        if (bat.cfg.loot) this.spawnLoot(bat.x, bat.y, bat.cfg.loot);
      }
    }

    // Slime Boss
    if (this.slime && this.slime.alive && Phaser.Math.Distance.Between(x, y, this.slime.sprite.x, this.slime.sprite.y) <= radius + 14) {
      this.slime.hp = Math.max(0, this.slime.hp - dmg);
      this.spawnSparks(this.slime.sprite.x, this.slime.sprite.y - 18);
      this.cameras.main.shake(110, 0.006);
      if (this.slime.hp <= 0) {
        this.slime.alive = false;
        this.slime.sprite.destroy();
        this.spawnLoot(this.slime.sprite.x, this.slime.sprite.y, 'loot_coin');
        this.events.emit('toast', '史莱姆击败！地牢试玩通关！');
      } else {
        this.slime.sprite.setTint(0xff9aa2);
        this.time.delayedCall(120, () => this.slime && this.slime.alive && this.slime.sprite.clearTint());
      }
    }

    // Ancient Stone Golem Boss (Overworld)
    if (this.golem && this.golem.alive && Phaser.Math.Distance.Between(x, y, this.golem.sprite.x, this.golem.sprite.y - 36) <= radius + 34) {
      this.golem.hp = Math.max(0, this.golem.hp - dmg);
      this.spawnSparks(this.golem.sprite.x, this.golem.sprite.y - 44);
      this.cameras.main.shake(150, 0.009);
      if (this.golem.hp <= 0) {
        this.golem.alive = false;
        const gx = this.golem.sprite.x, gy = this.golem.sprite.y - 20;
        this.golem.sprite.destroy();
        this.golem.shadow.destroy();
        SFX.bomb();
        this.spawnLoot('loot_coin', gx - 24, gy);
        this.spawnLoot('loot_coin', gx + 24, gy);
        this.events.emit('toast', '远古石像守卫击败！掉落双倍金币！');
      } else {
        this.golem.sprite.setTint(0xff9aa2);
        this.time.delayedCall(140, () => this.golem && this.golem.alive && this.golem.sprite.clearTint());
      }
    }
  }

  spawnSparks(x, y) {
    const sp = this.add.sprite(x, y, 'dungeon', 'vfx_sparks').setDepth(24).setScale(0.38);
    this.tweens.add({targets: sp, alpha: 0, scale: 0.62, duration: 220, onComplete: () => sp.destroy()});
  }

  spawnLoot(x, y, id) {
    const sp = this.add.sprite(x, y, 'dungeon', id).setDepth(12).setScale(0.32);
    this.tweens.add({targets: sp, y: y - 10, duration: 480, yoyo: true, repeat: -1});
    this.loots.push({id, sprite: sp, x, y, collected: false});
  }

  damageHero(amount) {
    if (this.invulnTimer > 0) return;
    this.heroHp = Math.max(0, Number((this.heroHp - amount).toFixed(1)));
    this.invulnTimer = 0.9;
    SFX.hurt();
    this.cameras.main.shake(120, 0.008);
    this.hero.play(`hero-hurt-${this.facing}`, true);
    if (this.heroHp <= 0) {
      this.heroHp = this.maxHp;
      this.events.emit('toast', '生命归零，已自动在房间起点满血复活！');
      const pos = this.cellToWorld(2.5, 4.5);
      this.hero.setPosition(pos.x, pos.y);
    }
    this.syncHud();
  }

  switchRoom(roomId) {
    this.scene.restart({
      room: roomId,
      heroHp: this.heroHp,
      gems: this.gems,
      bombs: this.bombs,
      arrows: this.arrows,
      crystalState: this.crystalState,
    });
    document.querySelectorAll('#room-buttons button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.room === roomId);
    });
  }

  syncHud() {
    this.game.events.emit('hud-update', {
      room: this.roomId,
      hp: this.heroHp,
      maxHp: this.maxHp,
      gems: this.gems,
      bombs: this.bombs,
      arrows: this.arrows,
      crystalState: this.crystalState,
    });
  }

  update(_time, deltaMs) {
    const dt = Math.min(0.05, deltaMs / 1000);
    this.elapsed += dt;

    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.spinTimer > 0) this.spinTimer = Math.max(0, this.spinTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.arrowCooldown > 0) this.arrowCooldown = Math.max(0, this.arrowCooldown - dt);
    if (this.keys.SPACE.isDown) this.chargeTime += dt;
    for (const sw of this.crystalSwitches) sw.cooldown = Math.max(0, sw.cooldown - dt);

    // Torch glow flicker
    for (let i = 0; i < this.torchGlows.length; i++) {
      this.torchGlows[i].setAlpha(0.2 + Math.sin(this.elapsed * 7 + i * 1.7) * 0.06);
    }

    // Hero movement & 4-dir animation
    let mx = 0, my = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) mx -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) mx += 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) my -= 1;
    if (this.cursors.down.isDown || this.keys.S.isDown) my += 1;

    if (mx !== 0 || my !== 0) {
      if (Math.abs(mx) >= Math.abs(my)) this.facing = mx > 0 ? 'east' : 'west';
      else this.facing = my > 0 ? 'south' : 'north';
    }
    const baseSpeed = 205;
    const speed = this.dashTimer > 0 ? baseSpeed * this.cfg.dash.speed_mult : baseSpeed;
    const len = Math.hypot(mx, my) || 1;
    const vx = (mx / len) * speed;
    const vy = (my / len) * speed;

    const nx = Phaser.Math.Clamp(this.hero.x + vx * dt, OX + 24, OX + ROOM_W - 24);
    const ny = Phaser.Math.Clamp(this.hero.y + vy * dt, OY + 26, OY + ROOM_H - 12);
    // Respect elbow room SE cutout & raised crystal barriers
    let blocked = this.roomId === 'elbow' && nx > OX + 6 * CELL - 18 && ny > OY + 4 * CELL - 8;
    for (const b of this.barriers) {
      if (b.raised && Math.abs(nx - b.x) < 34 && Math.abs(ny - b.y) < 34) blocked = true;
    }
    if (!blocked) this.hero.setPosition(nx, ny);
    this.hero.setDepth(10 + this.hero.y * 0.01);
    this.heroShadow.setPosition(this.hero.x, this.hero.y - 2);
    this.hero.setAlpha(this.invulnTimer > 0 && Math.floor(this.elapsed * 18) % 2 === 0 ? 0.55 : 1);

    if (this.attackTimer <= 0 && this.spinTimer <= 0) {
      const targetAnim = (mx !== 0 || my !== 0) ? `hero-walk-${this.facing}` : `hero-idle-${this.facing}`;
      if (this.hero.anims.currentAnim?.key !== targetAnim) this.hero.play(targetAnim, true);
    }

    // Update Floor Spikes cycle (safe / warning / extended 0.5-heart hazard)
    for (const st of this.spikes) {
      const phase = this.elapsed % st.cfg.period;
      st.active = phase < st.cfg.active_window;
      st.sprite.setVisible(st.active);
      if (st.active && Phaser.Math.Distance.Between(this.hero.x, this.hero.y - 8, st.x, st.y) < 30) {
        this.damageHero(st.cfg.damage || 0.5);
      }
    }

    // Update Cave Bats
    for (const bat of this.bats) {
      if (!bat.alive) continue;
      const t = this.elapsed * bat.cfg.speed;
      const center = this.cellToWorld(bat.cfg.x, bat.cfg.y);
      bat.x = center.x + Math.cos(t) * bat.cfg.rx * CELL;
      bat.y = center.y + Math.sin(t * 2) * bat.cfg.ry * CELL;
      bat.sprite.setPosition(bat.x, bat.y);
      bat.sprite.setScale(44 / bat.sprite.width, (44 / bat.sprite.width) * (0.9 + Math.sin(this.elapsed * 16) * 0.14));
      if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y - 14, bat.x, bat.y) < 30) {
        this.damageHero(0.5);
      }
    }

    // Update Slime Boss chase
    if (this.slime && this.slime.alive) {
      const dx = this.hero.x - this.slime.sprite.x;
      const dy = this.hero.y - this.slime.sprite.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 34) {
        const sp = this.cfg.combat.enemy_speed * CELL;
        this.slime.sprite.x += (dx / dist) * sp * dt;
        this.slime.sprite.y += (dy / dist) * sp * dt;
        this.slime.sprite.setDepth(10 + this.slime.sprite.y * 0.01);
      } else {
        this.damageHero(1);
      }
    }

    // Update Arrows
    for (let i = this.arrowsActive.length - 1; i >= 0; i--) {
      const a = this.arrowsActive[i];
      a.sprite.x += a.vx * dt;
      a.sprite.y += a.vy * dt;
      this.hitArea(a.sprite.x, a.sprite.y, 26, this.cfg.abilities.arrow_damage);
      if (a.sprite.x < OX || a.sprite.x > OX + ROOM_W || a.sprite.y < OY || a.sprite.y > OY + ROOM_H) {
        a.sprite.destroy();
        this.arrowsActive.splice(i, 1);
      }
    }

    // Update Bombs
    for (let i = this.bombsActive.length - 1; i >= 0; i--) {
      const bm = this.bombsActive[i];
      bm.fuse -= dt;
      if (bm.fuse <= 0) {
        bm.sprite.destroy();
        SFX.bomb();
        const blast = this.add.sprite(bm.x, bm.y, 'dungeon', 'vfx_explosion').setDepth(24).setScale(0.75);
        this.tweens.add({targets: blast, alpha: 0, scale: 1.05, duration: 320, onComplete: () => blast.destroy()});
        this.cameras.main.shake(160, 0.01);
        this.hitArea(bm.x, bm.y, this.cfg.abilities.bomb_radius * CELL, this.cfg.abilities.bomb_damage, true);
        this.bombsActive.splice(i, 1);
      }
    }

    // Loot pickups
    for (const l of this.loots) {
      if (l.collected) continue;
      if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y - 10, l.x, l.y) < 34) {
        l.collected = true;
        l.sprite.destroy();
        this.gems += this.cfg.loot_values[l.id] || 1;
        SFX.loot();
        this.syncHud();
      }
    }
  }
}

class HudScene extends Phaser.Scene {
  constructor() {
    super('HudScene');
  }

  create() {
    this.hearts = [];
    for (let i = 0; i < 3; i++) {
      const h = this.add.sprite(28 + i * 32, 26, 'dungeon', 'hud_heart_full').setScale(0.24);
      this.hearts.push(h);
    }
    this.counters = this.add.text(136, 17, '', {fontSize: '15px', fontStyle: 'bold', color: '#ffe8a3'});
    this.toast = this.add.text(STAGE_W / 2, STAGE_H - 22, '', {
      fontSize: '14px',
      color: '#ffffff',
      backgroundColor: '#162128cc',
      padding: {x: 12, y: 5},
    }).setOrigin(0.5).setVisible(false);

    this.game.events.on('hud-update', state => {
      for (let i = 0; i < this.hearts.length; i++) {
        const diff = state.hp - i;
        const frame = diff >= 1 ? 'hud_heart_full' : (diff >= 0.5 ? 'hud_heart_half' : 'hud_heart_empty');
        this.hearts[i].setFrame(frame);
      }
      this.counters.setText(`💎 ${state.gems}   💣 ${state.bombs}   🏹 ${state.arrows}   Room: ${state.room.toUpperCase()}`);
    });

    const dungeon = this.scene.get('DungeonScene');
    dungeon.events.on('toast', msg => {
      if (!msg) { this.toast.setVisible(false); return; }
      this.toast.setText(msg).setVisible(true);
      this.time.delayedCall(2600, () => this.toast.setVisible(false));
    });
  }
}

function boot() {
  if (typeof window.Phaser === 'undefined') {
    const banner = document.getElementById('fallback-banner');
    banner.style.display = 'block';
    banner.innerHTML = '<strong>Phaser 3 CDN 不可用（离线环境）</strong>：请联网打开，或运行 <code>npm install phaser</code> 并将 <code>phaser.min.js</code> 放到本目录。素材图集 <code>assets/dungeon-atlas.json</code>（106 帧 / 4.35 MB）已打包就绪。';
    return;
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-wrap',
    width: STAGE_W,
    height: STAGE_H,
    pixelArt: false,
    antialias: true,
    physics: {default: 'arcade', arcade: {debug: false}},
    scene: [BootScene, DungeonScene, HudScene],
  });

  document.querySelectorAll('#room-buttons button').forEach(btn => {
    btn.addEventListener('click', () => {
      const ds = game.scene.getScene('DungeonScene');
      if (ds && ds.scene.isActive()) ds.switchRoom(btn.dataset.room);
    });
  });
}

boot();
