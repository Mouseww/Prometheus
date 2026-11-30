#!/usr/bin/env bash
# Cut the README GIFs (chat approvals, privacy mask, phone) from the finished promo video.
#   FFMPEG=/path/to/ffmpeg PROMO_LANG=zh|en bash scripts/promo/gifs.sh
# zh writes docs/images/demo-*.gif, en writes docs/images/en/demo-*.gif.
set -euo pipefail
FFMPEG="${FFMPEG:-ffmpeg}"
base="${FFMPEG##*/}"; dir="${FFMPEG%"$base"}"; FFPROBE="${FFPROBE:-${dir}${base/ffmpeg/ffprobe}}"
LANG_="${PROMO_LANG:-zh}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
V="$root/docs/promo/video/$LANG_/bambao-promo-$LANG_.mp4"
OUT="$root/docs/images"; [ "$LANG_" = en ] && OUT="$OUT/en"; mkdir -p "$OUT"
TRIM="${TRIM:-4.8}"
total=$("$FFPROBE" -v error -show_entries format=duration -of csv=p=0 "$root/docs/promo/video/$LANG_/main.webm")
MD=$(awk -v t="$total" -v s="$TRIM" 'BEGIN{print t-s}')
gif() { # name start duration fps
  "$FFMPEG" -v error -y -ss "$2" -t "$3" -i "$V" -vf "fps=$4,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" "$OUT/$1.gif"
  echo "$1.gif $(( $(stat -c %s "$OUT/$1.gif") / 1024 )) KB"
}
# The splash is 3.0 s; the desktop clip follows, then the phone scene.
gif demo-chat 11.0 11.0 10     # task sent, approval, result
gif demo-veil "$(awk -v m="$MD" 'BEGIN{print 3+m-5.8}')" 5.4 10
PL=$([ "$LANG_" = zh ] && echo 3.4 || echo 4.4)   # skip the empty new-chat page at the start, stop before the end card
gif demo-phone "$(awk -v m="$MD" 'BEGIN{print 3+m+1.7}')" "$PL" 12
