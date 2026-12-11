import { buildMapsFromText } from './mapBuilders.ts'

export const ADVANCED_MAPS = buildMapsFromText(
  'advanced',
  `
13|Double Canal Estate|winter|307|14,0,0|-h|twin|2|-4,-5,-4,5 3,-5,3,5
-16,-8 -12,-8 -12,-4 -2,-4 -2,-8 8,-8 8,-2 10,-2 10,0 12,0 ; -16,8 -12,8 -12,4 -2,4 -2,8 8,8 8,2 10,2 10,0 12,0
-6,0:crypt 0,0:fountain 0,-3:lamp 0,3:lamp 6,-4:tree 6,4:tree 1,0:hedge 7,-5:grave
Two frozen canals divide the snowy yard into three tight bridge islands.
Long-range Aether Coils & Silver Marksmen shoot right across both icy canals!
===
14|Crimson Courtyard|crimson|308|0,0,-8|0|courtyard|2
-14,8 -14,-6 -10,-6 -10,8 -4,8 -4,-2 0,-2 0,-6 ; 14,8 14,-6 10,-6 10,8 4,8 4,-2 0,-2 0,-6
0,2:fountain -4,-4:crypt 4,-4:crypt -6,0:lamp 6,0:lamp -4,1:grave 4,1:grave 0,5:lamp
Mirrored twin labyrinths climb toward a blood-moon courtyard mansion.
Upgrade center-plaza towers to Level 3+ so they cover both wings.
===
15|Bog Labyrinth|marsh|309|14,0,-2|-h|hill|2|-5,-2,-3,0 1,1,3,3 2,-4,4,-3
-16,-8 -10,-8 -10,4 -2,4 -2,-6 0,-6 0,-2 12,-2 ; -6,10 -6,8 8,8 8,0 10,0 10,-2 12,-2
-7,-1:tree -7,1:crypt -1,0:lamp 6,3:fountain 6,-4:tree 6,5:grave -7,4:grave 3,0:lamp
Glowing swamp lagoons force ghosts onto asymmetric braided lanes.
South lane ghosts arrive fast—set target rules to FIRST near the porch!
===
16|Moonlit Causeway|moonlit|316|0,0,-8|0|courtyard|2|-7,0,-4,1 -1,0,1,1 4,0,7,1
-16,8 -10,8 -10,6 -6,6 -6,-6 -4,-6 -4,-2 0,-2 0,-6 ; 16,8 10,8 10,6 6,6 6,-6 4,-6 4,-2 0,-2 0,-6
-6,-3:crypt 6,-3:crypt 0,4:fountain -7,-4:tree 7,-4:tree -2,3:lamp 2,3:lamp 0,5:grave
Three shimmering lake basins force twin lanes across narrow stone causeways to the north keep.
Lock down the northern stone promenade where both causeway lanes funnel together!
===
17|Harvest Double-Bridge|autumn|317|14,0,0|-h|twin|2|-|-6,0:ns:0,1 4,0:ew:1,1
-16,-6 -6,-6 -6,6 4,6 4,-6 10,-6 10,0 12,0 ; -16,0 -2,0 12,0
-1,-3:fountain -1,4:crypt 6,4:tree -7,4:tree -1,2:lamp 6,-4:lamp 3,5:grave -6,-5:grave
Two braided autumn viaducts weave over and under each other in a double-bridge gauntlet.
Twin overpasses! Place Belfries & Lanterns beside both bridges for massive double coverage.
===
18|Glacier Switchyard|winter|318|14,0,6|-h|hill|3|-2,-5,-2,2
-16,-8 -8,-8 -8,-4 6,-4 6,6 12,6 ; -16,0 10,0 10,6 12,6 ; -16,8 0,8 0,6 12,6
0,-4:crypt 6,-3:fountain -6,2:tree 7,-4:tree 1,2:lamp 4,-1:lamp -6,-1:grave 3,5:grave
Three icy lanes cross a frozen northern fissure and converge on the southeast sanctuary.
Three lanes merge along the south avenue—stack Alchemists & Culverins on the final stretch!
`,
)
