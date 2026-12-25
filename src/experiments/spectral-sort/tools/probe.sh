#!/bin/zsh
# Plays all levels with two bots in four processes and prints one line for each level.
T=${0:a:h}; N=$T/../game; cd $(mktemp -d); trap "rm -rf $PWD" EXIT
for i in 0 1 2 3; do
  d=probe_$i; mkdir -p $d/data $d/sim; cp $T/probe/main.as $T/probe/rive.yaml $d/; cp $N/sim/{rng,track,events,line,sim,bot}.as $d/sim/; cp $N/data/{levels,shapes,rooms,models}.as $d/data/
  (cd $d && rive . --screenshot --advance=1s --viewport=64x64 --arg from=$((i*15)) --arg to=$((i*15+15)) "$@" > log.txt 2>&1) &
done; wait
cat probe_?/log.txt | grep -oE 'LV [0-9]+ .*' | sort -k2n | sed -E 's/ \| (good|slow)/ |/g; s/LV //; s/ far/ f/g; s/\.0//g' > table.txt; pr -2 -t -w 110 -l 30 table.txt
grep -hE 'error|trap' probe_?/log.txt | cut -c1-160 | head -5
