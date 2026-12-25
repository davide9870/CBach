// Esegue prove che possono far cadere il motore, una per processo. Le genera e
// le giudica crash.py: qui si eseguono soltanto, attraverso ponte.h.
// Uso: crash prove.txt esiti.txt [secondi]      crash elenco roll|score
//
// prove.txt, con i campi separati da un tab:
//   S  nome  roll|score  argomenti  passo  passo...   stato di partenza
//   C  numero  passo  passo...                        prova, dallo stato qui sopra
// Un passo è  m<ingresso>:messaggio   a:attributo=valore   t:millisecondi   n: (da qui in poi non si ridisegna)
// Dopo ogni passo l'oggetto si ridisegna. Alla fine si controlla che l'oggetto risponda ancora, si distrugge e se ne crea un altro.
#include "../ponte/ponte.h"
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <fstream>
#include <string>
#include <vector>
#ifndef __EMSCRIPTEN__
#include <execinfo.h>
#include <fcntl.h>
#include <sys/resource.h>
#include <sys/time.h>
#include <sys/wait.h>
#endif
using std::string; using std::vector;
extern "C" void __sanitizer_print_stack_trace() __attribute__((weak));

static int secondi = 5, risposte; static bool disegna = true; static string bloccata;
static string fase;

static vector<string> campi(const string &r) {
    vector<string> v; size_t i = 0, j;
    while ((j = r.find('\t', i)) != string::npos) { v.push_back(r.substr(i, j - i)); i = j + 1; }
    v.push_back(r.substr(i)); return v;
}
static void segna(const char *f) { fase = f; }
static void passo(ponte_oggetto *o, const string &p) {
    if (p[0] == 'm') { size_t i = p.find(':'); ponte_invia(o, atoi(p.c_str() + 1), p.c_str() + i + 1); ponte_avanza(0); }
    else if (p[0] == 'a') { size_t i = p.find('='); string n = p.substr(2, i - 2); ponte_cambia(o, n.c_str(), p.c_str() + i + 1); ponte_avanza(0); ponte_leggi(o, n.c_str()); }
    else if (p[0] == 't') ponte_avanza(atof(p.c_str() + 2));
    else if (p[0] == 'n') disegna = false;
    if (disegna) ponte_disegna(o, nullptr);   // come in Max con l'oggetto visibile
}
// "" se tutto va bene, altrimenti che cosa non va.
static string controlla(ponte_oggetto *o, const char *tipo) {
    segna("poi"); ponte_avanza(30); if (disegna) ponte_disegna(o, nullptr);
    segna("dump"); risposte = 0; ponte_invia(o, 0, "dump"); ponte_avanza(0);
    string male; if (!risposte) male = "MUTO";
    segna("distruggi"); ponte_distruggi(o); ponte_avanza(30);
    segna("nuovo"); o = ponte_crea(tipo, nullptr); risposte = 0; if (o) ponte_invia(o, 0, "dump");
    if (!o || !risposte) male += " NUOVO_MUTO";
    if (bloccata.size()) male += " SERRATURA";
    return male;
}
// Tutto ciò che bach ha risposto durante una prova, in un numero: serve a "uguali".
static unsigned long impronta;
static void ricorda(const char *t) { for (; *t; t++) impronta = (impronta ^ (unsigned char)*t) * 1099511628211ul; }
static void su_console(void *, ponte_oggetto *, int, const char *t) { ricorda(t); if (strstr(t, "si bloccherebbe")) bloccata = t; }
static void su_uscita(void *, ponte_oggetto *, int, const char *t) { risposte++; ricorda(t); }

struct Stato { string nome, tipo, argomenti; vector<string> passi; };
static ponte_oggetto *prepara(const Stato &s) {
    segna("stato"); ponte_oggetto *o = ponte_crea(s.tipo.c_str(), s.argomenti.c_str());
    if (o) for (auto &p : s.passi) passo(o, p);
    return o;
}
static string esegui(ponte_oggetto *o, const Stato &s, const vector<string> &c) {
    for (size_t i = 2; i < c.size(); i++) { fase = "passo" + std::to_string(i - 2); passo(o, c[i]); }
    return controlla(o, s.tipo.c_str());
}

#ifndef __EMSCRIPTEN__
static void su_segnale(int n) {   // solo per il registro: poi il processo muore con lo stesso segnale
    dprintf(2, "\nSEGNALE %d\n", n);
    if (__sanitizer_print_stack_trace) __sanitizer_print_stack_trace();
    else { void *f[40]; backtrace_symbols_fd(f, backtrace(f, 40), 2); }
    signal(n, SIG_DFL); raise(n);
}
// Dieci volte al secondo: troppo tempo o troppa memoria. Senza il secondo controllo
// un messaggio che chiede memoria all'infinito fermerebbe tutto il computer.
static int battiti;
static void su_battito(int) {
    char b[64]; int f = open("/proc/self/statm", O_RDONLY); ssize_t n = read(f, b, 63); close(f);
    long pagine = 0; if (n > 0) { b[n] = 0; char *p = strchr(b, ' '); pagine = p ? atol(p) : 0; }
    bool memoria = pagine * 4 > 1200L << 10;
    if (!memoria && ++battiti < secondi * 10) return;
    signal(SIGALRM, SIG_DFL); if (memoria) dprintf(2, "\nMEMORIA ESAURITA\n");
    su_segnale(SIGALRM);
}
static void difese() {
    static char pila[1 << 17]; stack_t p = {}; p.ss_sp = pila; p.ss_size = sizeof pila; sigaltstack(&p, nullptr);
    struct sigaction a = {}; a.sa_handler = su_segnale; a.sa_flags = SA_ONSTACK;
    sigaction(SIGABRT, &a, nullptr);
    a.sa_handler = su_battito; a.sa_flags |= SA_RESTART; sigaction(SIGALRM, &a, nullptr);
    itimerval t = {{0, 100000}, {0, 100000}}; setitimer(ITIMER_REAL, &t, nullptr); a.sa_handler = su_segnale; a.sa_flags = SA_ONSTACK;
    rlimit l = {50 << 20, 50 << 20}; setrlimit(RLIMIT_FSIZE, &l);
    if (!__sanitizer_print_stack_trace) {
        for (int n : {SIGSEGV, SIGBUS, SIGFPE, SIGILL}) sigaction(n, &a, nullptr);
        l = {3ul << 30, 3ul << 30}; setrlimit(RLIMIT_AS, &l);
    }
    l = {0, 0}; setrlimit(RLIMIT_CORE, &l);
}
static string registro;
// Scrive come è finito il processo: segnale o uscita, fase, e il suo registro.
static void annota(FILE *out, const string &chi, int st, const string &detto) {
    if (WIFEXITED(st) && !WEXITSTATUS(st) && detto.empty()) { fprintf(out, "ok\t%s\n", chi.c_str()); return; }
    fprintf(out, "NO\t%s\t%s\t%s\n", chi.c_str(), WIFSIGNALED(st) ? ("segnale " + std::to_string(WTERMSIG(st))).c_str() : ("uscita " + std::to_string(WEXITSTATUS(st))).c_str(), detto.c_str());
    std::ifstream f(registro); string r; for (int n = 0; n < 45 && std::getline(f, r); n++) if (r.size()) fprintf(out, "| %s\n", r.substr(0, 400).c_str());
}
static void prova(FILE *out, const Stato &s, ponte_oggetto *o, const vector<string> &c) {
    int t[2]; if (pipe(t)) exit(3); fflush(out);
    pid_t p = fork();
    if (!p) {
        close(t[0]); int e = open(registro.c_str(), O_WRONLY | O_CREAT | O_TRUNC, 0600); dup2(e, 2); difese();
        // La fase si scrive prima di ogni passo: se il processo muore, l'ultima resta.
        static int tubo; tubo = t[1]; impronta = 14695981039346656037ul;
        string male;
        for (size_t i = 2; i < c.size(); i++) { dprintf(tubo, "passo%zu ", i - 2); passo(o, c[i]); }
        dprintf(tubo, "controllo "); male = controlla(o, s.tipo.c_str());
        dprintf(tubo, "fine %s", male.empty() ? std::to_string(impronta).c_str() : male.c_str()); _exit(male.empty() ? 0 : 9);
    }
    close(t[1]); string detto; char b[512]; ssize_t n; while ((n = read(t[0], b, sizeof b)) > 0) detto.append(b, n);
    close(t[0]); int st; waitpid(p, &st, 0);
    bool bene = WIFEXITED(st) && !WEXITSTATUS(st);
    size_t i = detto.find("fine "); if (i == string::npos) { size_t k = detto.find_last_not_of(' '); size_t j = detto.rfind(' ', k); detto = detto.substr(j == string::npos ? 0 : j + 1, k + 1 - (j == string::npos ? 0 : j + 1)); }
    else detto = detto.substr(i + 5);
    if (bene) { fprintf(out, "ok\t%s\t%s\n", c[1].c_str(), detto.c_str()); return; }
    annota(out, c[1], st, bene ? "" : detto.empty() ? "?" : detto);
}
#endif

int main(int argc, char **argv) {
    if (argc == 3 && !strcmp(argv[1], "elenco")) {
        ponte_avvia(); ponte_oggetto *o = ponte_crea(argv[2], nullptr);
        printf("%s\n", ponte_messaggi(o)); printf("\f%s\n", ponte_attributi(o)); return 0;
    }
    if (argc < 3) return 2;
    if (argc > 3) secondi = atoi(argv[3]);
    std::ifstream in(argv[1]); string r; vector<std::pair<Stato, vector<vector<string>>>> blocchi;
    while (std::getline(in, r)) {
        vector<string> c = campi(r); if (c.size() < 2) continue;
        if (c[0] == "S") blocchi.push_back({{c[1], c[2], c[3], vector<string>(c.begin() + 4, c.end())}, {}});
        else blocchi.back().second.push_back(c);
    }
    FILE *out = fopen(argv[2], "a"); if (!out) return 2;
    ponte_console(su_console, nullptr); ponte_ricevi(su_uscita, nullptr); ponte_avvia();
#ifdef __EMSCRIPTEN__
    // Qui non si può dividere il processo: ogni riga "via" senza "ok" dice quale prova l'ha chiuso.
    for (auto &b : blocchi) for (auto &c : b.second) {
        fprintf(out, "via\t%s\n", c[1].c_str()); fflush(out); bloccata.clear();
        ponte_oggetto *o = prepara(b.first); string male = o ? esegui(o, b.first, c) : "SENZA_OGGETTO";
        fprintf(out, male.empty() ? "ok\t%s\n" : "NO\t%s\tuscita 9\t%s\n", c[1].c_str(), male.c_str()); fflush(out);
    }
#else
    registro = string(argv[2]) + ".registro";
    for (auto &b : blocchi) {   // un processo prepara lo stato, e ogni prova parte da una sua copia
        fflush(out); pid_t p = fork();
        if (!p) {
            int e = open(registro.c_str(), O_WRONLY | O_CREAT | O_TRUNC, 0600), vecchio = dup(2); dup2(e, 2); secondi *= 10; difese();
            ponte_oggetto *o = prepara(b.first); itimerval zero = {}; setitimer(ITIMER_REAL, &zero, nullptr); secondi /= 10; battiti = 0; if (!o) _exit(8);
            dup2(vecchio, 2); for (auto &c : b.second) prova(out, b.first, o, c);
            fflush(out); _exit(0);
        }
        int st; waitpid(p, &st, 0); if (st) annota(out, "S:" + b.first.nome, st, "stato");
    }
#endif
    fclose(out); return 0;
}
