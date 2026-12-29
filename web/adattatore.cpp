// adattatore.cpp — il lato C++ della pagina: i comandi di ponte.h chiamabili da
// JavaScript, e l'adattatore grafico, che raccoglie i segni in un elenco e lo
// consegna a schermo.js in una volta sola.
//
// Puntatori, oggetti e testi passano come numeri "double": nel codice i
// puntatori sono a 64 bit e JavaScript li riceverebbe come BigInt.
#include "../ponte/ponte.h"
#include "../ponte/ascolto.h"
#include "../ponte/annulla.h"
#include "../ponte/legature.h"
#include "../ponte/gambi.h"
#include "../ponte/vista.h"
#include <emscripten.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <vector>
#define ESPORTA extern "C" EMSCRIPTEN_KEEPALIVE
static double num(const void *p) { return (double)(uintptr_t)p; }
template <class T> static T *punt(double d) { return (T *)(uintptr_t)d; }

// ---- Verso JavaScript
EM_JS(void, js_uscita, (double o, int n, double testo), { Module.su_uscita(o, n, Module.testo(testo)); });
EM_JS(void, js_console, (double o, int livello, double testo), { Module.su_console(o || null, livello, Module.testo(testo)); });
EM_JS(void, js_cambio, (double o, int cosa, double testo), { Module.su_cambio(o, cosa, testo ? Module.testo(testo) : null); });
EM_JS(void, js_richiesta, (double o, int cosa, double testo), { Module.su_richiesta(o, cosa, testo ? Module.testo(testo) : null); });
EM_JS(void, js_segni, (double numeri, int n, double testi, int m), { Module.schermo.segni(Module.HEAPF64.subarray(numeri / 8, numeri / 8 + n), Module.HEAPU8.subarray(testi, testi + m)); });
EM_JS(void, js_pixel, (int s, double rgba, int w, int h), { Module.schermo.pixel(s, Module.HEAPU8.slice(rgba, rgba + 4 * w * h), w, h); });
EM_JS(int, js_risorsa, (double nome, double misure), { const r = Module.schermo.risorsa(Module.testo(nome)); if (!r) return 0; Module.HEAPF64[misure / 8] = r.larghezza; Module.HEAPF64[misure / 8 + 1] = r.altezza; return r.id; });
EM_JS(double, js_misura, (double testo, double famiglia, int corsivo, int grassetto, double corpo, double esito), {
    const m = Module.schermo.misura(Module.testo(testo), Module.testo(famiglia), corsivo, grassetto, corpo);
    Module.HEAPF64[esito / 8] = m.sopra; Module.HEAPF64[esito / 8 + 1] = m.sotto; return m.larghezza; });
EM_JS(double, js_immagine, (int s, double formato, double quanti), {
    const b = Module.schermo.immagine(s, Module.testo(formato)); if (!b) return 0;
    const p = Module._web_memoria(b.length); Module.HEAPU8.set(b, p); Module.HEAPF64[quanti / 8] = b.length; return p; });

// ---- Adattatore grafico. I numeri dei comandi sono quelli di schermo.js.
static std::vector<double> segni; static std::string testi; static int ultima = 0;
static int id(void *s) { return (int)(intptr_t)s; }
static void metti(std::initializer_list<double> v) { segni.insert(segni.end(), v); }
static void consegna() { if (segni.empty()) return; js_segni(num(segni.data()), segni.size(), num(testi.data()), testi.size()); segni.clear(); testi.clear(); }
static void testo_in(const char *s) { double n = strlen(s); metti({(double)testi.size(), n}); testi += s; }
static const ponte_adattatore ADATTATORE = {
    [](void *, double w, double h, double d) -> void * { metti({1, (double)++ultima, w, h, d}); return (void *)(intptr_t)ultima; },
    [](void *, void *s) { metti({2, (double)id(s)}); },
    [](void *, void *s, const double *p, int n, const double *c) { metti({3, (double)id(s), c[0], c[1], c[2], c[3], (double)n}); segni.insert(segni.end(), p, p + n); },
    [](void *, void *s, const double *p, int n, double w, const double *c) { metti({4, (double)id(s), c[0], c[1], c[2], c[3], w, (double)n}); segni.insert(segni.end(), p, p + n); },
    [](void *, void *s, const char *t, const ponte_font *f, double x, double y, const double *c) {
        metti({5, (double)id(s), c[0], c[1], c[2], c[3], (double)f->corsivo, (double)f->grassetto, f->corpo, x, y}); testo_in(f->famiglia); testo_in(t); },
    [](void *, void *s, void *o, const double *a, const double *b, double alfa) { metti({6, (double)id(s), (double)id(o), a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3], alfa}); },
    [](void *, void *s, const unsigned char *p, int w, int h) { consegna(); js_pixel(id(s), num(p), w, h); },
    [](void *, const char *nome, int *w, int *h) -> void * { double m[2] = {0, 0}; int s = js_risorsa(num(nome), num(m)); *w = m[0]; *h = m[1]; return (void *)(intptr_t)s; },
    [](void *, const char *t, const ponte_font *f, double *sopra, double *sotto) { double m[2] = {0, 0}; double w = js_misura(num(t), num(f->famiglia), f->corsivo, f->grassetto, f->corpo, num(m)); *sopra = m[0]; *sotto = m[1]; return w; },
    [](void *, void *s, const char *formato, double, const unsigned char **b, long *n) {
        static unsigned char *prima; free(prima); consegna(); double k = 0; prima = punt<unsigned char>(js_immagine(id(s), num(formato), num(&k))); *b = prima; *n = k; return prima ? 1 : 0; },
};

// ---- Da JavaScript
ESPORTA double web_memoria(double n) { return num(malloc((size_t)n)); }
ESPORTA void web_libera(double p) { free(punt<void>(p)); }
ESPORTA int web_avvia() {
    ponte_schermo(&ADATTATORE, nullptr);
    ponte_ricevi([](void *, ponte_oggetto *o, int n, const char *t) { js_uscita(num(o), n, num(t)); }, nullptr);
    ponte_console([](void *, ponte_oggetto *o, int l, const char *t) { js_console(num(o), l, num(t)); }, nullptr);
    ponte_avvisa([](void *, ponte_oggetto *o, int c, const char *t) { js_cambio(num(o), c, num(t)); }, nullptr);
    ponte_richieste([](void *, ponte_oggetto *o, int c, const char *t) { js_richiesta(num(o), c, num(t)); }, nullptr);
    return ponte_avvia();
}
#define O punt<ponte_oggetto>(o)
#define T(x) punt<const char>(x)
ESPORTA double web_errore() { return num(ponte_errore()); }
ESPORTA double web_crea(double tipo, double argomenti) { return num(ponte_crea(T(tipo), T(argomenti))); }
ESPORTA void web_distruggi(double o) { ponte_distruggi(O); consegna(); }
ESPORTA int web_invia(double o, int ingresso, double m) { int e = ponte_invia(O, ingresso, T(m)); consegna(); return e; }
ESPORTA double web_messaggi(double o) { return num(ponte_messaggi(O)); }
ESPORTA double web_attributi(double o) { return num(ponte_attributi(O)); }
ESPORTA double web_leggi(double o, double nome) { return num(ponte_leggi(O, T(nome))); }
ESPORTA int web_cambia(double o, double nome, double valore) { return ponte_cambia(O, T(nome), T(valore)); }
ESPORTA double web_leggi_misure(double o, double t) { return num(ponte_leggi_misure(O, T(t))); }
ESPORTA void web_ridisegna(double o) { ponte_ridisegna(O); consegna(); }
ESPORTA double web_toccate(double o, int r) { return num(ponte_toccate(O, r)); }
ESPORTA int web_misure(double o, double t) { int n = ponte_misure(O, T(t)); consegna(); return n; }
ESPORTA double web_altezza(double o) { return ponte_altezza(O); }
ESPORTA double web_vista(double o, int quale) { return ponte_vista(O, quale); }
ESPORTA void web_vista_vai(double o, double p) { ponte_vista_vai(O, p); consegna(); }
ESPORTA int web_scorre(double o, int verso) { return ponte_scorre(O, verso); }
ESPORTA int web_disattivato(double o, double nome) { return ponte_disattivato(O, T(nome)); }
ESPORTA int web_misura(double o, double w, double h, double densita) { return ponte_misura(O, w, h, densita); }
ESPORTA int web_disegna(double o, int superficie) { ponte_sistema(O); int e = ponte_disegna(O, (void *)(intptr_t)superficie); consegna(); return e; }
ESPORTA int web_mouse(double o, int evento, double x, double y, int tasto, int mod, double dx, double dy) { return ponte_mouse(O, evento, x, y, tasto, mod, dx, dy); }
ESPORTA int web_tasto(double o, int codice, int mod, int carattere) { return ponte_tasto(O, codice, mod, carattere); }
ESPORTA int web_fuoco(double o, int preso) { return ponte_fuoco(O, preso); }
ESPORTA int web_menu(double o, int id) { return ponte_menu(O, id); }
ESPORTA int web_scrivi(double o, double testo) { return ponte_scrivi(O, T(testo)); }
ESPORTA double web_inspector(double o) { return num(ponte_inspector(O)); }
ESPORTA int web_avanza(double ms) { int e = ponte_avanza(ms); consegna(); return e; }
// ---- Ascolto (ponte/ascolto.h)
ESPORTA double web_adesso() { return ponte_adesso(); }
ESPORTA double web_chiedi(double o, double m) { double r = num(ponte_chiedi(O, T(m))); consegna(); return r; }
ESPORTA double web_note(double o) { double r = num(ponte_note(O)); consegna(); return r; }
ESPORTA double web_cursore(double o, double ritardo) { return ponte_cursore(O, ritardo); }
ESPORTA void web_ritardo_cursore(double ms) { ponte_ritardo_cursore(ms); }
// ---- Passi di annulla (ponte/annulla.h)
ESPORTA int web_segna_passo(double o, int segno) { return ponte_segna_passo(O, segno); }
ESPORTA int web_segno(double o, int ripeti) { return ponte_segno(O, ripeti); }
// ---- Legature (ponte/legature.h)
ESPORTA double web_firma(double o, int slot) { return ponte_firma(O, slot); }
ESPORTA int web_occupato(double o) { return ponte_occupato(O); }
ESPORTA double web_accordi(double o, int slot) { return num(ponte_accordi(O, slot)); }
ESPORTA double web_posizioni(double o, int primo, int ultimo) { return num(ponte_posizioni(O, primo, ultimo)); }
ESPORTA double web_compagni(double o, int voce, int misura, int indice) { return num(ponte_compagni(O, voce, misura, indice)); }
ESPORTA int web_scrivi_slot(double o, int slot, double info, double contenuti, int undo) { int e = ponte_scrivi_slot(O, slot, T(info), T(contenuti), undo); consegna(); return e; }
