#!/bin/bash
# Uso: compila/suoni.sh
# Scarica SuperCollider per il browser (SuperSonic) e i campioni di pianoforte in
# esterni/suoni/. Le versioni sono fissate. Licenze in web/ascolto/LICENZE.md.
set -e
cd "$(dirname "$0")/.."; D=esterni/suoni; [ ! -f $D/.preso-1 ] || exit 0
rm -rf $D; mkdir -p $D/sc $D/piano; R=https://registry.npmjs.org
prendi() { # nome file sha256 cartella
  local t; t=$(mktemp -d); curl -fsSL "$R/$1/-/$2.tgz" -o "$t/p.tgz"
  echo "$3  $t/p.tgz" | sha256sum -c --quiet; mkdir "$t/p"; tar xzf "$t/p.tgz" -C "$t/p"; P=$t/p/package; }
prendi supersonic-scsynth supersonic-scsynth-0.106.3 f9d6d23a732576e34d3ef31856eee5720a2a7c1f324fbe3f58fa65f1ae8e21a5
cp -r "$P"/dist/{supersonic.js,chunks,workers} "$P/LICENSE" "$P/COPYING" $D/sc/
prendi supersonic-scsynth-core supersonic-scsynth-core-0.106.3 11450a35a8e1415511a0fe6f6f0f4d79cbe8fcfdda446c6af45d50b2c9ef5644
mkdir -p $D/sc/wasm; cp "$P/wasm/clockwork-scsynth.wasm" $D/sc/wasm/; cp "$P/workers/clockwork_audio_worklet.js" $D/sc/workers/
prendi @audio-samples/piano-velocity8 piano-velocity8-1.0.5 53e86caef9fc0696ea293a62fa0b0b1cfce21c9a035d65fa0190ad24da2252d3
cp "$P"/audio/*.ogg "$P/README.md" $D/piano/; for f in $D/piano/*\#*; do mv "$f" "${f/\#/s}"; done
touch $D/.preso-1
