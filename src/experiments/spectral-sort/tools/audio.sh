#!/bin/zsh
# Compresses the long effects. Short effects stay WAV, because MP3 adds a delay at the start.
cd ${0:a:h}/../game/audio
for f in *.wav; do case $f in pop_*|fire*|join*|swap*|miss*|clash*|click*|back*|star_*) ;; *) ffmpeg -v error -y -i $f -ac 1 -b:a 80k -map_metadata -1 ${f:r}.mp3 && rm $f;; esac; done
du -ch * | tail -1
