#!/bin/bash
# Uso: compila/compila.sh nativo|wasm
#      compila/compila.sh controllo      nativo, con il controllo della memoria
#      compila/compila.sh scarica        solo i download; va fatto prima di lanciare
#                                        i due modi insieme la prima volta
# Compila roll, score, l'oggetto bach e le librerie; mette tutto in
# uscita/<modo>/libbach.a. I file già compilati con le stesse opzioni si saltano.
# Le funzioni di Max restano da collegare: stanno in finto-max/.
set -e
cd "$(dirname "$0")/.."; T=${1:-nativo}
case $T in nativo|controllo|wasm|scarica) ;; *) echo "Uso: compila/compila.sh nativo|wasm|scarica"; exit 2;; esac
mkdir -p esterni
. compila/opzioni.sh

prendi() { # nome indirizzo versione
  [ -f "esterni/$1/.preso" ] && return; rm -rf "esterni/$1"
  git init -q "esterni/$1"; git -C "esterni/$1" fetch -q --depth 1 "$2" "$3"; git -C "esterni/$1" checkout -q FETCH_HEAD
  if [ "$1" = bach ]; then for p in modifiche-bach/*.patch; do git -C esterni/bach apply "$PWD/$p"; done; fi
  touch "esterni/$1/.preso"; }
prendi bach https://github.com/bachfamily/bach.git 73c6e574ff15ad84c9e8b4de2c416fd7e16aaad2
prendi sdk https://github.com/Cycling74/max-sdk-base.git c03a2922a2a8ff149165a1e2ea134e9321d6e202
if [ "$T" = wasm ] || [ "$T" = scarica ]; then
  if [ ! -f "esterni/emscripten/.$EMSDK_VERSIONE" ]; then
    echo "Scarico Emscripten (300 MB, solo la prima volta)"
    rm -rf esterni/emscripten; mkdir esterni/emscripten
    curl -fsSL "https://storage.googleapis.com/webassembly/emscripten-releases-builds/linux/$EMSDK_VERSIONE/wasm-binaries.tar.xz" | tar xJ -C esterni/emscripten --strip-components=1
    touch "esterni/emscripten/.$EMSDK_VERSIONE"
  fi
  printf "LLVM_ROOT='%s'\nBINARYEN_ROOT='%s'\nNODE_JS='%s'\nCACHE='%s'\n" "$PWD/esterni/emscripten/bin" "$PWD/esterni/emscripten" "$(command -v node)" "$PWD/esterni/emscripten-cache" > esterni/emscripten.config
fi

[ "$T" != scarica ] || exit 0
mkdir -p "uscita/$T"

# Se cambiano opzioni, modifiche a bach o questi file, si ricompila tutto.
F=$(cat compila/*.sh compila/*.h compila/file.txt compila/finti-include/* modifiche-bach/* | sha256sum | cut -c1-16)
[ "$(cat "uscita/$T/firma" 2>/dev/null)" = "$F" ] || { rm -f "uscita/$T"/*.o "uscita/$T/libbach.a" "uscita/$T"/*.log; echo "$F" > "uscita/$T/firma"; }

export T CC CXX OPZIONI COMUNI
uno() { # tipo file
  local b s="esterni/bach/source/$2" c m=""; b="uscita/$T/$(basename "$2")"
  case $2 in mains/*/*) m=${2#mains/}; m="-DMODULO=${m%%/*} -include compila/moduli.h";; esac
  if [ ! -f "$b.o" ]; then
    case $1 in
      bach) c="$CXX $m $OPZIONI";;
      arg)  c="$CXX $m $OPZIONI"; [ "$T" = wasm ] && c="$c -include compila/argomenti.h";;
      mac)  c="$CXX $m $OPZIONI -include compila/piattaforma.h";;
      c)    c="$CC -w $COMUNI -Icompila/finti-include";;
      sdif) c="$CXX -x c++ -w -fpermissive $COMUNI -std=gnu++11 -DHAVE_CONFIG_H=1 -Iesterni/bach/source/commons/libraries/SDIF-3.11.4-src/include"
            # C++ come nel progetto Xcode di bach: in C due sue dichiarazioni non coincidono.
            # SDIF non conosce WebAssembly: gli si dà il caso di arm64, che dice solo «little endian».
            [ "$T" = wasm ] && c="$c -D__arm64__=1 -D__unix__=1";;
      qui)  c="$CXX -std=c++17 $COMUNI -Icompila/finti-include"; s="$2";;
    esac
    $c -c "$s" -o "$b.tmp" -ferror-limit=0 > "$b.log" 2>&1 && mv "$b.tmp" "$b.o" || { echo "ERRORE $2"; return; }
  fi
  echo "ok     $2"; }
export -f uno
grep -v '^#' compila/file.txt | xargs -P "$(nproc)" -L1 bash -c 'uno "$0" "$1"' | sort > "uscita/$T/esito.txt"
grep ERRORE "uscita/$T/esito.txt" || true
N=$(grep -vc '^#' compila/file.txt); OK=$(grep -c ^ok "uscita/$T/esito.txt" || true)
echo "$T: $OK file su $N"
[ "$OK" = "$N" ] || { echo "Dettagli in uscita/$T/<file>.log"; exit 1; }
L="uscita/$T/libbach.a"
[ -f "$L" ] && [ -z "$(find "uscita/$T" -maxdepth 1 -name "*.o" -newer "$L")" ] && exit 0
rm -f "$L"; $AR rcs "uscita/$T/libbach.a" "uscita/$T"/*.o
