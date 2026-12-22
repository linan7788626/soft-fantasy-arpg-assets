/**
 * Chinese UI text formatters for semantic keys emitted by sim.js.
 * Pure ESM with zero Phaser or DOM dependencies.
 */

const ROOM_LABELS = {
  overworld: '阳光村口 Overworld',
  wilds: '森林猎场 Wilds',
  hall: '大厅 Hall',
  elbow: '侧翼 Elbow',
  puzzle: '机关房 Puzzle',
  arena: '竞技场 Arena',
  crypt: '深渊圣殿 Crypt',
  tiled_overworld: '卷轴草原 Tiled Wilds',
  tiled_dungeon: '卷轴地牢 Tiled Sanctum',
  beach: '阳光海岸 Beach',
  forest: '幽邃密林 Forest',
  crag: '霜岩山脊 Crag',
  interior: '小屋室内 Cottage',
  forge: '铁匠工坊 Forge',
  inn: '暮光旅店 Inn',
  sanctum: '圣域神殿 Sanctum',
  highlands: '高地断崖 Highlands',
  town_plaza: '中心广场 Plaza',
  volcanic_sanctum: '熔岩龙殿 Volcanic',
};

function unpack(keyOrObj, maybeParams) {
  if (keyOrObj && typeof keyOrObj === 'object') {
    return {key: keyOrObj.key || keyOrObj.lineKey || '', params: keyOrObj.params || {}};
  }
  return {key: keyOrObj || '', params: maybeParams || {}};
}

export function formatTimer(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

export function formatRoomLabel(roomId, worldSpec = null) {
  const specLabel =
    worldSpec?.rooms?.[roomId]?.label ||
    worldSpec?.minimap?.rooms?.[roomId]?.label;
  return specLabel || ROOM_LABELS[roomId] || String(roomId || '');
}

export function formatDialog(dialogOrKey, maybeParams = {}) {
  if (!dialogOrKey) return null;
  const isObj = typeof dialogOrKey === 'object';
  const lineKey = isObj ? dialogOrKey.lineKey || dialogOrKey.key : dialogOrKey;
  const speakerKey = isObj ? dialogOrKey.speakerKey || 'npc.elder' : 'npc.elder';
  const params = isObj ? dialogOrKey.params || {} : maybeParams || {};
  const hasShop = isObj ? dialogOrKey.shopCost != null || speakerKey === 'npc.elder' : true;
  const shopCost = (isObj && dialogOrKey.shopCost) || params.cost || 5;
  const shopBombs = (isObj && dialogOrKey.shopBombs) || 2;
  const shopArrows = (isObj && dialogOrKey.shopArrows) || 5;

  const speakerNames = {
    'npc.elder': '地牢长老',
    'npc.shopkeeper': '杂货店老板',
    'npc.blacksmith': '铁匠大师',
    'npc.villager': '村口旅人',
    'npc.guard': '城镇卫兵',
    'npc.innkeeper': '旅店老板',
    'npc.owl_statue': '星枭石像',
  };

  let text = '';
  switch (lineKey) {
    case 'dialog.elder.victory':
      text = `精彩极了，勇者！你已通关整座地牢，并收集了 ${params.gems ?? 0} 枚宝石！`;
      break;
    case 'dialog.elder.complete':
      text = '蓝色传送门已激活！进入战斗房后，可按 Shift 冲刺闪避史莱姆的蓄力扑击。';
      break;
    case 'dialog.elder.chest':
      text = '金钥匙到手了！快去右侧打开蓝金宝箱，唤醒通往战斗房的传送门。';
      break;
    case 'dialog.elder.key':
      text = '北门已开！沿门洞进入青苔回廊，取回右侧遗落的金钥匙吧。';
      break;
    case 'dialog.elder.gate':
      text = '勇者，把木箱推上压力板就能打开北门！按空格还能砍碎角落木桶收集宝石。';
      break;
    case 'dialog.elder.not_enough_gems':
      text = `宝石还不够 ${shopCost} 枚呢！去砍碎木桶或射落蝙蝠收集吧。`;
      break;
    case 'dialog.elder.bought_bombs':
      text = `交易愉快！已为你补充 ${params.count ?? shopBombs} 枚炸弹，快去炸开角落石堆寻宝吧！`;
      break;
    case 'dialog.elder.bought_arrows':
      text = `交易愉快！已为你补充 ${params.count ?? shopArrows} 支箭矢，按 F 瞄准远处的蝙蝠与史莱姆！`;
      break;
    case 'dialog.shopkeeper.welcome':
      text = `欢迎光临杂货小屋！炉火正暖，要补给冒险道具吗？（当前持有 ${params.gems ?? 0} 枚宝石）`;
      break;
    case 'dialog.shopkeeper.not_enough_gems':
      text = `还差几枚宝石哦，每份补给只要 ${shopCost} 枚宝石！去外头打破罐子和草丛就能凑齐。`;
      break;
    case 'dialog.shopkeeper.bought_bombs':
      text = `好眼光！拿好这 ${params.count ?? shopBombs} 枚上等炸弹，祝你探险顺利！`;
      break;
    case 'dialog.shopkeeper.bought_arrows':
      text = `妥妥的！已为你装满 ${params.count ?? shopArrows} 支羽箭，随时欢迎再来！`;
      break;
    case 'dialog.blacksmith.welcome':
      text = '哈哈，这把锻造锤刚打磨完！进深渊圣殿记得多用长按蓄力回旋斩破开骑士盾牌！';
      break;
    case 'dialog.blacksmith.forge_welcome':
      text = `欢迎来到铁匠工坊！炉火正旺，需要修整护甲恢复满血，还是锻造战备补给包？（持有 ${params.gems ?? 0} 枚宝石）`;
      break;
    case 'dialog.blacksmith.not_enough_gems':
      text = `锻造材料可不便宜，每项工坊服务需要 ${shopCost} 枚宝石哦！打破外头的木桶或击败怪物就能凑齐。`;
      break;
    case 'dialog.blacksmith.bought_repair':
      text = '叮当——护甲与盾牌修整完毕，生命值已完全恢复！放心去挑战深渊圣殿吧！';
      break;
    case 'dialog.blacksmith.bought_bundle':
      text = `刚出炉的精锻补给！已为你装上 +${params.bombs ?? shopBombs} 枚炸弹与 +${params.arrows ?? shopArrows} 支羽箭！`;
      break;
    case 'dialog.villager.welcome':
      text = '清晨刚在密林采了满篮香草花～听说海岸的沙滩和北边霜岩山脊藏着不少宝物呢！';
      break;
    case 'dialog.guard.welcome':
      text = '村口与工坊周边一切安好！巡逻途中若遇到哥布林或野猪，记得举盾格挡反击！';
      break;
    case 'dialog.innkeeper.welcome':
      text = `暮色已降，欢迎光临暮光旅店！热炖肉汤刚出锅，要不要歇脚补满血或备些旅途干粮？（持有 ${params.gems ?? 0} 枚宝石）`;
      break;
    case 'dialog.innkeeper.not_enough_gems':
      text = `旅店套餐只需 ${shopCost} 枚宝石哦！外头草原的灌木和木桶里经常藏着宝石。`;
      break;
    case 'dialog.innkeeper.bought_stew':
      text = `热汤下肚暖烘烘的！生命值已完全恢复，还附赠 ${params.bombs ?? shopBombs} 枚随身炸弹！`;
      break;
    case 'dialog.innkeeper.bought_rations':
      text = `旅人补给包打包好啦！已为你补满 +${params.arrows ?? shopArrows} 支羽箭与 +${params.bombs ?? shopBombs} 枚炸弹！`;
      break;
    case 'dialog.blacksmith.inn_evening':
      text = '收工后来旅店喝一杯麦芽苹果酒真痛快！烛火吊灯亮着，晚上也能看得一清二楚。';
      break;
    case 'dialog.elder.sanctum_welcome':
      text = '欢迎来到圣域神殿，勇者！彩窗洒下的日光守护着这片宁静圣坛，随时可以来此祈福休整。';
      break;
    case 'dialog.guard.sanctum_welcome':
      text = '圣域神殿秩序井然！我将守望圣坛与女神祝福雕像，愿光辉庇佑你的冒险旅途！';
      break;
    case 'dialog.owl.plaza_hint':
      text = '咕咕——旅人呀，东侧草坪盘踞着皇家史莱姆王！待它蓄力跃起时按 Shift 冲刺或用飞羽跃开震波，趁其落地硬直挥剑吧！';
      break;
    case 'dialog.owl.volcanic_hint':
      text = '咕咕——熔岩龙殿深处沉睡着星界幻龙！举盾可格挡三向星火吐息，避开龙爪横扫并善用蓄力回旋斩击破其鳞甲！';
      break;
    default:
      text = String(lineKey || '');
  }

  const isForgeShop = Boolean(isObj && dialogOrKey.shopType === 'forge');
  const isInnShop = Boolean(isObj && dialogOrKey.shopType === 'inn');
  const inferredEmotion =
    (isObj && dialogOrKey.emotion) ||
    (speakerKey === 'npc.elder' && (lineKey === 'dialog.elder.victory' || lineKey === 'dialog.elder.complete')
      ? 'happy'
      : 'neutral');
  return {
    speaker: speakerNames[speakerKey] || '地牢长老',
    speakerKey,
    emotion: inferredEmotion,
    text,
    shopHint: hasShop
      ? isForgeShop
        ? `[1] ${shopCost}宝石→满血修整 · [2] ${shopCost}宝石→+${shopBombs}炸弹&+${shopArrows}箭 · [E] 关闭`
        : isInnShop
          ? `[1] ${shopCost}宝石→热汤满血+${shopBombs}炸弹 · [2] ${shopCost}宝石→+${shopArrows}箭&+${shopBombs}炸弹 · [E] 关闭`
          : `[1] ${shopCost}宝石→+${shopBombs}炸弹 · [2] ${shopCost}宝石→+${shopArrows}箭矢 · [E] 关闭`
      : '[E] 关闭对话',
  };
}

export function formatPopup(keyOrObj, maybeParams) {
  const {key, params} = unpack(keyOrObj, maybeParams);
  switch (key) {
    case 'popup.damage':
      return `-${params.amount ?? 1}`;
    case 'popup.damage_crit':
      return `-${params.amount ?? 2}!`;
    case 'popup.gem':
      return `+${params.amount ?? 1}`;
    case 'popup.heal':
      return `+${params.amount ?? 1} HP`;
    case 'popup.key_acquired':
      return '钥匙!';
    case 'popup.crystal_blue':
      return '蓝方格!';
    case 'popup.crystal_red':
      return '红方格!';
    case 'popup.bombs_added':
      return `+${params.count ?? 2} 炸弹`;
    case 'popup.arrows_added':
      return `+${params.count ?? 5} 箭矢`;
    case 'popup.blocked':
      return '格挡!';
    case 'popup.ambush':
      return '宝箱怪!';
    case 'popup.stunned':
      return '眩晕!';
    case 'popup.tail_crit':
      return '弱点暴击!';
    default:
      return String(key || '');
  }
}

export function formatToast(keyOrObj, maybeParams) {
  const {key, params} = unpack(keyOrObj, maybeParams);
  switch (key) {
    case 'toast.crystal_blue':
      return '水晶切换 → 蓝方格升起';
    case 'toast.crystal_red':
      return '水晶切换 → 红方格升起';
    case 'toast.golem_defeated':
      return '远古石像守卫击败！掉落双倍金币！';
    case 'toast.slime_defeated':
      return '史莱姆击败！北门已开启！';
    case 'toast.crimson_knight_defeated':
      return '绯红骑士击败！Boss 大门已开启！';
    case 'toast.moss_guardian_defeated':
      return '远古苔木守护者击败！掉落双倍金币！';
    case 'toast.astral_archmage_defeated':
      return '星界大魔导师击败！星辰秘宝掉落！';
    case 'toast.serpent_moldorm_defeated':
      return '翡翠巨蛇首领击败！掉落生命容器！';
    case 'toast.slime_king_defeated':
      return '皇家史莱姆王击败！王冠秘宝掉落！';
    case 'toast.astral_dragon_defeated':
      return '星界幻龙击败！掉落生命容器！';
    case 'toast.braziers_lit':
      return '圣火盆全部点燃！掉落神秘蓝宝石！';
    case 'toast.victory':
      return `地牢通关！用时 ${formatTimer(params.runTime ?? 0)} · 评级 ${params.rank ?? 'B'} · 宝石 ${params.gems ?? 0} 枚`;
    case 'toast.revived':
      return '生命归零，已自动在房间起点满血复活！';
    case 'notice.chest_locked':
      return '宝箱锁着。需要回廊里的钥匙。';
    default:
      return String(key || '');
  }
}

export function formatObjective(keyOrObj, maybeParams) {
  const {key, params} = unpack(keyOrObj, maybeParams);
  switch (key) {
    case 'notice.chest_locked':
      return '宝箱锁着。需要回廊里的钥匙。';
    case 'objective.overworld_golem':
      return `阳光村口 · 击败远古石像守卫 (${params.hp ?? 0}/${params.maxHp ?? 6}) · 或从广场楼梯按 E 进入大厅`;
    case 'objective.overworld_cleared':
      return '远古石像已击败 · 从广场楼梯按 E 进入大厅';
    case 'objective.wilds':
      return params.remaining > 0
        ? `森林猎场 · 剩余敌人 ${params.remaining}/${params.total ?? 3} · 可用 C 举盾格挡或 G 投掷木桶`
        : '森林猎场已清空 · 按 E 沿右侧小径返回阳光村口';
    case 'objective.crypt':
      return params.cleared
        ? '深渊圣殿已通关 · Boss 大门已开启，可沿北门或传送门返回大厅'
        : `深渊圣殿 · 击败骷髅与绯红骑士 (${params.hp ?? 0}/${params.maxHp ?? 8}) · 蓄力回旋斩或投掷可破盾`;
    case 'objective.arena_escaped':
      return '地牢通关 · 已穿过战斗房出口';
    case 'objective.arena_defeated':
      return '主角倒下 · 按 R 或 E 重试战斗';
    case 'objective.arena_slime_defeated':
      return '史莱姆已击败 · 从北门离开';
    case 'objective.arena_fight': {
      const healHint = params.hasPotion ? ' · 拾取红药水回复生命' : '';
      return `生命 ${params.heroHp ?? 3}/${params.maxHp ?? 3} · 史莱姆 ${params.enemyHp ?? 3}/${params.enemyMaxHp ?? 3} · 空格挥剑${healHint}`;
    }
    case 'objective.beach':
      return `阳光海岸 · 棕榈沙滩与海浪岸线 · 剩余敌人 ${params.remaining ?? 0}/${params.total ?? 2}`;
    case 'objective.forest':
      return `幽邃密林 · 苔藓树洞与荧光蘑菇 · 挥剑斩开灌木触发飞叶特效 · 剩余敌人 ${params.remaining ?? 0}/${params.total ?? 2}`;
    case 'objective.crag':
      return `霜岩山脊 · 矿洞入口与晶石矿车 · 靠近矿洞按 E 可进入深渊圣殿 · 剩余敌人 ${params.remaining ?? 0}/${params.total ?? 2}`;
    case 'objective.interior':
      return `温暖小屋室内 · 靠近 ${params.npcCount ?? 3} 位城镇 NPC 按 E 对话或交易 · 沿南侧门垫按 E 返回阳光村口`;
    case 'objective.forge':
      return '铁匠工坊室内 · 靠近铁匠大师修整满血或锻造补给，或与巡逻卫兵按 E 对话 · 南侧门垫按 E 返回村口';
    case 'objective.inn':
      return '暮光旅店室内 (黄昏烛光) · 靠近旅店老板享用热汤补给，或与下班巡步的铁匠按 E 闲聊 · 南侧门垫按 E 返回草原';
    case 'objective.sanctum':
      return '圣域神殿室内 (彩窗微尘) · 靠近巡步的长老与神殿卫兵按 E 对话，瞻仰女神祝福雕像 · 南侧门垫按 E 返回密林';
    case 'objective.highlands':
      return `高地断崖 (${params.width ?? 20}×${params.height ?? 14} 多层高程) · 从草坡单向跃下断崖、走石梯登顶或跨越绳桥过河 · 剩余敌人 ${params.remaining ?? 0}`;
    case 'objective.town_plaza':
      return params.cleared
        ? '中心广场已守护 · 皇家史莱姆王已击败 · 可从东北传送门前往熔岩龙殿'
        : `中心广场 (Cobble Plaza Wang) · 靠近星枭石像按 E 读铭文 · 挑战皇家史莱姆王 (${params.hp ?? 0}/${params.maxHp ?? 6})`;
    case 'objective.volcanic_sanctum':
      return params.cleared
        ? '熔岩龙殿已通关 · 星界幻龙已击败 · 拾取生命容器并沿南侧传送门返回'
        : `熔岩龙殿 (Volcanic Basalt + Astral Obsidian) · 挑战星界幻龙 (${params.hp ?? 0}/${params.maxHp ?? 8}) · 按 E 阅读星枭石像提示`;
    case 'objective.tiled_overworld':
      return `卷轴草原 (${params.width ?? 20}×${params.height ?? 14} Tiled .tmj) · 自由移动体验相机跟随 · 剩余敌人 ${params.remaining ?? 0}`;
    case 'objective.tiled_dungeon':
      return `卷轴地牢 (${params.width ?? 16}×${params.height ?? 12} 运行时墙体烘焙) · 体验任意尺寸立体圆角墙与深渊冲刺`;
    case 'objective.puzzle':
      return `机关房 · ${params.crystalState === 'blue' ? '蓝方格升起' : '红方格升起'} · ${params.plateDown ? '压力板已触发' : '推箱压住压力板 / 躲避周期尖刺'}`;
    case 'objective.quest_complete':
      return '谜题完成 · 宝箱已打开 · 靠近大厅右下的蓝色传送门按 E';
    case 'objective.quest_chest_hall':
      return '已获得钥匙 · 靠近宝箱按 E 开锁';
    case 'objective.quest_chest_elbow':
      return '已获得钥匙 · 穿过北门，返回大厅';
    case 'objective.quest_key_elbow':
      return '走近回廊右侧的金钥匙即可拾取';
    case 'objective.quest_key_hall':
      return '沿北门进入回廊，寻找钥匙';
    case 'objective.quest_gate':
      return '大厅谜题 · 按 E 把木箱推上压力板';
    default:
      return String(key || '');
  }
}
