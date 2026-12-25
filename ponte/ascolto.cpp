// ascolto.cpp — tempo, elenco delle note e cursore per chi fa suonare bach.
// Legge i dati di bach; li cambia solo per un momento e li rimette com'erano.
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "ascolto.h"
#include <cmath>
#include <deque>
#include <map>

static t_notation_obj *notazione(void *x) { return (t_notation_obj *)x; }
// Fra gli oggetti del ponte c'è anche l'inspector di bach, che non ha né tempo né loop.
static bool ha_un_tempo(void *x) {
    t_symbol *n = object_classname(x);
    return n == gensym("bach.roll") || n == gensym("bach.score");
}

// ---- Cursore

// Un tratto senza salti: all'istante "da" il cursore era in "ms".
struct Tratto { double da, ms; };
static std::map<void *, std::deque<Tratto>> tratti;
static double ritardo_disegno;

static double cursore(void *x, double ritardo) {
    if (!ha_un_tempo(x)) return NAN;
    t_notation_obj *r = notazione(x);
    if (!r->playing || r->playing_scheduling_type != k_SCHEDULING_STANDARD) { tratti.erase(x); return NAN; }
    // bach segna l'istante e il punto da cui è partito, e li riscrive a ogni giro
    // di loop. Il punto da solo può cambiare con "setcursor": lì non c'è un salto.
    auto &t = tratti[x];
    if (t.empty() || t.back().da != r->start_play_time) t.push_back({r->start_play_time, r->play_head_start_ms});
    double quando = fm_adesso() - ritardo;
    while (t.size() > 1 && t[1].da <= quando - 5000) t.pop_front();
    size_t i = t.size() - 1; while (i && t[i].da > quando) i--;
    return t[i].ms + std::max(0., quando - t[i].da);
}

CursoreUdito::CursoreUdito(void *x) : x(x), cambiato(false) {
    double q = cursore(x, ritardo_disegno); if (std::isnan(q)) return;
    t_notation_obj *r = notazione(x); cambiato = true;
    ms = r->play_head_ms; ux = r->play_head_ux; r->play_head_ms = q;
    if (r->obj_type == k_NOTATION_OBJECT_SCORE) r->play_head_ux = ms_to_unscaled_xposition(r, q, 1);
}
CursoreUdito::~CursoreUdito() { if (cambiato) { notazione(x)->play_head_ms = ms; notazione(x)->play_head_ux = ux; } }

// ---- Vista

bool vista_scorre(void *x, int verso) {
    if (!ha_un_tempo(x)) return false;
    t_notation_obj *r = notazione(x);
    if (r->active_slot_num > -1) return true;   // con la finestra di uno slot aperta la rotella è sua
    if (!r->show_vscrollbar || !r->need_vscrollbar) return false;
    return verso > 0 ? r->vscrollbar_pos < 1 : r->vscrollbar_pos > 0;
}

// ---- Loop lungo zero

void ascolto_controlla_loop(void *x) {
    if (!ha_un_tempo(x)) return;
    t_notation_obj *r = notazione(x);
    auto vuoto = [&] { return r->show_loop_region && r->use_loop_region && r->loop_region.end.position_ms - r->loop_region.start.position_ms < 1; };
    if (!vuoto()) return;
    // In uno score nuovo bach dichiara un loop di una misura, ma dentro ne tiene
    // uno vuoto: riscrivere il valore dichiarato li mette d'accordo.
    long ac = 0; t_atom *av = nullptr;
    if (!object_attr_getvalueof((t_object *)x, gensym("loop"), &ac, &av)) { object_attr_setvalueof((t_object *)x, gensym("loop"), ac, av); sysmem_freeptr(av); }
    // Da fermo un loop vuoto non fa danni, e bach ne crea uno all'inizio di Ctrl e trascina.
    if (!r->playing || !vuoto()) return;
    object_attr_setchar((t_object *)x, gensym("useloop"), 0);
    object_error((t_object *)x, "The loop region is empty: loop has been turned off");
}

// ---- Comandi

extern "C" {

double ponte_adesso(void) { return fm_adesso(); }
void ponte_ritardo_cursore(double ms) { ritardo_disegno = std::max(0., ms); }

// L'oggetto del ponte comincia con quello di Max: vedi ponte_oggetto in ponte.cpp.
static void *dentro(ponte_oggetto *o) { return *(void **)o; }

double ponte_cursore(ponte_oggetto *o, double ritardo) { return o ? cursore(dentro(o), ritardo) : NAN; }

const char *ponte_note(ponte_oggetto *o) {
    if (!o) return ponte_chiedi(o, "play");   // dà l'errore giusto
    t_notation_obj *r = notazione(dentro(o));
    if (r->playing) { object_warn((t_object *)r, "The list of notes is not available while playing"); return nullptr; }
    double ms = r->play_head_start_ms, ux = r->play_head_start_ux; char oltre = r->playhead_cant_trespass_loop_end, segue = r->catch_playhead;
    r->catch_playhead = 0;   // altrimenti bach scorre fino al punto di partenza, e la vista torna all'inizio
    // Parte prima dello zero: lì stanno le acciaccature della prima misura.
    const char *s = ponte_chiedi(o, "play offline -100000");
    r->play_head_start_ms = ms; r->play_head_start_ux = ux; r->playhead_cant_trespass_loop_end = oltre; r->catch_playhead = segue;
    return s;
}

}
