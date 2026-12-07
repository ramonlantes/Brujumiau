#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
frames="${BRUJUMIAU_FRAMES:-/tmp/brujumiau-capture}"
mkdir -p demo

gif() {
  ffmpeg -hide_banner -loglevel error -y -framerate 20 -i "$frames/$1/%04d.png" \
    -filter_complex_threads 1 \
    -filter_complex 'scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle' \
    -loop 0 "demo/$2.gif"
}
gif right caminar
gif eat comer
gif drink beber

ffmpeg -hide_banner -loglevel error -y \
  -framerate 20 -i "$frames/right/%04d.png" -framerate 20 -i "$frames/auto/%04d.png" \
  -filter_complex '[0:v][1:v]concat=n=2:v=1:a=0[v]' -map '[v]' \
  -c:v libx264 -pix_fmt yuv420p -movflags +faststart demo/demostracion.mp4
