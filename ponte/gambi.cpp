// gambi.cpp — due ritocchi al disegno dello score, fatti da fuori con le funzioni di bach (nessuna modifica ai
// suoi file). La musica non cambia: si toccano solo dati di disegno, e si rifanno prima di ogni disegno.
//  1. Verso del gambo: lo slot «gambo» (int, 1 in su, -1 in giù) sulle note di un accordo. Vale per tutta la
//     travatura o il gruppo a cui l'accordo appartiene, come fa bach.
//  2. Più voci su un rigo: se le altre voci in una battuta non hanno note, le pause della prima stanno al posto
//     normale (bach le alzerebbe comunque).
//  3. Corone sugli accordi senza gambo (intere e brevi): bach le mette in cima a un gambo che non si vede. Il verso
//     in giù, che su queste note non si vede, le riporta vicino al rigo o alla nota.
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "../esterni/bach/source/mains/score/score_api.h"
#include "gambi.h"
#include "altrorigo.h"
#include <map>
#include <string>
#include <vector>

namespace {
// Il verso che bach aveva imposto prima del nostro, per poterlo rimettere.
std::map<std::pair<t_notation_obj *, unsigned long>, char> forzati;

int slot_gambo(t_notation_obj *r) {
    for (int n = 0; n < CONST_MAX_SLOTS; n++)
        if (r->slotinfo[n].slot_type == k_SLOT_TYPE_INT && r->slotinfo[n].slot_name == gensym("gambo")) return n;
    return -1;
}
int voluto(t_chord *c, int slot) {
    if (slot < 0) return 0;
    for (t_note *n = c->firstnote; n; n = n->next)
        if (t_slotitem *i = n->slot[slot].firstitem) { long v = *(long *)i->item; if (v) return v > 0 ? 1 : -1; }
    return 0;
}
bool corona_senza_gambo(t_notation_obj *r, t_chord *c) {
    if (c->r_sym_duration.r_num < c->r_sym_duration.r_den) return false;
    for (t_note *n = c->firstnote; n; n = n->next)
        for (int s = 0; s < CONST_MAX_SLOTS; s++) {
            if (r->slotinfo[s].slot_type != k_SLOT_TYPE_ARTICULATIONS) continue;
            for (t_slotitem *i = n->slot[s].firstitem; i; i = i->next) {
                t_symbol *nome = ((t_articulation *)i->item)->original_name;
                if (nome && !strncmp(nome->s_name, "ferm", 4)) return true;
            }
        }
    return false;
}
void accordi_di(t_llll *box, std::vector<t_chord *> &out) {
    for (t_llllelem *e = box->l_head; e; e = e->l_next)
        if (hatom_gettype(&e->l_hatom) == H_LLLL) accordi_di(hatom_getllll(&e->l_hatom), out);
        else if (hatom_gettype(&e->l_hatom) == H_OBJ) out.push_back((t_chord *)hatom_getobj(&e->l_hatom));
}
// Il livello dell'albero ritmico travato (o gruppo, o acciaccature) che contiene l'accordo.
t_llll *travatura(t_llll *box, t_chord *cerca) {
    for (t_llllelem *e = box->l_head; e; e = e->l_next) {
        if (hatom_gettype(&e->l_hatom) != H_LLLL) continue;
        t_llll *sotto = hatom_getllll(&e->l_hatom);
        std::vector<t_chord *> dentro; accordi_di(sotto, dentro);
        bool c_e = false; for (t_chord *c : dentro) c_e = c_e || c == cerca;
        if (!c_e) continue;
        auto *p = (t_rhythm_level_properties *)sotto->l_thing.w_obj;
        return p && (p->beam_number > 0 || p->is_tuplet || p->is_grace) ? sotto : travatura(sotto, cerca);
    }
    return nullptr;
}
bool con_note(t_measure *m) { for (t_chord *c = m->firstchord; c; c = c->next) if (c->firstnote) return true; return false; }
bool sola(t_notation_obj *r, t_voice *v, t_measure *m) {   // le altre voci del rigo, in questa battuta, non hanno note
    for (t_voice *a = voice_get_next(r, v); a && a->number < r->num_voices && a->part_index > 0; a = voice_get_next(r, a)) {
        t_measure *n = nth_measure_of_scorevoice((t_scorevoice *)a, m->measure_number);
        if (n && con_note(n)) return false;
    }
    return true;
}
}

extern "C" const char *ponte_compagni(ponte_oggetto *o, int voce, int misura, int indice) {
    static std::string testo;
    testo.clear();
    if (!o) return testo.c_str();
    t_object *x = *(t_object **)o;
    if (object_classname(x) != gensym("bach.score") || voce < 1 || misura < 1) return testo.c_str();
    t_notation_obj *r = (t_notation_obj *)x;
    lock_general_mutex(r);
    for (t_voice *v = r->firstvoice; v && v->number < r->num_voices; v = voice_get_next(r, v)) {
        if (v->number != voce - 1) continue;
        t_measure *m = nth_measure_of_scorevoice((t_scorevoice *)v, misura - 1);
        t_chord *c = m ? m->firstchord : NULL;
        for (int i = 1; c && i < indice; i++) c = c->next;
        if (!c) break;
        testo = std::to_string((int)c->direction);
        std::vector<t_chord *> gruppo{c};
        if (t_llll *box = m->rhythmic_tree ? travatura(m->rhythmic_tree, c) : nullptr) { gruppo.clear(); accordi_di(box, gruppo); }
        int i = 1;
        for (t_chord *q = m->firstchord; q; q = q->next, i++)
            for (t_chord *g : gruppo) if (g == q) testo += " " + std::to_string(i);
    }
    unlock_general_mutex(r);
    return testo.c_str();
}

extern "C" void ponte_sistema(ponte_oggetto *o) {
    ponte_aggancia_altrorigo();
    if (!o) return;
    t_object *x = *(t_object **)o;   // l'oggetto del ponte comincia con quello di Max
    if (object_classname(x) != gensym("bach.score")) return;
    t_notation_obj *r = (t_notation_obj *)x;
    if (r->j_isdragging) return;
    // Prima bach finisce i suoi conti: altrimenti rifarebbe le travature dopo di noi.
    for (t_voice *v = r->firstvoice; v && v->number < r->num_voices; v = voice_get_next(r, v))
        for (t_measure *m = ((t_scorevoice *)v)->firstmeasure; m; m = m->next)
            if (m->need_recompute_beamings || m->need_recompute_beams_positions) r->need_perform_analysis_and_change = true;
    if (r->need_perform_analysis_and_change) perform_analysis_and_change((t_score *)x, NULL, NULL, NULL, k_BEAMING_CALCULATION_DO);
    lock_general_mutex(r);
    const int slot = slot_gambo(r);
    bool da_rifare = false;
    for (t_voice *v = r->firstvoice; v && v->number < r->num_voices; v = voice_get_next(r, v)) {
        const bool prima_di_piu = voiceensemble_get_numparts(r, v) > 1 && v->part_index == 0;
        for (t_measure *m = ((t_scorevoice *)v)->firstmeasure; m; m = m->next) {
            // Il verso voluto da ogni accordo, contando i compagni di travatura.
            std::map<t_chord *, std::pair<int, t_llll *>> voluti;
            for (t_chord *c = m->firstchord; c; c = c->next) {
                int d = voluto(c, slot); if (!d && corona_senza_gambo(r, c)) d = -1;
                if (!d) continue;
                t_llll *box = m->rhythmic_tree ? travatura(m->rhythmic_tree, c) : nullptr;
                std::vector<t_chord *> gruppo{c};
                if (box) { gruppo.clear(); accordi_di(box, gruppo); }
                for (t_chord *g : gruppo) voluti[g] = {d, box};
            }
            // Verso tolto (o annullato): si torna a quello di bach.
            for (t_chord *c = m->firstchord; c; c = c->next) {
                auto f = forzati.find({r, c->r_it.ID});
                if (f == forzati.end() || voluti.count(c)) continue;
                c->imposed_direction = f->second; c->need_recompute_parameters = true; forzati.erase(f);
                m->need_recompute_beams_positions = true; da_rifare = true;
                if (m->tuttipoint_reference) m->tuttipoint_reference->need_recompute_spacing = k_SPACING_RECALCULATE;
            }
            // Verso scelto.
            bool cambiato = false;
            for (auto &[c, q] : voluti) {
                auto [d, box] = q;
                if (c->direction == d) continue;
                if (box) { ((t_rhythm_level_properties *)box->l_thing.w_obj)->direction = d; set_direction_for_level(box, d); }
                forzati.insert({{r, c->r_it.ID}, c->imposed_direction});
                c->imposed_direction = d;
                calculate_chord_parameters(r, c, get_voice_clef(r, v), true);
                cambiato = true;
                // Il gambo cambia lato: senza rifare la spaziatura le teste si spostano rispetto ai tempi.
                if (m->tuttipoint_reference) { m->tuttipoint_reference->need_recompute_spacing = k_SPACING_RECALCULATE; da_rifare = true; }
            }
            // Pause della prima voce quando le altre tacciono.
            if (prima_di_piu) {
                const bool sole = sola(r, v, m);
                for (t_chord *c = m->firstchord; c; c = c->next) {
                    if (c->firstnote) continue;
                    if (sole) c->float_steps = 0;
                    else if (!c->float_steps) cambiato = true;   // è arrivata una nota: bach rifà i suoi conti
                }
            }
            if (cambiato) {
                build_beams_structures(r, m); m->need_recompute_beams_positions = false;
                if (prima_di_piu && sola(r, v, m))   // build_beams_structures rialza le pause
                    for (t_chord *c = m->firstchord; c; c = c->next) if (!c->firstnote) c->float_steps = 0;
            }
        }
    }
    unlock_general_mutex(r);
    if (da_rifare) {
        r->need_perform_analysis_and_change = true;
        perform_analysis_and_change((t_score *)x, NULL, NULL, NULL, k_BEAMING_CALCULATION_DO);
    }
    lock_general_mutex(r);
    ponte_affianca(r);
    unlock_general_mutex(r);
}
