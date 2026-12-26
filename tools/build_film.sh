#!/bin/bash
# The film in the middle of the home page, from the lossless pieces of the finished villa film (docs/film.md).
#   bash tools/build_film.sh <folder with list.txt and the pieces> [working folder]
# Takes the first 3 seconds off (the drone starts lower), closes the loop again and writes public/assets/film.
# Browsers keep these files for a year: a changed film needs a new number in V, here and in src/components/villaMotion.ts.
# Needs ffmpeg with libx264, libsvtav1, libaom and libwebp.
set -e
V=1; PIECES=$(cd "$1" && pwd); WORK=${2:-$(mktemp -d)}; mkdir -p "$WORK"; WORK=$(cd "$WORK" && pwd); OUT=$(cd "$(dirname "$0")/.." && pwd)/public/assets/film; mkdir -p "$OUT"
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

# Wide for computers; for phones the middle of the picture, 4:5, where the painting hangs in every shot.
TALL=crop=864:1080
VIDEO="$BT709 -movflags +faststart -an -map_metadata -1"
h264() { $FF -threads 4 -i "$CUT" -vf "$2" -c:v libx264 -preset slow -crf 25 -threads 6 -pix_fmt yuv420p -profile:v high -level 4.0 -x264-params ref=4:aq-mode=3:aq-strength=0.9:deblock=-1,-1 $VIDEO "$OUT/villa-$V-$1.mp4"; }
av1() { SVT_LOG=1 $FF -threads 4 -i "$CUT" -vf "$2" -c:v libsvtav1 -preset 4 -crf 37 -g 120 -pix_fmt yuv420p10le -svtav1-params tune=0:lp=5:enable-variance-boost=1 $VIDEO "$OUT/villa-$V-$1-av1.mp4"; }
# Still pictures: the first one of the film, shown until it plays, and the room for visitors who asked for less motion.
still() { $FF -i "$CUT" -vf "select=eq(n\,$3)$4,scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=gbrp" -frames:v 1 "$(win "$WORK")/$1-$2.png"
  $FF -i "$(win "$WORK")/$1-$2.png" -vf "scale=out_color_matrix=bt709:out_range=pc:flags=accurate_rnd+full_chroma_int,format=yuv420p" -c:v libaom-av1 -still-picture 1 -cpu-used 3 -crf 29 -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 -color_range pc "$OUT/villa-$V-$1-$2.avif"
  $FF -i "$(win "$WORK")/$1-$2.png" -c:v libwebp -quality 80 -compression_level 6 "$OUT/villa-$V-$1-$2.webp"; }
{ h264 wide null; h264 tall $TALL; } & A=$!
{ av1 wide null; av1 tall $TALL; } & B=$!
{ still wide first 0; still tall first 0 ,$TALL; still wide room 600; still tall room 600 ,$TALL; } & C=$!
wait $A; wait $B; wait $C
# The server has to know how long the films are (worker/film.ts).
{ echo "/** The films in public/assets/film and their length in bytes. Written by tools/build_film.sh. */"; echo "export const FILM_FILES: Record<string, number> = {"
  for f in "$OUT"/*.mp4; do echo "  '$(basename "$f")': $(stat -c %s "$f"),"; done; echo "};"; } > "$(dirname "$0")/../worker/filmFiles.ts"
ls -la "$OUT"
