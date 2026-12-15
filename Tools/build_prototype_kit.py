"""Build metadata only: no generated image pixels are altered."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import label,find_objects
import hashlib,json,uuid
from wall_geometry import make_walls
ROOT=Path(__file__).resolve().parents[1]
KIT=ROOT/'Assets/NLI_Prototype_Kit'
rows=[('floor','Floor_Diorama_v6.jpg'),('wall','Wall_Horizontal.png'),('sidewall','Wall_Vertical_v2.png'),('pillar','Pillar_Connector_v2.png'),('wall_cap','Wall_Cap_Diorama_v6.jpg'),('wall_face','Wall_Face_Diorama_v6.jpg'),('door_closed','Door_Leaf_Embedded_v5.png'),('crate','Crate_Push.png'),('plate','Pressure_Plate.png'),('plate_pressed','Pressure_Plate_Pressed.png')]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def rect_for(p):
 im=Image.open(p)
 if im.mode!='RGBA':return [0,0,*im.size]
 a=np.array(im.getchannel('A'));ys,xs=np.where(a>=128)
 return [max(0,int(xs.min())-2),max(0,int(ys.min())-2),min(im.width,int(xs.max())+3)-max(0,int(xs.min())-2),min(im.height,int(ys.max())+3)-max(0,int(ys.min())-2)]
assets=[]
rows.extend([
 ('quest_key','Key_Quest.png'),
 ('chest_closed','Chest_Quest_Closed.png'),
 ('chest_open','Chest_Quest_Open.png'),
 ('arena_portal','Arena_Portal.png'),
 ('wall_torch','Wall_Torch_Lit.png'),
 ('wall_banner','Wall_Banner_Blue.png'),
 ('vfx_slash','VFX_Slash_Gold.png'),
 ('vfx_sparks','VFX_Hit_Sparks.png'),
 ('vfx_dust','VFX_Dust_Puff.png'),
 ('hud_heart_full','HUD_Heart_Full.png'),
 ('hud_heart_empty','HUD_Heart_Empty.png'),
 ('item_potion','Item_Potion_Red.png'),
 ('floor_rug','Floor_Rug_Royal.png'),
 ('floor_grate','Floor_Grate_Stone.png'),
 ('prop_barrel','Prop_Barrel.png'),
 ('prop_lantern','Prop_Lantern_Pillar.png'),
 ('prop_bush','Prop_Moss_Bush.png'),
 ('prop_rock','Prop_Stone_Cluster.png'),
 ('prop_banner_red','Prop_Banner_Red.png'),
 ('loot_gem_green','Loot_Gem_Green.png'),
 ('loot_gem_blue','Loot_Gem_Blue.png'),
 ('loot_coin','Loot_Coin_Gold.png'),
 ('npc_elder','NPC_Elder.png'),
 ('item_bomb','Item_Bomb.png'),
 ('vfx_explosion','VFX_Explosion.png'),
 ('vfx_spin_ring','VFX_Spin_Ring.png'),
 ('item_arrow','Item_Arrow.png'),
 ('enemy_bat','Enemy_Bat.png'),
 ('stairs_down','Stairs_Dungeon_Down.png'),
 ('crystal_switch','Crystal_Switch_Blue.png'),
 ('floor_spikes','Floor_Spikes_Out.png'),
 ('hud_heart_half','HUD_Heart_Half.png'),
 ('floor_grass','Floor_Overworld_Grass.jpg'),
 ('prop_tree','Prop_Tree_Canopy.png'),
 ('prop_cottage','Prop_Village_Cottage.png'),
 ('boss_golem','Enemy_Boss_Golem.png'),
 *((f'combat_{d}',f'Hero_Combat_{d.title()}.png') for d in ('south','west','north')),
 *((f'{kind}_{i}',f'Combat_{kind.title()}_{i}.png')
   for kind,count in [('attack',3),('hurt',2),('slime',3)] for i in range(1,count+1)),
])
for id,name in rows:
 p=KIT/'Sprites'/name;im=Image.open(p)
 rect=rect_for(p)
 if id=='wall':rect[2]=round(rect[2]/4)
 if id=='sidewall':rect[3]=round(rect[3]/4)
 assets.append({'id':id,'file':'Sprites/'+name,'rect':rect,'native_size':list(im.size),'sha256':sha(p),'logical_cell':64,'alpha':im.mode=='RGBA'})
# Only the door leaf is a sprite; opening it exposes the carved wall opening.
def clip_for(filename,direction,count,kind):
 p=KIT/'Sprites'/filename;im=Image.open(p);a=np.array(im.getchannel('A'));labels,n=label(a>128)
 regions=[]
 for sl in find_objects(labels):
  if sl and (a[sl]>128).sum()>2000:
   y,x=sl;regions.append([x.start,y.start,x.stop,y.stop])
 regions.sort();assert len(regions)==count,(filename,regions)
 frames=[]
 head_widths=[]
 for i,(x0,y0,x1,y1) in enumerate(regions):
  # Unequal native silhouette regions; do not crop or rewrite the texture.
  r=[max(0,x0-4),max(0,y0-4),min(im.width,x1+4)-max(0,x0-4),min(im.height,y1+4)-max(0,y0-4)]
  head=(a[y0+100:y0+160,x0:x1]>128);ys,xs=np.where(head)
  anchor=(int(xs.min())+int(xs.max()))/2+x0
  head_widths.append(int(xs.max())-int(xs.min())+1)
  f={'index':i,'rect':r,'pivot':[(anchor-r[0])/r[2],(y1-r[1])/r[3]],'foot_y':y1,'core_bbox':[x0,y0,x1,y1]}
  if kind=='push':
   if direction in ['east','west']:
    xx=x1-18 if direction=='east' else x0+18
    strip=a[y0:y1,xx-5:xx+5]>128;yy,_=np.where(strip)
    contact=[xx,y0+float(np.median(yy))]
   else:contact=[anchor,y0+(y1-y0)*(.44 if direction=='north' else .58)]
   f['contact']=[(contact[0]-r[0])/r[2],(contact[1]-r[1])/r[3]]
  frames.append(f)
 return {'file':'Sprites/'+p.name,'direction':direction,'kind':kind,'fps':8,'idle_frame':1,'pixel_scale':40/float(np.median(head_widths)),'frames':frames,'native_size':list(im.size),'sha256':sha(p),'note':'固定每套图的头盔尺度，保留原生屈膝高度；逐帧脚底锚点与推箱接触点见清单。'}
directions=['east','south','west','north']
walks={d:clip_for(f'Hero_Walk_{d.title()}'+('_v2_6.png' if d in ['north','south'] else '_6.png'),d,6,'walk') for d in directions}
pushes={d:clip_for(f'Hero_Push_{d.title()}_4.png',d,4,'push') for d in directions}
idle_sheet=clip_for('Hero_Idle_Four.png','four',4,'idle')
idles={}
for i,d in enumerate(directions):
 idles[d]={**idle_sheet,'direction':d,'frames':[{**idle_sheet['frames'][i],'index':0}]}
m={'version':'0.2.0-direction-trial','style_code':'NL-ARPG-SOFT-766DF2B7','pixel_postprocessing':'none','assets':assets,'walk':walks['east'],'walks':walks,'mechanisms':{'plate':{'released':'plate','pressed':'plate_pressed','trigger':'crate settled on plate; release after crate leaves','transition_ms':120}},'assembly':'Floor repeat; independent perimeter segments; connector pillars at corners. Render rectangles do not rewrite source PNGs.','limits':['Floor is a repeating prototype texture, not a mathematically edge-identical autotile set.','Sidewall mirror is a preview assembly transform; lighting is not recomputed.','Four-direction walking is a small-batch trial; idle reuses a still walk frame, not a separate breathing cycle.','Unity Editor import is not validated; Godot validation is reported separately.'],'validation':{'browser_report':'../../../Prototypes/DungeonWalk/Validation/report.json','engine_report':'../../../Prototypes/GodotImport/Validation/report.json'}}
m['validation']['visual_report']='Acceptance_2026-11-05_integrated.md'
m['walls']=make_walls(Image.open(KIT/'Sprites/Wall_Cap_Diorama_v6.jpg').size,Image.open(KIT/'Sprites/Wall_Face_Diorama_v6.jpg').size)
m['version']='0.16.0-overworld-village-golem-boss'
m['quest']={'key_pos':[9.5,1.8],'chest_pos':[9.5,2.5],'pickup_radius':0.55,'open_radius':1.1}
m['npc']={'elder_pos':[3.65,1.55],'talk_radius':1.25,'shop_cost':5,'shop_bombs':2,'shop_arrows':5}
m['dash']={'speed_mult':3.2,'duration':0.18,'cooldown':0.55}
m['abilities']={'spin_charge':0.45,'spin_duration':0.36,'spin_range':1.65,'spin_damage':2,'bomb_count':3,'bomb_fuse':1.10,'bomb_radius':1.95,'bomb_damage':2,'arrow_count':5,'arrow_speed':9.5,'arrow_cooldown':0.22,'arrow_damage':1}
m['overworld']={
 'cottages':[{'x':2.9,'y':2.9,'width':182}],
 'trees':[
  {'x':0.95,'y':1.55,'width':104},{'x':5.4,'y':1.35,'width':98},{'x':7.2,'y':1.30,'width':106},{'x':10.95,'y':1.55,'width':108},
  {'x':0.92,'y':6.95,'width':102},{'x':10.95,'y':7.15,'width':104},
 ],
 'dungeon_stairs':{'x':6.0,'y':2.55,'width':64,'target':'hall'},
 'golem':{'x':9.1,'y':4.7,'width':116,'hp':6,'speed':0.75,'attack_range':1.35,'loot':'loot_coin'},
}
m['mechanisms_v2']={
 'crystal_switches':{'puzzle':[{'x':5.2,'y':1.55,'width':50,'barriers':[{'x':9.5,'y':4.5,'color':'blue'},{'x':9.5,'y':5.5,'color':'red'}]}]},
 'spike_traps':{'puzzle':[{'x':6.5,'y':5.5,'width':58,'period':2.4,'active_window':1.1,'damage':0.5}]},
 'stairs':{'elbow':[{'x':10.25,'y':2.85,'width':62,'target':'arena','label':'地牢密梯 → 竞技场'}]},
}
m['bats']={
 'elbow':[{'x':7.8,'y':2.2,'rx':1.2,'ry':0.55,'speed':1.7,'loot':'loot_gem_blue'}],
 'puzzle':[{'x':10.0,'y':2.5,'rx':0.8,'ry':0.65,'speed':1.9,'loot':'loot_gem_blue'}],
}
north_decor=[
 {'id':'wall_banner','cell_x':2.0,'wall_y':-62,'width':58},
 {'id':'wall_torch','cell_x':4.4,'wall_y':-62,'width':32,'glow':True},
 {'id':'wall_torch','cell_x':8.9,'wall_y':-62,'width':32,'glow':True},
 {'id':'wall_banner','cell_x':10.6,'wall_y':-62,'width':58},
]
m['decor']={
 'hall':north_decor,
 'elbow':north_decor,
 'puzzle':[
  {'id':'wall_banner','cell_x':2.0,'wall_y':-62,'width':58},
  {'id':'wall_torch','cell_x':4.4,'wall_y':-62,'width':32,'glow':True},
  {'id':'wall_torch','cell_x':9.3,'wall_y':-62,'width':32,'glow':True},
  {'id':'wall_banner','cell_x':10.8,'wall_y':-62,'width':58},
 ],
 'arena':north_decor,
}
m['floor_props']={
 'hall':[
  {'id':'floor_grate','x':1.5,'y':4.5,'width':62},
  {'id':'floor_grate','x':10.5,'y':4.5,'width':62},
  {'id':'floor_rug','x':6.5,'y':1.95,'width':108},
 ],
 'elbow':[
  {'id':'floor_grate','x':3.5,'y':1.5,'width':62},
  {'id':'floor_grate','x':2.5,'y':6.5,'width':62},
 ],
 'puzzle':[
  {'id':'floor_grate','x':3.5,'y':1.5,'width':62},
  {'id':'floor_grate','x':10.5,'y':5.5,'width':62},
 ],
 'arena':[
  {'id':'floor_grate','x':2.5,'y':2.5,'width':62},
  {'id':'floor_grate','x':10.5,'y':2.5,'width':62},
  {'id':'floor_rug','x':6.5,'y':4.0,'width':138},
 ],
}
m['loot_values']={'loot_gem_green':1,'loot_gem_blue':5,'loot_coin':10}
m['room_props']={
 'hall':[
  {'id':'prop_barrel','x':0.85,'y':1.12,'width':40,'breakable':True,'loot':'loot_gem_blue'},
  {'id':'prop_barrel','x':1.46,'y':1.02,'width':34,'breakable':True,'loot':'loot_gem_green'},
  {'id':'prop_lantern','x':11.18,'y':1.15,'width':44,'glow':True,'flip':True},
  {'id':'prop_rock','x':0.92,'y':7.55,'width':46,'bombable':True,'loot':'loot_coin'},
  {'id':'prop_bush','x':1.48,'y':7.65,'width':38,'breakable':True,'loot':'loot_gem_green'},
  {'id':'prop_barrel','x':11.15,'y':7.55,'width':40,'breakable':True,'loot':'loot_coin'},
 ],
 'elbow':[
  {'id':'prop_bush','x':0.95,'y':1.05,'width':46,'breakable':True,'loot':'loot_gem_green'},
  {'id':'prop_rock','x':1.55,'y':1.02,'width':38,'bombable':True,'loot':'loot_coin'},
  {'id':'prop_lantern','x':11.15,'y':1.12,'width':44,'glow':True,'flip':True},
  {'id':'prop_bush','x':11.15,'y':3.65,'width':44,'breakable':True,'loot':'loot_gem_blue'},
  {'id':'prop_lantern','x':0.88,'y':7.45,'width':42,'glow':True},
  {'id':'prop_bush','x':1.52,'y':7.62,'width':38,'breakable':True,'loot':'loot_gem_green'},
  {'id':'prop_rock','x':5.15,'y':7.58,'width':44,'bombable':True,'loot':'loot_coin'},
 ],
 'puzzle':[
  {'id':'prop_barrel','x':0.88,'y':1.10,'width':40,'breakable':True,'loot':'loot_gem_blue'},
  {'id':'prop_lantern','x':11.18,'y':1.15,'width':44,'glow':True,'flip':True},
  {'id':'prop_barrel','x':0.88,'y':7.52,'width':38,'breakable':True,'loot':'loot_coin'},
  {'id':'prop_rock','x':11.10,'y':7.55,'width':46,'bombable':True,'loot':'loot_coin'},
  {'id':'prop_bush','x':10.50,'y':7.65,'width':36,'breakable':True,'loot':'loot_gem_green'},
 ],
 'arena':[
  {'id':'prop_banner_red','x':0.98,'y':1.22,'width':54},
  {'id':'prop_banner_red','x':11.02,'y':1.22,'width':54,'flip':True},
  {'id':'prop_lantern','x':0.88,'y':7.48,'width':44,'glow':True},
  {'id':'prop_lantern','x':11.12,'y':7.48,'width':44,'glow':True,'flip':True},
 ],
}
warm_palette={'floor':'#fad69e','wall_face':'#ffebd2','wall_cap':'#a8d4e6','door_closed':'#c0ecff'}
m['palette']={
 'hall':warm_palette,
 'elbow':{'floor':'#c6f6ca','wall_face':'#f5e8c8','wall_cap':'#9edfd6','door_closed':'#b4ecff'},
 'puzzle':warm_palette,
 'arena':{'floor':'#e6cfd4','wall_face':'#f2c8c4','wall_cap':'#a8bce6','door_closed':'#c0ecff'},
}
poses={'attack_1':(104,.55),'attack_2':(124,.43),'attack_3':(110,.44),'hurt_1':(97,.49),'hurt_2':(95,.52)}
combat_actions={}
asset_by_id={entry['id']:entry for entry in assets}
def east_pose(id):
 r=asset_by_id[id]['rect']
 width,x=poses[id]
 return {'id':id,'rect':r,'scale':width/r[2],'pivot':[x,.99]}
combat_actions['east']={
 'attack':[east_pose(f'attack_{i}') for i in (1,2,3)],
 'hurt':[east_pose(f'hurt_{i}') for i in (2,1)],
}
# Manually inspected boot centers and baselines in native pixels. In the
# south impact frame the sword projects below the feet and must not set the anchor.
combat_anchors={
 'south':(.190,[(278,612),(684,609),(1100,612),(1525,612),(1931,614)]),
 'west':(.215,[(245,565),(705,565),(1115,566),(1535,566),(1966,566)]),
 'north':(.196,[(205,626),(636,626),(1060,626),(1506,624),(1920,626)]),
}
for d,(scale,anchors) in combat_anchors.items():
 id=f'combat_{d}'
 im=Image.open(KIT/asset_by_id[id]['file'])
 alpha=np.asarray(im.getchannel('A'))
 components,_=label(alpha>=128)
 sizes=np.bincount(components.ravel())
 regions=sorted(((x.start,y.start,x.stop,y.stop)
                 for i,(y,x) in enumerate(find_objects(components),1)
                 if sizes[i]>2000))
 assert len(regions)==5,(id,regions)
 frames=[]
 for (left,top,right,bottom),(ax,ay) in zip(regions,anchors):
  x,y=max(0,left-5),max(0,top-5)
  w,h=min(im.width,right+5)-x,min(im.height,bottom+5)-y
  assert x<=ax<x+w and y<=ay<y+h
  frames.append({'id':id,'rect':[x,y,w,h],'scale':scale,
                 'pivot':[(ax-x)/w,(ay-y)/h],'foot_px':[ax,ay]})
 assert all(a['rect'][0]+a['rect'][2]<b['rect'][0] for a,b in zip(frames,frames[1:])),id
 combat_actions[d]={'attack':frames[:3],'hurt':frames[3:]}
m['combat']={
 'hall_portal':[9.5,5.7],'arena_portal':[2.5,6.4],'portal_radius':1.1,
 'enemy_spawn':[7.5,3.5],'hero_hp':3,'enemy_hp':3,
 'enemy_speed':1.15,'enemy_range':.95,'enemy_windup':.45,'enemy_recovery':.75,
 'attack_range':1.45,'attack_dot':.35,'attack_duration':.34,'attack_impact':.13,'attack_recover':.23,
 'hurt_duration':.30,'invulnerability':.85,
 'potion_drop_hp':1,'potion_heal':1,'potion_pickup_radius':.65,
 'hero_actions':combat_actions,
}
m['assembly']='Tall rounded orthographic enclosure; doorway carved into continuous masonry beneath an unbroken wall cap; native door leaf embedded in opening; no source PNG edits.'
m['pushes']=pushes
m['idles']=idles
m['limits']=['Floor and wall materials are not certified edge-identical autotile sets.','Idle is a dedicated static pose, not a breathing loop.','Unity Editor import remains unvalidated.']
(KIT/'Documentation/manifest.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
(ROOT/'Prototypes/DungeonWalk/kit-data.js').write_text('const KIT='+json.dumps(m,ensure_ascii=False)+';\n')
# Conventional Unity sprite metadata for the native textures; calibrated cuts remain explicit in manifest.
template=(ROOT/'Assets/NLI_SoftFantasy_ARPG/Sprites/Characters/Hero_Poses/Hero_Row01_Pose01.png.meta').read_text()
import re
for p in KIT.rglob('*'):
 if p.name.endswith('.meta'):continue
 meta=Path(str(p)+'.meta')
 if meta.exists():continue
 guid=uuid.uuid5(uuid.NAMESPACE_URL,'nli-prototype/'+p.relative_to(ROOT).as_posix()).hex
 if p.is_dir():body=f'fileFormatVersion: 2\nguid: {guid}\nfolderAsset: yes\nDefaultImporter:\n  externalObjects: {{}}\n'
 elif p.suffix in ('.png','.jpg'):
  body=re.sub(r'^guid: .*$',f'guid: {guid}',template,flags=re.M)
  body=re.sub(r'    spriteID: .*','    spriteID: '+uuid.uuid5(uuid.NAMESPACE_URL,'sprite/'+str(p)).hex,body)
 else:body=f'fileFormatVersion: 2\nguid: {guid}\nDefaultImporter:\n  externalObjects: {{}}\n'
 meta.write_text(body)
print(f'{len(assets)} modules + 24 walk / 16 push / 4 idle frames; native bytes preserved')
