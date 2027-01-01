# sheet.sh scene out : puts a scene's renders over flat sky colours to judge them
cd "$(dirname "$0")/land/raw"; i=(); f=""; n=0; l=""
for p in low_am:0xf0a8a0 day:0x9cc4ee low_pm:0xffa868 dusk:0x8a4a78 night:0x16244c; do k=${p%%:*}; [ -f $1-$k.png ] || continue
i+=(-f lavfi -i "color=c=${p##*:}:s=960x540" -i $1-$k.png); f+="[$((2*n+1))]scale=960:540[s$n];[$((2*n))][s$n]overlay[o$n];"; l+="[o$n]"; n=$((n+1)); done
ffmpeg -nostdin -loglevel error -y "${i[@]}" -filter_complex "$f${l}vstack=inputs=$n" -frames:v 1 "$2"
