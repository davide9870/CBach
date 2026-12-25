// difese.cpp — i messaggi che fanno chiudere o bloccare bach 0.8.3, evitati da fuori.
// Un messaggio giusto si esegue con altri messaggi di bach, uno sbagliato si ferma
// con un errore. I numeri fra parentesi sono le cause di prove/crash-casi.txt.
#include "difese.h"
#include "../esterni/bach/source/mains/score/score_api.h"
#include <algorithm>
#include <cmath>
#include <functional>
#include <string.h>
#include <vector>
using std::string;
typedef std::vector<t_atom> Atomi;

// ---- Limiti scelti da noi: oltre, bach si blocca o esaurisce la memoria (24)
static const double NUMERO = 1e15;        // qualunque numero
static const long MISURE = 1000;          // misure aggiunte in una volta
static const long TEMPI = 256;            // numeratore di un'indicazione di tempo
static const double LENTO = 1e-3;         // tempo più lento, in semiminime al minuto
static const long CAMPIONI = 100000;      // "sample"
static const long PARTI = 1000;           // "split"
static const long ONSET = 100;            // onset senza parentesi: bach fa una voce per ogni numero
static const double INTERI = 1000;        // durata, in interi
static const size_t NOME = 2000;          // bach copia i nomi in 2048 caratteri (22)

static bool sim(const t_atom *a) { return a->a_type == A_SYM; }
static bool num(const t_atom *a) { return a->a_type == A_LONG || a->a_type == A_FLOAT; }
static const char *testo(const t_atom *a) { return sim(a) ? a->a_w.w_sym->s_name : ""; }
static double valore(t_atom *a) { return a->a_type == A_FLOAT ? a->a_w.w_float : (double)atom_getlong(a); }
static bool uno_di(const char *s, std::initializer_list<const char *> l) { for (auto *v : l) if (!strcmp(s, v)) return true; return false; }
static t_atom simbolo(const char *s) { t_atom a; atom_setsym(&a, gensym(s)); return a; }
static t_atom intero(long n) { t_atom a; atom_setlong(&a, n); return a; }

struct Llll {   // un llll di bach che si libera da solo
    t_llll *l;
    Llll(t_llll *p) : l(p) {}
    ~Llll() { if (l) llll_free(l); }
    Llll(const Llll &) = delete;
};
static t_llll *leggi(t_object *x, long ac, t_atom *av) { return llllobj_parse_llll(x, LLLL_OBJ_UI, NULL, ac, av, LLLL_PARSE_CLONE); }
static t_llllelem *primo(t_llll *l) { return l ? l->l_head : nullptr; }
static t_llll *lista(t_llllelem *e) { return e && hatom_gettype(&e->l_hatom) == H_LLLL ? hatom_getllll(&e->l_hatom) : nullptr; }
static t_symbol *nome(t_llllelem *e) { return e && hatom_gettype(&e->l_hatom) == H_SYM ? hatom_getsym(&e->l_hatom) : nullptr; }
static bool chiama(t_llllelem *e, const char *s) { t_symbol *n = nome(e); return n && !strcmp(n->s_name, s); }
static bool intera(t_llllelem *e) { return e && hatom_gettype(&e->l_hatom) == H_LONG; }

// Dove comincia il valore di un'opzione, scritta "@nome valore" oppure "[ nome valore ]"; -1 se non c'è.
static long opzione(long ac, t_atom *av, const char *quale) {
    for (long i = 1; i < ac; i++) {
        const char *s = testo(av + i);
        if ((*s == '@' || *s == '[') && !strcmp(s + 1, quale)) return i + 1;
        if (i > 1 && !strcmp(s, quale) && !strcmp(testo(av + i - 1), "[")) return i + 1;
    }
    return -1;
}
// Il numero di un'opzione. Nella forma "[ nome 10]" l'ultima parentesi può restare attaccata.
static bool numero(t_atom *a, double *v) {
    if (num(a)) { *v = valore(a); return true; }
    const char *s = testo(a); char *fine; *v = strtod(s, &fine); if (fine == s) return false;
    while (*fine == ']') fine++;
    return !*fine;
}
static t_atom scambia(const t_atom *a, long n) {   // un altro numero, con le stesse parentesi in fondo
    const char *p = strchr(testo(a), ']'); return p ? simbolo((std::to_string(n) + p).c_str()) : intero(n);
}

// ---- Controlli che valgono per qualunque testo

// "1/0", da solo o dentro un'espressione (21); un numero più grande di quelli che bach sa trattare (24).
static bool fra(char c, const char *quali) { return !c || strchr(quali, c); }
static bool diviso_zero(const char *s) {
    for (const char *p = strchr(s, '/'); p; p = strchr(p + 1, '/')) {
        const char *a = p, *b = p + 1;
        while (a > s && isdigit((unsigned char)a[-1])) a--;
        while (*b == '0') b++;
        if (a < p && b > p + 1 && (a == s || fra(a[-1], "[(,*+-=<>!%&| ")) && fra(*b, "]),*+-=<>!%&| ")) return true;
    }
    return false;
}
static bool frazione_enorme(const char *s) {
    int cifre = 0; bool troppe = false;
    if (!strchr(s, '/')) return false;
    for (; *s; s++) {
        if (isdigit((unsigned char)*s)) troppe |= ++cifre > 15;
        else if (strchr("+-/[]", *s)) cifre = 0;
        else return false;
    }
    return troppe;
}
static string controlla_testo(t_object *x, long ac, t_atom *av) {
    long aperte = 0; bool male = false;
    for (long i = 0; i < ac; i++) {
        if (av[i].a_type == A_FLOAT && !(fabs(av[i].a_w.w_float) <= NUMERO)) return "number out of range";
        if (av[i].a_type == A_LONG && !(fabs((double)av[i].a_w.w_long) <= NUMERO)) return "number out of range";
        const char *s = testo(av + i);
        if (diviso_zero(s)) return string("division by zero in \"") + string(s).substr(0, 40) + "\"";
        if (frazione_enorme(s)) return "number out of range";
        for (; *s; s++) if (*s == '[') aperte++; else if (*s == ']' && --aperte < 0) male = true;
    }
    // Le parentesi dentro un testo fra virgolette non contano: decide bach (13).
    if (male || aperte) { Llll l(leggi(x, ac, av)); if (!l.l) return "unbalanced brackets"; }
    return "";
}

// ---- Contenuto: note, slot e intestazioni scritte come llll

static double numeratore(t_llll *l) {
    if (!l || l->l_size != 2 || !intera(l->l_tail)) return 0;
    if (intera(l->l_head)) return hatom_getlong(&l->l_head->l_hatom);
    double somma = 0;
    if (t_llll *parti = lista(l->l_head)) for (t_llllelem *e = parti->l_head; e; e = e->l_next) somma += hatom_getdouble(&e->l_hatom);
    return somma;
}
// "slots": gli slot, ognuno scritto [ numero valori... ] (27).
static string controlla_slot(t_notation_obj *r, t_llllelem *slots) {
    long quante = r->articulations_typo_preferences.num_articulations;
    for (; slots; slots = slots->l_next) {
        t_llll *s = lista(slots); if (!primo(s)) continue;
        long n = llllelem_to_slotnum(r, s->l_head, true);
        if (n < 0 || n >= CONST_MAX_SLOTS || r->slotinfo[n].slot_type != k_SLOT_TYPE_ARTICULATIONS) continue;
        for (t_llllelem *e = s->l_head->l_next; e; e = e->l_next)
            if (!nome(e) && (hatom_getlong(&e->l_hatom) < 0 || hatom_getlong(&e->l_hatom) >= quante))
                return "no articulation number " + std::to_string((long)hatom_getlong(&e->l_hatom)) + ": use its name, or a number from 0 to " + std::to_string(quante - 1);
    }
    return "";
}
static string controlla_teste(t_llll *l) {
    for (t_llllelem *e = l->l_head->l_next; e; e = e->l_next) {   // [ noteheadinfo [ [ font ... ] [ fullname ... ] ... ] ... ] (18)
        t_llll *t = lista(e); bool intero = false, breve = false;
        if (!t) continue;
        for (t_llllelem *f = t->l_head; f; f = f->l_next) if (t_llll *c = lista(f)) if (c->l_size > 1 && nome(c->l_head->l_next)) {
            intero |= chiama(c->l_head, "fullname"); breve |= chiama(c->l_head, "shortname");
        }
        if (!intero || !breve) return "noteheadinfo: each notehead needs a fullname and a shortname";
    }
    return "";
}
// Le figure di un contenuto: ci si ferma agli accordi, senza guardare le note.
static string controlla_figure(t_llll *l) {
    t_llllelem *p = primo(l); if (!p) return "";
    if (is_hatom_number(&p->l_hatom)) return fabs(hatom_getdouble(&p->l_hatom)) > INTERI ? "duration out of range" : "";
    if (chiama(p, "leveltype") && p->l_next && !lista(p->l_next) && hatom_getlong(&p->l_next->l_hatom) < 0) return "leveltype cannot be negative";
    for (; p; p = p->l_next) { string e = controlla_figure(lista(p)); if (!e.empty()) return e; }
    return "";
}
// Un tempo lentissimo, o messo lontanissimo dall'inizio della misura: bach non finisce più di
// calcolare gli spazi (24). "t" è [ figura valore posizione ... ], [ valore ] o un elenco di questi.
static string controlla_tempi(t_llll *t) {
    t_llllelem *p = primo(t); if (!p) return "";
    if (lista(p)) { for (; p; p = p->l_next) { string e = controlla_tempi(lista(p)); if (!e.empty()) return e; } return ""; }
    double figura = .25, v = 0; t_llllelem *q = p->l_next;
    if (q) { if (is_hatom_number(&p->l_hatom)) figura = fabs(hatom_getdouble(&p->l_hatom)); if (figura == 0) figura = .25; }
    if (is_hatom_number(&(q ? q : p)->l_hatom)) v = hatom_getdouble(&(q ? q : p)->l_hatom);
    if (v > 0 && v * figura * 4 < LENTO) return "tempo too slow";
    if (q && q->l_next && is_hatom_number(&q->l_next->l_hatom) && hatom_getdouble(&q->l_next->l_hatom) > TEMPI) return "the tempo is placed outside of the measure";
    return "";
}
static string controlla_contenuto(t_notation_obj *r, t_llll *l, bool metri) {
    if (!l) return "";
    if (chiama(l->l_head, "slots")) return controlla_slot(r, l->l_head->l_next);
    if (chiama(l->l_head, "noteheadinfo")) return controlla_teste(l);
    if (chiama(l->l_head, "clefs")) for (t_llllelem *e = l->l_head; e; e = e->l_next) if (nome(e) && strlen(nome(e)->s_name) > NOME) return "clefs: name too long";
    if (metri && chiama(l->l_head, "g")) return controlla_figure(l);   // un gruppo di acciaccature
    for (t_llllelem *e = l->l_head; e; e = e->l_next) if (t_llll *d = lista(e)) {
        if (metri && e == l->l_head && numeratore(d) > TEMPI) return "time signature out of range: at most " + std::to_string(TEMPI) + " beats";
        if (metri && e == l->l_head && primo(d) && lista(primo(d)) && d->l_head->l_next) { string t = controlla_tempi(lista(d->l_head->l_next)); if (!t.empty()) return t; }
        string s = controlla_contenuto(r, d, metri); if (!s.empty()) return s;
    }
    return "";
}

// ---- Attributi, anche quando arrivano come messaggi o come argomenti

static string controlla_attributo(t_notation_obj *r, t_symbol *n, long ac, t_atom *av) {
    const char *s = n->s_name;
    if (!strcmp(s, "onseteqthresh")) {   // a zero due note insieme non lo sono più (7)
        if (ac && num(av) && !(valore(av) >= 0.0001)) { atom_setfloat(av, 0.0001); if (r) object_warn((t_object *)r, "onseteqthresh: raised to 0.0001 ms, the minimum"); }
    } else if (uno_di(s, {"bgslots", "popupmenuslots"})) {   // (16)
        bool bene = ac <= CONST_MAX_SLOTS;
        for (long i = 0; i < ac && bene; i++) bene = num(av + i) && valore(av + i) >= 1 && valore(av + i) <= CONST_MAX_SLOTS;
        if (!bene) return string(s) + ": use slot numbers from 1 to " + std::to_string(CONST_MAX_SLOTS);
    } else if (!strcmp(s, "numvoices")) {
        if (ac && !(num(av) && valore(av) >= 0 && valore(av) <= CONST_MAX_VOICES)) return "numvoices: use a number from 0 to " + std::to_string(CONST_MAX_VOICES);
    } else if (!strcmp(s, "clefs")) {
        for (long i = 0; i < ac; i++) if (strlen(testo(av + i)) > NOME) return "clefs: name too long";
    }
    return "";
}
static void ferma_suono(t_notation_obj *r) {
    if (!r->playing) return;
    t_atom a = simbolo("stop"); fm_invia((t_object *)r, 0, nullptr, 1, &a);
}
static void lascia_note(t_notation_obj *r) {
    if (r->obj_type != k_NOTATION_OBJECT_SCORE || !r->firstselecteditem) return;
    t_atom a = simbolo("clearselection"); fm_invia((t_object *)r, 0, nullptr, 1, &a);
}
// Togliendo voci, o cambiando che cosa si suona, bach continua a usare ciò che non c'è più (10, 11).
static void prepara_attributo(t_notation_obj *r, t_symbol *n, long ac, t_atom *av) {
    if (n == gensym("playmeasures")) ferma_suono(r);
    if (n == gensym("clefs") && ac && ac != r->num_voices) { ferma_suono(r); if (ac < r->num_voices) lascia_note(r); }   // una chiave per voce
    if (n == gensym("numvoices") && ac && num(av) && valore(av) != r->num_voices) { ferma_suono(r); if (valore(av) < r->num_voices) lascia_note(r); }
}
// Dal ponte passa anche l'inspector di bach, che non è una notazione.
static bool notazione(t_object *x) { t_symbol *n = object_classname(x); return n == gensym("bach.roll") || n == gensym("bach.score"); }

bool difese_attributo(t_object *x, t_symbol *n, long ac, t_atom *av) {
    if (!notazione(x)) return true;
    string e = controlla_testo(x, ac, av);
    if (e.empty()) e = controlla_attributo((t_notation_obj *)x, n, ac, av);
    if (!e.empty()) { object_error(x, "%s: %s", n->s_name, e.c_str()); return false; }
    prepara_attributo((t_notation_obj *)x, n, ac, av);
    return true;
}
string difese_argomenti(const char *argomenti) {
    long ac; t_atom *av; fm_leggi_atomi(argomenti, &ac, &av); string e;
    for (long i = 0, j; i < ac && e.empty(); i = j) {
        for (j = i + 1; j < ac && *testo(av + j) != '@'; j++);
        bool attr = *testo(av + i) == '@'; long da = i + attr;
        Atomi prima(av + da, av + j);
        e = controlla_testo(nullptr, j - da, av + da);
        if (e.empty() && attr) e = controlla_attributo(nullptr, gensym(testo(av + i) + 1), j - da, av + da);
        if (e.empty() && attr && j > da && memcmp(&prima[0], av + da, sizeof(t_atom))) e = "value out of range";
        if (!e.empty() && attr) e = string(testo(av + i)) + ": " + e;
    }
    sysmem_freeptr(av); return e;
}

// ---- Score: misure, tempi e selezione

static void per_ogni_voce(t_notation_obj *r, const std::function<void(t_scorevoice *)> &f) {
    for (t_scorevoice *v = ((t_score *)r)->firstvoice; v && v->v_ob.number < r->num_voices; v = v->next) f(v);
}
static int voci_vuote(t_notation_obj *r) { int n = 0; per_ogni_voce(r, [&](t_scorevoice *v) { n += !v->firstmeasure; }); return n; }

// Dopo un cambiamento bach rifà i conti solo quando si ridisegna; molti messaggi
// però li danno per fatti (2). Qui si rifanno come nel disegno.
static void rifai_conti(t_notation_obj *r) {
    // "clefs" con un altro numero di voci stacca le misure senza segnarlo.
    bool staccate = false;
    per_ogni_voce(r, [&](t_scorevoice *v) { staccate |= v->lastmeasure && (!v->firstmeasure->tuttipoint_reference || !v->lastmeasure->tuttipoint_reference); });
    if (staccate) r->need_recompute_tuttipoints = true;
    else if (!r->need_perform_analysis_and_change) return;
    lock_general_mutex(r);
    perform_analysis_and_change((t_score *)r, NULL, NULL, NULL, k_BEAMING_CALCULATION_DO);
    unlock_general_mutex(r);
}
// La finestra dello slot resta aperta anche se il suo accordo non c'è più, o se era una
// pausa e ora ha delle note (31).
static bool contiene(t_chord *c, void *cerca) {
    for (; c; c = c->next) {
        if (c == cerca) return true;
        for (t_note *n = c->firstnote; n; n = n->next) if (n == cerca) return true;
    }
    return false;
}
static bool esiste(t_notation_obj *r, void *cerca) {
    long i = 0;
    for (t_voice *v = r->firstvoice; v && i < r->num_voices; v = voice_get_next(r, v), i++) {
        if (r->obj_type == k_NOTATION_OBJECT_ROLL) { if (contiene(((t_rollvoice *)v)->firstchord, cerca)) return true; }
        else for (t_measure *m = ((t_scorevoice *)v)->firstmeasure; m; m = m->next) if (contiene(m->firstchord, cerca)) return true;
    }
    return false;
}
void difese_dopo(t_object *x) {
    if (!notazione(x)) return;
    t_notation_obj *r = (t_notation_obj *)x;
    if (!r->active_slot_notationitem && !r->playing) return;
    if (r->obj_type == k_NOTATION_OBJECT_SCORE) rifai_conti(r);   // qui bach unisce le pause, e un accordo può sparire
    t_notation_item *i = r->active_slot_notationitem;
    if (i && (!esiste(r, i) || (i->type == k_CHORD && ((t_chord *)i)->firstnote))) close_slot_window(r);
}
// "showtimesignatures 2" confronta le misure di tutte le voci, anche di quelle che
// non ne hanno (30). Finché ne manca una si disegna come con 1.
DifesaDisegno::DifesaDisegno(t_object *o) : x(nullptr) {
    if (!notazione(o)) return;
    t_notation_obj *r = (t_notation_obj *)o; difese_dopo(o);
    if (r->obj_type != k_NOTATION_OBJECT_SCORE || r->show_time_signatures < 2) return;
    rifai_conti(r); bool manca = false;
    for (t_tuttipoint *t = r->firsttuttipoint; t; t = t->next) for (long i = 0; i < r->num_voices; i++) manca |= !t->measure[i];
    if (manca) { x = o; prima = r->show_time_signatures; r->show_time_signatures = 1; }
}
DifesaDisegno::~DifesaDisegno() { if (x) ((t_notation_obj *)x)->show_time_signatures = prima; }

// "symduration" su misure selezionate: gli stessi accordi, selezionati uno per uno (9).
// Alla fine tornano selezionate le misure.
static int durata_misure(t_notation_obj *r, int ingresso, Atomi &m) {
    std::vector<t_measure *> misure;
    for (t_notation_item *i = r->firstselecteditem; i; i = i->next_selected) if (i->type == k_MEASURE) misure.push_back((t_measure *)i);
    std::vector<long> id;
    lock_general_mutex(r);
    for (t_measure *i : misure) {
        id.push_back(i->r_it.ID); notation_item_delete_from_selection(r, (t_notation_item *)i);
        for (t_chord *c = i->firstchord; c; c = c->next) if (!notation_item_is_selected(r, (t_notation_item *)c)) notation_item_add_to_selection(r, (t_notation_item *)c);
    }
    unlock_general_mutex(r);
    if (r->firstselecteditem) fm_invia((t_object *)r, ingresso, nullptr, m.size(), m.data());
    lock_general_mutex(r);
    per_ogni_voce(r, [&](t_scorevoice *v) { for (t_measure *i = v->firstmeasure; i; i = i->next) {
        if (std::find(id.begin(), id.end(), i->r_it.ID) == id.end()) continue;
        for (t_chord *c = i->firstchord; c; c = c->next) if (notation_item_is_selected(r, (t_notation_item *)c)) notation_item_delete_from_selection(r, (t_notation_item *)c);
        if (!notation_item_is_selected(r, (t_notation_item *)i)) notation_item_add_to_selection(r, (t_notation_item *)i);
    } });
    unlock_general_mutex(r);
    notationobj_invalidate_notation_static_layer_and_redraw(r);
    return FILTRO_FATTO;
}
// Mentre si calcola qui, gli avvisi di bach non escono: li darà lui quando riceve il messaggio.
struct Silenzio {
    decltype(fm_avvisi.console) prima = fm_avvisi.console;
    Silenzio() { fm_avvisi.console = [](t_object *, int, const char *) {}; }
    ~Silenzio() { fm_avvisi.console = prima; }
};
// "symduration = ..." con un risultato fuori misura: si calcola prima di mandarlo.
static string controlla_formula(t_notation_obj *r, long ac, t_atom *av) {
    long n = 0; while (n < ac && *testo(av + n) != '@') n++;
    if (!n || !r->firstselecteditem) return "";
    Silenzio zitto;
    Llll l(leggi((t_object *)r, n, av)); t_atom *f_av = nullptr;   // come bach: le parentesi vanno staccate dai nomi
    long f_ac = l.l ? llll_deparse(l.l, &f_av, 0, LLLL_D_NONE) : 0;
    t_lexpr *f = f_ac ? notation_obj_lexpr_new(f_ac, f_av) : nullptr; if (f_av) bach_freeptr(f_av);
    if (!f) return "";
    string e;
    auto prova = [&](t_chord *c) {
        t_hatom *h = lexpr_eval_for_notation_item(r, (t_notation_item *)c, f); if (!h) return;
        if (is_hatom_number(h) && !(fabs(hatom_getdouble(h)) <= INTERI)) e = "duration out of range";
        bach_freeptr(h);
    };
    for (t_notation_item *i = r->firstselecteditem; i && e.empty(); i = i->next_selected) {
        if (i->type == k_NOTE) prova(((t_note *)i)->parent);
        else if (i->type == k_CHORD) prova((t_chord *)i);
        else if (i->type == k_MEASURE) for (t_chord *c = ((t_measure *)i)->firstchord; c; c = c->next) prova(c);
    }
    lexpr_free(f); return e;
}
static string controlla_overtype(t_notation_obj *r, t_llll *l) {   // (28)
    t_llllelem *dove = l->l_head->l_next; t_llll *punti = lista(dove), *nuovo = dove ? lista(dove->l_next) : nullptr;
    if (!primo(punti) || !nuovo) return "";
    string e = controlla_figure(nuovo); if (!e.empty()) return e;
    t_timepoint da, a; parse_open_timepoint_syntax_from_llllelem(r, punti->l_head, NULL, NULL, &da); a = da;
    if (punti->l_head->l_next) parse_open_timepoint_syntax_from_llllelem(r, punti->l_head->l_next, NULL, NULL, &a);
    else a.voice_num = da.voice_num + (long)nuovo->l_size - 1;
    if (da.voice_num < 0 || da.voice_num >= r->num_voices) return "there is no voice " + std::to_string(da.voice_num + 1);
    per_ogni_voce(r, [&](t_scorevoice *v) {
        long n = v->v_ob.number; bool toccata = n == da.voice_num || (n > da.voice_num && n <= a.voice_num);
        if (toccata && !nth_measure_of_scorevoice(v, da.measure_num)) e = "voice " + std::to_string(n + 1) + " has no measure " + std::to_string(da.measure_num + 1);
    });
    return e;
}

// ---- Esportazioni

static string controlla_lilypond(t_notation_obj *r, long ac, t_atom *av) {   // (6)
    Llll arg(leggi((t_object *)r, ac - 1, av + 1)); if (!arg.l) return "";
    t_symbol *file = nullptr; t_llll *voci = nullptr;
    llll_parseargs_and_attrs_destructive((t_object *)r, arg.l, "sl", gensym("filename"), &file, gensym("voices"), &voci);
    Llll scritte(voci), quali(voci && voci->l_size ? llll_develop_ranges(voci) : nullptr); string e;
    per_ogni_voce(r, [&](t_scorevoice *v) {
        bool si = !quali.l; if (quali.l) for (t_llllelem *q = quali.l->l_head; q; q = q->l_next) si |= hatom_getlong(&q->l_hatom) == v->v_ob.number + 1;
        t_tempo *ultimo = nullptr; for (t_measure *m = v->firstmeasure; m; m = m->next) if (m->lasttempo) ultimo = m->lasttempo;
        if (si && ultimo && ultimo->interpolation_type) e = "the last tempo of voice " + std::to_string(v->v_ob.number + 1) + " is an accelerando or rallentando that leads nowhere: bach cannot export it";
    });
    return e;
}
// Un accordo senza durata (21); una voce senza misure, che bach scrive ma poi non sa rileggere (29).
static string controlla_xml(t_notation_obj *r) {
    string e; per_ogni_voce(r, [&](t_scorevoice *v) { if (!v->firstmeasure) e = "voice " + std::to_string(v->v_ob.number + 1) + " has no measures"; for (t_measure *m = v->firstmeasure; m; m = m->next) for (t_chord *c = m->firstchord; c; c = c->next)
        if (!c->r_sym_duration.r_num || c->r_sym_duration.r_den <= 0) e = "voice " + std::to_string(v->v_ob.number + 1) + ", measure " + std::to_string(m->measure_number + 1) + " has a chord without a duration"; });
    return e;
}
static string controlla_esportazione(t_notation_obj *r, bool score, const char *cosa, long ac, t_atom *av) {
    if (!strcmp(cosa, "exportpwgl")) return "not available: bach 0.8.3 crashes with this message";   // (1)
    for (const char *o : {"voices", "directionslots"}) {
        long i = opzione(ac, av, o);
        for (; i > 0 && i < ac && *testo(av + i) != '@'; i++) {
            string s = testo(av + i); size_t p = s.find_first_of("0123456789"); double n = num(av + i) ? valore(av + i) : p == string::npos ? 0 : atof(s.c_str() + p);
            if (fabs(n) > 1000) return string(o) + " out of range";
        }
    }
    if (!strcmp(cosa, "exportmidi")) {
        long i = opzione(ac, av, "resolution");
        double n; if (i > 0 && i < ac && (!numero(av + i, &n) || n < 1 || n > 32767)) return "resolution must be from 1 to 32767";
    }
    if (!score) return "";
    if (uno_di(cosa, {"exportlilypond", "exportlilypondpdf"})) return controlla_lilypond(r, ac, av);
    if (!strcmp(cosa, "exportxml")) return controlla_xml(r);
    if (!strcmp(cosa, "exportmidi") && !get_longest_scorevoice((t_score *)r)) return "there are no measures to export";   // (3)
    if (!strcmp(cosa, "exportmidi")) for (t_marker *m = r->firstmarker; m; m = m->next)   // un marker aggiunto a una misura che non c'era
        if (m->attach_to != k_MARKER_ATTACH_TO_MS && !notation_item_retrieve_from_ID(r, m->measure_attach_ID)) return "a marker is attached to a measure that does not exist";
    return "";
}

// ---- Slot

static bool nome_slot(t_notation_obj *r, t_llllelem *e) { long n = llllelem_to_slotnum(r, e, true); return n >= 0 && n < CONST_MAX_SLOTS; }
// Cambiare l'ultimo elemento di uno slot vuoto, o rendere attivo un file che non c'è (15).
static string controlla_elemento(t_notation_obj *r, t_llll *l) {
    t_llllelem *s = l->l_head->l_next, *p = s ? s->l_next : nullptr, *v = p ? p->l_next : nullptr;
    if (!p || !nome_slot(r, s)) return "";
    long n = llllelem_to_slotnum(r, s, true), tipo = r->slotinfo[n].slot_type;
    if (tipo == k_SLOT_TYPE_ARTICULATIONS && v && !nome(v) && !lista(v)) {
        long a = hatom_getlong(&v->l_hatom), quante = r->articulations_typo_preferences.num_articulations;
        if (a < 0 || a >= quante) return "no articulation number " + std::to_string(a);
    }
    Llll valori(llll_clone(l)); for (int i = 0; i < 3 && valori.l->l_head; i++) llll_behead(valori.l);
    if (valori.l->l_depth > 1) llll_flatten(valori.l, 1, 0);   // come fa bach
    v = valori.l->l_head;
    bool file = tipo == k_SLOT_TYPE_FILELIST && v && intera(valori.l->l_tail);
    long attivo = file ? hatom_getlong(&valori.l->l_tail->l_hatom) : 1, dove = nome(p) ? 1 : hatom_getlong(&p->l_hatom);
    if (file && attivo < 0) return "use a file number from 1, or 0 for the last file";
    bool vuoto = false;
    auto guarda = [&](t_notation_item *i) { t_slot *x = notation_item_get_slot(r, i, n); if (x && !x->firstitem) vuoto = true; };
    for (t_notation_item *i = r->firstselecteditem; i; i = i->next_selected) {
        if (i->type == k_NOTE) guarda(i);
        else if (i->type == k_CHORD) { if (!((t_chord *)i)->firstnote) guarda(i); for (t_note *q = ((t_chord *)i)->firstnote; q; q = q->next) guarda((t_notation_item *)q); }
        else if (i->type == k_MEASURE) for (t_chord *c = ((t_measure *)i)->firstchord; c; c = c->next) for (t_note *q = c->firstnote; q; q = q->next) guarda((t_notation_item *)q);
    }
    if (vuoto && ((file && !attivo && !nome(v)) || dove < 0)) return "slot " + std::to_string(n + 1) + " is empty in some selected notes";
    return "";
}

// ---- Messaggi

static string troppo_grandi(t_object *x, const char *m, long ac, t_atom *av) {   // (24)
    double limite = 0;
    if (uno_di(m, {"appendmeasures", "insertmeasures", "ceilmeasures", "addmeasures"})) limite = MISURE;
    else if (!strcmp(m, "sample")) limite = CAMPIONI;
    else if (!strcmp(m, "split")) limite = PARTI;
    if (limite) {
        Llll l(leggi(x, ac, av));
        for (t_llllelem *e = primo(l.l); e; e = e->l_next) if ((is_hatom_number(&e->l_hatom) || hatom_gettype(&e->l_hatom) == H_PITCH) && hatom_getdouble(&e->l_hatom) > limite) return "at most " + std::to_string((long)limite) + " at a time";
    }
    if (!strcmp(m, "symduration") && ac > 1 && num(av + 1) && fabs(valore(av + 1)) > INTERI) return "duration out of range";
    if (!strcmp(m, "respell")) for (const char *o : {"sharpest", "flattest"}) {
        long i = opzione(ac, av, o); double n; if (i > 0 && i < ac && numero(av + i, &n)) return string("@") + o + " must be a note name, like A#";
    }
    if (uno_di(m, {"read", "readsinglesymbol"})) {
        long n = 0; char *b = nullptr; atom_gettext(ac - 1, av + 1, &n, &b, 0); if (b) sysmem_freeptr(b);
        if (n > (long)NOME) return "file name too long";
    }
    return "";
}

int difese_messaggio(t_object *x, int ingresso, long ac, t_atom *av) {
    if (!notazione(x)) return FILTRO_PASSA;
    t_notation_obj *r = (t_notation_obj *)x; bool score = r->obj_type == k_NOTATION_OBJECT_SCORE;
    Atomi m(av, av + ac); string e = controlla_testo(x, ac, av); bool cambiato = false;
    const char *c = ingresso == 0 && ac ? testo(av) : "";
    auto fermato = [&](const string &perche) { if (*c && *c != '[') object_error(x, "%s: %s", c, perche.c_str()); else object_error(x, "%s", perche.c_str()); return FILTRO_FERMATO; };
    if (!e.empty()) return fermato(e);
    if (!score && ingresso == 1 && ac > ONSET && num(av)) return fermato("without brackets, bach makes one voice for each onset: write [ 0 500 ... ] for one voice");   // (24)
    if (!strcmp(c, "restore_preset")) return fermato("this message is only for Max presets");   // (17)
    if (!(e = troppo_grandi(x, c, ac, av)).empty()) return fermato(e);
    if (score) rifai_conti(r);

    t_symbol *s = ac && sim(av) ? av->a_w.w_sym : nullptr;
    if (s && ingresso == 0 && class_attr_get(object_class(x), s)) {
        if (!(e = controlla_attributo(r, s, ac - 1, &m[1])).empty()) { object_error(x, "%s", e.c_str()); return FILTRO_FERMATO; }
        cambiato = memcmp(&m[0], av, ac * sizeof(t_atom)); prepara_attributo(r, s, ac - 1, av + 1);
    }
    if (!strncmp(c, "export", 6) && !(e = controlla_esportazione(r, score, c, ac, av)).empty()) return fermato(e);

    // I messaggi con un contenuto si leggono una volta anche qui.
    bool parentesi = false; for (long i = 0; i < ac && !parentesi; i++) parentesi = strchr(testo(av + i), '[');
    bool elemento = uno_di(c, {"changeslotitem", "changeslotvalue", "appendslotitem", "prependslotitem", "insertslotitem"}), numero_slot = uno_di(c, {"slottoname", "reducefunction"});
    if (parentesi || elemento || numero_slot || uno_di(c, {"inscreenpos", "subroll", "clefs", "noteheadinfo", "addtempo", "copy"})) {
        Llll l(leggi(x, ac, av));
        if (primo(l.l)) {
            t_llllelem *a = l.l->l_head->l_next;
            bool metri = score && uno_di(c, {"score", "appendmeasure", "appendmeasures", "addmeasure", "addmeasures", "insertmeasure", "insertmeasures", "insertvoice", "measureinfo", "[", ""});
            e = controlla_contenuto(r, l.l, metri || (score && *c == '['));
            if (e.empty() && !strcmp(c, "measureinfo") && numeratore(lista(a)) > TEMPI) e = "time signature out of range: at most " + std::to_string(TEMPI) + " beats";
            if (e.empty() && uno_di(c, {"setslot", "addslot"})) e = controlla_slot(r, a);
            if (e.empty() && elemento) e = controlla_elemento(r, l.l);
            if (e.empty() && numero_slot && a && !nome_slot(r, a) && !(*c == 'r' && chiama(a, "durationline"))) e = "use a slot name or a slot number from 1 to " + std::to_string(CONST_MAX_SLOTS);   // (20)
            if (e.empty() && !strcmp(c, "inscreenpos")) for (t_llllelem *q = a; q; q = q->l_next) if (lista(q) && (q == a || !lista(q)->l_size)) e = "use a position from 0 to 1, then a time or a name";   // (14)
            if (e.empty() && !strcmp(c, "subroll") && chiama(a, "onset") && !a->l_next) e = "after \"onset\", write the voices and the time range";   // (19)
            if (e.empty() && !strcmp(c, "copy") && (chiama(a, "slot") || chiama(a, "slots")) && intera(a->l_next)) {
                long n = hatom_getlong(&a->l_next->l_hatom); if (n < 0 || n > CONST_MAX_SLOTS) e = "use a slot number from 1 to " + std::to_string(CONST_MAX_SLOTS);   // (20)
            }
            if (e.empty() && score && !strcmp(c, "addtempo")) {   // prima può esserci il numero della misura
                Llll t(llll_clone(l.l)); llll_behead(t.l); if (intera(t.l->l_head)) llll_behead(t.l);
                e = controlla_tempi(lista(primo(t.l)) ? lista(t.l->l_head) : t.l);
            }
            if (e.empty() && score && !strcmp(c, "overtype")) e = controlla_overtype(r, l.l);
            if (e.empty() && score && !strcmp(c, "collapse") && primo(lista(a))) {   // la prima voce fa da riferimento: anche una tolta (10)
                long v = hatom_getlong(&lista(a)->l_head->l_hatom); if (v > r->num_voices) e = "there is no voice " + std::to_string(v);
            }
            if (!e.empty()) return fermato(e);
        }
    }

    if (score && ac > 1 && !strcmp(c, "interp") && !strcmp(testo(av + 1), "timesig") && voci_vuote(r)) return fermato("a voice has no measures");   // (3)
    if (uno_di(c, {"write", "writetxt"})) {   // a zero bach toglie gli zeri anche dagli interi: 100 diventa 1 (23)
        long i = opzione(ac, av, "maxdecimals");
        double n = 1; if (i > 0 && i < ac && !numero(av + i, &n)) return fermato("maxdecimals must be a number");
        if (n < 1 || n > 100) {
            m[i] = scambia(av + i, n < 1 ? 1 : 100); cambiato = true; object_warn(x, "%s: maxdecimals must be from 1 to 100", c);
        }
    }
    if (uno_di(c, {"deletevoice", "insertvoice"}) || (score && uno_di(c, {"undo", "redo"}))) ferma_suono(r);   // (11)
    if (!strcmp(c, "deletevoice")) lascia_note(r);   // (10)

    if (!strcmp(c, "exportimage")) { DifesaDisegno d(x); if (d.x) { fm_invia(x, ingresso, nullptr, m.size(), m.data()); return FILTRO_FATTO; } }

    if (!score && !strcmp(c, "tail") && ac > 1 && !strcmp(testo(av + 1), "=")) {   // (8)
        bool sola = false; for (t_notation_item *i = r->firstselecteditem; i; i = i->next_selected) sola |= i->type == k_NOTE;
        if (sola && ac == 3 && num(av + 2)) { m.erase(m.begin() + 1); cambiato = true; }
        else if (sola) return fermato("a formula works only on whole chords: use a number, or \"duration = ...\"");
    }
    if (score && !strcmp(c, "symduration") && ac > 1) {
        if (!strcmp(testo(av + 1), "=") && !(e = controlla_formula(r, ac - 2, av + 2)).empty()) return fermato(e);
        long i = opzione(ac, av, "adaptts"), j = opzione(ac, av, "adaptscope");   // (5)
        double si = 0, dove = 1; if (i > 0 && i < ac) numero(av + i, &si); if (j > 0 && j < ac) numero(av + j, &dove);
        if ((long)si && (long)dove) {
            if (j > 0 && j < ac) m[j] = scambia(av + j, 0); else { m.push_back(simbolo("@adaptscope")); m.push_back(intero(0)); }
            cambiato = true; if (r->firstselecteditem) object_warn(x, "symduration: only the measures of the selected chords are adapted");
        }
        for (t_notation_item *q = r->firstselecteditem; q; q = q->next_selected) if (q->type == k_MEASURE) return durata_misure(r, ingresso, m);
    }
    if (!cambiato) return FILTRO_PASSA;
    fm_invia(x, ingresso, nullptr, m.size(), m.data());
    return FILTRO_FATTO;
}
