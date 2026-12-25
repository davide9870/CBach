// filtro.cpp — i messaggi e i tasti che fanno chiudere bach 0.8.3, evitati da fuori.
#include "filtro.h"
#include "difese.h"
#include "notation/notation.h"
#include <string.h>

static bool dice(t_atom *a, const char *s) { return a->a_type == A_SYM && !strcmp(a->a_w.w_sym->s_name, s); }

// "cut slot" senza la finestra di uno slot aperta: bach cerca la nota da annullare
// nella finestra, che non c'è. "copy slot" + "eraseslot" fanno lo stesso lavoro.
static int taglia_slot(t_notation_obj *r, int ingresso, long ac, t_atom *av) {
    t_object *x = (t_object *)r;
    if (r->active_slot_notationitem) return FILTRO_PASSA;
    if (ac < 3 || dice(av + 2, "active")) { object_error(x, "cut slot: no slot window is open"); return FILTRO_FERMATO; }
    bool numero = av[2].a_type == A_LONG && av[2].a_w.w_long >= 1 && av[2].a_w.w_long <= CONST_MAX_SLOTS;
    if (!numero && !dice(av + 2, "all")) {
        object_error(x, "cut slot: use \"all\" or a slot number from 1 to %d", CONST_MAX_SLOTS);
        return FILTRO_FERMATO;
    }
    t_atom copia[3] = {av[0], av[1], av[2]}, togli[2] = {av[0], av[2]};
    atom_setsym(copia, gensym("copy")); atom_setsym(togli, gensym("eraseslot"));
    fm_invia(x, ingresso, nullptr, 3, copia);
    fm_invia(x, ingresso, nullptr, 2, togli);
    return FILTRO_FATTO;
}

// "exportmidi" senza nessuna voce valida: bach se ne accorge, ma uscendo libera
// memoria mai creata. Le voci si leggono come fa bach in *_dowritemidi.
static int esporta_midi(t_notation_obj *r, long ac, t_atom *av) {
    t_object *x = (t_object *)r;
    t_llll *arg = llllobj_parse_llll(x, LLLL_OBJ_UI, NULL, ac - 1, av + 1, LLLL_PARSE_CLONE), *voci = nullptr;
    if (!arg) return FILTRO_PASSA;
    t_symbol *nome = nullptr; t_atom_long n[6] = {}; t_rational figura = {0, 1};
    if (r->obj_type == k_NOTATION_OBJECT_ROLL) {
        llll_parseargs_and_attrs_destructive(x, arg, "siiiiiil", gensym("filename"), &nome, gensym("exportmarkers"), n, gensym("exportbarlines"), n + 1,
            gensym("exportdivisions"), n + 2, gensym("exportsubdivisions"), n + 3, gensym("format"), n + 4, gensym("resolution"), n + 5, gensym("voices"), &voci);
    } else {
        llll_parseargs_and_attrs_destructive(x, arg, "siiiiiirl", gensym("filename"), &nome, gensym("exportmarkers"), n, gensym("exportbarlines"), n + 1,
            gensym("exportdivisions"), n + 2, gensym("format"), n + 3, gensym("resolution"), n + 4, gensym("temporampsamplingrate"), n + 5,
            gensym("temporampsamplingfigure"), &figura, gensym("voices"), &voci);
    }
    bool valida = !voci || !voci->l_size;   // nessuna richiesta: bach le esporta tutte
    if (!valida) {
        t_llll *una_a_una = llll_develop_ranges(voci);
        for (t_llllelem *e = una_a_una->l_head; e && !valida; e = e->l_next) {
            long v = hatom_getlong(&e->l_hatom); valida = v >= 1 && v <= r->num_voices;
        }
        llll_free(una_a_una);
    }
    if (voci) llll_free(voci);
    llll_free(arg);
    if (valida) return FILTRO_PASSA;
    object_error(x, "exportmidi: no valid voices to export (for a range, write [voices [1 3]])");
    return FILTRO_FERMATO;
}

int filtro_messaggio(t_object *x, int ingresso, long ac, t_atom *av) {
    t_notation_obj *r = (t_notation_obj *)x;
    if (int d = difese_messaggio(x, ingresso, ac, av)) return d;
    if (ac >= 2 && dice(av, "cut") && (dice(av + 1, "slot") || dice(av + 1, "slots"))) return taglia_slot(r, ingresso, ac, av);
    if (ac >= 1 && dice(av, "exportmidi")) return esporta_midi(r, ac, av);
    return FILTRO_PASSA;
}

// Cmd X su una sola dinamica, senza la finestra di uno slot aperta: è lo stesso
// errore di "cut slot". Cmd C e poi Backspace fanno lo stesso lavoro.
int filtro_tasto(t_object *x, long codice, long mod) {
    t_notation_obj *r = (t_notation_obj *)x;
    if (codice != 'x' || !(mod & eCommandKey) || !r->allow_copy_paste || r->active_slot_notationitem) return FILTRO_PASSA;
    if (r->num_selecteditems != 1 || r->firstselecteditem->type != k_DYNAMICS) return FILTRO_PASSA;
    fm_tasto(x, 'c', eCommandKey, 0);
    fm_tasto(x, JKEY_BACKSPACE, 0, 8);
    return FILTRO_FATTO;
}
