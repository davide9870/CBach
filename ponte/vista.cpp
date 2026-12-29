// vista.cpp — vedi vista.h. La barra disegnata da bach si rende trasparente: nella
// pagina starebbe in fondo a un riquadro alto, spesso fuori vista.
#include "../finto-max/finto-max.h"
#include "foundation/llllobj.h"
#include "notation/notation.h"
#include "vista.h"
#include <algorithm>

static t_notation_obj *score(void *x) { return object_classname(x) == gensym("bach.score") ? (t_notation_obj *)x : nullptr; }

double vista_parte(void *x, int quale) {
    t_notation_obj *r = score(x);
    if (!r || r->length_ux <= 0) return quale ? 0 : 1;
    r->j_scrollbar_rgba.alpha = 0;
    const double resto = r->length_ux - r->domain_ux;
    if (quale == 0) return std::min(1., r->domain_ux / r->length_ux);
    return resto > 0 ? std::min(1., std::max(0., r->screen_ux_start / resto)) : 0;
}

void vista_vai(void *x, double posizione) {
    t_notation_obj *r = score(x);
    if (!r) return;
    lock_general_mutex(r);
    r->screen_ux_start = std::max(0., posizione * (r->length_ux - r->domain_ux));
    redraw_hscrollbar(r, 2);
    unlock_general_mutex(r);
    notationobj_invalidate_notation_static_layer_and_redraw(r);
}
