// altrorigo.cpp — risponde alla domanda che bach fa con modifiche-bach/02-altro-rigo.patch: «questa nota è disegnata su un
// altro rigo?». Lo dice lo slot «altrorigo» (int) che scrive web/editor/altrorigo.js: nello score mostrato l'altezza è già
// spostata di d gradi e il numero vale d più 1000 con il suo segno. d > 0: la nota sta sul rigo di sopra.
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "altrorigo.h"
#include <cmath>
#include <map>

namespace {
constexpr long GIA = 1000;

t_voice *arrivo(t_notation_obj *r, t_note *nt) {
    if (r->obj_type != k_NOTATION_OBJECT_SCORE) return NULL;
    for (int s = 0; s < CONST_MAX_SLOTS; s++) {
        if (r->slotinfo[s].slot_type != k_SLOT_TYPE_INT || r->slotinfo[s].slot_name != gensym("altrorigo")) continue;
        t_slotitem *i = nt->slot[s].firstitem;
        const long v = i ? *(long *)i->item : 0;
        if (v > -GIA && v < GIA) return NULL;
        t_voice *mia = (t_voice *)nt->parent->parent->voiceparent;
        // Su un rigo possono stare più voci (attributo numparts): si salta tutto il rigo.
        const long n = v > 0 ? voiceensemble_get_firstvoice(r, mia)->number - 1 : voiceensemble_get_lastvoice(r, mia)->number + 1;
        return n >= 0 && n < r->num_voices ? nth_voice(r, n) : NULL;
    }
    return NULL;
}

// Il posto orizzontale che bach aveva dato a un accordo prima del nostro scarto.
struct Posto { double messo, scarto; };   // messo: stem_offset_ux con lo scarto; scarto: di quanto
std::map<std::pair<t_notation_obj *, unsigned long>, Posto> spostati;

bool nera_o_meno(t_chord *c) { return c->figure.r_num * 2 < c->figure.r_den; }
bool con_gambo(t_chord *c) { return c->figure.r_num < c->figure.r_den; }

// Di quanti pixel va di lato l'accordo spostato c (disegnato su «la») per non stare sopra a quelli di quel rigo.
// Come in Behind Bars (p. 52-57): a seconda o all'unisono le teste si affiancano, la parte con il gambo in giù a destra,
// o a sinistra se è la più alta; all'unisono con due gambi e due figure uguali (nere o meno, o due minime) la testa è una.
double scarto(t_notation_obj *r, t_chord *c, t_voice *la) {
    t_measure *m = nth_measure_of_scorevoice((t_scorevoice *)la, c->parent->measure_number);
    for (t_chord *f = m ? m->firstchord : NULL; f; f = f->next) {
        if (!f->firstnote || f->is_grace_chord != c->is_grace_chord || arrivo(r, f->firstnote)) continue;
        if (f->r_sym_onset.r_num * c->r_sym_onset.r_den != c->r_sym_onset.r_num * f->r_sym_onset.r_den) continue;
        for (t_note *a = c->firstnote; a; a = a->next)
            for (t_note *b = f->firstnote; b; b = b->next) {
                const double passo = r->step_y;
                const double ya = mc_to_yposition_in_scale(r, note_get_screen_midicents(a), (t_voice *)c->parent->voiceparent);
                const double yb = mc_to_yposition_in_scale(r, note_get_screen_midicents(b), la);
                const double dy = ya - yb;   // positivo: la nota spostata è più in basso
                const bool opposti = c->direction * f->direction < 0;
                const bool incrocio = opposti && con_gambo(c) && con_gambo(f) && dy * c->direction > .5 * passo && std::fabs(dy) < 7 * passo;
                if (std::fabs(dy) > 1.5 * passo && !incrocio) continue;
                const bool stessa = (nera_o_meno(c) && nera_o_meno(f)) || (con_gambo(c) && con_gambo(f) && !nera_o_meno(c) && !nera_o_meno(f));
                if (std::fabs(dy) < .5 * passo && stessa && opposti) continue;
                const bool giu = c->direction < 0;
                const double sotto = giu ? ya : yb, sopra = giu ? yb : ya;
                const int lato = sotto < sopra - .5 * passo ? -1 : 1;
                return (giu ? lato : -lato) * 2.7 * passo;
            }
    }
    return 0;
}
}

void ponte_affianca(t_notation_obj *r) {
    for (t_voice *v = r->firstvoice; v && v->number < r->num_voices; v = voice_get_next(r, v))
        for (t_measure *m = ((t_scorevoice *)v)->firstmeasure; m; m = m->next)
            for (t_chord *c = m->firstchord; c; c = c->next) {
                const std::pair<t_notation_obj *, unsigned long> chiave{r, c->r_it.ID};
                auto q = spostati.find(chiave);
                // Se bach ha rifatto la spaziatura il nostro scarto non c'è più: si riparte dal posto nuovo.
                const double vecchio = q != spostati.end() && c->stem_offset_ux == q->second.messo ? q->second.scarto : 0;
                t_voice *la = c->firstnote ? arrivo(r, c->firstnote) : NULL;
                const double nuovo = la && chord_is_on_other_staff(r, c) ? deltaxpixels_to_deltauxpixels(r, scarto(r, c, la)) : 0;
                // Le teste seguono alignment_ux, le travature stem_offset_ux.
                c->alignment_ux += nuovo - vecchio; c->stem_offset_ux += nuovo - vecchio;
                if (nuovo) spostati[chiave] = {c->stem_offset_ux, nuovo}; else if (q != spostati.end()) spostati.erase(q);
            }
}

void ponte_aggancia_altrorigo() { bach_rigo_di_arrivo = arrivo; }
