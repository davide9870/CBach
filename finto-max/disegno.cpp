// disegno.cpp — jgraphics, livelli, font, cursori, menu.
//
// Ancora vuoto: lo riempiranno il Filo 2A (disegno) e il Filo 2B (mouse e menu).
// Ogni funzione si annuncia con il proprio nome e non fa nulla.
#include "interno.h"
#include "jit.common.h"
#include <string.h>

#define DISEGNO() fm_manca_disegno(__func__)

t_max_err jbox_end_layer(t_object *, t_object *, t_symbol *) { DISEGNO(); return MAX_ERR_GENERIC; }
t_max_err jbox_invalidate_layer(t_object *, t_object *, t_symbol *) { return 0; }   // senza livelli non c'è nulla da invalidare
t_max_err jbox_paint_layer(t_object *, t_object *, t_symbol *, double, double) { DISEGNO(); return MAX_ERR_GENERIC; }
t_jgraphics *jbox_start_layer(t_object *, t_object *, t_symbol *, double, double) { DISEGNO(); return 0; }
void jdrag_box_add(t_object *, t_object *, t_symbol *) { DISEGNO(); }
long jdrag_matchdragrole(t_object *, t_symbol *, long) { DISEGNO(); return 0; }
t_jfont *jfont_create(const char *, t_jgraphics_font_slant, t_jgraphics_font_weight, double) { DISEGNO(); return 0; }
void jfont_destroy(t_jfont *) { DISEGNO(); }
t_max_err jfont_getfontlist(long *n, t_symbol ***v) { DISEGNO(); *n = 0; *v = nullptr; return MAX_ERR_GENERIC; }
void jfont_text_measure(t_jfont *, const char *testo, double *w, double *h) {
    fm_manca_disegno("jfont_text_measure (misura stimata)");
    if (w) *w = testo ? strlen(testo) * 6. : 0;
    if (h) *h = 12;
}
void jgraphics_append_path(t_jgraphics *, t_jpath *) { DISEGNO(); }
void jgraphics_arc(t_jgraphics *, double, double, double, double, double) { DISEGNO(); }
void jgraphics_close_path(t_jgraphics *) { DISEGNO(); }
t_jpath *jgraphics_copy_path(t_jgraphics *) { DISEGNO(); return 0; }
t_jgraphics *jgraphics_create(t_jsurface *) { DISEGNO(); return 0; }
void jgraphics_curve_to(t_jgraphics *, double, double, double, double, double, double) { DISEGNO(); }
void jgraphics_destroy(t_jgraphics *) { DISEGNO(); }
void jgraphics_fill(t_jgraphics *) { DISEGNO(); }
void jgraphics_fill_preserve(t_jgraphics *) { DISEGNO(); }
t_jsurface *jgraphics_image_surface_create(t_jgraphics_format, int, int) { DISEGNO(); return 0; }
t_jsurface *jgraphics_image_surface_create_for_data(unsigned char *, t_jgraphics_format, int, int, int, method, void *) { DISEGNO(); return 0; }
t_jsurface *jgraphics_image_surface_create_from_resource(const void *, const char *) { DISEGNO(); return 0; }
void jgraphics_image_surface_draw(t_jgraphics *, t_jsurface *, t_rect, t_rect) { DISEGNO(); }
int jgraphics_image_surface_get_height(t_jsurface *) { DISEGNO(); return 0; }
void jgraphics_image_surface_get_pixel(t_jsurface *, int, int, t_jrgba *c) { DISEGNO(); *c = {0, 0, 0, 0}; }
int jgraphics_image_surface_get_width(t_jsurface *) { DISEGNO(); return 0; }
void jgraphics_image_surface_set_pixel(t_jsurface *, int, int, t_jrgba) { DISEGNO(); }
t_max_err jgraphics_image_surface_writejpeg(t_jsurface *, const char *, short) { FM_MANCA(); return MAX_ERR_GENERIC; }
t_max_err jgraphics_image_surface_writepng(t_jsurface *, const char *, short, long) { FM_MANCA(); return MAX_ERR_GENERIC; }
void jgraphics_line_draw_fast(t_jgraphics *, double, double, double, double, double) { DISEGNO(); }
void jgraphics_line_to(t_jgraphics *, double, double) { DISEGNO(); }
void jgraphics_move_to(t_jgraphics *, double, double) { DISEGNO(); }
void jgraphics_new_path(t_jgraphics *) { DISEGNO(); }
void jgraphics_ovalarc(t_jgraphics *, double, double, double, double, double, double) { DISEGNO(); }
void jgraphics_path_destroy(t_jpath *) { DISEGNO(); }
void jgraphics_rectangle(t_jgraphics *, double, double, double, double) { DISEGNO(); }
void jgraphics_rectangle_draw_fast(t_jgraphics *, double, double, double, double, double) { DISEGNO(); }
void jgraphics_rectangle_fill_fast(t_jgraphics *, double, double, double, double) { DISEGNO(); }
void jgraphics_rectangle_rounded(t_jgraphics *, double, double, double, double, double, double) { DISEGNO(); }
void jgraphics_set_line_width(t_jgraphics *, double) { DISEGNO(); }
void jgraphics_set_source_jrgba(t_jgraphics *, t_jrgba *) { DISEGNO(); }
void jgraphics_set_source_rgba(t_jgraphics *, double, double, double, double) { DISEGNO(); }
void jgraphics_stroke(t_jgraphics *) { DISEGNO(); }
void jgraphics_stroke_preserve(t_jgraphics *) { DISEGNO(); }
void jgraphics_surface_destroy(t_jsurface *) { DISEGNO(); }
void jmonitor_getdisplayrect(long, long, t_rect *r) { DISEGNO(); *r = {0, 0, 0, 0}; }
long jmonitor_getnumdisplays() { DISEGNO(); return 0; }
void jmouse_getposition_global(int *x, int *y) { DISEGNO(); if (x) *x = 0; if (y) *y = 0; }
void jmouse_setcursor(t_object *, t_object *, t_jmouse_cursortype) { DISEGNO(); }
void jmouse_setcursor_surface(t_object *, t_object *, t_jsurface *, int, int) { DISEGNO(); }
void jmouse_setposition_box(t_object *, t_object *, double, double) { DISEGNO(); }
void jpopupmenu_additem(t_jpopupmenu *, int, const char *, t_jrgba *, int, int, t_jsurface *) { DISEGNO(); }
void jpopupmenu_addseperator(t_jpopupmenu *) { DISEGNO(); }
void jpopupmenu_addsubmenu(t_jpopupmenu *, const char *, t_jpopupmenu *, int) { DISEGNO(); }
t_jpopupmenu *jpopupmenu_create() { DISEGNO(); return 0; }
void jpopupmenu_destroy(t_jpopupmenu *) { DISEGNO(); }
int jpopupmenu_popup(t_jpopupmenu *, t_pt, int) { FM_MANCA(); return 0; }
void jpopupmenu_setfont(t_jpopupmenu *, t_jfont *) { DISEGNO(); }
t_jtextlayout *jtextlayout_create() { DISEGNO(); return 0; }
void jtextlayout_destroy(t_jtextlayout *) { DISEGNO(); }
void jtextlayout_draw(t_jtextlayout *, t_jgraphics *) { DISEGNO(); }
void jtextlayout_set(t_jtextlayout *, const char *, t_jfont *, double, double, double, double, t_jgraphics_text_justification, t_jgraphics_textlayout_flags) { DISEGNO(); }
void jtextlayout_settextcolor(t_jtextlayout *, t_jrgba *) { DISEGNO(); }
t_object *patcherview_get_jgraphics(t_object *) { DISEGNO(); return 0; }

// ---- Jitter: bach lo usa solo per disegnare in una matrice
void *jit_object_findregistered(t_symbol *) { FM_MANCA(); return 0; }
void *jit_object_method_imp(void *, void *, void *, void *, void *, void *, void *, void *, void *, void *) { FM_MANCA(); return 0; }
t_symbol *_jit_sym_char, *_jit_sym_class_jit_matrix, *_jit_sym_float32, *_jit_sym_float64, *_jit_sym_getdata, *_jit_sym_getinfo, *_jit_sym_lock, *_jit_sym_long, *_jit_sym_setinfo;
static struct Jit { Jit() {
    _jit_sym_char = gensym("char"); _jit_sym_class_jit_matrix = gensym("class_jit_matrix"); _jit_sym_float32 = gensym("float32");
    _jit_sym_float64 = gensym("float64"); _jit_sym_getdata = gensym("getdata"); _jit_sym_getinfo = gensym("getinfo");
    _jit_sym_lock = gensym("lock"); _jit_sym_long = gensym("long"); _jit_sym_setinfo = gensym("setinfo");
} } jit_pronto;
