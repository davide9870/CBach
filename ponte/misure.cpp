// misure.cpp — sostituisce solo le misure date, con un passo di annulla solo. Come «paste replace» di bach, ma
// senza passare dagli appunti. elenco: [ voce misura [ contenuto della misura ] ] …   (numeri da 1)
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "../esterni/bach/source/mains/score/score_api.h"
#include <vector>
#include <string>
#include <sstream>
void set_measure_from_llll(t_score *x, t_measure *measure, t_llll *m, char also_set_tempi, char prev_ts, char *need_update_solos);
void clear_measure(t_score *x, t_measure *measure, char a, char b, char c);
void perform_analysis_and_change(t_score *x, t_jfont *a, t_jfont *b, t_jfont *c, long flags);
extern "C" int misure_sostituisci(t_object *o, const char *elenco) {
    t_score *x = (t_score *)o; t_notation_obj *r = (t_notation_obj *)o;
    long ac; t_atom *av; fm_leggi_atomi(elenco, &ac, &av);
    t_llll *l = llllobj_parse_llll(o, LLLL_OBJ_UI, NULL, ac, av, LLLL_PARSE_CLONE); sysmem_freeptr(av);
    if (!l) return 0;
    std::vector<std::pair<t_measure *, t_llll *>> dove; bool buone = true;
    lock_general_mutex(r);
    for (t_llllelem *e = l->l_head; e; e = e->l_next) {
        t_llll *q = hatom_gettype(&e->l_hatom) == H_LLLL ? hatom_getllll(&e->l_hatom) : NULL;
        if (!q || q->l_size != 3 || hatom_gettype(&q->l_tail->l_hatom) != H_LLLL) { buone = false; break; }
        long v = hatom_getlong(&q->l_head->l_hatom), m = hatom_getlong(&q->l_head->l_next->l_hatom);
        t_scorevoice *voce = v >= 1 && v <= r->num_voices ? (t_scorevoice *)nth_voice(r, v - 1) : NULL;
        t_measure *mis = voce && m >= 1 && m <= voce->num_measures ? nth_measure_of_scorevoice(voce, m - 1) : NULL;
        if (!mis) { buone = false; break; }
        dove.push_back({mis, hatom_getllll(&q->l_tail->l_hatom)});
    }
    if (!buone || dove.empty()) { unlock_general_mutex(r); llll_free(l); return 0; }
    char solo = 0;
    for (auto &[m, c] : dove) {
        create_simple_notation_item_undo_tick(r, (t_notation_item *)m, k_UNDO_MODIFICATION_CHANGE);
        clear_measure(x, m, true, false, false);
        set_measure_from_llll(x, m, c, false, false, &solo);
        recompute_all_for_measure(r, m, true);
    }
    for (auto &[m, c] : dove) { compute_note_approximations_for_measure(r, m, true); check_measure_ties(r, m, false, false); }
    if (solo) update_solos(r);
    r->need_recompute_chords_double_onset = true;   // «paste replace» non lo fa: gli attacchi per l'ascolto
    perform_analysis_and_change(x, NULL, NULL, NULL, k_BEAMING_CALCULATION_DO);
    unlock_general_mutex(r); llll_free(l);
    handle_change_if_there_are_free_undo_ticks(r, k_CHANGED_STANDARD_UNDO_MARKER, k_UNDO_OP_CHANGE_SCORE);
    return (int)dove.size();
}

// Le misure toccate dall'ultimo passo di annulla (o di ripeti): "passo quanti : v m v m …"; "*" se non sono solo misure.
std::string misure_toccate(t_object *o, int ripeti) {
    t_notation_obj *r = (t_notation_obj *)o; t_llll *l = ripeti ? r->redo_llll : r->undo_llll; std::ostringstream s;
    long quanti = ripeti ? r->num_redo_steps : r->num_undo_steps; t_llllelem *e = l ? l->l_head : nullptr;
    if (!e || hatom_gettype(&e->l_hatom) != H_LONG) return "0 0 : *";
    s << (unsigned long long)(uintptr_t)e << ' ' << quanti << " :";
    for (e = e->l_next; e && hatom_gettype(&e->l_hatom) == H_OBJ; e = e->l_next) {
        auto *u = (t_undo_redo_information *)hatom_getobj(&e->l_hatom); t_measure *m = nullptr;
        t_notation_item *i = u->n_it_type == k_MEASURE || u->n_it_type == k_CHORD ? notation_item_retrieve_from_ID(r, u->n_it_ID) : nullptr;
        if (i && u->n_it_type == k_MEASURE && (u->modification_type == k_UNDO_MODIFICATION_CHANGE || u->modification_type == k_UNDO_MODIFICATION_CHANGE_FLAG)) m = (t_measure *)i;
        else if (i && u->n_it_type == k_CHORD) m = ((t_chord *)i)->parent;
        if (!m || !m->voiceparent) return "0 0 : *";
        s << ' ' << m->voiceparent->v_ob.number + 1 << ' ' << m->measure_number + 1;
    }
    return s.str();
}
// Il testo di alcune misure, come le scrive «dump body».
void misure_elenco(t_object *o, const char *elenco, std::vector<t_llll *> &l) {
    t_score *x = (t_score *)o; t_notation_obj *r = (t_notation_obj *)o; std::istringstream s(elenco); long v, m;
    lock_general_mutex(r);
    while (s >> v >> m) {
        t_scorevoice *voce = v >= 1 && v <= r->num_voices ? (t_scorevoice *)nth_voice(r, v - 1) : nullptr;
        t_measure *mis = voce && m >= 1 && m <= voce->num_measures ? nth_measure_of_scorevoice(voce, m - 1) : nullptr;
        l.push_back(mis ? measure_get_values_as_llll(r, mis, k_CONSIDER_FOR_SAVING, r->output_trees, r->output_and_save_level_types) : llll_get());
    }
    unlock_general_mutex(r);
}
