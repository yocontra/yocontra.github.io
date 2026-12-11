import { buildMapsFromText } from './mapBuilders.ts'

export const BEGINNER_MAPS = buildMapsFromText(
  'beginner',
  `
1|Lantern Bridge|moonlit|101|14,0,-6|-h|hill|1|-|0,0:ns:0,3
-16,4 -12,4 -12,-6 0,-6 0,6 -8,6 -8,0 8,0 8,-6 12,-6
3,3:fountain 6,3:crypt -7,-4:tree 7,1:tree -7,4:grave 2,-4:lamp -3,-2:lamp -4,-5:grave
A grand figure-8 estate with a stone arch overpass crossing the main road.
Build around the stone bridge to strike ghosts going both over and under!
===
2|Pumpkin Switchback|autumn|102|14,0,-8|0|hill|1
-16,8 -12,8 -12,-8 -4,-8 -4,8 4,8 4,-8 10,-8 10,6 14,6 14,-6
0,0:fountain -4,0:crypt -4,-2:tree -4,2:tree -8,1:grave 0,-3:lamp 0,3:lamp 3,5:grave
Four long harvest hairpins winding past glowing autumn orchards.
Build inside the hairpin pockets so towers cover 3 parallel lanes.
===
3|Frozen Spiral|winter|103|0,0,0|-h|courtyard|1
-16,-8 14,-8 14,8 -12,8 -12,-4 8,-4 8,4 -6,4 -6,0 -2,0
-8,2:crypt -7,4:grave 8,-5:grave 8,5:grave -8,-1:lamp 5,0:grave 0,-3:lamp 0,3:lamp
An inward snowy snail spiral circling your central frost-covered home.
Place towers on the inner ring to fire outward across every turn.
===
4|Willow Pond Loop|marsh|104|14,0,-6|-h|hill|1|-2,-1,1,1 0,2,0,5
-16,8 -12,8 -12,-8 -6,-8 -6,6 8,6 8,-6 12,-6
-5,-1:crypt 2,-4:fountain -7,-4:tree 6,4:tree -5,3:lamp 2,1:lamp 6,1:grave -2,-4:grave
A winding marshland lane circles a glowing lily pond and crosses a timber creek bridge.
Line the pond banks with Belfries & Lanterns to cover both sides of the loop!
===
5|Crimson Promenade|crimson|105|14,0,6|-h|twin|1
-16,-8 12,-8 12,-2 -12,-2 -12,6 12,6
0,-3:fountain 0,1:crypt -7,1:tree 7,-3:tree -4,-3:lamp 4,1:lamp -4,5:grave 4,5:grave
Three sweeping grand avenues under a blood moon with wide straightaways and sharp turns.
Aim Soul Culverins straight down the three long avenues to pierce entire columns!
===
6|Crypt Cloister|crypt|106|14,0,-8|-h|courtyard|1|-|0,0:ew:0,4
-16,-6 0,-6 0,8 -10,8 -10,0 10,0 10,-8 12,-8
-3,2:fountain 3,3:crypt 7,3:tree -7,3:tree 3,-2:lamp -3,-2:lamp 7,1:grave -7,-5:grave
An ancient ashen cloister where an east-west stone viaduct arches over the courtyard lane.
Tuck Spirit Lanterns & Alchemists beside the central viaduct to strike both decks!
`,
)
