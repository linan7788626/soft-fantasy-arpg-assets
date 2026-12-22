/**
 * Soft Fantasy ARPG — Reusable Phaser 4 Painted Diorama HUD, Boss Bar, Interactive Minimap & Subscreen.
 * Uses calibrated painted UI frames (ui_panel_parchment_*, ui_panel_map_01, ui_panel_stone*, ui_bar_*, ui_slot_*)
 * and item icons (item_sword_01, item_shield_01, item_bow, item_bomb, quest_key, ui_gem_01) from the MultiAtlas.
 */

import {DIORAMA_ATLAS_KEY} from './diorama-phaser.js';

export const PORTRAIT_BY_SPEAKER = Object.freeze({
  'npc.elder': 'ui_portrait_elder',
  'npc.shopkeeper': 'ui_portrait_shopkeeper',
  'npc.innkeeper': 'ui_portrait_shopkeeper',
  'npc.blacksmith': 'ui_portrait_blacksmith',
  'npc.villager': 'ui_portrait_villager',
  'npc.guard': 'ui_portrait_townguard',
  'npc.owl_statue': 'prop_owl_statue',
  hero: 'ui_portrait_hero',
});

export const PORTRAIT_EMOTION_VARIANTS = Object.freeze({
  hero: Object.freeze({
    neutral: 'ui_portrait_hero',
    determined: 'ui_portrait_hero_determined',
    surprised: 'ui_portrait_hero_surprised',
  }),
  'npc.elder': Object.freeze({
    neutral: 'ui_portrait_elder',
    happy: 'ui_portrait_elder_happy',
  }),
  'npc.shopkeeper': Object.freeze({
    neutral: 'ui_portrait_shopkeeper',
    happy: 'ui_portrait_shopkeeper_happy',
  }),
  'npc.innkeeper': Object.freeze({
    neutral: 'ui_portrait_shopkeeper',
    happy: 'ui_portrait_shopkeeper_happy',
  }),
  'npc.blacksmith': Object.freeze({
    neutral: 'ui_portrait_blacksmith',
    proud: 'ui_portrait_blacksmith_proud',
  }),
  'npc.villager': Object.freeze({
    neutral: 'ui_portrait_villager',
    excited: 'ui_portrait_villager_excited',
  }),
  'npc.guard': Object.freeze({
    neutral: 'ui_portrait_townguard',
    alert: 'ui_portrait_townguard_alert',
  }),
});

const KEYCAP_FRAME_MAP = Object.freeze({
  e: 'ui_keycap_e',
  action: 'ui_keycap_e',
  space: 'ui_keycap_space',
  spc: 'ui_keycap_space',
  abxy: 'ui_gamepad_abxy',
  gamepad: 'ui_gamepad_abxy',
});

function hasAtlasFrame(textureOrSet, frameName) {
  if (!frameName) return false;
  if (!textureOrSet) return true;
  if (typeof textureOrSet.has === 'function') return Boolean(textureOrSet.has(frameName));
  if (Array.isArray(textureOrSet)) return textureOrSet.includes(frameName);
  return true;
}

/**
 * Resolve a speaker + emotion ('neutral' | 'determined' | 'surprised' | 'happy') to a calibrated portrait frame name.
 */
export function resolveSpeakerPortrait(speakerKey, emotion = 'neutral', textureOrSet = null) {
  const spKey = String(speakerKey || 'npc.elder');
  const emo = String(emotion || 'neutral').trim().toLowerCase();
  const variant = PORTRAIT_EMOTION_VARIANTS[spKey]?.[emo] || null;
  if (variant && hasAtlasFrame(textureOrSet, variant)) {
    return variant;
  }
  const base = PORTRAIT_BY_SPEAKER[spKey] || 'ui_portrait_elder';
  if (hasAtlasFrame(textureOrSet, base)) {
    return base;
  }
  if (hasAtlasFrame(textureOrSet, 'ui_portrait_elder')) {
    return 'ui_portrait_elder';
  }
  return 'npc_elder_anim_0';
}

/**
 * Create a painted keycap / gamepad prompt badge (E, SPACE, or ABXY) with optional label text.
 * Safe in headless/mocked Phaser scenes as well as live WebGL/Canvas scenes.
 */
export function createInputPromptBadge(
  scene,
  {
    x = 0,
    y = 0,
    key = 'E',
    label = '',
    atlasKey = DIORAMA_ATLAS_KEY,
    iconSize = 26,
    depth = 26,
  } = {}
) {
  const resolveFrame = k => KEYCAP_FRAME_MAP[String(k || 'E').trim().toLowerCase()] || 'ui_keycap_e';
  let currentKey = String(key || 'E').toUpperCase();
  let currentFrame = resolveFrame(currentKey);
  let currentLabel = String(label || '');
  let visible = true;

  const canRender = Boolean(scene?.add?.container && scene?.add?.sprite);
  let container = null;
  let icon = null;
  let text = null;

  if (canRender) {
    container = scene.add.container(x, y).setDepth(depth);
    const tex = scene.textures?.exists?.(atlasKey) ? scene.textures.get(atlasKey) : null;
    if (tex?.has?.(currentFrame)) {
      icon = makePaintedIcon(scene, 0, 0, atlasKey, currentFrame, iconSize);
      container.add(icon);
    }
    if (typeof scene.add.text === 'function') {
      text = scene.add
        .text(icon ? iconSize * 0.55 + 6 : 0, 0, currentLabel, {
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: '#ffe69c',
          stroke: '#0f1c24',
          strokeThickness: 3,
        })
        .setOrigin(icon ? 0 : 0.5, 0.5);
      container.add(text);
    }
  }

  return {
    get container() {
      return container;
    },
    get icon() {
      return icon;
    },
    get text() {
      return text;
    },
    setKey(nextKey) {
      currentKey = String(nextKey || 'E').toUpperCase();
      currentFrame = resolveFrame(currentKey);
      const tex = scene?.textures?.exists?.(atlasKey) ? scene.textures.get(atlasKey) : null;
      if (icon && tex?.has?.(currentFrame)) {
        icon.setFrame(currentFrame);
        icon.setScale(iconSize / Math.max(1, icon.width, icon.height));
      }
      return currentFrame;
    },
    setLabel(nextLabel) {
      currentLabel = String(nextLabel || '');
      if (text) text.setText(currentLabel);
      return currentLabel;
    },
    setVisible(nextVisible) {
      visible = Boolean(nextVisible);
      container?.setVisible?.(visible);
      return visible;
    },
    setPosition(nx, ny) {
      container?.setPosition?.(nx, ny);
    },
    getState() {
      return {
        key: currentKey,
        frame: currentFrame,
        label: currentLabel,
        visible,
        rendered: Boolean(container),
      };
    },
    destroy() {
      container?.destroy?.();
      container = null;
      icon = null;
      text = null;
    },
  };
}

const BOSS_LABELS = {
  golem_boss: '远古石像守卫 · Boss Golem',
  slime_boss: '巨型史莱姆 · Slime Boss',
  crimson_knight_boss: '绯红骑士 · Crimson Knight',
  moss_guardian_boss: '远古苔木守护者 · Moss Guardian',
  astral_archmage_boss: '星界大魔导师 · Astral Archmage',
};

function formatTimerShort(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

function makePaintedPanel(scene, x, y, atlasKey, frame, targetW, targetH, slices = [26, 26, 24, 24], nsScale = 0.5) {
  const tex = scene.textures.get(atlasKey);
  if (tex && tex.has(frame) && scene.add.nineslice) {
    const [lw, rw, th, bh] = slices;
    const unscaledW = Math.max(lw + rw + 8, Math.round(targetW / nsScale));
    const unscaledH = Math.max(th + bh + 8, Math.round(targetH / nsScale));
    return scene.add.nineslice(x, y, atlasKey, frame, unscaledW, unscaledH, lw, rw, th, bh).setScale(nsScale);
  }
  return scene.add.rectangle(x, y, targetW, targetH, 0x16242d, 0.92).setStrokeStyle(2, 0xe6bf70, 0.8);
}

function makePaintedIcon(scene, x, y, atlasKey, frame, targetSize) {
  const sp = scene.add.sprite(x, y, atlasKey, frame);
  const maxSide = Math.max(1, sp.width, sp.height);
  sp.setScale(targetSize / maxSide);
  return sp;
}

/**
 * Mount the full painted Diorama HUD & Inventory Subscreen onto a Phaser 4 HUD Scene.
 */
export function createDioramaHud(
  scene,
  {
    atlasKey = DIORAMA_ATLAS_KEY,
    stageWidth = 960,
    stageHeight = 720,
    worldSpec = null,
    formatRoomLabel = null,
    formatDialog = null,
    onSelectRoom = null,
  } = {}
) {
  const root = scene.add.container(0, 0).setDepth(35);

  // 1) Top-left Vitality & Spin-Charge / Stamina bar
  const topLeftPanel = makePaintedPanel(scene, 78, 36, atlasKey, 'ui_panel_stone', 140, 62, [24, 24, 24, 24], 0.45);
  topLeftPanel.setAlpha(0.88);
  root.add(topLeftPanel);

  const hearts = [];
  for (let i = 0; i < 3; i++) {
    const h = makePaintedIcon(scene, 38 + i * 32, 23, atlasKey, 'hud_heart_full', 26);
    hearts.push(h);
    root.add(h);
  }

  const chargeTrack = scene.add.rectangle(26, 48, 92, 9, 0x12222c, 0.92).setOrigin(0, 0.5);
  const chargeFill = scene.add.rectangle(26, 48, 2, 7, 0x58d8ff, 1).setOrigin(0, 0.5);
  const chargeFrame = scene.add.sprite(74, 48, atlasKey, 'ui_bar_mana');
  chargeFrame.setScale(116 / Math.max(1, chargeFrame.width), 18 / Math.max(1, chargeFrame.height));
  root.add([chargeTrack, chargeFill, chargeFrame]);

  // 2) Top-center Painted Action / Equipment Slots & Pickups
  const slotsContainer = scene.add.container(418, 34);
  const slotDefs = [
    {key: 'sword', x: -236, bg: 'ui_slot_swords', icon: 'item_sword_01', bind: 'SPC'},
    {key: 'shield', x: -188, bg: 'ui_button_empty', icon: 'item_shield_01', bind: 'C'},
    {key: 'bow', x: -140, bg: 'ui_slot_bow', icon: 'item_bow', bind: 'F', badge: true},
    {key: 'bomb', x: -92, bg: 'ui_button_empty', icon: 'item_bomb', bind: 'B', badge: true},
    {key: 'boomerang', x: -44, bg: 'ui_button_empty', icon: 'item_boomerang', bind: 'Q'},
  ];
  const slotBadges = {};
  for (const def of slotDefs) {
    const frameSp = makePaintedIcon(scene, def.x, 0, atlasKey, def.bg, 42);
    const iconSp = makePaintedIcon(scene, def.x, -1, atlasKey, def.icon, 26);
    const bindTxt = scene.add
      .text(def.x, 22, def.bind, {
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#f5e4b8',
        stroke: '#101820',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    slotsContainer.add([frameSp, iconSp, bindTxt]);
    if (def.badge) {
      const bTxt = scene.add
        .text(def.x + 15, 11, '0', {
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#fff4c8',
          stroke: '#0d151b',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      slotBadges[def.key] = bTxt;
      slotsContainer.add(bTxt);
    }
  }

  // Gems, Key, Timer & Bag button
  const gemIcon = makePaintedIcon(scene, 14, -6, atlasKey, 'ui_gem_01', 24);
  const gemText = scene.add
    .text(30, -6, '0', {
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffe8a3',
      stroke: '#101820',
      strokeThickness: 3,
    })
    .setOrigin(0, 0.5);

  const keyIcon = makePaintedIcon(scene, 84, -6, atlasKey, 'quest_key', 24).setAlpha(0.26);
  const timerText = scene.add
    .text(104, -6, '00:00.0', {
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#e5f2f8',
      stroke: '#101820',
      strokeThickness: 3,
    })
    .setOrigin(0, 0.5);
  const comboText = scene.add
    .text(14, 15, '', {
      fontSize: '11.5px',
      fontStyle: 'bold',
      color: '#ffcf6b',
      stroke: '#101820',
      strokeThickness: 3,
    })
    .setOrigin(0, 0.5);

  const bagBtn = makePaintedIcon(scene, 206, 0, atlasKey, 'ui_button_bag', 40).setInteractive({useHandCursor: true});
  const bagHint = scene.add
    .text(206, 22, '[I]', {
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: '#ffe8a3',
      stroke: '#101820',
      strokeThickness: 3,
    })
    .setOrigin(0.5);
  slotsContainer.add([gemIcon, gemText, keyIcon, timerText, comboText, bagBtn, bagHint]);
  root.add(slotsContainer);

  // 3) Top-Right Painted Minimap Panel (ui_panel_map_01)
  const mapW = 186;
  const mapH = 98;
  const mapX = stageWidth - mapW / 2 - 12;
  const mapY = mapH / 2 + 8;
  const minimapBox = scene.add.container(mapX, mapY);
  const mapPanel = makePaintedPanel(scene, 0, 0, atlasKey, 'ui_panel_map_01', mapW, mapH, [24, 24, 22, 22], 0.5);
  minimapBox.add(mapPanel);

  const mapGraphics = scene.add.graphics();
  minimapBox.add(mapGraphics);

  const mapRooms = worldSpec?.minimap?.rooms || {};
  const mapEntries = Object.values(mapRooms);
  const minimapNodes = new Map();
  if (mapEntries.length > 0) {
    const xs = mapEntries.map(r => r.gridX ?? 0);
    const ys = mapEntries.map(r => r.gridY ?? 0);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const padX = 24;
    const padY = 18;
    const innerW = mapW - padX * 2;
    const innerH = mapH - padY * 2 - 10;

    const coords = new Map();
    for (const r of mapEntries) {
      const nx = -innerW / 2 + ((r.gridX - minX) / spanX) * innerW;
      const ny = -innerH / 2 - 4 + ((r.gridY - minY) / spanY) * innerH;
      coords.set(r.id, {x: nx, y: ny});
    }

    mapGraphics.lineStyle(1.5, 0x5c4630, 0.65);
    for (const r of mapEntries) {
      const a = coords.get(r.id);
      for (const linkId of r.links || []) {
        const b = coords.get(linkId);
        if (a && b) mapGraphics.lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    for (const r of mapEntries) {
      const pt = coords.get(r.id);
      const fillCol = parseInt(String(r.color || '#d8b46c').replace('#', ''), 16);
      const node = scene.add
        .rectangle(pt.x, pt.y, 16, 11, fillCol, 0.92)
        .setStrokeStyle(1.5, 0x2c2015, 0.9)
        .setInteractive({useHandCursor: true});
      node.on('pointerdown', () => {
        if (onSelectRoom) onSelectRoom(r.id);
      });
      minimapBox.add(node);
      minimapNodes.set(r.id, {node, fillCol});
    }
  }

  const crystalBadge = scene.add
    .text(0, mapH / 2 - 12, '', {
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#2a1c10',
    })
    .setOrigin(0.5);
  minimapBox.add(crystalBadge);
  root.add(minimapBox);

  // 4) Bottom-Center Painted Boss Health Bar (ui_bar_health)
  const bossBox = scene.add.container(stageWidth / 2, stageHeight - 36).setVisible(false).setDepth(38);
  const bossFillMaxW = 312;
  const bossBg = scene.add.rectangle(-bossFillMaxW / 2, 0, bossFillMaxW, 13, 0x201014, 0.92).setOrigin(0, 0.5);
  const bossFill = scene.add.rectangle(-bossFillMaxW / 2, 0, bossFillMaxW, 11, 0xe84858, 1).setOrigin(0, 0.5);
  const bossFrame = makePaintedPanel(scene, 0, 0, atlasKey, 'ui_bar_health', 352, 24, [24, 24, 0, 0], 0.65);
  const bossLabel = scene.add
    .text(0, -19, '', {
      fontSize: '12.5px',
      fontStyle: 'bold',
      color: '#ffe6a3',
      stroke: '#12181e',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  bossBox.add([bossBg, bossFill, bossFrame, bossLabel]);

  // 5) Painted NPC / Hero Dialog Box (ui_panel_parchment_01 + dynamic painted bust portrait)
  const dialogBox = scene.add.container(stageWidth / 2, stageHeight - 74).setVisible(false).setDepth(42);
  const dlgBg = makePaintedPanel(scene, 0, 0, atlasKey, 'ui_panel_parchment_01', 736, 108, [28, 28, 24, 24], 0.5);
  const initialPortraitFrame = scene.textures.get(atlasKey).has('ui_portrait_elder')
    ? 'ui_portrait_elder'
    : 'npc_elder_anim_0';
  const dlgPortrait = makePaintedIcon(scene, -310, 0, atlasKey, initialPortraitFrame, 62);
  let activePortraitFrame = initialPortraitFrame;
  const dlgSpeaker = scene.add.text(-260, -34, '地牢长老', {
    fontSize: '14px',
    fontStyle: 'bold',
    color: '#6b3214',
  });
  const dlgText = scene.add.text(-260, -12, '', {
    fontSize: '13.5px',
    fontStyle: 'bold',
    color: '#2f1e10',
    wordWrap: {width: 580},
  });
  const dlgHint = scene.add
    .text(338, 32, '', {
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#5c3818',
    })
    .setOrigin(1, 0.5);
  dialogBox.add([dlgBg, dlgPortrait, dlgSpeaker, dlgText, dlgHint]);

  // 6) Painted Victory Banner (ui_panel_stone_purple)
  const victoryBox = scene.add.container(stageWidth / 2, 260).setVisible(false).setDepth(46);
  const vicBg = makePaintedPanel(scene, 0, 0, atlasKey, 'ui_panel_stone_purple', 540, 126, [28, 28, 24, 24], 0.5);
  const vicTitle = scene.add
    .text(0, -30, '地牢通关 · DUNGEON CLEARED!', {
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffe47a',
      stroke: '#181020',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  const vicSub = scene.add
    .text(0, 6, '', {
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#f8f0dc',
      stroke: '#181020',
      strokeThickness: 3,
    })
    .setOrigin(0.5);
  const vicHint = scene.add
    .text(0, 36, '点击上方「重开 Run」可刷新最佳速通成绩', {
      fontSize: '12px',
      color: '#ffe29c',
    })
    .setOrigin(0.5);
  victoryBox.add([vicBg, vicTitle, vicSub, vicHint]);

  // 7) Toast Banner
  const toastText = scene.add
    .text(stageWidth / 2, stageHeight - 20, '', {
      fontSize: '13.5px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#162128dd',
      padding: {x: 12, y: 5},
    })
    .setOrigin(0.5)
    .setVisible(false)
    .setDepth(52);
  let toastTimer = null;

  // 8) Painted Inventory & World Subscreen ([I] / [Tab])
  let subscreenOpen = false;
  const subscreen = scene.add.container(stageWidth / 2, stageHeight / 2).setVisible(false).setDepth(60);
  const subDim = scene.add.rectangle(0, 0, stageWidth, stageHeight, 0x0b1218, 0.62);
  const subBg = makePaintedPanel(scene, 0, 8, atlasKey, 'ui_panel_parchment_02', 710, 444, [30, 30, 30, 30], 0.5);
  const subHeader = makePaintedPanel(scene, 0, -196, atlasKey, 'ui_panel_stone', 360, 44, [24, 24, 18, 18], 0.45);
  const subTitle = scene.add
    .text(0, -196, '勇者装备与世界地图 · INVENTORY', {
      fontSize: '14.5px',
      fontStyle: 'bold',
      color: '#ffe694',
      stroke: '#101820',
      strokeThickness: 3,
    })
    .setOrigin(0.5);
  subscreen.add([subDim, subBg, subHeader, subTitle]);

  const gearSpecs = [
    {id: 'sword', icon: 'item_sword_01', name: '勇者长剑', desc: 'Space 挥剑 / 长按回旋斩'},
    {id: 'shield', icon: 'item_shield_01', name: '木盾格挡', desc: 'C 正面举盾弹反攻击'},
    {id: 'bow', icon: 'item_bow', name: '猎手长弓', desc: 'F 远程射击'},
    {id: 'bomb', icon: 'item_bomb', name: '炸弹袋', desc: 'B 爆破裂墙与巨石'},
    {id: 'boomerang', icon: 'item_boomerang', name: '回旋镖', desc: 'Q 眩晕敌人 / 切开关 / 吸宝石'},
    {id: 'key', icon: 'quest_key', name: '金钥匙', desc: '开启大厅蓝金宝箱'},
  ];
  const subGearTexts = {};
  for (let i = 0; i < gearSpecs.length; i++) {
    const g = gearSpecs[i];
    const gx = -268 + (i % 2) * 276;
    const gy = -126 + Math.floor(i / 2) * 66;
    const cardBg = scene.add.rectangle(gx + 114, gy, 248, 54, 0xf2e3c2, 0.72).setStrokeStyle(1.5, 0x9b794a, 0.8);
    const ic = makePaintedIcon(scene, gx + 14, gy, atlasKey, g.icon, 36);
    const nm = scene.add.text(gx + 42, gy - 16, g.name, {fontSize: '13px', fontStyle: 'bold', color: '#3b2412'});
    const ds = scene.add.text(gx + 42, gy + 2, g.desc, {fontSize: '11px', color: '#5c4125'});
    subscreen.add([cardBg, ic, nm, ds]);
    subGearTexts[g.id] = ds;
  }

  const subQuestText = scene.add.text(-304, 54, '', {
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#3a2410',
    lineSpacing: 4,
  });
  const relicDefs = [
    {id: 'map', frame: 'ui_icon_dungeon_map', label: '地图', x: -290},
    {id: 'compass', frame: 'ui_icon_compass', label: '罗盘', x: -206},
    {id: 'bossKey', frame: 'ui_icon_boss_key', label: 'Boss钥', x: -122},
  ];
  const relicIcons = {};
  const texRef = scene.textures.get(atlasKey);
  for (const rdef of relicDefs) {
    if (texRef?.has?.(rdef.frame)) {
      const sp = makePaintedIcon(scene, rdef.x, 174, atlasKey, rdef.frame, 26).setAlpha(0.35);
      const lbl = scene.add
        .text(rdef.x + 17, 174, rdef.label, {fontSize: '10.5px', fontStyle: 'bold', color: '#5c4125'})
        .setOrigin(0, 0.5);
      subscreen.add([sp, lbl]);
      relicIcons[rdef.id] = sp;
    }
  }
  const subRoomsLabel = scene.add.text(12, 62, '快速跳转房间 (点击切换):', {
    fontSize: '12.5px',
    fontStyle: 'bold',
    color: '#4e2d14',
  });
  subscreen.add([subQuestText, subRoomsLabel]);

  const roomList = Object.values(worldSpec?.rooms || {});
  const subRoomButtons = [];
  const subCols = roomList.length > 15 ? 4 : roomList.length > 12 ? 3 : 2;
  const subBtnW = subCols === 4 ? 79 : subCols === 3 ? 96 : 138;
  const subColStep = subCols === 4 ? 84 : subCols === 3 ? 102 : 146;
  const subBaseX = subCols === 4 ? 45 : subCols === 3 ? 52 : 86;
  const subRowStep = roomList.length > 16 ? 22 : subCols === 4 ? 24 : 22;
  const subBaseY = roomList.length > 16 ? 90 : 94;
  const subCharLimit = subCols === 4 ? 8 : subCols === 3 ? 10 : 14;
  const subFontSize = subCols === 4 ? '9px' : subCols === 3 ? '9.5px' : '10.5px';
  for (let i = 0; i < roomList.length; i++) {
    const r = roomList[i];
    const col = i % subCols;
    const row = Math.floor(i / subCols);
    const rx = subBaseX + col * subColStep;
    const ry = subBaseY + row * subRowStep;
    const btnBg = scene.add
      .rectangle(rx, ry, subBtnW, 19, 0x2a3d49, 0.9)
      .setStrokeStyle(1, 0xd4b270, 0.8)
      .setInteractive({useHandCursor: true});
    const shortName = (r.label || r.id).slice(0, subCharLimit);
    const btnTxt = scene.add
      .text(rx, ry, shortName, {fontSize: subFontSize, fontStyle: 'bold', color: '#f7eed8'})
      .setOrigin(0.5);
    btnBg.on('pointerdown', () => {
      toggleSubscreen(false);
      if (onSelectRoom) onSelectRoom(r.id);
    });
    subscreen.add([btnBg, btnTxt]);
    subRoomButtons.push({id: r.id, bg: btnBg});
  }

  const subCloseHint = scene.add
    .text(0, 206, '按 [I] / [Tab] 或点击右上背包按钮关闭', {
      fontSize: '11.5px',
      fontStyle: 'bold',
      color: '#5a3b1c',
    })
    .setOrigin(0.5);
  subscreen.add(subCloseHint);

  function toggleSubscreen(force) {
    subscreenOpen = typeof force === 'boolean' ? force : !subscreenOpen;
    subscreen.setVisible(subscreenOpen);
    return subscreenOpen;
  }

  bagBtn.on('pointerdown', () => toggleSubscreen());

  let lastState = {
    activeHearts: 3,
    bossBarVisible: false,
    bossName: null,
    subscreenOpen: false,
    minimapRoomCount: minimapNodes.size,
    paintedPanels: 5,
    dialogPortraitFrame: activePortraitFrame,
  };

  function renderDialog(dlg) {
    if (!dlg) {
      dialogBox.setVisible(false);
      return;
    }
    const tex = scene.textures.get(atlasKey);
    const resolvedPortrait =
      dlg.portraitFrame && tex.has(dlg.portraitFrame)
        ? dlg.portraitFrame
        : resolveSpeakerPortrait(dlg.speakerKey, dlg.emotion || 'neutral', tex);
    if (dlgPortrait && dlgPortrait.frame?.name !== resolvedPortrait) {
      dlgPortrait.setFrame(resolvedPortrait);
      dlgPortrait.setScale(62 / Math.max(1, dlgPortrait.width, dlgPortrait.height));
    }
    activePortraitFrame = resolvedPortrait;
    lastState = {...lastState, dialogPortraitFrame: activePortraitFrame};
    dlgSpeaker.setText(dlg.speaker || '地牢长老');
    dlgText.setText(dlg.text || '');
    dlgHint.setText(dlg.shopHint || '');
    dialogBox.setVisible(true);
  }

  function showToast(msg) {
    if (!msg) {
      toastText.setVisible(false);
      return;
    }
    toastText.setText(msg).setVisible(true);
    if (toastTimer) toastTimer.remove(false);
    toastTimer = scene.time.delayedCall(2600, () => toastText.setVisible(false));
  }

  function update(room, run) {
    if (!room || !run) return;
    for (let i = 0; i < hearts.length; i++) {
      const diff = run.hp - i;
      const frame = diff >= 1 ? 'hud_heart_full' : diff >= 0.5 ? 'hud_heart_half' : 'hud_heart_empty';
      hearts[i].setFrame(frame);
    }

    const ratio = Math.max(0, Math.min(1, run.chargeRatio || 0));
    chargeFill.width = Math.max(2, Math.round(92 * (ratio > 0 ? ratio : 0.12)));
    chargeFill.fillColor = ratio >= 1 ? 0xffe46b : ratio > 0.2 ? 0xffb347 : 0x58d8ff;

    if (slotBadges.bow) slotBadges.bow.setText(String(run.arrows ?? 0));
    if (slotBadges.bomb) slotBadges.bomb.setText(String(run.bombs ?? 0));
    gemText.setText(String(run.gems ?? 0));
    keyIcon.setAlpha(run.questMilestone === 'chest' || run.questMilestone === 'complete' ? 1 : 0.26);

    const bestStr = run.bestTime !== null && run.bestTime !== undefined ? ` BEST ${formatTimerShort(run.bestTime)}` : '';
    timerText.setText(`${formatTimerShort(run.runTime)}${bestStr}`);
    comboText.setText(run.combo >= 2 ? `${run.combo} HIT COMBO!` : '');

    // Minimap active room highlight & crystal badge
    for (const [rid, entry] of minimapNodes.entries()) {
      const isActive = rid === room.id;
      entry.node.setStrokeStyle(isActive ? 2.5 : 1.2, isActive ? 0xfff099 : 0x2c2015, 1);
      entry.node.setScale(isActive ? 1.24 : 1);
    }
    const rLabel = formatRoomLabel ? formatRoomLabel(room.id, worldSpec) : room.label || room.id;
    const shortRoom = String(rLabel).split(' ')[0];
    crystalBadge.setText(`${shortRoom} · ${run.crystalState === 'blue' ? '🔵 蓝' : '🔴 红'}`);

    // Boss HP Bar
    const activeBoss = (room.enemies || []).find(
      e => e.alive && BOSS_LABELS[e.profile] && (e.aggroed || e.hp < e.maxHp)
    );
    if (activeBoss && !run.dialog) {
      bossBox.setVisible(true);
      const frac = Math.max(0, Math.min(1, activeBoss.hp / Math.max(1, activeBoss.maxHp)));
      bossFill.width = Math.max(2, Math.round(bossFillMaxW * frac));
      bossLabel.setText(`${BOSS_LABELS[activeBoss.profile]}  (${activeBoss.hp}/${activeBoss.maxHp})`);
    } else {
      bossBox.setVisible(false);
    }

    if (run.dialog) {
      renderDialog(formatDialog ? formatDialog(run.dialog) : run.dialog);
    } else {
      dialogBox.setVisible(false);
    }

    if (room.id === 'arena' && room.escaped) {
      victoryBox.setVisible(true);
      vicSub.setText(`用时 ${formatTimerShort(run.runTime)} · 评级 ${run.rank} · 收集宝石 ${run.gems} 枚`);
    } else {
      victoryBox.setVisible(false);
    }

    // Update Subscreen contents
    if (subGearTexts.bow) subGearTexts.bow.setText(`F 远程射击 · 剩余 ${run.arrows ?? 0} 支`);
    if (subGearTexts.bomb) subGearTexts.bomb.setText(`B 爆破裂墙 · 剩余 ${run.bombs ?? 0} 枚`);
    const hasKey = run.questMilestone === 'chest' || run.questMilestone === 'complete';
    if (subGearTexts.key) subGearTexts.key.setText(hasKey ? '✓ 已获得回廊金钥匙' : '○ 前往侧翼回廊寻找');
    if (relicIcons.map) relicIcons.map.setAlpha(1);
    if (relicIcons.compass) relicIcons.compass.setAlpha(hasKey || run.cleared ? 1 : 0.35);
    if (relicIcons.bossKey) relicIcons.bossKey.setAlpha(run.questMilestone === 'complete' || run.cleared ? 1 : 0.35);

    const m = run.questMilestone;
    subQuestText.setText(
      [
        '任务进度 · QUEST LOG',
        `${m !== 'gate' || room.plateDown ? '✓' : '○'} 推箱压住大厅压力板`,
        `${hasKey ? '✓' : '○'} 取得侧翼回廊金钥匙`,
        `${m === 'complete' ? '✓' : '○'} 开启大厅蓝金宝箱`,
        `${run.cleared ? '✓' : '○'} 击败史莱姆通关地牢`,
        `宝石: ${run.gems}  ·  当前评级: ${run.rank || 'B'}`,
      ].join('\n')
    );
    for (const btn of subRoomButtons) {
      btn.bg.setFillStyle(btn.id === room.id ? 0xb5862e : 0x2a3d49, 0.94);
    }

    lastState = {
      activeHearts: run.hp,
      bossBarVisible: Boolean(bossBox.visible),
      bossName: activeBoss ? BOSS_LABELS[activeBoss.profile] : null,
      subscreenOpen,
      minimapRoomCount: minimapNodes.size,
      paintedPanels: 5,
      dialogPortraitFrame: activePortraitFrame,
    };
  }

  return {
    update,
    renderDialog,
    showToast,
    toggleSubscreen,
    isSubscreenOpen: () => subscreenOpen,
    getState: () => ({...lastState, subscreenOpen}),
    destroy() {
      root.destroy();
      bossBox.destroy();
      dialogBox.destroy();
      victoryBox.destroy();
      toastText.destroy();
      subscreen.destroy();
    },
  };
}
