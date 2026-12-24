// aggancio.cpp — porta gli avvisi del ponte a JavaScript, solo per provare i
// pannelli da soli. La pagina vera usa web/motore.js.
#include "../../../ponte/ponte.h"
#include <emscripten.h>

EM_JS(void, js_uscita, (double o, int n, double t), { Module.avviso("uscita", o, n, UTF8ToString(t)); });
EM_JS(void, js_console, (double o, int l, double t), { Module.avviso("console", o, l, UTF8ToString(t)); });
EM_JS(void, js_cambio, (double o, int c, double d), { Module.avviso("cambio", o, c, d ? UTF8ToString(d) : null); });
// In questa compilazione gli indirizzi sono a 64 bit: a JavaScript arrivano come numeri.
static double num(const void *p) { return (double)(size_t)p; }

extern "C" EMSCRIPTEN_KEEPALIVE int prova_avvia() {
    ponte_console([](void *, ponte_oggetto *o, int l, const char *t) { js_console(num(o), l, num(t)); }, nullptr);
    ponte_ricevi([](void *, ponte_oggetto *o, int n, const char *t) { js_uscita(num(o), n, num(t)); }, nullptr);
    ponte_avvisa([](void *, ponte_oggetto *o, int c, const char *d) { js_cambio(num(o), c, num(d)); }, nullptr);
    return ponte_avvia();
}
