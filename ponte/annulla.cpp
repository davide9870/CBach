// annulla.cpp — i segni sui passi di annulla. In bach un passo comincia con un
// numero, che dice solo quale nome mostrare: per uno che non conosce scrive
// "Generic Operation". Annullando, bach copia il numero fra i passi da ripetere.
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "annulla.h"

// L'oggetto del ponte comincia con quello di Max: vedi ponte_oggetto in ponte.cpp.
static t_notation_obj *notazione(ponte_oggetto *o) {
    void *x = o ? *(void **)o : nullptr; if (!x) return nullptr;
    t_symbol *n = object_classname(x);
    return n == gensym("bach.roll") || n == gensym("bach.score") ? (t_notation_obj *)x : nullptr;
}

extern "C" {

int ponte_segna_passo(ponte_oggetto *o, int segno) {
    t_notation_obj *r = notazione(o); if (!r || segno < PONTE_PRIMO_SEGNO) return PONTE_ARGOMENTO;
    t_llllelem *e = r->undo_llll ? r->undo_llll->l_head : nullptr;
    if (!e || hatom_gettype(&e->l_hatom) != H_LONG) return PONTE_ARGOMENTO;
    hatom_setlong(&e->l_hatom, segno);
    return PONTE_OK;
}

int ponte_segno(ponte_oggetto *o, int ripeti) {
    t_notation_obj *r = notazione(o); t_llll *l = r ? (ripeti ? r->redo_llll : r->undo_llll) : nullptr;
    for (t_llllelem *e = l ? l->l_head : nullptr; e; e = e->l_next)
        if (hatom_gettype(&e->l_hatom) == H_LONG && hatom_getlong(&e->l_hatom) >= PONTE_PRIMO_SEGNO) return (int)hatom_getlong(&e->l_hatom);
    return 0;
}

}
