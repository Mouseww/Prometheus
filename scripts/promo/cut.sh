#!/usr/bin/env bash
# Assemble the promo video: launch animation, desktop walkthrough with captions, phone scene, end card.
#   FFMPEG=/path/to/ffmpeg PROMO_LANG=zh|en bash scripts/promo/cut.sh
# Needs the files written by record.mjs and cards.mjs under docs/promo/video/<lang>/.
# Caption windows are seconds into the trimmed desktop clip; they follow the timeline record.mjs produces.
set -euo pipefail
FFMPEG="${FFMPEG:-ffmpeg}"
base="${FFMPEG##*/}"; dir="${FFMPEG%"$base"}"; FFPROBE="${FFPROBE:-${dir}${base/ffmpeg/ffprobe}}"
LANG_="${PROMO_LANG:-zh}"
cd "$(dirname "$0")/../../docs/promo/video/$LANG_"
A=assets
TRIM="${TRIM:-4.8}"     # seconds dropped from the start of main.webm (launch animation and idle home page)
if [ "$LANG_" = zh ]; then PSS="${PSS:-6.4}"; PLEN="${PLEN:-5.4}"; else PSS="${PSS:-5.6}"; PLEN="${PLEN:-6.4}"; fi   # phone clip: the drawer opens about here, after the splash and the idle new-chat page
total=$("$FFPROBE" -v error -show_entries format=duration -of csv=p=0 main.webm)
MD=$(awk -v t="$total" -v s="$TRIM" 'BEGIN{printf "%.2f", t-s}')   # length of the trimmed desktop clip
C4END=$(awk -v m="$MD" 'BEGIN{printf "%.2f", m-0.5}'); FOUT=$(awk -v m="$MD" 'BEGIN{printf "%.2f", m-0.4}')
PFO=$(awk -v p="$PLEN" 'BEGIN{printf "%.2f", p-0.5}')

"$FFMPEG" -y -v error \
  -ss 0.3 -t 3.0 -i $A/splash.webm \
  -ss "$TRIM" -t "$MD" -i main.webm \
  -ss "$PSS" -t "$PLEN" -i mobile.webm -loop 1 -t "$PLEN" -i $A/phonebg.png \
  -loop 1 -t 3.6 -i $A/end.png \
  -i $A/cap0.png -i $A/cap1.png -i $A/cap2.png -i $A/cap3.png -i $A/cap4.png \
  -filter_complex "
    [0:v]fps=30,scale=1920:1080,setsar=1,fade=t=out:st=2.7:d=0.3[v0];
    [1:v]fps=30,scale=1920:1080,setsar=1[m];
    [m][5:v]overlay=enable='between(t,0.3,7.5)'[m1];
    [m1][6:v]overlay=enable='between(t,9,16.5)'[m2];
    [m2][7:v]overlay=enable='between(t,16.8,18.4)'[m3];
    [m3][8:v]overlay=enable='between(t,18.6,22.5)'[m4];
    [m4][9:v]overlay=enable='between(t,22.8,$C4END)',fade=t=in:st=0:d=0.3,fade=t=out:st=$FOUT:d=0.4[v1];
    [2:v]fps=30,scale=400:866,setsar=1[ph];
    [3:v]fps=30,format=rgba[bg];
    [bg][ph]overlay=x=1195:y=107:shortest=1,fade=t=in:st=0:d=0.3,fade=t=out:st=$PFO:d=0.5[v2];
    [4:v]fps=30,format=rgba,fade=t=in:st=0:d=0.5,fade=t=out:st=3.1:d=0.5[v3];
    [v0][v1][v2][v3]concat=n=4:v=1:a=0,format=yuv420p[v]" \
  -map "[v]" -c:v libx264 -crf 18 -preset medium -movflags +faststart "bambao-promo-$LANG_.mp4"
echo "wrote docs/promo/video/$LANG_/bambao-promo-$LANG_.mp4"
