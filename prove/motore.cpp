// Prova il motore senza finestra solo attraverso ponte.h, come farà chi lo usa.
// Uso: motore               tutte le prove sui dati scritti qui
//      motore kit <cartella kit-max>   apre gli 8 esempi e li confronta con quelli salvati da Max
#include "../ponte/ponte.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <fstream>
#include <set>
#include <sstream>
#include <string>
#include <vector>
using std::string; using std::vector;

static int falliti, riusciti;
static vector<std::pair<int, string>> uscite;
static vector<string> console;
static int cambi_dati;
static bool prova(const string &nome, bool ok, const string &dettaglio = "") {
    if (ok) riusciti++; else falliti++;
    printf("%s %s\n", ok ? "ok    " : "FALLITA", nome.c_str());
    if (!ok && dettaglio.size()) printf("        %s\n", dettaglio.substr(0, 1500).c_str());
    return ok;
}
static vector<string> pezzi(const string &t) {
    vector<string> v; string p; bool virgolette = false;
    auto fine = [&] { if (p.size()) v.push_back(p); p.clear(); };
    for (size_t i = 0; i < t.size(); i++) {
        char c = t[i];
        if (c == '\\' && i + 1 < t.size()) { p += t[++i]; continue; }
        if (c == '"') { virgolette = !virgolette; if (!virgolette && p.empty()) v.push_back(""); continue; }
        if (virgolette) { p += c; continue; }
        if (isspace((unsigned char)c)) fine();
        else if (c == '[' || c == ']') { fine(); v.push_back(string(1, c)); }
        else p += c;
    }
    fine(); return v;
}
// Uguali pezzo per pezzo; due numeri con la virgola possono differire solo per l'arrotondamento del testo.
static string differenza(const string &a, const string &b) {
    vector<string> x = pezzi(a), y = pezzi(b);
    for (size_t i = 0; i < x.size() || i < y.size(); i++) {
        if (i < x.size() && i < y.size()) {
            if (x[i] == y[i]) continue;
            char *f, *g; double p = strtod(x[i].c_str(), &f), q = strtod(y[i].c_str(), &g);
            if (!*f && !*g && (x[i] + y[i]).find('.') != string::npos && fabs(p - q) <= 1e-9 * (1 + fabs(p))) continue;
        }
        string s = "pezzo " + std::to_string(i) + ":";
        for (auto *v : {&x, &y}) { s += v == &x ? "\n        atteso  " : "\n        trovato "; for (size_t k = i > 8 ? i - 8 : 0; k < i + 8 && k < v->size(); k++) s += (k == i ? ">>" : "") + (*v)[k] + " "; }
        return s;
    }
    return "";
}
static string chiedi(ponte_oggetto *o, const string &messaggio, int uscita = 0) {
    uscite.clear(); ponte_invia(o, 0, messaggio.c_str());
    for (auto &u : uscite) if (u.first == uscita) return u.second;
    return "(nessuna risposta)";
}
static void manda(ponte_oggetto *o, const string &m) {
    int e = ponte_invia(o, 0, m.c_str()); ponte_avanza(0);
    if (e) prova("messaggio «" + m.substr(0, 60) + "»", false, "esito " + std::to_string(e) + ": " + ponte_errore());
}
// Toglie i "leveltype": bach li ricalcola quando rifà le travature, e "undo" non li riporta indietro.
static string senza_travature(string t) {
    for (size_t i; (i = t.find("[ leveltype ")) != string::npos;) t.erase(i, t.find(']', i) + 2 - i);
    return t;
}
static string leggi_file(const string &f) { std::ifstream s(f); std::stringstream b; b << s.rdbuf(); return b.str(); }

// ---- llll: carica, riscrivi, confronta

static void torna(const char *tipo, const char *nome, const string &corpo, const string &atteso = "", const char *argomenti = nullptr) {
    ponte_oggetto *a = ponte_crea(tipo, argomenti), *b = ponte_crea(tipo, argomenti);
    manda(a, corpo);
    string uno = chiedi(a, "dump body"), d = differenza(atteso.empty() ? corpo : atteso, uno);
    prova(string(tipo) + ", " + nome + ": torna uguale", d.empty(), d);
    string tutto = chiedi(a, "dump"); manda(b, tutto);
    d = differenza(tutto, chiedi(b, "dump")); prova(string(tipo) + ", " + nome + ": uguale anche in un secondo oggetto, con l'intestazione", d.empty(), d);
    string f = string("/tmp/motore-") + tipo;
    for (string e : {".txt", ".llll"}) {
        manda(a, (e == ".txt" ? "writetxt " : "write ") + f + e);
        manda(b, "clearall"); manda(b, "read " + f + e);
        d = differenza(tutto, chiedi(b, "dump")); prova(string(tipo) + ", " + nome + ": salvato e riaperto in " + e, d.empty(), d);
    }
    ponte_distruggi(a); ponte_distruggi(b);
}
static void prova_llll() {
    torna("roll", "note semplici, accordi, muto e bloccato",
        "roll [ [ 0. [ 6000. 500. 100 0 ] 0 ] [ 500. [ 6400. 1000. 64 1 ] [ 6700. 1000. 80 2 ] 0 ] [ 1000.123456789 [ 3600. 10.5 1 0 ] 4 ] 0 ]");
    torna("roll", "microtoni e nomi di nota",
        "roll [ [ 0. [ 6025. 500. 100 0 ] [ 6433.333333333333 500. 100 0 ] [ 7012.7 500. 100 0 ] 0 ] [ 500. [ Fq5 400. 100 0 ] [ Dd6 400. 100 0 ] 0 ] 0 ]", "", "@tonedivision 8");
    torna("roll", "slot, glissandi e curve",
        "roll [ [ 0. [ 6000. 1400. 100 [ breakpoints [ 0. 0. 0. ] [ 0.5 -500. 0.6 ] [ 1. 200. -0.6 ] ] [ slots [ 1 [ 0. 100. 0. ] [ 0.5 20. -0.5 ] [ 1. 110. 0.5 ] ] "
        "[ 3 10 64 127 ] [ 4 0.1 0.5 0.9 ] [ 5 42 ] [ 6 0.75 ] [ 7 \"due parole\" ] [ 10 [ a [ b 1/3 \"c d\" ] ] ] [ 20 [ auto p < ] [ auto ff = ] ] [ 21 su ] [ 22 staccato accent ] [ 23 cross ] ] 0 ] 0 ] 0 ]",
        // Nel roll bach completa la posizione delle dinamiche: [ auto indice posizione ].
        "roll [ [ 0. [ 6000. 1400. 100 [ breakpoints [ 0. 0. 0. ] [ 0.5 -500. 0.6 ] [ 1. 200. -0.6 ] ] [ slots [ 1 [ 0. 100. 0. ] [ 0.5 20. -0.5 ] [ 1. 110. 0.5 ] ] "
        "[ 3 10 64 127 ] [ 4 0.1 0.5 0.9 ] [ 5 42 ] [ 6 0.75 ] [ 7 \"due parole\" ] [ 10 [ a [ b 1/3 \"c d\" ] ] ] [ 20 [ [ auto 0 0. ] p < ] [ [ auto 0 1. ] ff = ] ] [ 21 su ] [ 22 staccato accent ] [ 23 cross ] ] 0 ] 0 ] 0 ]");
    torna("roll", "tre voci, una vuota", "roll [ [ 0. [ 7200. 900. 100 0 ] 0 ] 0 ] [ 0 ] [ [ 500. [ 4800. 1400. 90 0 ] 0 ] 0 ]");
    torna("score", "metri, terzine, pause, tempo",
        "score [ [ [ [ 4 4 ] [ [ 1/4 80 ] ] ] [ 1/4 [ 6000. 100 ] ] [ 1/12 [ 6150. 100 ] ] [ 1/12 [ 6200. 90 ] ] [ 1/12 [ 6300. 100 ] ] [ -1/4 ] [ 1/8 [ 6433.33 80 1 ] [ 6700. 80 ] ] [ 1/8 [ 6433.33 80 ] ] ] [ [ [ [ 2 2 3 ] 8 ] ] [ 1/2 [ 6000. 100 ] ] [ 3/8 [ 6000. 100 ] ] ] ]",
        "score [ [ [ [ 4 4 ] [ [ 1/4 80 ] ] ] [ leveltype 1 ] [ [ leveltype 8 ] [ 1/4 [ 6000. 100 0 0 ] 0 ] ] [ [ leveltype 24 ] [ 1/12 [ 6150. 100 0 0 ] 0 ] [ 1/12 [ 6200. 90 0 0 ] 0 ] [ 1/12 [ 6300. 100 0 0 ] 0 ] ] "
        "[ [ leveltype 8 ] [ -1/4 0 ] ] [ [ leveltype 8 ] [ 1/8 [ 6433.33 80 1 0 ] [ 6700. 80 0 0 ] 0 ] [ 1/8 [ 6433.33 80 0 0 ] 0 ] ] 0 ] "
        "[ [ [ [ 2 2 3 ] 8 ] [ ] ] [ leveltype 1 ] [ 1/2 [ 6000. 100 0 0 ] 0 ] [ [ leveltype 8 ] [ 3/8 [ 6000. 100 0 0 ] 0 ] ] 0 ] 0 ]");
    torna("score", "acciaccature, dinamiche, articolazioni, due voci",
        "score [ [ [ [ 2 4 ] [ ] ] [ g [ 1/8 [ 7000. 80 ] ] ] [ 1/2 [ 7200. 80 0 [ slots [ 20 [ auto mf > ] ] [ 22 staccato ] ] ] ] ] ] [ [ [ [ 3 4 ] [ [ 1/4 90 0 1 ] ] ] [ 3/4 [ 4800. 100 ] ] ] ]",
        "score [ [ [ [ 2 4 ] [ ] ] [ leveltype 1 ] [ [ leveltype 2 ] [ [ leveltype 32 ] g [ 1/8 [ 7000. 80 0 0 ] 0 ] ] [ 1/2 [ 7200. 80 0 [ slots [ 20 [ auto mf > ] ] [ 22 staccato ] ] 0 ] 0 ] ] 0 ] 0 ] "
        "[ [ [ [ 3 4 ] [ [ 1/4 90 0 1 ] ] ] [ leveltype 1 ] [ 3/4 [ 4800. 100 0 0 ] 0 ] 0 ] 0 ]");
}

// ---- annulla e ripeti: ogni passo indietro e in avanti deve ridare lo stato esatto

static void prova_annulla(const char *tipo, const vector<string> &passi) {
    ponte_oggetto *o = ponte_crea(tipo, nullptr);
    auto stato = [&] { return senza_travature(chiedi(o, "dump")); };
    vector<string> stati = {stato()};
    for (auto &p : passi) {
        cambi_dati = 0; manda(o, p); stati.push_back(stato());
        if (!prova(string(tipo) + ": «" + p.substr(0, 45) + "» cambia il contenuto", !differenza(stati[stati.size() - 2], stati.back()).empty())) stati.pop_back();
    }
    string d; size_t n = stati.size() - 1;
    for (size_t i = n; i-- > 0 && d.empty();) { manda(o, "undo"); d = differenza(stati[i], stato()); if (d.size()) d = "passo " + std::to_string(i + 1) + ", " + d; }
    prova(string(tipo) + ": annulla " + std::to_string(n) + " passi", d.empty(), d); d.clear();
    for (size_t i = 1; i <= n && d.empty(); i++) { manda(o, "redo"); d = differenza(stati[i], stato()); if (d.size()) d = "passo " + std::to_string(i) + ", " + d; }
    prova(string(tipo) + ": ripeti " + std::to_string(n) + " passi", d.empty(), d);
    ponte_distruggi(o);
}

// ---- attributi: tutti si leggono, e riscrivere il valore letto non cambia nulla

static vector<string> nomi_attributi(const char *json) {
    vector<string> v; string t = json ? json : "";
    for (size_t i = 0; (i = t.find("{\"nome\":\"", i)) != string::npos;) { i += 9; size_t f = t.find('"', i), r = t.find('\n', i);
        if (t.substr(i, r - i).find("\"sola_lettura\":false") != string::npos) v.push_back(t.substr(i, f - i)); }
    return v;
}
static void prova_attributi(const char *tipo, size_t minimo) {
    ponte_oggetto *o = ponte_crea(tipo, nullptr);
    manda(o, !strcmp(tipo, "roll") ? "roll [ [ 0. [ 6000. 500. 100 0 ] 0 ] 0 ] [ [ 0. [ 4800. 500. 100 0 ] 0 ] 0 ]" : "score [ [ [ [ 4 4 ] ] [ 1 [ 6000. 100 ] ] ] ] [ [ [ [ 4 4 ] ] [ 1 [ 4800. 100 ] ] ] ]");
    vector<string> nomi = nomi_attributi(ponte_attributi(o)); string prima = chiedi(o, "dump"), male;
    prova(string(tipo) + ": " + std::to_string(nomi.size()) + " attributi modificabili registrati", nomi.size() >= minimo);
    for (auto &n : nomi) {
        // bach tiene il loop dello score in due posti, e all'inizio sono diversi: scriverlo li allinea.
        if (n == "loop") continue;
        const char *r = ponte_leggi(o, n.c_str()); if (!r) { male += n + " non si legge; "; continue; }
        string v = r; int e = ponte_cambia(o, n.c_str(), v.c_str()); ponte_avanza(0);
        if (e) { male += n + " = " + v + ": " + ponte_errore() + "; "; continue; }
        r = ponte_leggi(o, n.c_str()); if (!r || differenza(v + " .", string(r) + " .").size()) male += n + ": " + v + " diventa " + (r ? r : "?") + "; ";
    }
    prova(string(tipo) + ": ogni attributo si legge, si riscrive e resta uguale", male.empty(), male);
    string d = differenza(senza_travature(prima), senza_travature(chiedi(o, "dump"))); prova(string(tipo) + ": il contenuto non cambia", d.empty(), d);
    ponte_distruggi(o);
    o = ponte_crea(tipo, "@tonedivision 8 @bgcolor 0.1 0.2 0.3 1. @clefs G F");
    auto vale = [&](const char *a, const char *v) { const char *r = o ? ponte_leggi(o, a) : nullptr; prova(string(tipo) + ": " + a + " " + v, r && !strcmp(r, v), r ? r : ponte_errore()); };
    vale("tonedivision", "8"); vale("bgcolor", "0.1 0.2 0.3 1."); vale("clefs", "G F"); vale("numvoices", "2");
    manda(o, "zoom 150"); vale("zoom", "150."); manda(o, "clefs F"); vale("numvoices", "1");
    prova(string(tipo) + ": attributo inesistente rifiutato", ponte_cambia(o, "nonesiste", "1") == PONTE_SCONOSCIUTO);
    prova(string(tipo) + ": messaggio inesistente rifiutato", ponte_invia(o, 0, "nonesiste 1") != PONTE_OK);
    ponte_distruggi(o);
}

// ---- filtro: i messaggi che fanno chiudere bach si fermano, o funzionano

static void prova_filtro(const char *tipo) {
    bool roll = !strcmp(tipo, "roll"); string T = string(tipo) + ", filtro: ", mid = "/tmp/motore-filtro.mid";
    ponte_oggetto *o = ponte_crea(tipo, nullptr);
    string slot = "[ slots [ 1 [ 0. 0. 0. ] [ 1. 100. 0. ] ] [ 21 ciao ] ]";
    string voce = roll ? "[ [ 0. [ 6000. 500. 100 " + slot + " ] ] ] " : "[ [ [ [ 4 4 ] ] [ 1 [ 6000. 100 0 " + slot + " ] ] ] ] ";
    manda(o, string(tipo) + " " + voce + voce + voce + voce);
    auto stato = [&] { return senza_travature(chiedi(o, "dump body")); };
    auto quanti = [&](const char *cosa) { string s = stato(); int n = 0; for (size_t i = 0; (i = s.find(cosa, i)) != string::npos; i++) n++; return n; };
    const string prima = stato();
    auto fermato = [&](const string &m, const char *perche) {
        int e = ponte_invia(o, 0, m.c_str()); string d = ponte_errore(); ponte_avanza(0);
        prova(T + "«" + m + "» si ferma con un errore", e == PONTE_RIFIUTATO && d.find(perche) != string::npos, std::to_string(e) + " " + d);
    };
    // exportmidi: nessuna voce valida, scritta in tutti i modi che bach accetta
    for (string v : {"[voices 9]", "[voices 0]", "[voices []]", "[voices pippo]", "[voices [3 1]]", "[voices [[1 3]]]", "[voices [[1 3] 4 7]]", "@voices 9", "[voices 1] [voices 9]"}) {
        remove(mid.c_str()); fermato("exportmidi " + mid + " " + v, "no valid voices"); prova(T + "nessun file con " + v, leggi_file(mid).empty());
    }
    for (string v : {"", "[voices]", "[voices 1 3]", "[voices 1 9]", "[voices [1 3]]", "@voices 1", "[voices 1] [format 1]"}) {
        remove(mid.c_str()); manda(o, "exportmidi " + mid + " " + v); prova(T + "exportmidi " + v + " scrive il file", leggi_file(mid).substr(0, 4) == "MThd");
    }
    // cut slot, con le note selezionate e nessuna finestra aperta
    manda(o, "sel all");
    for (string s : {"cut slot", "cut slot active"}) fermato(s, "no slot window");
    for (string s : {"cut slot 0", "cut slot 31", "cut slot 99", "cut slot pippo"}) fermato(s, "slot number");
    string d = differenza(prima, stato()); prova(T + "i messaggi fermati non cambiano nulla", d.empty(), d);
    manda(o, "cut slot 1"); string dopo = stato();
    prova(T + "cut slot 1 toglie lo slot 1 e lascia gli altri", quanti("[ 1 [ 0.") == 0 && quanti("[ 21 ciao ]") == 4, dopo);
    manda(o, "undo"); d = differenza(prima, stato()); prova(T + "annulla cut slot 1", d.empty(), d);
    manda(o, "redo"); d = differenza(dopo, stato()); prova(T + "ripeti cut slot 1", d.empty(), d);
    manda(o, "sel all"); manda(o, "paste slot"); d = differenza(prima, stato()); prova(T + "incolla lo slot tagliato", d.empty(), d);
    manda(o, "sel all"); manda(o, "cut slot all"); prova(T + "cut slot all toglie tutti gli slot", quanti("ciao") == 0 && quanti("slots") == 0, stato());
    manda(o, "undo"); d = differenza(prima, stato()); prova(T + "annulla cut slot all", d.empty(), d);
    ponte_distruggi(o);
}

// ---- orologi: suonare fa uscire le note al momento giusto

static void prova_tempo() {
    ponte_oggetto *o = ponte_crea("roll", nullptr);
    manda(o, "roll [ [ 0. [ 6000. 100. 100 ] ] [ 250. [ 6200. 100. 100 ] ] [ 500. [ 6400. 100. 100 ] ] ]");
    uscite.clear(); ponte_invia(o, 0, "play"); string quando; size_t viste = 0;
    ponte_avanza(0);   // "play" stesso è rimandato
    for (int ms = 0; ms <= 700; ms += 10) { ponte_avanza(ms ? 10 : 0); for (; viste < uscite.size(); viste++) { auto &t = uscite[viste].second; if (t.find("note") != string::npos || t.find("end") != string::npos) quando += std::to_string(ms) + ":" + pezzi(t)[0] + " "; } }
    prova("roll: play fa uscire tre note a 0, 250 e 500 ms", quando.find("0:note 250:note 500:note") == 0, quando);
    ponte_distruggi(o);
}

// ---- kit

static const char *ESEMPI[][2] = {{"roll-1-note-semplici", ""}, {"roll-2-quarti-e-ottavi", "@tonedivision 8"}, {"roll-3-slot-glissandi-curve", "@tonedivision 4 @bgslots 1"}, {"roll-4-marker-e-voci", ""},
    {"score-1-metri", ""}, {"score-2-gruppi-e-travature", ""}, {"score-3-tempi-diversi", ""}, {"score-4-legature-e-segni", ""}};
static void prova_kit(const string &kit) {
    int senza = 0;
    for (auto &e : ESEMPI) {
        string n = e[0], qui = "/tmp/motore-" + n, ris = kit + "/risultati/" + n;
        ponte_oggetto *o = ponte_crea(n[0] == 'r' ? "roll" : "score", (string("@zoom 100 @vzoom 100 ") + e[1]).c_str());
        manda(o, "clearall"); manda(o, "read `" + kit + "/esempi/" + n + ".txt"); ponte_avanza(600); manda(o, "writetxt `" + qui + ".txt"); manda(o, "write " + qui + ".llll"); ponte_avanza(600);
        string nostro = leggi_file(qui + ".txt"), max = leggi_file(ris + ".txt"), max_llll = leggi_file(ris + ".llll");
        prova(n + ": aperto e riscritto", nostro.size() > 1000);
        if (max.empty() || max_llll.empty()) senza++;
        else {   // file identici, byte per byte
            prova(n + ": .txt identico a quello di Max", nostro == max, differenza(max, nostro));
            prova(n + ": .llll identico a quello di Max", leggi_file(qui + ".llll") == max_llll);
            manda(o, "clearall"); manda(o, "read `" + ris + ".llll"); ponte_avanza(600); manda(o, "writetxt `" + qui + "-2.txt"); ponte_avanza(600);
            string riletto = leggi_file(qui + "-2.txt"); prova(n + ": il .llll di Max si apre e torna uguale", riletto == max, differenza(max, riletto));
        }
        ponte_distruggi(o);
    }
    if (senza) printf("NON FATTO: per %d esempi mancano i file salvati da Max in %s/risultati\n", senza, kit.c_str());
}

int main(int argc, char **argv) {
    ponte_ricevi([](void *, ponte_oggetto *, int u, const char *t) { uscite.push_back({u, t}); }, nullptr);
    ponte_console([](void *, ponte_oggetto *, int l, const char *t) { console.push_back(t); }, nullptr);
    ponte_avvisa([](void *, ponte_oggetto *, int cosa, const char *) { cambi_dati += cosa == PONTE_CAMBIA_DATI; }, nullptr);
    if (!prova("avvio di bach, roll e score", ponte_avvia() == PONTE_OK, ponte_errore())) return 1;
    if (argc > 2 && !strcmp(argv[1], "kit")) prova_kit(argv[2]);
    else {
        prova_llll();
        prova_annulla("roll", {"roll [ [ 0. [ 6000. 500. 100 ] ] [ 500. [ 6400. 1000. 64 ] [ 6700. 1000. 80 ] ] ]", "addchord [ 250. [ 6100. 100. 90 ] ]", "sel all, velocity = 33", "sel chord 1, cents = cents + 50", "addmarker 1000. fine", "sel notes, delete", "clearmarkers"});
        prova_annulla("score", {"score [ [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 ] ] [ 1/4 [ 6000. 100 ] ] [ 1/2 [ 6000. 100 ] ] ] ]", "appendmeasure [ [ [ 3 4 ] [ ] ] [ 3/4 [ 6200. 100 ] ] ]", "sel all, velocity = 33", "sel chord 1, split 3", "clear"});
        prova_attributi("roll", 150); prova_attributi("score", 200);
        prova_filtro("roll"); prova_filtro("score");
        prova_tempo();
    }
    std::set<string> mancanti; for (auto &c : console) if (c.find("finto Max") != string::npos) mancanti.insert(c);
    for (auto &m : mancanti) printf("nota   %s\n", m.c_str());
    printf("%d prove riuscite, %d fallite\n", riusciti, falliti);
    return falliti ? 1 : 0;
}
