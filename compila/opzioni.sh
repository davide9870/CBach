# Opzioni comuni a tutto ciò che si compila nel progetto. Si usa così, dalla radice:
#   T=nativo   (oppure wasm)
#   . compila/opzioni.sh
#   $CXX $OPZIONI -c mio.cpp -o mio.o          codice che include gli header di Max e di bach
#   $CXX $COLLEGA miei.o uscita/$T/libbach.a -o programma
I=esterni/sdk/c74support
EMSDK_VERSIONE=0c579737e35d4ae5609d3984dbda51ac113f7dff   # Emscripten 7.0.5
OPZIONI="-std=c++17 -x c++ -w -fpermissive -fms-extensions -ffunction-sections -fdata-sections
 -DBACH_MAX=1 -DCONFIGURATION_Deployment=1 -DLINUX_VERSION=1 -DC74_X64=1 -D__cdecl= -Dbach_jn=jn
 -DBACH_VERSION=\"0.8.3.0\" -DBACH_LLLL_VERSION=\"0.8.0.0\"
 -Icompila/finti-include -I$I/max-includes -I$I/msp-includes -I$I/jit-includes
 -Iesterni/bach/source/commons
 -include cstring -include typeinfo -include math.h -include ext.h"
if [ "$T" = wasm ]; then
  export EM_CONFIG="$PWD/esterni/emscripten.config"
  CC="esterni/emscripten/emscripten/emcc"; CXX="esterni/emscripten/emscripten/em++"
  AR="esterni/emscripten/bin/llvm-ar"; NM="esterni/emscripten/bin/llvm-nm"
  # MEMORY64=2: long e puntatori a 64 bit nel codice, come su Mac, ma il file
  # finale è wasm32 e quindi non chiede nulla di speciale al browser.
  COMUNI="-sMEMORY64=2 -fwasm-exceptions -sSUPPORT_LONGJMP=wasm -O2"
  # Max chiama i metodi con firme diverse da quelle vere: senza questa
  # opzione WebAssembly si ferma alla prima chiamata.
  # mimalloc: bach prende e lascia milioni di pezzetti di memoria a ogni brano caricato. Con il gestore di serie un brano
  # grande (350 000 caratteri) si carica in 0,7 s la prima volta e in 1,1 s dopo qualche modifica; così sempre in 0,55.
  COLLEGA="$COMUNI -sMALLOC=mimalloc -sEMULATE_FUNCTION_POINTER_CASTS=1 -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=4MB"
else
  CC=clang; CXX=clang++; AR=ar; NM=nm
  COMUNI="-fPIC -g1 -O1"
  # controllo: come nativo, ma il programma si ferma al primo accesso sbagliato
  # alla memoria. Serve al crash test, non a chi usa il motore.
  [ "$T" = controllo ] && COMUNI="$COMUNI -fsanitize=address -fno-omit-frame-pointer -DFM_LIBERA_SUBITO"
  COLLEGA="$COMUNI -Wl,--gc-sections -lpthread"
fi
OPZIONI="$OPZIONI $COMUNI"
