import { buildMapsFromText } from './mapBuilders.ts'

export const INTERMEDIATE_MAPS = buildMapsFromText(
  'intermediate',
  `
7|Twin Bridge Creek|marsh|204|12,0,0|-h|twin|2|0,-5,0,5
-16,-4 -10,-4 -10,-8 -4,-8 -4,-2 4,-2 4,-8 8,-8 8,0 10,0 ; -16,4 -10,4 -10,8 -4,8 -4,2 4,2 4,8 8,8 8,0 10,0
-7,-4:crypt 6,-4:fountain 6,4:tree -7,4:tree 3,0:lamp -1,-3:lamp -3,-5:grave -3,5:grave
Two mossy bog lanes cross wooden bridges over a glowing emerald creek.
Guard the twin bridges—Spirit Lantern & Belfry combos on the east bank hit both!
===
8|Moat Island Manor|moonlit|205|0,0,-6|0|courtyard|2|-4,-2,-4,3 4,-2,4,3 -4,3,4,3
-16,6 -12,6 -12,-2 -6,-2 -6,2 -2,2 -2,-2 0,-2 0,-4 ; 16,6 12,6 12,-2 6,-2 6,2 2,2 2,-2 0,-2 0,-4
-4,-4:fountain 4,-4:crypt -7,-4:tree 7,-4:tree 0,0:lamp -2,5:grave 2,5:grave 0,5:lamp
A moonlit castle moat wraps a fortified central island crossed by two bridges.
Pack your strongest towers onto the moat island for 360-degree fire!
===
9|Clover Overpass|autumn|206|12,0,4|pi|twin|1|-|-2,2:ns:0,3
-16,-4 -10,-4 -10,-8 -2,-8 -2,8 -10,8 -10,2 6,2 6,-8 12,-8 12,2
-3,-2:fountain 2,4:crypt -7,-4:tree -7,4:tree 1,-2:tree 1,4:lamp 1,-4:lamp -3,3:hedge
An autumn orchard clover crossing a tall timber-and-stone viaduct bridge.
Seance Shrine + Banshee Chime beside the viaduct hit both upper & lower lanes!
===
10|Frostbite Viaduct|winter|210|12,0,0|-h|twin|2|-|-2,0:ns:0,1
-16,-8 -2,-8 -2,6 8,6 8,0 10,0 ; -16,2 -12,2 -12,8 -6,8 -6,0 10,0
2,-3:fountain -7,-2:crypt 6,-4:tree 6,4:tree 2,2:lamp -4,2:lamp -7,4:grave 2,-5:grave
Two snowy lanes intersect at a towering stone viaduct before merging at the east yard.
Build around the viaduct crossing & eastern merge to hit both frosty lanes at once!
===
11|Sunken Crypt Basin|crypt|211|0,0,6|pi|courtyard|2|-5,-1,-3,0 3,-1,5,0
-16,-8 -2,-8 -2,-4 -14,-4 -14,2 0,2 0,4 ; 16,-8 2,-8 2,-4 14,-4 14,2 0,2 0,4
0,-1:fountain -4,4:crypt -7,4:tree 7,4:tree -3,2:lamp 3,2:lamp -6,2:grave 6,2:grave
Twin spectral pools divide mirrored crypt avenues converging on a southern sanctuary.
Fortify the central stone terrace between the sunken pools to guard both wings!
===
12|Orchard Crossroads|autumn|212|12,0,-6|-h|hill|2|-5,-5,-5,5|2,4:ew:0,2
-16,-4 -6,-4 -6,4 8,4 8,-6 10,-6 ; -16,8 -8,8 -8,10 2,10 2,-6 10,-6
-2,-3:fountain 6,4:crypt -7,-4:tree 7,2:tree -2,3:lamp 6,0:lamp -7,1:grave 3,4:grave
Two harvest lanes cross an autumn creek before intersecting at an east-west stone bridge.
Plague Alchemists & Aether Coils at the east overpass shred both merging lanes!
`,
)
