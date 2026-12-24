// Prova i comandi di ponte/legature.h senza browser: lettura, scrittura con undo, argomenti sbagliati.
#include "../../ponte/legature.h"
#include <stdio.h>
#include <string.h>
#include <string>
using std::string; using std::to_string;
static int ko, ok;
static void prova(const string &n, bool si, const string &d = "") { si ? ok++ : ko++; printf("%s %s%s\n", si ? "ok     " : "FALLITA", n.c_str(), si ? "" : (": " + d).c_str()); }
static string leggi(const char *s) { return s ? s : "(null)"; }
static bool ha(const string &s, const char *x) { return s.find(x) != string::npos; }

static void prova_tipo(const char *tipo, const char *corpo) {
    string T = string(tipo) + ": "; ponte_oggetto *o = ponte_crea(tipo, nullptr); ponte_misura(o, 800, 300, 1);
    prova(T + "vuoto: nessun accordo", leggi(ponte_accordi(o, 30)) == "[]", leggi(ponte_accordi(o, 30)));
    ponte_invia(o, 0, corpo); ponte_avanza(0); ponte_disegna(o, 0);
    string a = leggi(ponte_accordi(o, 30)); int primo = 0, ultimo = 0; size_t p = a.find("\"id\":"), u = a.rfind("\"id\":");
    if (p != string::npos) { primo = atoi(a.c_str() + p + 5); ultimo = atoi(a.c_str() + u + 5); }
    prova(T + "accordi con id diversi", primo && ultimo && primo != ultimo, a);
    prova(T + "posizioni di tutti", ha(leggi(ponte_posizioni(o, primo, ultimo)), "\"note\":[["), leggi(ponte_posizioni(o, primo, ultimo)));
    double f = ponte_firma(o, 30); prova(T + "la firma resta uguale se nulla cambia", f == ponte_firma(o, 30));
    string c = "[" + to_string(primo) + " [inizio 1]] [" + to_string(ultimo) + " [fine 1]]";
    int e = ponte_scrivi_slot(o, 30, "[30 [name legato] [type llll]]", c.c_str(), 1); ponte_avanza(0); a = leggi(ponte_accordi(o, 30));
    prova(T + "scrive lo slot dei due estremi", !e && ha(a, "inizio 1") && ha(a, "fine 1"), a + leggi(ponte_errore()));
    prova(T + "e la firma cambia", f != ponte_firma(o, 30));
    ponte_invia(o, 0, "undo"); ponte_avanza(0); a = leggi(ponte_accordi(o, 30)); prova(T + "un solo undo toglie tutto", !ha(a, "inizio 1") && !ha(a, "fine 1"), a);
    ponte_invia(o, 0, "redo"); ponte_avanza(0); a = leggi(ponte_accordi(o, 30)); prova(T + "redo lo rimette", ha(a, "inizio 1") && ha(a, "fine 1"), a);
    c = "[" + to_string(primo) + "]"; ponte_scrivi_slot(o, 30, nullptr, c.c_str(), 0); a = leggi(ponte_accordi(o, 30)); prova(T + "senza contenuto svuota solo quello", !ha(a, "inizio 1") && ha(a, "fine 1"), a);
    // Argomenti sbagliati: un errore o niente, mai un arresto.
    ponte_scrivi_slot(o, 0, nullptr, c.c_str(), 1); ponte_scrivi_slot(o, 99, nullptr, c.c_str(), 1); ponte_scrivi_slot(o, 30, "[[", "[999999 [x]]", 1); ponte_scrivi_slot(o, 30, nullptr, "", 1);
    ponte_posizioni(o, 999999, primo); ponte_posizioni(o, ultimo, primo); ponte_accordi(o, 0); ponte_accordi(o, 99); ponte_firma(o, 99);
    prova(T + "argomenti sbagliati: il contenuto non cambia", leggi(ponte_accordi(o, 30)) == a, leggi(ponte_accordi(o, 30)));
    prova(T + "a riposo si può scrivere", !ponte_occupato(o)); ponte_distruggi(o);
}
int main() {
    ponte_avvia();
    prova_tipo("roll", "roll [ [ 0. [ 6000. 200. 100 ] [ 6400. 200. 100 ] ] [ 300. [ 6100. 200. 100 ] ] [ 600. [ 6400. 900. 100 ] ] ]");
    prova_tipo("score", "score [ [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 ] ] [ -1/4 ] [ 1/4 [ 6300. 100 ] ] [ 1/4 [ 6700. 100 1 ] ] ] [ [ [ 4 4 ] ] [ 1 [ 6700. 100 ] ] ] ]");
    printf("%d prove riuscite, %d fallite\n", ok, ko); return ko ? 1 : 0;
}
