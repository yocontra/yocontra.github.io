#!/bin/zsh
# Compresses the long effects and the music. Short effects stay WAV, because MP3 adds a delay at the start.
cd ${0:a:h}/../game/audio
for f in *.wav; do case $f in pop_*|fire*|join*|swap*|miss*|clash*|click*|back*|star_*) ;; *) ffmpeg -v error -y -i $f -ac 1 -b:a 80k -map_metadata -1 ${f:r}.mp3 && rm $f;; esac; done
for p in waltz:music_menu apparish:music_a hollows:music_b cathedral:music_c; do ffmpeg -v error -y -i ${1}/bg_${p%%:*}.mp3 -ac 1 -ar 32000 -b:a 48k -map_metadata -1 ${p##*:}.mp3; done
du -ch * | tail -1
