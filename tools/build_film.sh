#!/bin/bash
# The film in the middle of the home page, from the lossless pieces of the finished villa film (docs/film.md).
#   bash tools/build_film.sh <folder with list.txt and the pieces> [working folder]
# Takes the first 3 seconds off (the drone starts lower), closes the loop again and writes public/assets/film.
# Browsers keep these files for a year: a changed film needs a new number in V, here and in src/components/villaMotion.ts.
# Needs ffmpeg with libx264, libsvtav1, libaom and libwebp.
set -e
V=2; PIECES=$(cd "$1" && pwd); WORK=${2:-$(mktemp -d)}; mkdir -p "$WORK"; WORK=$(cd "$WORK" && pwd); OUT=$(cd "$(dirname "$0")/.." && pwd)/public/assets/film; mkdir -p "$OUT"
win() { command -v cygpath >/dev/null && cygpath -m "$1" || echo "$1"; }
FF="nice -n 10 ffmpeg -y -v error"
BT709="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"

# 852 pictures, 24 a second. The uncut film starts at picture 14: the 14 before it are what its last pictures melt into.
# START moves that by 72 pictures. The end now melts into the 14 pictures before the new start, so the film runs on without a jump.
PICTURES=852 MELT=14 START=$((14 + 72))
if [ ! -s "$WORK/cut.mkv" ]; then
  sed "s#^file '#file '$(win "$PIECES")/#" "$PIECES/list.txt" > "$WORK/pieces.txt"
  $FF -f concat -safe 0 -i "$(win "$WORK/pieces.txt")" -filter_complex "[0:v]settb=1/24,setpts=N,fps=24,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv444p10le,split[p][q];[p]trim=start_frame=$START,setpts=PTS-STARTPTS[film];[q]trim=start_frame=$((START - MELT)):end_frame=$START,setpts=PTS-STARTPTS[before];[film][before]xfade=transition=fade:duration=$(awk "BEGIN{print $MELT/24}"):offset=$(awk "BEGIN{print ($PICTURES-START-MELT)/24}")[o]" \
    -map "[o]" -r 24 -c:v libx264 -preset ultrafast -qp 0 -threads 10 $BT709 "$(win "$WORK/part.mkv")"
  mv "$WORK/part.mkv" "$WORK/cut.mkv"
fi
CUT=$(win "$WORK/cut.mkv"); OUT=$(win "$OUT")

# The whole picture in both: large in its own size, small for phones, whose screens have fewer pixels than that across.
SMALL=scale=1280:720:flags=lanczos+accurate_rnd+full_chroma_int
VIDEO="$BT709 -movflags +faststart -an -map_metadata -1"
h264() { $FF -threads 4 -i "$CUT" -vf "$2" -c:v libx264 -preset slow -crf $3 -threads 6 -pix_fmt yuv420p -profile:v high -level 4.0 -x264-params ref=4:aq-mode=3:aq-strength=0.9:deblock=-1,-1 $VIDEO "$OUT/villa-$V-$1.mp4"; }
av1() { SVT_LOG=1 $FF -threads 4 -i "$CUT" -vf "$2" -c:v libsvtav1 -preset 4 -crf $3 -g 120 -pix_fmt yuv420p10le -svtav1-params tune=0:lp=5:enable-variance-boost=1 $VIDEO "$OUT/villa-$V-$1-av1.mp4"; }
# Still pictures: the first one of the film, shown until it plays, and the room for visitors who asked for less motion.
still() { $FF -i "$CUT" -vf "select=eq(n\,$3)$4,scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=gbrp" -frames:v 1 "$(win "$WORK")/$1-$2.png"
  $FF -i "$(win "$WORK")/$1-$2.png" -vf "scale=out_color_matrix=bt709:out_range=pc:flags=accurate_rnd+full_chroma_int,format=yuv420p" -c:v libaom-av1 -still-picture 1 -cpu-used 3 -crf 29 -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 -color_range pc "$OUT/villa-$V-$1-$2.avif"
  $FF -i "$(win "$WORK")/$1-$2.png" -c:v libwebp -quality 80 -compression_level 6 "$OUT/villa-$V-$1-$2.webp"; }
# The last number is the quality, lower is better. On a small screen nobody sees the difference, and phones pay for every megabyte.
{ h264 large null 21; h264 small $SMALL 24; } & A=$!
{ av1 large null 28; av1 small $SMALL 34; } & B=$!
{ still large first 0; still small first 0 ,$SMALL; still large room 600; still small room 600 ,$SMALL; } & C=$!
wait $A; wait $B; wait $C
# The server has to know how long the films are (worker/film.ts).
{ echo "/** The films in public/assets/film and their length in bytes. Written by tools/build_film.sh. */"; echo "export const FILM_FILES: Record<string, number> = {"
  for f in "$OUT"/*.mp4; do echo "  '$(basename "$f")': $(stat -c %s "$f"),"; done; echo "};"; } > "$(dirname "$0")/../worker/filmFiles.ts"
# How much of a film has to be there at every second second, as seconds of its length: the greatest need of all versions (villaMotion.ts).
{ echo "/**"; echo " * How much of the villa film a browser needs by second 0, 2, 4 and so on to go on without stopping, counted in seconds of its length."; echo " * The flight over the garden needs far more than the calm rooms after it. Written by tools/build_film.sh."; echo " */"
  echo "export const VILLA_NEEDS = [$(for f in "$OUT"/*.mp4; do ffprobe -v error -show_entries packet=pts_time,size -of csv=p=0 "$f" | awk -F, '{b[int($1/2)]+=$2; t+=$2; if ($1>d) d=$1} END {d+=1/24; c=0; for (i=0; i<=int(d/2); i++) {printf "%d %.2f\n", i, c/t*d; c+=b[i]}}'; done | awk '{if ($2>m[$1]) m[$1]=$2; if ($1>n) n=$1} END {for (i=0;i<=n;i++) printf "%s%.1f", (i?", ":""), m[i]}')];"
} > "$(dirname "$0")/../src/components/villaNeeds.ts"
ls -la "$OUT"
