import { buildMapsFromText } from './mapBuilders.ts'

export const EXPERT_MAPS = buildMapsFromText(
  'expert',
  `
19|Three-Gate Siege|crypt|410|12,0,0|-h|courtyard|3
-16,0 -10,0 -10,2 -6,2 -6,-2 4,-2 4,0 10,0 ; -12,-10 -12,-8 -2,-8 -2,-6 4,-6 4,0 10,0 ; -12,10 -12,8 -2,8 -2,6 4,6 4,0 10,0
-7,-3:crypt -7,3:crypt 0,-2:lamp 0,2:lamp -1,1:fountain 6,-4:tree 6,4:tree 6,-5:grave
Three cursed portals strike from west, north, and south at once.
Three gates! Lock down the east choke point before expanding outward.
===
20|Blood-Moon Gauntlet|crimson|411|12,0,0|-h|twin|2|-8,0,3,0
-16,-6 -6,-6 -6,-4 4,-4 4,-6 8,-6 8,0 10,0 ; -16,6 -6,6 -6,4 4,4 4,6 8,6 8,0 10,0
7,-4:tree 7,4:tree -1,-4:crypt -1,4:crypt 3,-1:lamp 3,1:lamp -7,-5:grave -7,5:grave
A crimson river splits two fast, relentless sprint lanes.
Two fast lanes! Chilling Belfries + Shock Bell are essential on both banks.
===
21|Catacomb Citadel|crypt|412|0,0,0|0|courtyard|4|-3,-5,-3,5 3,-5,3,5
-16,-8 -12,-8 -12,-2 -8,-2 -8,-8 -4,-8 -4,4 0,4 0,2 ; 16,-8 12,-8 12,-2 8,-2 8,-8 4,-8 4,4 0,4 0,2 ; -16,8 -12,8 -12,2 -8,2 -8,6 -4,6 -4,4 0,4 0,2 ; 16,8 12,8 12,2 8,2 8,6 4,6 4,4 0,4 0,2
-7,0:crypt 7,0:crypt 0,-4:fountain 0,4:fountain -5,-5:lamp 5,-5:lamp -5,5:lamp 5,5:lamp
Four corner gates assault your central fortress across a spectral moat.
Ultimate 4-way siege! Build a Seance Shrine core to supercharge all 4 bridges.
===
22|Mire Convergence|marsh|422|12,0,0|-h|twin|3|-3,-5,-3,5 2,0,2,2
-16,-8 -10,-8 -10,-6 0,-6 0,-4 8,-4 8,0 10,0 ; -16,0 -10,0 -10,-2 -4,-2 -4,2 8,2 8,0 10,0 ; -16,8 -10,8 -10,6 2,6 2,8 8,8 8,0 10,0
-7,-2:crypt -7,2:fountain 6,-4:tree 6,4:tree -4,-2:lamp -4,2:lamp 0,-5:grave 0,5:grave
Three fast swamp lanes race across glowing marsh canals for the east sanctuary.
The center lane zigzags over both canals! Hold the east canal & the merge by the sanctuary.
===
23|Eclipse Overpass|crimson|423|0,0,-6|0|courtyard|3|-|0,4:ns:2,3
-16,-2 -6,-2 -6,4 4,4 4,-2 0,-2 0,-4 ; 16,-2 10,-2 10,6 4,6 4,-2 0,-2 0,-4 ; -16,6 -10,6 -10,10 0,10 0,-4
-5,-3:crypt 7,-3:fountain 7,4:tree -7,-4:tree -2,-1:lamp 3,-1:lamp 7,1:grave -6,4:grave
Three ruthless crimson portals storm the northern sanctuary—one charging straight over a stone viaduct.
Watch the south lane racing straight over the viaduct—freeze & burst early!
===
24|Grand Obsidian Keep|moonlit|424|0,0,0|0|courtyard|4|-5,-3,-5,3 5,-3,5,3 -4,-3,4,-3 -4,3,4,3
-16,8 -12,8 -12,0 -4,0 -4,4 0,4 0,2 ; 16,-8 12,-8 12,0 4,0 4,4 0,4 0,2 ; -12,-10 0,-10 0,-4 -4,-4 -4,4 0,4 0,2 ; 12,10 -6,10 -6,4 0,4 0,2
-7,-1:crypt 7,1:crypt -7,-3:fountain 7,3:fountain -7,1:lamp 7,-1:lamp -5,4:grave 3,4:grave
Four cardinal gates assault a central moated island keep across four wooden drawbridges.
The ultimate 4-bridge fortress! Pack the inner moat island with Seance Shrine & Elixir Brewer auras.
`,
)
