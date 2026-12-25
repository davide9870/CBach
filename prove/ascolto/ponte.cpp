// Prova i comandi di ponte/ascolto.h senza browser: elenco delle note, cursore, loop vuoto.
#include "../../ponte/ascolto.h"
#include <math.h>
#include <stdio.h>
#include <string.h>
#include <string>
using std::string;
static int ko, ok, uscite; static string ultima, console;
static void prova(const string &n, bool si, const string &d = "") { si ? ok++ : ko++; printf("%s %s%s\n", si ? "ok     " : "FALLITA", n.c_str(), si ? "" : (": " + d).c_str()); }
static int quante(const string &s, const char *cosa) { int n = 0; for (size_t i = 0; (i = s.find(cosa, i)) != string::npos; i++) n++; return n; }
static string leggi(const char *s) { return s ? s : "(null)"; }

static void prova_tipo(const char *tipo, const char *corpo, int note) {
    string T = string(tipo) + ": "; ponte_oggetto *o = ponte_crea(tipo, nullptr); ponte_invia(o, 0, corpo); ponte_avanza(0);
    ponte_invia(o, 0, "setcursor 250"); uscite = 0; string n = leggi(ponte_note(o));
    prova(T + "elenco completo, comprese le note prima del cursore e dello zero", quante(n, "note 1 1 ") == note, n);
    prova(T + "l'elenco non passa dalle uscite", !uscite); prova(T + "il cursore resta a 250", leggi(ponte_chiedi(o, "getcursor")).find("cursor 250.") != string::npos, leggi(ponte_chiedi(o, "getcursor")));
    // La vista: chi ha scorso il pezzo deve restare dov'è.
    ponte_misura(o, 200, 200, 1); ponte_disegna(o, 0); ponte_invia(o, 0, "scroll horizontal 60"); ponte_avanza(0); ponte_disegna(o, 0);
    string vista = leggi(ponte_chiedi(o, "getdomain")); ponte_note(o); ponte_avanza(0); ponte_disegna(o, 0);
    prova(T + "l'elenco non sposta la vista", vista.find("domain 0") == string::npos && vista == leggi(ponte_chiedi(o, "getdomain")) && !strcmp(ponte_leggi(o, "catchplay"), "1"), vista + " " + leggi(ponte_chiedi(o, "getdomain")));
    prova(T + "da fermo non c'è cursore", isnan(ponte_cursore(o, 0)));
    ponte_invia(o, 0, "play"); ponte_avanza(0); ponte_avanza(130);
    prova(T + "cursore esatto fra un passo e l'altro di bach, e in ritardo", fabs(ponte_cursore(o, 0) - 380) < 1e-6 && fabs(ponte_cursore(o, 100) - 280) < 1e-6 && fabs(ponte_cursore(o, 500) - 250) < 1e-6, std::to_string(ponte_cursore(o, 0)));
    prova(T + "mentre suona l'elenco non è disponibile", !ponte_note(o)); ponte_invia(o, 0, "stop"); ponte_avanza(1);
    // Loop: il cursore in ritardo deve stare ancora alla fine del giro prima.
    ponte_invia(o, 0, !strcmp(tipo, "roll") ? "loop 0 500" : "loop [ 1 1 0 ] [ 1 1 1/8 ]"); ponte_invia(o, 0, "showloop 1"); ponte_invia(o, 0, "setcursor 0"); ponte_invia(o, 0, "play"); ponte_avanza(0);
    double prima = 0; for (int i = 0; i < 54; i++) { ponte_avanza(10); prima = ponte_cursore(o, 100); }
    prova(T + "cursore in ritardo a cavallo del loop", fabs(ponte_cursore(o, 0) - 40) < 1e-6 && fabs(prima - 440) < 1e-6, std::to_string(ponte_cursore(o, 0)) + " " + std::to_string(prima));
    ponte_invia(o, 0, "stop"); ponte_avanza(1); ponte_distruggi(o);
}
int main() {
    ponte_ricevi([](void *, ponte_oggetto *, int, const char *t) { uscite++; ultima = t; }, nullptr);
    ponte_console([](void *, ponte_oggetto *, int, const char *t) { console += string(t) + "\n"; }, nullptr);
    ponte_avvia();
    prova_tipo("roll", "roll [ [ 0. [ 6000. 200. 100 ] ] [ 300. [ 6200. 200. 100 ] ] [ 600. [ 6400. 900. 100 ] ] ]", 3);
    prova_tipo("score", "score [ [ [ [ 4 4 ] [ [ 1/4 60 ] ] ] [ g [ 1/8 [ 7000. 80 ] ] ] [ 1/2 [ 4800. 100 ] ] [ 1/2 [ 4900. 100 ] ] ] ]", 3);
    ponte_oggetto *o = ponte_crea("roll", nullptr); ponte_invia(o, 0, "roll [ [ 0. [ 6000. 200. 100 ] ] ]"); ponte_invia(o, 0, "loop 100 100"); ponte_invia(o, 0, "showloop 1"); ponte_invia(o, 0, "play"); ponte_avanza(0); ponte_avanza(2000);
    prova("roll: un loop vuoto si spegne con un avviso e il pezzo finisce", ultima == "end" && console.find("loop region is empty") != string::npos && !strcmp(ponte_leggi(o, "useloop"), "0"), ultima);
    o = ponte_crea("score", nullptr); ponte_invia(o, 0, "score [ [ [ [ 4 4 ] [ [ 1/4 240 ] ] ] [ 1 [ 6000. 100 ] ] ] [ [ [ 4 4 ] [ ] ] [ 1 [ 6000. 100 ] ] ] ]"); ponte_invia(o, 0, "showloop 1"); uscite = 0; ponte_invia(o, 0, "play"); ponte_avanza(0); ponte_avanza(2500);
    prova("score nuovo: il loop iniziale è di una misura, come dichiarato", uscite > 4 && uscite < 12 && !strcmp(ponte_leggi(o, "useloop"), "1"), std::to_string(uscite));
    printf("%d prove riuscite, %d fallite\n", ok, ko); return ko ? 1 : 0;
}
