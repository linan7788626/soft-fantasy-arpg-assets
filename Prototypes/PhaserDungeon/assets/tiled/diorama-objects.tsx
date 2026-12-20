<?xml version="1.0" encoding="UTF-8"?>
<tileset version="1.10" tiledversion="1.11.0" name="diorama-objects" tilewidth="2172" tileheight="1774" tilecount="202" columns="0">
  <grid orientation="orthogonal" width="1" height="1" />
  <tile id="0" type="tiles">
    <properties>
      <property name="assetId" type="string" value="autotile_path_9slice" />
      <property name="category" type="string" value="tiles" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="192" />
      <property name="tileFootprint" type="string" value="[3, 3]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 4, &quot;w&quot;: 382, &quot;h&quot;: 384}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Autotile_Overworld_Path_9Slice.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="143.4" y="20.5" width="737.3" height="491.5" />
    </objectgroup>
  </tile>
  <tile id="1" type="tiles">
    <properties>
      <property name="assetId" type="string" value="autotile_cliff_9slice" />
      <property name="category" type="string" value="tiles" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="192" />
      <property name="tileFootprint" type="string" value="[3, 3]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 390, &quot;y&quot;: 4, &quot;w&quot;: 381, &quot;h&quot;: 384}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Autotile_Overworld_Cliff_9Slice.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="143.4" y="450.6" width="737.3" height="491.5" />
    </objectgroup>
  </tile>
  <tile id="2" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_cliff_stairs" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="74" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1138, &quot;y&quot;: 1707, &quot;w&quot;: 224, &quot;h&quot;: 213}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Cliff_Stairs_Stone.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="193.2" y="517.0" width="637.6" height="425.1" />
    </objectgroup>
  </tile>
  <tile id="3" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_cottage" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="182" />
      <property name="tileFootprint" type="string" value="[3, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 475, &quot;y&quot;: 1240, &quot;w&quot;: 256, &quot;h&quot;: 232}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Village_Cottage.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="123.1" y="596.4" width="777.8" height="345.7" />
    </objectgroup>
  </tile>
  <tile id="4" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_tree" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="104" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1718, &quot;y&quot;: 1240, &quot;w&quot;: 217, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Tree_Canopy.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="58.3" y="337.2" width="907.4" height="604.9" />
    </objectgroup>
  </tile>
  <tile id="5" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_bush" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1825, &quot;y&quot;: 1283, &quot;w&quot;: 160, &quot;h&quot;: 105}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Moss_Bush.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="278.2" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="6" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_rock" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="46" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1552, &quot;y&quot;: 484, &quot;w&quot;: 160, &quot;h&quot;: 135}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Stone_Cluster.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="316.2" width="1254" height="837.5" />
    </objectgroup>
  </tile>
  <tile id="7" type="props">
    <properties>
      <property name="assetId" type="string" value="wall" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1752, &quot;y&quot;: 986, &quot;w&quot;: 160, &quot;h&quot;: 89}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Wall_Horizontal.png" width="2172" height="724" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="304.1" y="0.0" width="1563.8" height="724" />
    </objectgroup>
  </tile>
  <tile id="8" type="props">
    <properties>
      <property name="assetId" type="string" value="sidewall" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 889, &quot;y&quot;: 392, &quot;w&quot;: 83, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Wall_Vertical_v2.png" width="887" height="1774" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="35.5" width="887" height="851.5" />
    </objectgroup>
  </tile>
  <tile id="9" type="props">
    <properties>
      <property name="assetId" type="string" value="pillar" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 663, &quot;y&quot;: 392, &quot;w&quot;: 110, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Pillar_Connector_v2.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="10" type="props">
    <properties>
      <property name="assetId" type="string" value="door_closed" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1928, &quot;y&quot;: 4, &quot;w&quot;: 113, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Door_Leaf_Embedded_v5.png" width="1156" height="1360" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="161.9" y="125.1" width="832.3" height="554.9" />
    </objectgroup>
  </tile>
  <tile id="11" type="props">
    <properties>
      <property name="assetId" type="string" value="crate" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="56" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 850, &quot;y&quot;: 4, &quot;w&quot;: 142, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Crate_Push.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="111.0" y="0.0" width="1031.9" height="687.9" />
    </objectgroup>
  </tile>
  <tile id="12" type="props">
    <properties>
      <property name="assetId" type="string" value="plate" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="60" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 876, &quot;y&quot;: 174, &quot;w&quot;: 160, &quot;h&quot;: 149}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Pressure_Plate.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="145.4" y="0.0" width="963.1" height="642.0" />
    </objectgroup>
  </tile>
  <tile id="13" type="props">
    <properties>
      <property name="assetId" type="string" value="plate_pressed" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="60" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1040, &quot;y&quot;: 174, &quot;w&quot;: 160, &quot;h&quot;: 149}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Pressure_Plate_Pressed.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="145.4" y="0.0" width="963.1" height="642.0" />
    </objectgroup>
  </tile>
  <tile id="14" type="props">
    <properties>
      <property name="assetId" type="string" value="chest_closed" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="58" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 626, &quot;w&quot;: 160, &quot;h&quot;: 133}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Chest_Quest_Closed.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="128.9" y="489.5" width="996.3" height="664.2" />
    </objectgroup>
  </tile>
  <tile id="15" type="props">
    <properties>
      <property name="assetId" type="string" value="chest_open" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="58" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 996, &quot;y&quot;: 4, &quot;w&quot;: 137, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Chest_Quest_Open.png" width="1199" height="1312" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="123.2" y="571.9" width="952.6" height="635.1" />
    </objectgroup>
  </tile>
  <tile id="16" type="props">
    <properties>
      <property name="assetId" type="string" value="arena_portal" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1090, &quot;y&quot;: 312, &quot;w&quot;: 203, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Arena_Portal.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="60.5" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="17" type="props">
    <properties>
      <property name="assetId" type="string" value="wall_torch" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 308, &quot;y&quot;: 174, &quot;w&quot;: 65, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Wall_Torch_Lit.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1024" height="983.0" />
    </objectgroup>
  </tile>
  <tile id="18" type="props">
    <properties>
      <property name="assetId" type="string" value="wall_banner" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="58" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1541, &quot;y&quot;: 4, &quot;w&quot;: 127, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Wall_Banner_Blue.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="105.2" y="0.0" width="813.6" height="542.4" />
    </objectgroup>
  </tile>
  <tile id="19" type="props">
    <properties>
      <property name="assetId" type="string" value="floor_rug" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="108" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1297, &quot;y&quot;: 312, &quot;w&quot;: 143, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Floor_Rug_Royal.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="75.1" y="0.0" width="873.8" height="582.5" />
    </objectgroup>
  </tile>
  <tile id="20" type="props">
    <properties>
      <property name="assetId" type="string" value="floor_grate" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="62" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 406, &quot;y&quot;: 312, &quot;w&quot;: 224, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Floor_Grate_Stone.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="131.4" y="4.6" width="761.1" height="507.4" />
    </objectgroup>
  </tile>
  <tile id="21" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_barrel" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="40" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1275, &quot;y&quot;: 4, &quot;w&quot;: 129, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Barrel.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="190.6" width="1254" height="963.1" />
    </objectgroup>
  </tile>
  <tile id="22" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_lantern" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 231, &quot;y&quot;: 174, &quot;w&quot;: 73, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Lantern_Pillar.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="278.2" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="23" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_banner_red" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 777, &quot;y&quot;: 392, &quot;w&quot;: 108, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Banner_Red.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="440.3" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="24" type="props">
    <properties>
      <property name="assetId" type="string" value="stairs_down" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="62" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 862, &quot;y&quot;: 312, &quot;w&quot;: 224, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Stairs_Dungeon_Down.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="131.4" y="4.6" width="761.1" height="507.4" />
    </objectgroup>
  </tile>
  <tile id="25" type="props">
    <properties>
      <property name="assetId" type="string" value="crystal_switch" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="50" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1801, &quot;y&quot;: 4, &quot;w&quot;: 123, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Crystal_Switch_Blue.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="40.1" y="313.0" width="943.7" height="629.1" />
    </objectgroup>
  </tile>
  <tile id="26" type="props">
    <properties>
      <property name="assetId" type="string" value="floor_spikes" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="58" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 634, &quot;y&quot;: 312, &quot;w&quot;: 224, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Floor_Spikes_Out.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="105.2" y="0.0" width="813.6" height="542.4" />
    </objectgroup>
  </tile>
  <tile id="27" type="characters">
    <properties>
      <property name="assetId" type="string" value="npc_elder" />
      <property name="category" type="string" value="characters" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="58" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 733, &quot;y&quot;: 1742, &quot;w&quot;: 172, &quot;h&quot;: 176}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/NPC_Elder.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="128.9" y="489.5" width="996.3" height="664.2" />
    </objectgroup>
  </tile>
  <tile id="28" type="enemies">
    <properties>
      <property name="assetId" type="string" value="enemy_bat" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 1098, &quot;w&quot;: 176, &quot;h&quot;: 82}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Enemy_Bat.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="29" type="enemies">
    <properties>
      <property name="assetId" type="string" value="boss_golem" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="116" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 735, &quot;y&quot;: 1240, &quot;w&quot;: 256, &quot;h&quot;: 230}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Enemy_Boss_Golem.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="105.2" y="399.7" width="813.6" height="542.4" />
    </objectgroup>
  </tile>
  <tile id="30" type="enemies">
    <properties>
      <property name="assetId" type="string" value="slime_1" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 925, &quot;y&quot;: 986, &quot;w&quot;: 136, &quot;h&quot;: 102}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Combat_Slime_1.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="587.2" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="31" type="enemies">
    <properties>
      <property name="assetId" type="string" value="slime_2" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 324, &quot;y&quot;: 986, &quot;w&quot;: 134, &quot;h&quot;: 107}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Combat_Slime_2.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="587.2" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="32" type="enemies">
    <properties>
      <property name="assetId" type="string" value="slime_3" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 184, &quot;y&quot;: 1098, &quot;w&quot;: 138, &quot;h&quot;: 81}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Combat_Slime_3.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="587.2" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="33" type="items">
    <properties>
      <property name="assetId" type="string" value="quest_key" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 393, &quot;y&quot;: 763, &quot;w&quot;: 122, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Key_Quest.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="34" type="items">
    <properties>
      <property name="assetId" type="string" value="item_potion" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1063, &quot;y&quot;: 895, &quot;w&quot;: 93, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Item_Potion_Red.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="35" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_gem_green" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1384, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 117}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Loot_Gem_Green.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="36" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_gem_blue" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="34" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 596, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 120}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Loot_Gem_Blue.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1133.0" />
    </objectgroup>
  </tile>
  <tile id="37" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_coin" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="34" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 923, &quot;y&quot;: 1027, &quot;w&quot;: 128, &quot;h&quot;: 125}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Loot_Coin_Gold.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1133.0" />
    </objectgroup>
  </tile>
  <tile id="38" type="items">
    <properties>
      <property name="assetId" type="string" value="item_bomb" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="40" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 762, &quot;y&quot;: 895, &quot;w&quot;: 98, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Item_Bomb.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="963.1" />
    </objectgroup>
  </tile>
  <tile id="39" type="items">
    <properties>
      <property name="assetId" type="string" value="item_arrow" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 135, &quot;y&quot;: 763, &quot;w&quot;: 125, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Item_Arrow.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="40" type="ui">
    <properties>
      <property name="assetId" type="string" value="hud_heart_full" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1033, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 110}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/HUD_Heart_Full.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="41" type="ui">
    <properties>
      <property name="assetId" type="string" value="hud_heart_half" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1165, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 110}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/HUD_Heart_Half.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1024" height="983.0" />
    </objectgroup>
  </tile>
  <tile id="42" type="ui">
    <properties>
      <property name="assetId" type="string" value="hud_heart_empty" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 901, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 110}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/HUD_Heart_Empty.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="43" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_slash" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="76" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 834, &quot;y&quot;: 1356, &quot;w&quot;: 192, &quot;h&quot;: 189}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/VFX_Slash_Gold.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="246.9" y="120.1" width="760.3" height="506.9" />
    </objectgroup>
  </tile>
  <tile id="44" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_sparks" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="72" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1510, &quot;y&quot;: 1356, &quot;w&quot;: 192, &quot;h&quot;: 186}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/VFX_Hit_Sparks.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="225.7" y="92.0" width="802.6" height="535.0" />
    </objectgroup>
  </tile>
  <tile id="45" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_dust" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1423, &quot;y&quot;: 1399, &quot;w&quot;: 192, &quot;h&quot;: 87}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/VFX_Dust_Puff.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="60.5" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="46" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_explosion" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="112" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1003, &quot;y&quot;: 1552, &quot;w&quot;: 192, &quot;h&quot;: 183}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/VFX_Explosion.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="111.0" y="0.0" width="1031.9" height="687.9" />
    </objectgroup>
  </tile>
  <tile id="47" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_spin_ring" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="136" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1031, &quot;y&quot;: 1399, &quot;w&quot;: 192, &quot;h&quot;: 93}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/VFX_Spin_Ring.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="60.5" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="48" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_house_blue" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="196" />
      <property name="tileFootprint" type="string" value="[3, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 650, &quot;y&quot;: 1707, &quot;w&quot;: 256, &quot;h&quot;: 214}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/House_Blue.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="184.8" y="785.7" width="884.5" height="393.1" />
    </objectgroup>
  </tile>
  <tile id="49" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_house_orange" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="184" />
      <property name="tileFootprint" type="string" value="[3, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1692, &quot;y&quot;: 705, &quot;w&quot;: 250, &quot;h&quot;: 256}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/House_Orange.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="155.9" y="760.1" width="942.1" height="418.7" />
    </objectgroup>
  </tile>
  <tile id="50" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_cottage_blue" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="154" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 203, &quot;w&quot;: 224, &quot;h&quot;: 185}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Cottage.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="251.8" y="678.5" width="750.4" height="500.3" />
    </objectgroup>
  </tile>
  <tile id="51" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_market_stall" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="120" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 910, &quot;y&quot;: 1707, &quot;w&quot;: 224, &quot;h&quot;: 214}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Market_Stall.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="145.4" y="536.8" width="963.1" height="642.0" />
    </objectgroup>
  </tile>
  <tile id="52" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_village_well" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="82" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 660, &quot;y&quot;: 4, &quot;w&quot;: 164, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Well.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="274.6" y="709.0" width="704.7" height="469.8" />
    </objectgroup>
  </tile>
  <tile id="53" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_wooden_bench" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="72" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1313, &quot;y&quot;: 711, &quot;w&quot;: 160, &quot;h&quot;: 133}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Bench.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="225.7" y="618.7" width="802.6" height="535.0" />
    </objectgroup>
  </tile>
  <tile id="54" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_wooden_fence" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 524, &quot;y&quot;: 1098, &quot;w&quot;: 192, &quot;h&quot;: 64}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Wooden_Fence.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="752.4" width="1203.8" height="401.3" />
    </objectgroup>
  </tile>
  <tile id="55" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_castle_small" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="156" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1491, &quot;y&quot;: 1240, &quot;w&quot;: 223, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Castle_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="256.6" y="684.9" width="740.8" height="493.9" />
    </objectgroup>
  </tile>
  <tile id="56" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_castle_medium" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="192" />
      <property name="tileFootprint" type="string" value="[3, 3]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1436, &quot;y&quot;: 705, &quot;w&quot;: 252, &quot;h&quot;: 256}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Castle_Medium.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="576.9" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="57" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_castle_large" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="224" />
      <property name="tileFootprint" type="string" value="[3, 3]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 980, &quot;w&quot;: 234, &quot;h&quot;: 256}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Castle_Large.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="240.1" y="662.9" width="773.9" height="515.9" />
    </objectgroup>
  </tile>
  <tile id="58" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_castle_tower" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="132" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 242, &quot;y&quot;: 980, &quot;w&quot;: 215, &quot;h&quot;: 256}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Castle_Tower.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="189.2" y="595.1" width="875.5" height="583.7" />
    </objectgroup>
  </tile>
  <tile id="59" type="buildings">
    <properties>
      <property name="assetId" type="string" value="building_tower_small" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="84" />
      <property name="tileFootprint" type="string" value="[1, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 298, &quot;y&quot;: 1707, &quot;w&quot;: 108, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Tower_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="283.1" y="261.6" width="687.9" height="917.2" />
    </objectgroup>
  </tile>
  <tile id="60" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_banner_tower" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1404, &quot;y&quot;: 4, &quot;w&quot;: 72, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Banner_Tower.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="303.3" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="61" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_pennant" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="56" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 705, &quot;y&quot;: 711, &quot;w&quot;: 160, &quot;h&quot;: 136}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Pennant.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="111.0" y="440.7" width="1031.9" height="687.9" />
    </objectgroup>
  </tile>
  <tile id="62" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_stone_pillars" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="76" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 492, &quot;y&quot;: 4, &quot;w&quot;: 164, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Stone_Pillars.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="246.9" y="671.9" width="760.3" height="506.9" />
    </objectgroup>
  </tile>
  <tile id="63" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_supply_crates" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="78" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 421, &quot;y&quot;: 556, &quot;w&quot;: 192, &quot;h&quot;: 146}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Supply_Crates.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="256.6" y="659.8" width="740.8" height="493.9" />
    </objectgroup>
  </tile>
  <tile id="64" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_flowers_and_crates" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="82" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1292, &quot;y&quot;: 203, &quot;w&quot;: 192, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Flowers_And_Crates.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="274.6" y="683.9" width="704.7" height="469.8" />
    </objectgroup>
  </tile>
  <tile id="65" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_lamp_wall" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="40" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 428, &quot;y&quot;: 392, &quot;w&quot;: 115, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Lamp_Wall.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="963.1" />
    </objectgroup>
  </tile>
  <tile id="66" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_tree_small" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 990, &quot;y&quot;: 4, &quot;w&quot;: 157, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Tree_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="298.7" y="741.0" width="656.6" height="437.8" />
    </objectgroup>
  </tile>
  <tile id="67" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_tree_large" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="116" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 224, &quot;y&quot;: 1479, &quot;w&quot;: 214, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Tree_Large.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="128.9" y="514.6" width="996.3" height="664.2" />
    </objectgroup>
  </tile>
  <tile id="68" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_tree_autumn" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="112" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 874, &quot;y&quot;: 1479, &quot;w&quot;: 202, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Tree_Autumn.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="111.0" y="490.9" width="1031.9" height="687.9" />
    </objectgroup>
  </tile>
  <tile id="69" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_tree_snow" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1809, &quot;y&quot;: 1479, &quot;w&quot;: 150, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Tree_Snow.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="376.2" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="70" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_stump" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="52" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 288, &quot;y&quot;: 392, &quot;w&quot;: 136, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Stump.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.4" y="412.9" width="1111.2" height="740.8" />
    </objectgroup>
  </tile>
  <tile id="71" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_daisy" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 460, &quot;y&quot;: 854, &quot;w&quot;: 76, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Daisy.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="72" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_flowers_pink" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 332, &quot;y&quot;: 854, &quot;w&quot;: 124, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Flowers_Pink.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="253.1" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="73" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_flowers_yellow" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 793, &quot;y&quot;: 986, &quot;w&quot;: 128, &quot;h&quot;: 105}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Flowers_Yellow.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="326.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="74" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_flowers_white" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="46" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 977, &quot;y&quot;: 854, &quot;w&quot;: 128, &quot;h&quot;: 115}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/White_Flowers.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="291.1" width="1254" height="837.5" />
    </objectgroup>
  </tile>
  <tile id="75" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_plants_field" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 556, &quot;w&quot;: 160, &quot;h&quot;: 151}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Plants_Field.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="415.2" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="76" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_plant_small" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 200, &quot;y&quot;: 854, &quot;w&quot;: 128, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Plant_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="114.8" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="77" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_sign_wood" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 392, &quot;w&quot;: 139, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Sign_Wood.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="465.4" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="78" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_sign_small" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="42" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 547, &quot;y&quot;: 392, &quot;w&quot;: 112, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Sign_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="261.6" width="1254" height="917.2" />
    </objectgroup>
  </tile>
  <tile id="79" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_standing_rock" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1488, &quot;y&quot;: 203, &quot;w&quot;: 159, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Standing_Rock.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="551.8" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="80" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_stone_gate" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="132" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 264, &quot;y&quot;: 4, &quot;w&quot;: 224, &quot;h&quot;: 195}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Stone_Gate.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="189.2" y="887.0" width="875.5" height="291.8" />
    </objectgroup>
  </tile>
  <tile id="81" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_wall_ruins_01" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1112, &quot;y&quot;: 392, &quot;w&quot;: 192, &quot;h&quot;: 157}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Wall_Ruins01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="298.7" y="715.9" width="656.6" height="437.8" />
    </objectgroup>
  </tile>
  <tile id="82" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_wall_ruins_02" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="86" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1716, &quot;y&quot;: 392, &quot;w&quot;: 192, &quot;h&quot;: 151}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Wall_Ruins02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="291.1" y="705.8" width="671.9" height="447.9" />
    </objectgroup>
  </tile>
  <tile id="83" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_lantern_small" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 976, &quot;y&quot;: 392, &quot;w&quot;: 76, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Lantern_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="84" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_torch" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="28" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1056, &quot;y&quot;: 392, &quot;w&quot;: 52, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Nature_And_Props/Torch.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1254" />
    </objectgroup>
  </tile>
  <tile id="85" type="nature">
    <properties>
      <property name="assetId" type="string" value="nature_wood_bridge" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.85" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1236, &quot;y&quot;: 986, &quot;w&quot;: 192, &quot;h&quot;: 99}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Terrain_Compositions/Wood_Bridge.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="764.9" width="902.9" height="301.0" />
    </objectgroup>
  </tile>
  <tile id="86" type="items">
    <properties>
      <property name="assetId" type="string" value="item_sword_01" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1017, &quot;y&quot;: 763, &quot;w&quot;: 119, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Sword_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="87" type="items">
    <properties>
      <property name="assetId" type="string" value="item_sword_02" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="46" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 554, &quot;y&quot;: 895, &quot;w&quot;: 101, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Sword_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="837.5" />
    </objectgroup>
  </tile>
  <tile id="88" type="items">
    <properties>
      <property name="assetId" type="string" value="item_sword_03" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 339, &quot;y&quot;: 895, &quot;w&quot;: 104, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Sword_03.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="89" type="items">
    <properties>
      <property name="assetId" type="string" value="item_bow" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="46" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1739, &quot;y&quot;: 763, &quot;w&quot;: 113, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Bow.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="837.5" />
    </objectgroup>
  </tile>
  <tile id="90" type="items">
    <properties>
      <property name="assetId" type="string" value="item_crossbow" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1561, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 107}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Crossbow.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="91" type="items">
    <properties>
      <property name="assetId" type="string" value="item_axe_01" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 519, &quot;y&quot;: 763, &quot;w&quot;: 121, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Axe_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="92" type="items">
    <properties>
      <property name="assetId" type="string" value="item_axe_02" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 659, &quot;y&quot;: 895, &quot;w&quot;: 99, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Axe_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="93" type="items">
    <properties>
      <property name="assetId" type="string" value="item_spear" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1263, &quot;y&quot;: 763, &quot;w&quot;: 117, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Spear.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="94" type="items">
    <properties>
      <property name="assetId" type="string" value="item_staff_blue" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1621, &quot;y&quot;: 763, &quot;w&quot;: 114, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Staff_Blue.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="95" type="items">
    <properties>
      <property name="assetId" type="string" value="item_staff_gold" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1384, &quot;y&quot;: 763, &quot;w&quot;: 115, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Staff_Gold.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="96" type="items">
    <properties>
      <property name="assetId" type="string" value="item_staff_red" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 895, &quot;w&quot;: 113, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Staff_Red.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="97" type="items">
    <properties>
      <property name="assetId" type="string" value="item_throwing_dart" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 332, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 121}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Weapons/Throwing_Dart.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="98" type="items">
    <properties>
      <property name="assetId" type="string" value="item_shield_01" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="42" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 121, &quot;y&quot;: 895, &quot;w&quot;: 105, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Shield_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="917.2" />
    </objectgroup>
  </tile>
  <tile id="99" type="items">
    <properties>
      <property name="assetId" type="string" value="item_shield_02" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="42" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 447, &quot;y&quot;: 895, &quot;w&quot;: 103, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Shield_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="917.2" />
    </objectgroup>
  </tile>
  <tile id="100" type="items">
    <properties>
      <property name="assetId" type="string" value="item_shield_03" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="42" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1856, &quot;y&quot;: 763, &quot;w&quot;: 113, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Shield_03.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="917.2" />
    </objectgroup>
  </tile>
  <tile id="101" type="items">
    <properties>
      <property name="assetId" type="string" value="item_helmet" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="40" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 769, &quot;y&quot;: 763, &quot;w&quot;: 120, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Helmet.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="963.1" />
    </objectgroup>
  </tile>
  <tile id="102" type="items">
    <properties>
      <property name="assetId" type="string" value="item_armor_blue" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 573, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 111}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Armor_Blue.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="103" type="items">
    <properties>
      <property name="assetId" type="string" value="item_armor_dark" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 763, &quot;w&quot;: 127, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Armor_Dark.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="104" type="items">
    <properties>
      <property name="assetId" type="string" value="item_armor_white" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="44" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1252, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 117}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Armor_White.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="875.5" />
    </objectgroup>
  </tile>
  <tile id="105" type="items">
    <properties>
      <property name="assetId" type="string" value="item_amulet_01" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="36" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 966, &quot;y&quot;: 895, &quot;w&quot;: 93, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Amulet_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1070.1" />
    </objectgroup>
  </tile>
  <tile id="106" type="items">
    <properties>
      <property name="assetId" type="string" value="item_amulet_02" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="36" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1442, &quot;y&quot;: 895, &quot;w&quot;: 81, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Armor/Amulet_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1070.1" />
    </objectgroup>
  </tile>
  <tile id="107" type="items">
    <properties>
      <property name="assetId" type="string" value="item_potion_blue" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1160, &quot;y&quot;: 895, &quot;w&quot;: 93, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Consumables/Potion_Blue.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="108" type="items">
    <properties>
      <property name="assetId" type="string" value="item_potion_green" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1257, &quot;y&quot;: 895, &quot;w&quot;: 90, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Consumables/Potion_Green.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="109" type="items">
    <properties>
      <property name="assetId" type="string" value="item_scroll" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="40" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1844, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 113}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Consumables/Scroll.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="963.1" />
    </objectgroup>
  </tile>
  <tile id="110" type="items">
    <properties>
      <property name="assetId" type="string" value="chest_red" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1204, &quot;y&quot;: 174, &quot;w&quot;: 160, &quot;h&quot;: 146}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Consumables/Chest_Red.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="440.3" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="111" type="items">
    <properties>
      <property name="assetId" type="string" value="item_gold_token" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="36" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1503, &quot;y&quot;: 763, &quot;w&quot;: 114, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Consumables/Gold_Token.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1070.1" />
    </objectgroup>
  </tile>
  <tile id="112" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_coins_stack_01" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 644, &quot;y&quot;: 763, &quot;w&quot;: 121, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Loot/Coins_Stack01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="113" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_coins_stack_02" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="38" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 230, &quot;y&quot;: 895, &quot;w&quot;: 105, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Loot/Coins_Stack02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1013.8" />
    </objectgroup>
  </tile>
  <tile id="114" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_gem_gold" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="34" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 924, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 118}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Loot/Gem_Gold.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1133.0" />
    </objectgroup>
  </tile>
  <tile id="115" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_gem_red" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="34" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1516, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 116}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Loot/Gem_Red.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1133.0" />
    </objectgroup>
  </tile>
  <tile id="116" type="items">
    <properties>
      <property name="assetId" type="string" value="loot_heart" />
      <property name="category" type="string" value="items" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="34" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1693, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 106}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Items/Loot/Heart.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1133.0" />
    </objectgroup>
  </tile>
  <tile id="117" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_bar_health" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="140" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 272, &quot;y&quot;: 1504, &quot;w&quot;: 192, &quot;h&quot;: 35}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Bar_Health.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="214.2" y="351.8" width="825.5" height="275.2" />
    </objectgroup>
  </tile>
  <tile id="118" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_bar_mana" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="140" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 468, &quot;y&quot;: 1504, &quot;w&quot;: 192, &quot;h&quot;: 32}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Bar_Mana.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="214.2" y="351.8" width="825.5" height="275.2" />
    </objectgroup>
  </tile>
  <tile id="119" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_bag" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1055, &quot;y&quot;: 1027, &quot;w&quot;: 128, &quot;h&quot;: 125}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Bag.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="120" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_empty" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 464, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 121}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Empty.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="121" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_settings" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1770, &quot;y&quot;: 1027, &quot;w&quot;: 128, &quot;h&quot;: 123}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Settings.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="122" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_sword_01" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1506, &quot;y&quot;: 1027, &quot;w&quot;: 128, &quot;h&quot;: 124}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Sword01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="123" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_sword_02" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1187, &quot;y&quot;: 1027, &quot;w&quot;: 128, &quot;h&quot;: 125}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Sword02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="124" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_sword_03" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 200, &quot;y&quot;: 1157, &quot;w&quot;: 128, &quot;h&quot;: 122}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Sword03.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="125" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_button_wall" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1638, &quot;y&quot;: 1027, &quot;w&quot;: 128, &quot;h&quot;: 124}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Button_Wall.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="0.0" width="1203.8" height="802.6" />
    </objectgroup>
  </tile>
  <tile id="126" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_map_01" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1527, &quot;y&quot;: 895, &quot;w&quot;: 192, &quot;h&quot;: 127}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_Map01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="127" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_map_02" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1648, &quot;y&quot;: 1157, &quot;w&quot;: 192, &quot;h&quot;: 113}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_Map02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="128" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_parchment_01" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1056, &quot;y&quot;: 1157, &quot;w&quot;: 192, &quot;h&quot;: 117}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_Parchment01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="129" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_parchment_02" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 4, &quot;w&quot;: 192, &quot;h&quot;: 166}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_Parchment02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="130" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_parchment_03" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 1356, &quot;w&quot;: 152, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_Parchment03.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="131" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_stone" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1799, &quot;y&quot;: 1157, &quot;w&quot;: 156, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_Stone.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="132" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_panel_stone_purple" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 1283, &quot;w&quot;: 192, &quot;h&quot;: 112}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Panel_StonePurple.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="25.1" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="133" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_slot_bow" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 893, &quot;y&quot;: 763, &quot;w&quot;: 120, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Slot_Bow.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="0.0" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="134" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_slot_swords" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 864, &quot;y&quot;: 895, &quot;w&quot;: 98, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Panels_And_Buttons/Slot_Swords.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="0.0" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="135" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_coin_01" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 264, &quot;y&quot;: 763, &quot;w&quot;: 125, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Coin_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="136" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_coin_02" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1140, &quot;y&quot;: 763, &quot;w&quot;: 119, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Coin_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="137" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_gem_01" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1820, &quot;y&quot;: 895, &quot;w&quot;: 128, &quot;h&quot;: 126}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Gem_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="138" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_gem_02" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1875, &quot;y&quot;: 626, &quot;w&quot;: 128, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Gem_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="139" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_gem_03" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1351, &quot;y&quot;: 895, &quot;w&quot;: 87, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Gem_03.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="140" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_heart_red_02" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1297, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 110}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Heart_Red02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="141" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_heart_red_03" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="32" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1429, &quot;y&quot;: 1283, &quot;w&quot;: 128, &quot;h&quot;: 110}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/UI/Icons/Heart_Red03.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1254" height="1203.8" />
    </objectgroup>
  </tile>
  <tile id="142" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_ground_impact" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1251, &quot;y&quot;: 1157, &quot;w&quot;: 187, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Ground_Impact.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="225.7" width="1203.8" height="401.3" />
    </objectgroup>
  </tile>
  <tile id="143" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_rock_impact_01" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 1157, &quot;w&quot;: 192, &quot;h&quot;: 122}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Rock_Impact_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="225.7" width="1203.8" height="401.3" />
    </objectgroup>
  </tile>
  <tile id="144" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_rock_impact_02" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1716, &quot;y&quot;: 484, &quot;w&quot;: 192, &quot;h&quot;: 134}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Rock_Impact_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="25.1" y="225.7" width="1203.8" height="401.3" />
    </objectgroup>
  </tile>
  <tile id="145" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_fire_burst_01" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 610, &quot;y&quot;: 338, &quot;w&quot;: 192, &quot;h&quot;: 141}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Fire_Burst_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="298.7" y="189.2" width="656.6" height="437.8" />
    </objectgroup>
  </tile>
  <tile id="146" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_fire_burst_02" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="92" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 402, &quot;y&quot;: 484, &quot;w&quot;: 192, &quot;h&quot;: 137}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Fire_Burst_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="312.9" y="208.3" width="628.1" height="418.7" />
    </objectgroup>
  </tile>
  <tile id="147" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_ice_burst_01" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 537, &quot;y&quot;: 1742, &quot;w&quot;: 192, &quot;h&quot;: 178}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Ice_Burst_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="298.7" y="189.2" width="656.6" height="437.8" />
    </objectgroup>
  </tile>
  <tile id="148" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_ice_crystal_01" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="84" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 728, &quot;y&quot;: 1157, &quot;w&quot;: 192, &quot;h&quot;: 119}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Ice_Crystal_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="283.1" y="168.4" width="687.9" height="458.6" />
    </objectgroup>
  </tile>
  <tile id="149" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_ice_crystal_02" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1227, &quot;y&quot;: 1399, &quot;w&quot;: 192, &quot;h&quot;: 91}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Ice_Crystal_02.png" width="1536" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="30.7" y="20.5" width="1474.6" height="491.5" />
    </objectgroup>
  </tile>
  <tile id="150" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_ice_splash" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="92" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 446, &quot;y&quot;: 1399, &quot;w&quot;: 192, &quot;h&quot;: 98}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Ice_Splash.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="312.9" y="208.3" width="628.1" height="418.7" />
    </objectgroup>
  </tile>
  <tile id="151" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_blue_arc_01" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="76" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1626, &quot;y&quot;: 1157, &quot;w&quot;: 169, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Blue_Arc_01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="246.9" y="120.1" width="760.3" height="506.9" />
    </objectgroup>
  </tile>
  <tile id="152" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_blue_arc_02" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="80" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 680, &quot;y&quot;: 174, &quot;w&quot;: 192, &quot;h&quot;: 153}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Blue_Arc_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="265.9" y="145.5" width="722.3" height="481.5" />
    </objectgroup>
  </tile>
  <tile id="153" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_blue_sweep" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 705, &quot;y&quot;: 1283, &quot;w&quot;: 192, &quot;h&quot;: 110}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Blue_Sweep.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="298.7" y="189.2" width="656.6" height="437.8" />
    </objectgroup>
  </tile>
  <tile id="154" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_gold_arc_02" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="82" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1442, &quot;y&quot;: 1157, &quot;w&quot;: 180, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Gold_Arc_02.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="274.6" y="157.2" width="704.7" height="469.8" />
    </objectgroup>
  </tile>
  <tile id="155" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_gold_sweep" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="90" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 200, &quot;y&quot;: 1283, &quot;w&quot;: 192, &quot;h&quot;: 111}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Gold_Sweep.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="306.0" y="199.0" width="642.0" height="428.0" />
    </objectgroup>
  </tile>
  <tile id="156" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_dust_trail" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="78" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1709, &quot;y&quot;: 1399, &quot;w&quot;: 192, &quot;h&quot;: 74}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Dust_Trail.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="256.6" y="133.1" width="740.8" height="493.9" />
    </objectgroup>
  </tile>
  <tile id="157" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_smoke_small" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 642, &quot;y&quot;: 1399, &quot;w&quot;: 192, &quot;h&quot;: 95}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Smoke_Small.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="202.1" y="60.5" width="849.8" height="566.5" />
    </objectgroup>
  </tile>
  <tile id="158" type="vfx">
    <properties>
      <property name="assetId" type="string" value="vfx_star_sparks_01" />
      <property name="category" type="string" value="vfx" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="84" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 76, &quot;y&quot;: 1504, &quot;w&quot;: 192, &quot;h&quot;: 58}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/VFX/Static_Elements/Star_Sparks_01.png" width="1774" height="887" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="0.0" width="1774" height="648.8" />
    </objectgroup>
  </tile>
  <tile id="159" type="enemies">
    <properties>
      <property name="assetId" type="string" value="ref_enemy_boar" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="74" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1722, &quot;y&quot;: 711, &quot;w&quot;: 176, &quot;h&quot;: 132}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Boars/Boar_Pose01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="236.6" y="633.1" width="780.9" height="520.6" />
    </objectgroup>
  </tile>
  <tile id="160" type="enemies">
    <properties>
      <property name="assetId" type="string" value="ref_enemy_goblin" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="62" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1810, &quot;y&quot;: 854, &quot;w&quot;: 176, &quot;h&quot;: 108}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Goblins/Goblin_Pose01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="161.0" y="532.4" width="932.0" height="621.3" />
    </objectgroup>
  </tile>
  <tile id="161" type="enemies">
    <properties>
      <property name="assetId" type="string" value="ref_enemy_mushroom" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="54" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1308, &quot;y&quot;: 392, &quot;w&quot;: 176, &quot;h&quot;: 157}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Mushrooms/Mushroom_Pose01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="92.0" y="440.3" width="1070.1" height="713.4" />
    </objectgroup>
  </tile>
  <tile id="162" type="enemies">
    <properties>
      <property name="assetId" type="string" value="ref_enemy_skeleton" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 884, &quot;y&quot;: 203, &quot;w&quot;: 176, &quot;h&quot;: 165}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Skeletons/Skeleton_Pose01.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="551.8" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="163" type="enemies">
    <properties>
      <property name="assetId" type="string" value="ref_boss_crimson_knight" />
      <property name="category" type="string" value="enemies" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1488, &quot;y&quot;: 392, &quot;w&quot;: 224, &quot;h&quot;: 152}" />
    </properties>
    <image source="../../../../Assets/NLI_SoftFantasy_ARPG/Sprites/Boss/Crimson_Knight_Large_Pose.png" width="1254" height="1254" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="175.6" y="551.8" width="902.9" height="601.9" />
    </objectgroup>
  </tile>
  <tile id="164" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_wall_cracked" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 711, &quot;w&quot;: 160, &quot;h&quot;: 139}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Dungeon_Cracked_Wall.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="165.1" y="479.5" width="693.9" height="462.6" />
    </objectgroup>
  </tile>
  <tile id="165" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_door_locked" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="80" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.96" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 909, &quot;y&quot;: 1742, &quot;w&quot;: 125, &quot;h&quot;: 176}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Dungeon_Door_Locked.png" width="864" height="1152" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="183.2" y="774.1" width="497.7" height="331.8" />
    </objectgroup>
  </tile>
  <tile id="166" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_door_boss" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="84" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.96" />
      <property name="atlasPage" type="string" value="dungeon-atlas-0.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 445, &quot;y&quot;: 1356, &quot;w&quot;: 120, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Dungeon_Door_Boss.png" width="864" height="1152" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="195.0" y="789.9" width="474.0" height="316.0" />
    </objectgroup>
  </tile>
  <tile id="167" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_wall_corner" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.88" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1651, &quot;y&quot;: 203, &quot;w&quot;: 154, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Dungeon_Wall_Corner_L.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="143.4" y="409.6" width="737.3" height="491.5" />
    </objectgroup>
  </tile>
  <tile id="168" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_wall_tjunction" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.88" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 854, &quot;w&quot;: 192, &quot;h&quot;: 128}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Dungeon_Wall_TJunction.png" width="1152" height="864" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="358.1" width="1152" height="402.2" />
    </objectgroup>
  </tile>
  <tile id="169" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_palm_tree" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="114" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1080, &quot;y&quot;: 1479, &quot;w&quot;: 192, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Palm_Tree.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="98.1" y="410.7" width="827.8" height="551.9" />
    </objectgroup>
  </tile>
  <tile id="170" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_beach_driftwood" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="74" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 278, &quot;y&quot;: 711, &quot;w&quot;: 176, &quot;h&quot;: 138}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Beach_Driftwood_Shells.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="193.2" y="496.5" width="637.6" height="425.1" />
    </objectgroup>
  </tile>
  <tile id="171" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_forest_hollow_log" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="118" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1480, &quot;y&quot;: 4, &quot;w&quot;: 224, &quot;h&quot;: 190}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Forest_Hollow_Log.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="112.1" y="655.0" width="799.8" height="266.6" />
    </objectgroup>
  </tile>
  <tile id="172" type="nature">
    <properties>
      <property name="assetId" type="string" value="prop_forest_glow_mushrooms" />
      <property name="category" type="string" value="nature" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1809, &quot;y&quot;: 203, &quot;w&quot;: 146, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Forest_Glow_Mushrooms.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="143.4" y="450.6" width="737.3" height="491.5" />
    </objectgroup>
  </tile>
  <tile id="173" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_forest_shrine" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1151, &quot;y&quot;: 4, &quot;w&quot;: 146, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Forest_Stone_Shrine.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="243.9" y="605.1" width="536.2" height="357.5" />
    </objectgroup>
  </tile>
  <tile id="174" type="buildings">
    <properties>
      <property name="assetId" type="string" value="prop_mountain_cave_arch" />
      <property name="category" type="string" value="buildings" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="148" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.94" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 4, &quot;w&quot;: 256, &quot;h&quot;: 195}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Mountain_Cave_Arch.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="193.2" y="537.5" width="637.6" height="425.1" />
    </objectgroup>
  </tile>
  <tile id="175" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_mountain_minecart" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="84" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 428, &quot;y&quot;: 203, &quot;w&quot;: 192, &quot;h&quot;: 170}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Mountain_MineCart.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="231.1" y="567.6" width="561.7" height="374.5" />
    </objectgroup>
  </tile>
  <tile id="176" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_interior_hearth" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="112" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 660, &quot;y&quot;: 1479, &quot;w&quot;: 210, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_Hearth.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="90.7" y="661.2" width="842.6" height="280.9" />
    </objectgroup>
  </tile>
  <tile id="177" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_interior_bookshelf" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1649, &quot;y&quot;: 1479, &quot;w&quot;: 156, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_Bookshelf.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="584.6" width="1024" height="357.5" />
    </objectgroup>
  </tile>
  <tile id="178" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_interior_counter" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="132" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1391, &quot;y&quot;: 556, &quot;w&quot;: 256, &quot;h&quot;: 143}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_ShopCounter.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="154.6" y="683.3" width="714.9" height="238.3" />
    </objectgroup>
  </tile>
  <tile id="179" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_interior_bed" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="84" />
      <property name="tileFootprint" type="string" value="[1, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 1707, &quot;w&quot;: 150, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_Bed.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="231.1" y="172.6" width="561.7" height="749.0" />
    </objectgroup>
  </tile>
  <tile id="180" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_interior_table_set" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="96" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.88" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1064, &quot;y&quot;: 203, &quot;w&quot;: 224, &quot;h&quot;: 161}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_TableSet.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="20.5" y="245.7" width="983.0" height="655.4" />
    </objectgroup>
  </tile>
  <tile id="181" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_interior_doormat" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="72" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 282, &quot;y&quot;: 1399, &quot;w&quot;: 160, &quot;h&quot;: 100}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_Doormat.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="184.3" y="75.1" width="655.4" height="436.9" />
    </objectgroup>
  </tile>
  <tile id="182" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_forge_furnace" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="132" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1231, &quot;y&quot;: 1240, &quot;w&quot;: 256, &quot;h&quot;: 227}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_ForgeFurnace.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="154.6" y="445.0" width="714.9" height="476.6" />
    </objectgroup>
  </tile>
  <tile id="183" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_forge_anvil" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="68" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 828, &quot;y&quot;: 4, &quot;w&quot;: 158, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_Anvil.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="165.1" y="459.0" width="693.9" height="462.6" />
    </objectgroup>
  </tile>
  <tile id="184" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_weapon_rack" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 1479, &quot;w&quot;: 216, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_WeaponRack.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="584.6" width="1024" height="357.5" />
    </objectgroup>
  </tile>
  <tile id="185" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_inn_stove" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="88" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1276, &quot;y&quot;: 1479, &quot;w&quot;: 188, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_KitchenStove.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="243.9" y="564.1" width="536.2" height="357.5" />
    </objectgroup>
  </tile>
  <tile id="186" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_potted_plant" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="48" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 147, &quot;y&quot;: 392, &quot;w&quot;: 137, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_PottedPlant.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="20.5" y="286.7" width="983.0" height="655.4" />
    </objectgroup>
  </tile>
  <tile id="187" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_inn_bar" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="140" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1131, &quot;y&quot;: 556, &quot;w&quot;: 256, &quot;h&quot;: 143}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_TavernBar.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="174.9" y="696.9" width="674.1" height="224.7" />
    </objectgroup>
  </tile>
  <tile id="188" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_inn_banquet_table" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="128" />
      <property name="tileFootprint" type="string" value="[2, 2]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.88" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 624, &quot;y&quot;: 203, &quot;w&quot;: 256, &quot;h&quot;: 165}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_BanquetTable.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="143.4" y="409.6" width="737.3" height="491.5" />
    </objectgroup>
  </tile>
  <tile id="189" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_inn_cask_rack" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="92" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 442, &quot;y&quot;: 1479, &quot;w&quot;: 214, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_CaskRack.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="0.0" y="600.2" width="1024" height="341.9" />
    </objectgroup>
  </tile>
  <tile id="190" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_inn_chandelier" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="72" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 232, &quot;y&quot;: 203, &quot;w&quot;: 192, &quot;h&quot;: 171}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Interior_Chandelier.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="184.3" y="75.1" width="655.4" height="436.9" />
    </objectgroup>
  </tile>
  <tile id="191" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_brazier_unlit" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="52" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1672, &quot;y&quot;: 4, &quot;w&quot;: 125, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Dungeon_Brazier_Unlit.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="58.3" y="337.2" width="907.4" height="604.9" />
    </objectgroup>
  </tile>
  <tile id="192" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_portrait_hero" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 4, &quot;y&quot;: 174, &quot;w&quot;: 112, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/UI_Portrait_Hero.png" width="512" height="512" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.7" y="10.2" width="368.6" height="245.8" />
    </objectgroup>
  </tile>
  <tile id="193" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_portrait_elder" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 539, &quot;y&quot;: 4, &quot;w&quot;: 160, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/UI_Portrait_Elder.png" width="512" height="512" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.7" y="10.2" width="368.6" height="245.8" />
    </objectgroup>
  </tile>
  <tile id="194" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_portrait_shopkeeper" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1408, &quot;y&quot;: 4, &quot;w&quot;: 129, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/UI_Portrait_Shopkeeper.png" width="512" height="512" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.7" y="10.2" width="368.6" height="245.8" />
    </objectgroup>
  </tile>
  <tile id="195" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_portrait_blacksmith" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 703, &quot;y&quot;: 4, &quot;w&quot;: 143, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/UI_Portrait_Blacksmith.png" width="512" height="512" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.7" y="10.2" width="368.6" height="245.8" />
    </objectgroup>
  </tile>
  <tile id="196" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_portrait_villager" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 120, &quot;y&quot;: 174, &quot;w&quot;: 107, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/UI_Portrait_Villager.png" width="512" height="512" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.7" y="10.2" width="368.6" height="245.8" />
    </objectgroup>
  </tile>
  <tile id="197" type="ui">
    <properties>
      <property name="assetId" type="string" value="ui_portrait_townguard" />
      <property name="category" type="string" value="ui" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="64" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-1.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1137, &quot;y&quot;: 4, &quot;w&quot;: 134, &quot;h&quot;: 160}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/UI_Portrait_TownGuard.png" width="512" height="512" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="71.7" y="10.2" width="368.6" height="245.8" />
    </objectgroup>
  </tile>
  <tile id="198" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_sanctum_altar" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="124" />
      <property name="tileFootprint" type="string" value="[2, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.9" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1708, &quot;y&quot;: 4, &quot;w&quot;: 256, &quot;h&quot;: 187}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Sanctum_Altar.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="131.4" y="667.9" width="761.1" height="253.7" />
    </objectgroup>
  </tile>
  <tile id="199" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_sanctum_window" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="74" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.5" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1468, &quot;y&quot;: 1479, &quot;w&quot;: 177, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Sanctum_SunbeamWindow.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="193.2" y="86.9" width="637.6" height="425.1" />
    </objectgroup>
  </tile>
  <tile id="200" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_sanctum_statue" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="76" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-2.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 158, &quot;y&quot;: 1707, &quot;w&quot;: 136, &quot;h&quot;: 224}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Sanctum_SaveStatue.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="201.6" y="528.2" width="620.9" height="413.9" />
    </objectgroup>
  </tile>
  <tile id="201" type="props">
    <properties>
      <property name="assetId" type="string" value="prop_sanctum_pillar" />
      <property name="category" type="string" value="props" />
      <property name="role" type="string" value="sprite" />
      <property name="displayWidth" type="float" value="58" />
      <property name="tileFootprint" type="string" value="[1, 1]" />
      <property name="pivotX" type="float" value="0.5" />
      <property name="pivotY" type="float" value="0.92" />
      <property name="atlasPage" type="string" value="dungeon-atlas-3.png" />
      <property name="atlasRect" type="string" value="{&quot;x&quot;: 1301, &quot;y&quot;: 4, &quot;w&quot;: 99, &quot;h&quot;: 192}" />
    </properties>
    <image source="../../../../Assets/NLI_Prototype_Kit/Sprites/Prop_Sanctum_Pillar.png" width="1024" height="1024" />
    <objectgroup draworder="index" id="2">
      <object id="1" name="collider" x="105.2" y="399.7" width="813.6" height="542.4" />
    </objectgroup>
  </tile>
</tileset>
