// tempo.cpp — orologi, code dei rimandati, qelem, mutex.
//
// C'è un solo thread e il tempo è logico: avanza soltanto con fm_avanza().
// Ciò che in Max andrebbe allo scheduler o alla coda di sfondo qui aspetta
// quella chiamata, sempre nello stesso ordine.
#include "interno.h"
#include <map>
#include <list>
#include <algorithm>

static double adesso;
static long evento;
double fm_adesso() { return adesso; }
void fm_tempo_avanza_evento() { evento++; }
long evnum_get() { return evento; }
void evnum_incr() { evento++; }
t_uint32 systime_ms() { return (t_uint32)adesso; }
void systime_datetime(t_datetime *) { FM_MANCA(); }

// ---- Lavori rimandati

struct Lavoro { void *x; method f; t_symbol *s; std::vector<t_atom> av; };
static void esegui(Lavoro &l) { ((void *(*)(void *, t_symbol *, long, t_atom *))l.f)(l.x, l.s, l.av.size(), l.av.data()); }
static std::list<Lavoro> coda;                       // defer_low
static std::multimap<double, Lavoro> agenda;         // schedule_delay: a parità di tempo vale l'ordine di arrivo

// Siamo già nel thread principale: come in Max, defer esegue subito.
void *defer(void *ob, method fn, t_symbol *sym, short ac, t_atom *av) {
    Lavoro l{ob, fn, sym, std::vector<t_atom>(av, av + ac)}; esegui(l); return nullptr;
}
void *defer_low(void *ob, method fn, t_symbol *sym, short ac, t_atom *av) {
    if (ob) accanto(ob);   // così object_free toglie anche i suoi lavori
    coda.push_back({ob, fn, sym, std::vector<t_atom>(av, av + ac)}); return nullptr;
}
void schedule_delay(void *ob, method fun, long delay, t_symbol *sym, short ac, t_atom *av) {
    if (ob) accanto(ob);
    agenda.insert({adesso + std::max(0L, delay), {ob, fun, sym, std::vector<t_atom>(av, av + ac)}});
}

// ---- Orologi

struct FmOrologio { t_object o; void *di; method f; bool acceso; std::multimap<double, FmOrologio *>::iterator posto; };
static std::multimap<double, FmOrologio *> suonano;
static void spegni(FmOrologio *c) { if (c->acceso) { suonano.erase(c->posto); c->acceso = false; } }
static t_class *classe_orologio() { static t_class *c; if (!c) c = class_new("clock", 0, (method)spegni, sizeof(FmOrologio), 0, A_CANT, 0); return c; }
t_clock *clock_new(void *obj, method fn) {
    FmOrologio *c = (FmOrologio *)object_alloc(classe_orologio()); c->di = obj; c->f = fn;
    new (&c->posto) std::multimap<double, FmOrologio *>::iterator();
    return c;
}
static void accendi(FmOrologio *c, double quando) { spegni(c); c->posto = suonano.insert({quando, c}); c->acceso = true; }
void clock_unset(t_clock *x) { if (x) spegni((FmOrologio *)x); }
void clock_delay(t_clock *x, long n) { accendi((FmOrologio *)x, adesso + std::max(0L, n)); }
void clock_fdelay(t_clock *x, double f) { accendi((FmOrologio *)x, adesso + std::max(0., f)); }
void clock_set(t_clock *x, long tempo) { accendi((FmOrologio *)x, std::max(adesso, (double)tempo)); }

// L'oggetto setclock di Max permette un tempo diverso; senza, vale quello normale.
void setclock_fdelay(t_setclock *s, t_clock *c, double time) { if (s) fm_manca("setclock_fdelay", "con un oggetto setclock"); clock_fdelay(c, time); }
void setclock_unset(t_setclock *, t_clock *c) { clock_unset(c); }
void setclock_getftime(t_setclock *s, double *time) { if (s) fm_manca("setclock_getftime", "con un oggetto setclock"); *time = adesso; }

// ---- Qelem: più richieste prima dell'esecuzione valgono come una

struct FmQelem { t_object o; void *di; method f; bool in_coda; };
static std::list<FmQelem *> qcoda;
static void q_togli(FmQelem *q) { if (q->in_coda) { qcoda.remove(q); q->in_coda = false; } }
static t_class *classe_qelem() { static t_class *c; if (!c) c = class_new("qelem", 0, (method)q_togli, sizeof(FmQelem), 0, A_CANT, 0); return c; }
void *qelem_new(void *obj, method fn) { FmQelem *q = (FmQelem *)object_alloc(classe_qelem()); q->di = obj; q->f = fn; return q; }
void qelem_set(t_qelem *x) { FmQelem *q = (FmQelem *)x; if (!q->in_coda) { q->in_coda = true; qcoda.push_back(q); } }
void qelem_free(t_qelem *x) { object_free(x); }

void fm_dimentica_rimandati(void *x) {
    coda.remove_if([&](Lavoro &l) { return l.x == x; });
    for (auto i = agenda.begin(); i != agenda.end();) if (i->second.x == x) i = agenda.erase(i); else ++i;
}

static void svuota_code() {
    while (!coda.empty() || !qcoda.empty()) {
        if (!qcoda.empty()) { FmQelem *q = qcoda.front(); qcoda.pop_front(); q->in_coda = false; ((void *(*)(void *))q->f)(q->di); }
        if (!coda.empty()) { Lavoro l = std::move(coda.front()); coda.pop_front(); esegui(l); }
    }
}
void fm_avanza(double ms) {
    double fine = adesso + std::max(0., ms); std::set<FmOrologio *> scattati;
    svuota_code();
    for (;;) {
        double a = agenda.empty() ? HUGE_VAL : agenda.begin()->first, b = suonano.empty() ? HUGE_VAL : suonano.begin()->first;
        if (std::min(a, b) > fine) break;
        // Con 0 ogni orologio scatta una volta sola: uno che si riaccende a zero non deve bloccare tutto.
        if (!ms && b < a && !scattati.insert(suonano.begin()->second).second) break;
        adesso = std::max(adesso, std::min(a, b)); evento++;
        if (a <= b) { Lavoro l = std::move(agenda.begin()->second); agenda.erase(agenda.begin()); esegui(l); }
        else { FmOrologio *c = suonano.begin()->second; spegni(c); ((void *(*)(void *))c->f)(c->di); }
        svuota_code();
    }
    if (fine > adesso) adesso = fine;
}

// ---- Thread e mutex. Un thread solo: il mutex conta, e se bach si
// chiudesse fuori da solo lo diciamo invece di restare fermi per sempre.

struct Serratura { long dentro, ricorsivo; };
long systhread_mutex_new(t_systhread_mutex *m, long flags) { *m = new Serratura{0, flags & SYSTHREAD_MUTEX_RECURSIVE}; return 0; }
long systhread_mutex_free(t_systhread_mutex m) { delete (Serratura *)m; return 0; }
long systhread_mutex_lock(t_systhread_mutex m) {
    Serratura *s = (Serratura *)m; if (!s) return MAX_ERR_GENERIC;
    if (s->dentro && !s->ricorsivo) fm_manca("systhread_mutex_lock", "di un mutex già chiuso: in Max qui si bloccherebbe");
    s->dentro++; return 0;
}
long systhread_mutex_trylock(t_systhread_mutex m) {
    Serratura *s = (Serratura *)m; if (!s || (s->dentro && !s->ricorsivo)) return 1;
    s->dentro++; return 0;
}
long systhread_mutex_unlock(t_systhread_mutex m) { Serratura *s = (Serratura *)m; if (s && s->dentro) s->dentro--; return 0; }
long systhread_create(method, void *, long, long, long, t_systhread *) { FM_MANCA(); return MAX_ERR_GENERIC; }
void systhread_exit(long) { FM_MANCA(); }
