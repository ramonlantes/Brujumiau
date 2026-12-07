#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
frames="${BRUJUMIAU_FRAMES:-/tmp/brujumiau-v05-capture}"
mkdir -p demo/v05

gif() {
  ffmpeg -hide_banner -loglevel error -y -framerate 20 -i "$frames/$1/%04d.png" \
    -filter_complex_threads 1 \
    -filter_complex 'scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle' \
    -loop 0 "demo/v05/$2.gif"
}
gif right caminar
gif rise levantarse-y-caminar
gif turn girar
gif eat acercarse-y-comer
gif drink acercarse-y-beber
gif halt-sit detenerse-y-sentarse
