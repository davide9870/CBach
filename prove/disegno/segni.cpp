// Uso: segni cartella-del-kit
// Esporta gli 8 esempi con un adattatore che scrive ogni segno come testo:
// serve a confrontare il disegno in nativo e in WebAssembly senza un browser.
#include "../../ponte/ponte.h"
#include <fstream>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <string>
static long ultima;
static void numeri(const double *p, int n) { for (int i = 0; i < n; i++) printf(" %.6g", p[i]); }
static const ponte_adattatore SCRIVE = {
    [](void *, double w, double h, double d) -> void * { printf("crea %ld %g %g %g\n", ++ultima, w, h, d); return (void *)(intptr_t)ultima; },
    [](void *, void *) {},
    [](void *, void *, const double *p, int n, const double *c) { printf("riempi"); numeri(c, 4); numeri(p, n); puts(""); },
    [](void *, void *, const double *p, int n, double w, const double *c) { printf("traccia %.6g", w); numeri(c, 4); numeri(p, n); puts(""); },
    [](void *, void *, const char *t, const ponte_font *f, double x, double y, const double *c) { printf("testo %s %d %d %.6g %.6g %.6g \"%s\"", f->famiglia, f->corsivo, f->grassetto, f->corpo, x, y, t); numeri(c, 4); puts(""); },
    [](void *, void *, void *, const double *a, const double *b, double k) { printf("copia %.6g", k); numeri(a, 4); numeri(b, 4); puts(""); },
    [](void *, void *, const unsigned char *, int w, int h) { printf("pixel %d %d\n", w, h); },
    [](void *, const char *, int *w, int *h) -> void * { *w = *h = 16; return nullptr; },
    nullptr,
    [](void *, void *, const char *, double, const unsigned char **b, long *n) { *b = (const unsigned char *)"x"; *n = 1; return 1; },
};
int main(int, char **a) {
    const char *E[][2] = {{"roll-1-note-semplici", ""}, {"roll-2-quarti-e-ottavi", " @tonedivision 8"}, {"roll-3-slot-glissandi-curve", " @tonedivision 4 @bgslots 1"}, {"roll-4-marker-e-voci", ""},
                          {"score-1-metri", ""}, {"score-2-gruppi-e-travature", ""}, {"score-3-tempi-diversi", ""}, {"score-4-legature-e-segni", ""}};
    ponte_schermo(&SCRIVE, nullptr); if (ponte_avvia()) { puts(ponte_errore()); return 1; }
    // Il font si sceglie negli attributi di bach, uno per uno, e si rilegge com'è stato scritto.
    for (const char *tipo : {"roll", "score"}) {
        ponte_oggetto *o = ponte_crea(tipo, "");
        auto vale = [&](const char *a, const char *v) { const char *t = ponte_leggi(o, a); if (!t || strcmp(t, v)) printf("ERRORE %s %s: %s, non %s\n", tipo, a, t ? t : "", v); };
        const char *N = "\"November for bach\"";
        vale("notationfont", "Bravura"); vale("accidentalsfont", "Bravura"); vale("articulationsfont", "Bravura");
        for (const char *a : {"notationfont", "accidentalsfont", "articulationsfont"}) { ponte_cambia(o, a, N); vale(a, N); }
        ponte_cambia(o, "notationfont", "\"Bravura\""); vale("notationfont", "Bravura"); vale("accidentalsfont", N);
        ponte_invia(o, 0, "accidentalsfont bravura"); vale("accidentalsfont", "Bravura");
        ponte_cambia(o, "notationfont", N); vale("notationfont", N); vale("accidentalsfont", "Bravura");
        ponte_cambia(o, "notationfont", "Petrucci"); vale("notationfont", "Petrucci");
        ponte_distruggi(o);
    }
    for (const char *font : {"November for bach", "Bravura"}) for (auto &e : E) {
        std::string nome = e[0]; printf("== %s %s\n", e[0], font);
        ponte_oggetto *o = ponte_crea(nome[0] == 'r' ? "roll" : "score", (std::string("@vzoom 100") + e[1] + " @notationfont \"" + font + "\" @accidentalsfont \"" + font + "\" @articulationsfont \"" + font + "\"").c_str());
        ponte_misura(o, 900, 200, 1); ponte_invia(o, 0, ("read " + std::string(a[1]) + "/esempi/" + nome + ".txt").c_str()); ponte_avanza(600);
        ponte_disegna(o, nullptr); ponte_avanza(600);
        if (ponte_invia(o, 0, "exportimage /tmp/segni.png @view line")) printf("ERRORE %s\n", ponte_errore());
        ponte_distruggi(o);
    }
}
