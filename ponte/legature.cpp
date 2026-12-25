// legature.cpp — accordi, posizioni e scrittura di uno slot. Legge i dati di bach;
// scrive solo con le funzioni che bach usa per "addslot" e "eraseslot".
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "legature.h"
#include <cmath>
#include <string>
#include <vector>

// L'oggetto del ponte comincia con quello di Max: vedi ponte_oggetto in ponte.cpp.
static t_notation_obj *notazione(ponte_oggetto *o) {
    if (!o) return nullptr;
    t_object *x = *(t_object **)o; t_symbol *n = object_classname(x);
    return n == gensym("bach.roll") || n == gensym("bach.score") ? (t_notation_obj *)x : nullptr;
}
static std::string testo;

namespace {
struct Chiuso {   // il contenuto di bach non cambia finché esiste
    t_notation_obj *r; Chiuso(t_notation_obj *r) : r(r) { lock_general_mutex(r); } ~Chiuso() { unlock_general_mutex(r); }
};
}
static bool e_score(t_notation_obj *r) { return r->obj_type == k_NOTATION_OBJECT_SCORE; }
template <class F> static void ogni_accordo(t_notation_obj *r, F f) {
    for (t_voice *v = r->firstvoice; v && v->number < r->num_voices; v = voice_get_next(r, v))
        for (t_chord *c = chord_get_first(r, v); c; c = chord_get_next(c)) if (c->firstnote) f(v, c);
}
static t_voice *voce(t_notation_obj *r, t_chord *c) { return e_score(r) ? (t_voice *)c->parent->voiceparent : (t_voice *)c->voiceparent; }
static t_note *vera(t_note *n) { return n == (t_note *)WHITENULL ? nullptr : n; }

// ---- Firma

static void impasta(uint64_t &h, uint64_t v) { h = (h ^ v) * 0x9E3779B97F4A7C15ull; h ^= h >> 29; }
static uint64_t bit(double d) { uint64_t u; memcpy(&u, &d, 8); return u; }
static void impasta(uint64_t &h, t_llll *l) {
    impasta(h, 77);
    if (l) for (t_llllelem *e = l->l_head; e; e = e->l_next) switch (hatom_gettype(&e->l_hatom)) {
        case H_LLLL: impasta(h, hatom_getllll(&e->l_hatom)); break;
        case H_SYM: impasta(h, (uint64_t)(uintptr_t)hatom_getsym(&e->l_hatom)); break;
        default: impasta(h, bit(hatom_getdouble(&e->l_hatom)));
    }
}
static t_llll *contenuto(t_notation_obj *r, t_note *n, int slot) {   // dello slot, se è di tipo llll
    if (slot < 1 || slot > CONST_MAX_SLOTS || r->slotinfo[slot - 1].slot_type != k_SLOT_TYPE_LLLL) return nullptr;
    t_slotitem *i = n->slot[slot - 1].firstitem; return i ? (t_llll *)i->item : nullptr;
}

extern "C" {

double ponte_firma(ponte_oggetto *o, int slot) {
    t_notation_obj *r = notazione(o); if (!r) return 0;
    uint64_t h = slot; Chiuso k(r);
    for (int n = 0; n < CONST_MAX_SLOTS; n++) { auto &i = r->slotinfo[n]; impasta(h, i.slot_type); impasta(h, (uint64_t)(uintptr_t)i.slot_name); }
    ogni_accordo(r, [&](t_voice *v, t_chord *c) {
        impasta(h, c->r_it.ID); impasta(h, v->number); impasta(h, bit(chord_get_onset_ms(r, c))); impasta(h, bit(chord_get_max_duration(r, c)));
        for (t_note *n = c->firstnote; n; n = n->next) {
            impasta(h, n->r_it.ID); impasta(h, vera(n->tie_to) ? 1 : 0); impasta(h, n->locked || c->locked);
            if (t_llll *l = contenuto(r, n, slot)) impasta(h, l);
        }
    });
    return (double)(h >> 11);   // 53 bit: in un double ci stanno tutti
}

int ponte_occupato(ponte_oggetto *o) { t_notation_obj *r = notazione(o); return r && (r->j_isdragging || are_there_free_undo_ticks(r, false)); }

// ---- Accordi

static std::string num(double d) { char b[40]; snprintf(b, sizeof b, "%.10g", d); return std::isfinite(d) ? b : "0"; }
static std::string js(const char *s) {
    std::string r = "\"";
    for (; *s; s++) if (*s == '"' || *s == '\\') { r += '\\'; r += *s; } else if ((unsigned char)*s >= 32) r += *s; else r += ' ';
    return r + "\"";
}
// L'accordo accanto a cui è legato di valore, se lo sono tutte le note; altrimenti 0.
static unsigned long legato(t_chord *c, bool avanti) {
    t_chord *altro = nullptr;
    for (t_note *n = c->firstnote; n; n = n->next) {
        t_note *q = vera(avanti ? n->tie_to : n->tie_from); if (!q) return 0;
        altro = q->parent;
    }
    return altro ? altro->r_it.ID : 0;
}
static bool scelto(t_notation_obj *r, t_chord *c) {
    if (notation_item_is_globally_selected(r, (t_notation_item *)c)) return true;
    for (t_note *n = c->firstnote; n; n = n->next) if (notation_item_is_globally_selected(r, (t_notation_item *)n)) return true;
    return false;
}

const char *ponte_accordi(ponte_oggetto *o, int slot) {
    t_notation_obj *r = notazione(o); if (!r) return nullptr;
    testo = "["; Chiuso k(r);
    ogni_accordo(r, [&](t_voice *v, t_chord *c) {
        testo += (testo.size() > 1 ? ",\n{\"id\":" : "{\"id\":") + std::to_string(c->r_it.ID) + ",\"voce\":" + std::to_string(v->number + 1) + ",\"onset\":" + num(chord_get_onset_ms(r, c)) + ",\"durata\":" + num(chord_get_max_duration(r, c));
        if (scelto(r, c)) testo += ",\"scelto\":true";
        bool bloccato = false, pieno = false;
        for (t_note *n = c->firstnote; n; n = n->next) {
            if (notation_item_is_globally_locked(r, (t_notation_item *)n)) bloccato = true;
            if (t_llll *l = contenuto(r, n, slot)) if (l->l_size) pieno = true;
        }
        if (bloccato) testo += ",\"bloccato\":true";
        if (e_score(r)) {
            if (unsigned long i = legato(c, false)) testo += ",\"da\":" + std::to_string(i);
            if (unsigned long i = legato(c, true)) testo += ",\"a\":" + std::to_string(i);
        }
        if (pieno) {
            testo += ",\"slot\":[";
            for (t_note *n = c->firstnote; n; n = n->next) {
                char *b = nullptr; if (t_llll *l = contenuto(r, n, slot)) llll_to_text_buf(l, &b);
                testo += js(b ? b : ""); if (b) bach_freeptr(b);
                if (n->next) testo += ",";
            }
            testo += "]";
        }
        testo += "}";
    });
    testo += "]"; return testo.c_str();
}

// ---- Posizioni

const char *ponte_posizioni(ponte_oggetto *o, int primo, int ultimo) {
    t_notation_obj *r = notazione(o); if (!r) return nullptr;
    testo = "{\"accordi\":[]}"; Chiuso k(r);
    t_notation_item *a = notation_item_retrieve_from_ID(r, primo), *b = notation_item_retrieve_from_ID(r, ultimo);
    if (!a || !b || a->type != k_CHORD || b->type != k_CHORD) return testo.c_str();
    t_chord *da = (t_chord *)a, *fino = (t_chord *)b; double z = r->zoom_y; t_size s; jbox_get_patching_size((t_object *)r, &s);
    auto sistema = [&](t_chord *c) { return e_score(r) ? 0 : onset_to_system_index(r, c->onset); };
    // Tutto prima o tutto dopo la parte visibile: non c'è nulla da disegnare.
    if (sistema(da) == sistema(fino)) { double x1 = chord_get_stem_x(r, da), x2 = chord_get_stem_x(r, fino); if (std::max(x1, x2) < -100 || std::min(x1, x2) > s.width + 100) return testo.c_str(); }
    double sinistra = e_score(r) ? unscaled_xposition_to_xposition(r, r->screen_ux_start) : onset_to_xposition_roll(r, r->screen_ms_start, NULL);
    t_voice *v = voce(r, da); const std::string testa = "{\"sinistra\":" + num(sinistra) + ",\"accordi\":["; std::string t = testa;
    for (t_chord *c = da; c; c = chord_get_next(c)) {
        if (c->firstnote) {
            double x = chord_get_stem_x(r, c), giu = sistema(c) * (e_score(r) ? 0 : r->system_jump), g = c->is_grace_chord ? CONST_GRACE_CHORD_SIZE : 1;
            auto y = [&](t_note *n) { return giu + mc_to_yposition_in_scale(r, note_get_screen_midicents(n), v); };
            double yb = y(c->firstnote), ya = y(c->lastnote), passo = r->step_y;
            int gambo = e_score(r) ? (rat_long_cmp(c->figure, 1) >= 0 ? 0 : c->direction) : c->direction;
            if (r->show_stems <= 0 && !(c->r_it.group && r->show_groups == 4)) gambo = 0;
            double punta = gambo > 0 ? ya - 7 * passo * g : yb + 7 * passo * g;
            if (e_score(r)) punta = get_staff_top_y(r, v, k_NONSTANDARD_STAFFLINES_TOPBOTTOM_EXTENDONLY) + c->stemtip_stafftop_uy * z;
            else if (c->r_it.group && r->show_groups == 4) punta = c->r_it.group->beam_y;
            double alto = std::min(ya - passo, gambo > 0 ? punta : ya), basso = std::max(yb + passo, gambo < 0 ? punta : yb);
            // Le articolazioni: bach ne tiene conto mentre disegna, quindi solo per ciò che si vede.
            if (x > 0 && x < s.width) {
                if (c->topmost_y_noacc != -1) alto = std::min(alto, c->topmost_y_noacc);
                if (c->bottommost_y_noacc != -1) basso = std::max(basso, c->bottommost_y_noacc);
            }
            t += (t.size() > testa.size() ? ",\n{\"id\":" : "{\"id\":") + std::to_string(c->r_it.ID) + ",\"gambo\":" + std::to_string(gambo) + ",\"x\":" + num(x) + ",\"punta\":" + num(punta)
                + ",\"alto\":" + num(alto) + ",\"basso\":" + num(basso) + ",\"sistema\":" + std::to_string(sistema(c)) + ",\"note\":[";
            std::string alt;
            for (t_note *n = c->firstnote; n; n = n->next) {
                double ny = y(n), nx = x + (get_notehead_ux_shift(r, n) + n->notecenter_stem_delta_ux) * z;
                t += "[" + num(nx) + "," + num(ny) + "," + num(n->notehead_uwidth * z * g) + "]" + (n->next ? "," : "");
                if (!n->show_accidental || !n->num_accidentals) continue;
                double destra = x + n->accidental_stem_delta_ux * z, largo = get_accidental_uwidth(r, note_get_screen_accidental(n), false) * z * g;
                alt += (alt.empty() ? "[" : ",[") + num(destra - largo) + "," + num(ny - note_get_accidental_top_uextension(r, n) * z * g) + "," + num(destra) + "," + num(ny + note_get_accidental_bottom_uextension(r, n) * z * g) + "]";
            }
            t += "],\"alterazioni\":[" + alt + "]}";
        }
        if (c == fino) break;
    }
    testo = t + "]}"; return testo.c_str();
}

// ---- Scrittura

int ponte_scrivi_slot(ponte_oggetto *o, int slot, const char *info, const char *contenuti, int undo) {
    t_notation_obj *r = notazione(o);
    if (!r || slot < 1 || slot > CONST_MAX_SLOTS || !contenuti) return PONTE_ARGOMENTO;
    if (ponte_occupato(o)) return PONTE_RIFIUTATO;
    if (undo) evnum_incr();
    lock_general_mutex(r);
    if (info) {
        if (undo) create_header_undo_tick(r, k_HEADER_SLOTINFO);
        t_llll *i = llll_from_text_buf(info), *da_svuotare = set_slotinfo_from_llll(r, i);
        llll_free(da_svuotare); llll_free(i);
    }
    t_llll *l = llll_from_text_buf(contenuti);
    for (t_llllelem *e = l->l_head; e; e = e->l_next) {
        t_llll *c = hatom_gettype(&e->l_hatom) == H_LLLL ? hatom_getllll(&e->l_hatom) : nullptr; if (!c || !c->l_head) continue;
        t_notation_item *i = notation_item_retrieve_from_ID(r, hatom_getlong(&c->l_head->l_hatom)); if (!i || i->type != k_CHORD) continue;
        if (undo) create_simple_notation_item_undo_tick(r, i, k_UNDO_MODIFICATION_CHANGE);
        for (t_note *n = ((t_chord *)i)->firstnote; n; n = n->next) {
            if (!c->l_head->l_next) { note_clear_slot(r, n, slot - 1); continue; }
            // Nella forma di "addslot": [[slot contenuto]].
            t_llll *q = llll_clone(c), *s = llll_get(); hatom_setlong(&q->l_head->l_hatom, slot); llll_appendllll(s, q);
            note_set_slots_from_llll(r, n, s); llll_free(s);
        }
    }
    llll_free(l);
    unlock_general_mutex(r);
    if (undo) handle_change_if_there_are_free_undo_ticks(r, k_CHANGED_STANDARD_UNDO_MARKER_AND_BANG, k_UNDO_OP_CHANGE_SLOTS_FROM_MESSAGE);
    else notationobj_redraw(r);
    return PONTE_OK;
}

}
