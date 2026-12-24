// gesti.cpp — prova tasti e mouse attraverso ponte.h, leggendo un copione.
// Uso: gesti copione.txt [-v]      Il formato è spiegato in cima a prove/gesti/*.txt
#include "../ponte/ponte.h"
#include <fstream>
#include <functional>
#include <iostream>
#include <map>
#include <sstream>
#include <stdlib.h>
#include <string>
#include <string.h>
#include <vector>
using std::string;

static string uscite, console, richieste; static bool verboso, ha_disegno;
static ponte_oggetto *radice, *o;

static std::vector<string> parole(const string &s) { std::istringstream i(s); std::vector<string> v; string p; while (i >> p) v.push_back(p); return v; }
static string pulito(string s) { size_t a = s.find_first_not_of(" \t"), b = s.find_last_not_of(" \t\r"); return a == string::npos ? "" : s.substr(a, b - a + 1); }

// "cmd+shift+l", "alt+left", "ctrl++"
static bool leggi_tasto(string s, int &codice, int &mod, int &carattere) {
    static const std::map<string, int> mods = {{"shift", PONTE_SHIFT}, {"cmd", PONTE_CMD}, {"ctrl", PONTE_CTRL}, {"alt", PONTE_ALT}};
    static const std::map<string, int> nomi = {{"up", PONTE_TASTO_SU}, {"down", PONTE_TASTO_GIU}, {"left", PONTE_TASTO_SINISTRA}, {"right", PONTE_TASTO_DESTRA},
        {"enter", PONTE_TASTO_INVIO}, {"tab", PONTE_TASTO_TAB}, {"esc", PONTE_TASTO_ESC}, {"backspace", PONTE_TASTO_CANCELLA}, {"delete", PONTE_TASTO_CANC}, {"space", ' '}};
    mod = 0; carattere = 0; size_t p;
    while ((p = s.find('+')) != string::npos && p > 0) {
        auto m = mods.find(s.substr(0, p)); if (m == mods.end()) return false;
        mod |= m->second; s = s.substr(p + 1);
    }
    auto n = nomi.find(s);
    if (n != nomi.end()) { codice = n->second; carattere = codice == ' ' ? ' ' : 0; return true; }
    if (s.size() != 1) return false;
    codice = (unsigned char)s[0];
    if (!(mod & (PONTE_CMD | PONTE_CTRL))) carattere = mod & PONTE_SHIFT ? toupper(codice) : codice;
    return true;
}
static string contenuto() {
    string prima = uscite; uscite.clear();
    ponte_invia(radice, 0, "dump body"); string r = uscite; uscite = prima; return r;
}

// Uno schermo finto che ricorda solo le scritte e dove cadono: basta a sapere
// quale finestra di slot è aperta e dove cliccare.
struct Scritta { string t; double x, y; };
struct Foglio { std::vector<Scritta> s; };
static ponte_adattatore schermo() {
    ponte_adattatore a = {};
    a.crea = [](void *, double, double, double) -> void * { return new Foglio; };
    a.distruggi = [](void *, void *s) { delete (Foglio *)s; };
    a.riempi = [](void *, void *, const double *, int, const double *) {};
    a.traccia = [](void *, void *, const double *, int, double, const double *) {};
    a.testo = [](void *, void *s, const char *t, const ponte_font *, double x, double y, const double *) { ((Foglio *)s)->s.push_back({t, x, y}); };
    a.copia = [](void *, void *s, void *o, const double *da, const double *a, double) {
        if (o) for (auto t : std::vector<Scritta>(((Foglio *)o)->s)) ((Foglio *)s)->s.push_back({t.t, a[0] + (t.x - da[0]) * a[2] / da[2], a[1] + (t.y - da[1]) * a[3] / da[3]});
    };
    a.pixel = [](void *, void *, const unsigned char *, int, int) {};
    a.risorsa = [](void *, const char *, int *w, int *h) -> void * { static Foglio vuoto; *w = *h = 16; return &vuoto; };
    a.immagine = [](void *, void *, const char *, double, const unsigned char **, long *) { return 0; };
    return a;
}
static std::vector<Scritta> scritte() {
    static const ponte_adattatore a = schermo();
    Foglio f; ponte_schermo(&a, nullptr); ponte_disegna(o, &f); ponte_schermo(nullptr, nullptr); return f.s;
}
// Un punto: "120 80", "testo:mf", "nota:1.2.1" (voce, accordo, nota), "misura:1.2", "coda:1.2.1"
// (solo roll); dopo si può spostare: "nota:1.2.1,30,-5".
static bool punto(string s, double &x, double &y) {
    std::vector<string> v; std::istringstream i(s); string q; while (std::getline(i, q, ',')) v.push_back(q);
    size_t d = v[0].find(':'); if (d == string::npos) return false;
    string che = v[0].substr(0, d), quale = v[0].substr(d + 1); bool trovato = false; for (char &c : quale) if (c == '_') c = ' ';
    if (che == "testo") { for (auto &t : scritte()) if (!trovato && t.t == quale) { x = t.x + 3; y = t.y - 3; trovato = true; } }
    else {
        std::vector<int> n; std::istringstream j(quale); while (std::getline(j, q, '.')) n.push_back(atoi(q.c_str()));
        string prima = uscite; uscite.clear(); ponte_invia(radice, 0, che == "misura" ? "dumpmeasurepixelpos" : "dumpnotepixelpos");
        struct Nodo { std::vector<Nodo> f; double n = 0; }; Nodo cima; std::vector<Nodo *> pila{&cima};
        std::istringstream k(uscite.substr(uscite.find('['))); uscite = prima;
        while (k >> q) { if (q == "[") { pila.back()->f.emplace_back(); pila.push_back(&pila.back()->f.back()); } else if (q == "]") pila.pop_back(); else { Nodo m; m.n = atof(q.c_str()); pila.back()->f.push_back(m); } }
        try {
            if (che == "misura") { auto &m = cima.f.at(n.at(0) - 1).f.at(n.at(1) - 1); x = (m.f.at(0).f.at(0).n + m.f.at(0).f.at(1).n) / 2; y = m.f.at(1).f.at(1).n; }
            else if (n.size() == 4) { auto &c = cima.f.at(n[0] - 1).f.at(n[1] - 1).f.at(n[2] - 1); x = c.f.at(0).n; y = c.f.at(2).f.at(n[3] - 1).n; }   // score: voce, misura, accordo, nota
            else { auto &c = cima.f.at(n.at(0) - 1).f.at(n.at(1) - 1); x = c.f.at(0).n + (che == "coda" ? c.f.at(1).f.at(n.at(2) - 1).n : 0); y = c.f.at(2).f.at(n.at(2) - 1).n; }
            trovato = true;
        } catch (...) {}
    }
    if (v.size() > 2) { x += atof(v[1].c_str()); y += atof(v[2].c_str()); }
    return trovato;
}
static void disegna() { if (ha_disegno) ponte_disegna(o, nullptr); }

int main(int argc, char **argv) {
    if (argc < 2) return 2;
    verboso = argc > 2;
    ponte_avvia();
    ponte_ricevi([](void *, ponte_oggetto *, int u, const char *t) { uscite += "<" + std::to_string(u) + "> " + t + "\n"; }, nullptr);
    ponte_console([](void *, ponte_oggetto *, int l, const char *t) { if (l == PONTE_ERRORE) console += string(t) + "\n"; if (verboso && !strstr(t, "finto Max")) printf("    console: %s\n", t); }, nullptr);
    ponte_richieste([](void *, ponte_oggetto *, int c, const char *d) {
        static const char *n[] = {"menu", "testo", "chiudi testo", "cursore", "inspector", "chiudi inspector"};
        richieste += string(n[c]) + " " + (d ? d : "") + "\n"; if (verboso) printf("    chiede: %s %s\n", n[c], d ? d : "");
    }, nullptr);
    std::ifstream f(argv[1]); if (!f) { printf("non trovo %s\n", argv[1]); return 2; }
    string riga, titolo; int n = 0, prove = 0, errori = 0, errori_riga = 0; double mx = 0, my = 0;
    std::map<string, std::vector<string>> macro;   // "macro NOME riga | riga": poi basta scrivere NOME
    auto chiudi = [&] { if (!titolo.empty()) { prove++; if (errori_riga) errori++; printf("%s %s\n", errori_riga ? "ERRORE" : "ok    ", titolo.c_str()); } errori_riga = 0; };
    auto male = [&](const string &s) { errori_riga++; printf("    riga %d: %s\n", n, s.c_str()); };
    std::function<void(const string &)> esegui = [&](const string &r) {
        size_t s = r.find(' '); string c = r.substr(0, s), a = s == string::npos ? "" : pulito(r.substr(s));
        auto p = parole(a);
        if (macro.count(r)) { for (auto &m : macro[r]) esegui(m); return; }
        if (c == "macro") {
            s = a.find(' '); std::istringstream i(a.substr(s)); string m; auto &v = macro[a.substr(0, s)];
            while (std::getline(i, m, '|')) v.push_back(pulito(m));
            return;
        }
        if (c == "roll" || c == "score") {
            if (radice) ponte_distruggi(radice);
            // I copioni cercano i segni con i caratteri di November; il font di partenza è Bravura.
            a = "@notationfont \"November for bach\" @accidentalsfont \"November for bach\" @articulationsfont \"November for bach\" " + a;
            radice = o = ponte_crea(c.c_str(), a.c_str()); if (!o) { male(ponte_errore()); return; }
            ponte_misura(o, 900, 300, 1); ponte_avanza(0); ha_disegno = !ponte_disegna(o, nullptr); uscite.clear(); console.clear(); richieste.clear();
        } else if (c == ">") { uscite.clear(); if (ponte_invia(o, 0, a.c_str())) male("messaggio: " + string(ponte_errore())); ponte_avanza(0); disegna(); if (verboso && !uscite.empty()) printf("%s", uscite.c_str()); }
        else if (c == "tasto" || c == "tasto0") {   // tasto0: bach non deve usarlo
            uscite.clear(); richieste.clear();
            for (auto &t : p) {
                int k, m, ch; if (!leggi_tasto(t, k, m, ch)) { male("tasto sconosciuto: " + t); continue; }
                int usato = ponte_tasto(o, k, m, ch); ponte_avanza(0); disegna();
                if (usato != (c == "tasto")) male(t + (usato ? ": bach lo ha usato" : ": bach non lo ha usato"));
            }
            if (verboso && !uscite.empty()) printf("%s", uscite.c_str());
        } else if (c == "mouse") {   // mouse azione x y [modificatori] [dx dy]
            static const std::map<string, std::pair<int, int>> az = {{"entra", {PONTE_MOUSE_ENTRA, 0}}, {"muove", {PONTE_MOUSE_MUOVE, 0}}, {"esce", {PONTE_MOUSE_ESCE, 0}}, {"giu", {PONTE_MOUSE_GIU, 1}},
                {"destro", {PONTE_MOUSE_GIU, 2}}, {"trascina", {PONTE_MOUSE_TRASCINA, 1}}, {"su", {PONTE_MOUSE_SU, 1}}, {"doppio", {PONTE_MOUSE_DOPPIO, 1}}, {"rotella", {PONTE_MOUSE_ROTELLA, 0}}};
            if (p[1].find(':') != string::npos) {
                double x = 0, y = 0; if (!punto(p[1], x, y)) { male("non trovo " + p[1]); return; }
                p[1] = std::to_string(x); p.insert(p.begin() + 2, std::to_string(y)); if (verboso) printf("    a %g, %g\n", x, y);
            }
            uscite.clear(); richieste.clear();
            mx = atof(p[1].c_str()); my = atof(p[2].c_str()); int m = 0, k, ch; double dx = 0, dy = 0;
            if (p.size() > 3 && p[3] != "-") leggi_tasto(p[3] + "+x", k, m, ch);
            if (p.size() > 5) { dx = atof(p[4].c_str()); dy = atof(p[5].c_str()); }
            auto manda = [&](int e, int t) { if (ponte_mouse(o, e, mx, my, t, m, dx, dy)) male(string("mouse: ") + ponte_errore()); ponte_avanza(0); disegna(); };
            if (p[0] == "clic") { manda(PONTE_MOUSE_MUOVE, 0); manda(PONTE_MOUSE_GIU, 1); manda(PONTE_MOUSE_SU, 1); }
            else { auto &e = az.at(p[0]); if (p[0] == "destro") manda(PONTE_MOUSE_MUOVE, 0); manda(e.first, e.second); }
            if (verboso && !uscite.empty()) printf("%s", uscite.c_str());
        } else if (c == "scegli") { uscite.clear(); if (ponte_menu(o, atoi(a.c_str()))) male(string("menu: ") + ponte_errore()); ponte_avanza(0); disegna(); }
        else if (c == "scrivi") { if (ponte_scrivi(o, a.c_str())) male(string("scrivi: ") + ponte_errore()); }
        else if (c == "inspector") { o = ponte_inspector(radice); if (!o) { male("inspector chiuso"); o = radice; } }
        else if (c == "oggetto") o = radice;
        else if (c == "avanza") { uscite.clear(); ponte_avanza(atof(a.c_str())); disegna(); }
        else if (c == "=" || c == "!") {
            string t = contenuto(); bool c_e = t.find(a) != string::npos;
            if (c_e != (c == "=")) male((c == "=" ? "manca: " : "non doveva esserci: ") + a + "\n    " + t);
        } else if (c == "@" || c == "@!") {
            s = a.find(' '); string nome = a.substr(0, s), v = s == string::npos ? "" : pulito(a.substr(s)); const char *l = ponte_leggi(radice, nome.c_str());
            if (!l || (v == l) != (c == "@")) male(nome + " vale " + (l ? l : ponte_errore()));
        } else if (c == "esce" || c == "esce!") { if ((uscite.find(a) != string::npos) != (c == "esce")) male((c == "esce" ? "non esce: " : "esce: ") + a + "\n    " + uscite); }
        else if (c == "chiede" || c == "chiede!") { if ((richieste.find(a) != string::npos) != (c == "chiede")) male("richieste: " + a + "\n    " + richieste); }
        else if (c == "vede" || c == "vede!") {
            string t; bool c_e = false; for (auto &q : scritte()) { t += q.t + " | "; if (q.t.find(a) != string::npos) c_e = true; }
            if (c_e != (c == "vede")) male((c == "vede" ? "non si vede: " : "si vede: ") + a + "\n    " + t);
        }
        else if (c == "scritte") for (auto &q : scritte()) printf("    %7.1f %7.1f %s\n", q.x, q.y, q.t.c_str());
        else if (c == "?") printf("%s", contenuto().c_str());
        else male("comando sconosciuto: " + c);
    };
    while (std::getline(f, riga)) {
        n++; riga = pulito(riga);
        if (riga.empty() || riga[0] == ';') continue;
        if (riga[0] == '#') { chiudi(); titolo = pulito(riga.substr(1)); if (verboso) printf("\n%s\n", titolo.c_str()); continue; }
        if (verboso) printf("  %s\n", riga.c_str());
        console.clear(); esegui(riga); fflush(stdout);
        if (!console.empty()) male("errore sulla console: " + console);
    }
    chiudi(); if (radice) ponte_distruggi(radice);
    printf("%d righe provate, %d con errori\n", prove, errori);
    return errori != 0;
}
