// scatole.cpp — t_jbox, patcher, vista e campo di testo; creazione di una scatola.
//
// Ogni oggetto creato da fuori ha un patcher suo con una vista sola, della
// misura dell'oggetto.
#include "interno.h"
#include "disegno.h"
#include <string.h>

struct FmPatcher { t_object o; std::vector<t_object *> *dentro; t_object *vista; t_object *scatola; t_symbol *nome; t_rect rect; char bloccato, scorri_h, scorri_v, modificato; };
struct FmVista { t_object o; t_object *patcher; double zoom; };
struct FmTesto { t_object o; std::string *s; t_jrgba colore; t_fm_testo come; };

static void patcher_getassoc(FmPatcher *, t_object **b) { *b = nullptr; }   // non sta dentro un altro oggetto
// La finestra la mostra chi sta fuori, quando la scatola dentro chiede il fuoco (jbox_grabfocus).
static void patcher_vis(FmPatcher *) {}
static void patcher_libera(FmPatcher *p) {
    // Come in Max, chiudere una finestra libera anche le scatole che contiene.
    while (!p->dentro->empty()) { t_object *b = p->dentro->back(); p->dentro->pop_back(); object_free(b); }
    delete p->dentro; object_free(p->vista);
}
static void *patcher_new(t_symbol *, long, t_atom *);
static t_class *classe_patcher() {
    static t_class *c;
    if (!c) {
        c = class_new("jpatcher", (method)patcher_new, (method)patcher_libera, sizeof(FmPatcher), 0, A_GIMME, 0);
        class_addmethod(c, (method)patcher_getassoc, "getassoc", A_CANT, 0);
        class_addmethod(c, (method)patcher_vis, "vis", A_CANT, 0);
        CLASS_ATTR_OBJ(c, "box", 0, FmPatcher, scatola);
        CLASS_ATTR_CHAR(c, "locked", 0, FmPatcher, bloccato);
        CLASS_ATTR_CHAR(c, "enablehscroll", 0, FmPatcher, scorri_h);
        CLASS_ATTR_CHAR(c, "enablevscroll", 0, FmPatcher, scorri_v);
        CLASS_ATTR_CHAR(c, "dirty", 0, FmPatcher, modificato);
        CLASS_ATTR_DOUBLE_ARRAY(c, "rect", 0, FmPatcher, rect, 4);
        class_register(CLASS_NOBOX, c);
    }
    return c;
}
// Un solo campo di testo alla volta può essere aperto, come il fuoco della tastiera.
static t_object *in_scrittura;
static void avvisa(t_object *x, int cosa) { if (fm_avvisi.interazione) fm_avvisi.interazione(x, cosa); }
static void vista_insertboxtext(FmVista *, t_object *box, const char *testo) {
    t_object *t = jbox_get_textfield(box); if (!t) { fm_manca("patcherview: insertboxtext", "(una scatola senza testo)"); return; }
    object_method(t, gensym("settext"), testo ? testo : "");
    in_scrittura = box; avvisa(box, FM_TESTO_APERTO);
}
static void vista_endeditbox(FmVista *) { fm_testo_chiudi(); }
static t_class *classe_vista() {
    static t_class *c;
    if (!c) {
        c = class_new("patcherview", 0, 0, sizeof(FmVista), 0, A_CANT, 0);
        class_addmethod(c, (method)vista_insertboxtext, "insertboxtext", A_CANT, 0);
        class_addmethod(c, (method)vista_endeditbox, "endeditbox", A_GIMME, 0);
    }
    return c;
}
static void *patcher_new(t_symbol *, long, t_atom *) {
    FmPatcher *p = (FmPatcher *)object_alloc(classe_patcher());
    FmVista *v = (FmVista *)object_alloc(classe_vista()); v->patcher = &p->o; v->zoom = 1;
    p->vista = &v->o; p->dentro = new std::vector<t_object *>; p->nome = gensym(""); p->rect = {0, 0, 640, 480};
    return p;
}
t_object *jpatcher_get_box(t_object *p) { return ((FmPatcher *)p)->scatola; }
t_object *jpatcher_get_firstview(t_object *p) { return p ? ((FmPatcher *)p)->vista : nullptr; }
t_object *jpatcher_get_parentpatcher(t_object *) { return nullptr; }
t_object *jpatcher_get_toppatcher(t_object *p) { return p; }
t_symbol *jpatcher_get_filename(t_object *p) { return p ? ((FmPatcher *)p)->nome : nullptr; }
t_max_err jpatcher_get_rect(t_object *p, t_rect *r) { if (!p) return MAX_ERR_INVALID_PTR; *r = ((FmPatcher *)p)->rect; return 0; }
double patcherview_get_zoomfactor(t_object *v) { return v ? ((FmVista *)v)->zoom : 1; }
t_max_err patcherview_set_zoomfactor(t_object *v, double z) { if (!v) return MAX_ERR_INVALID_PTR; ((FmVista *)v)->zoom = z; return 0; }
t_max_err patcherview_get_rect(t_object *v, t_rect *r) { return v ? jpatcher_get_rect(((FmVista *)v)->patcher, r) : MAX_ERR_INVALID_PTR; }

// ---- Campo di testo

static void testo_libera(FmTesto *t) { delete t->s; }
static void testo_set(FmTesto *t, const char *s) { *t->s = s ? s : ""; }
static void testo_ptr(FmTesto *t, char **s, long *n) { *s = &(*t->s)[0]; *n = t->s->size(); }
static t_class *classe_testo() {
    static t_class *c;
    if (!c) {
        c = class_new("textfield", 0, (method)testo_libera, sizeof(FmTesto), 0, A_CANT, 0);
        class_addmethod(c, (method)testo_set, "settext", A_CANT, 0);
        class_addmethod(c, (method)testo_ptr, "gettextptr", A_CANT, 0);
    }
    return c;
}
// Come va mostrato il campo: lo legge chi sta fuori, con fm_testo().
#define COME(t) ((FmTesto *)(t))->come
t_max_err textfield_set_autoscroll(t_object *t, char c) { if (t) COME(t).scorre = c; return 0; }
t_max_err textfield_set_justification(t_object *t, char c) { if (t) COME(t).giustifica = c; return 0; }
t_max_err textfield_set_textcolor(t_object *t, t_jrgba *c) { if (t) ((FmTesto *)t)->colore = *c; return 0; }
t_max_err textfield_set_textmargins(t_object *t, double sin, double su, double des, double giu) {
    if (t) { COME(t).sinistra = sin; COME(t).sopra = su; COME(t).destra = des; COME(t).sotto = giu; } return 0;
}
t_max_err textfield_set_wantsreturn(t_object *t, char c) { if (t) COME(t).vuole_invio = c; return 0; }
t_max_err textfield_set_wordwrap(t_object *t, char c) { if (t) COME(t).a_capo = c; return 0; }
// Questi valgono per i campi che si aprono con un clic: in bach li apre sempre il codice.
t_max_err textfield_set_editonclick(t_object *, char) { return 0; }
t_max_err textfield_set_noactivate(t_object *, char) { return 0; }
t_max_err textfield_set_useellipsis(t_object *, char) { return 0; }

bool fm_testo_aperto(t_object *x) { return x && in_scrittura == x; }
bool fm_testo(t_object *x, t_fm_testo *come) {
    if (!fm_testo_aperto(x)) return false;
    FmTesto *t = (FmTesto *)jbox_get_textfield(x); t_jbox *b = (t_jbox *)x;
    *come = t->come; come->testo = t->s->c_str(); come->colore = t->colore;
    come->carattere = b->b_fontname; come->corpo = b->b_fontsize;
    return true;
}
bool fm_testo_scrivi(t_object *x, const char *testo) { if (!fm_testo_aperto(x)) return false; testo_set((FmTesto *)jbox_get_textfield(x), testo); return true; }
void fm_testo_chiudi() {
    t_object *x = in_scrittura; if (!x) return;
    in_scrittura = nullptr;
    // È il momento in cui Max chiama "enter": bach legge il testo e lo mette al suo posto.
    if (method m = zgetfn(x, gensym("enter"))) ((void (*)(t_object *))m)(x);
    if (!in_scrittura) avvisa(x, FM_TESTO_CHIUSO);
}

// ---- t_jbox

void jbox_initclass(t_class *c, long flags) {
    c->c_flags |= CLASS_FLAG_UIOBJECT;
    CLASS_ATTR_DOUBLE_ARRAY(c, "patching_rect", 0, t_jbox, b_patching_rect, 4);
    CLASS_ATTR_DOUBLE_ARRAY(c, "presentation_rect", 0, t_jbox, b_presentation_rect, 4);
    CLASS_ATTR_CHAR(c, "presentation", 0, t_jbox, b_presentation);
    CLASS_ATTR_CHAR(c, "hidden", 0, t_jbox, b_hidden);
    CLASS_ATTR_CHAR(c, "background", 0, t_jbox, b_background);
    CLASS_ATTR_CHAR(c, "ignoreclick", 0, t_jbox, b_ignoreclick);
    CLASS_ATTR_SYM(c, "varname", 0, t_jbox, b_name);
    if (flags & (JBOX_FONTATTR | JBOX_TEXTFIELD)) {
        CLASS_ATTR_SYM(c, "fontname", 0, t_jbox, b_fontname);
        CLASS_ATTR_DOUBLE(c, "fontsize", 0, t_jbox, b_fontsize);
        CLASS_ATTR_CHAR(c, "fontface", 0, t_jbox, b_fontface);
    }
    if (flags & JBOX_COLOR) CLASS_ATTR_RGBA(c, "color", 0, t_jbox, b_color);
    const char *tutti[] = {"patching_rect", "presentation_rect", "presentation", "hidden", "background", "ignoreclick", "varname", "fontname", "fontsize", "fontface", "color"};
    for (const char *n : tutti) if (t_attr *a = (t_attr *)class_attr_get(c, gensym(n))) a->flags |= ATTR_IS_JBOXATTR;
}
t_max_err jbox_new(t_jbox *b, long flags, long argc, t_atom *argv) {
    t_dictionary *d = object_dictionaryarg(argc, argv);
    b->b_patching_rect = {0, 0, 100, 100};
    b->b_name = b->b_id = gensym("");
    b->b_fontname = gensym("Arial"); b->b_fontsize = 12;
    b->b_color = {0, 0, 0, 1};
    b->b_nogrow = (flags & JBOX_NOGROW) != 0; b->b_growy = (flags & JBOX_GROWY) != 0; b->b_growboth = (flags & JBOX_GROWBOTH) != 0;
    b->b_ignoreclick = (flags & JBOX_IGNORELOCKCLICK) != 0;
    b->b_drawfirstin = (flags & JBOX_DRAWFIRSTIN) != 0; b->b_drawinlast = (flags & JBOX_DRAWINLAST) != 0;
    b->b_patcher = gensym("#P")->s_thing;
    accanto(b).voci[gensym("#P")] = b->b_patcher;
    if (flags & JBOX_TEXTFIELD) {
        FmTesto *t = (FmTesto *)object_alloc(classe_testo()); t->s = new std::string; t->colore = {0, 0, 0, 1};
        b->b_textfield = &t->o;
    }
    if (d) for (t_attr *a : CD(object_class(b))->attr)
        if (a->flags & ATTR_IS_JBOXATTR) { long ac; t_atom *av; if (!dictionary_getatoms(d, a->name, &ac, &av)) fm_attr_metti(b, a, ac, av); }
    return 0;
}
void jbox_ready(t_jbox *b) { b->b_boxflags |= JBOX_FLAG_READY; }
void jbox_free(t_jbox *b) {
    fm_livelli_togli((t_object *)b);
    if (in_scrittura == (t_object *)b) in_scrittura = nullptr;
    if (b->b_patcher) { auto &d = *((FmPatcher *)b->b_patcher)->dentro; for (size_t i = 0; i < d.size(); i++) if (d[i] == (t_object *)b) { d.erase(d.begin() + i); break; } }
    object_free(b->b_textfield); b->b_textfield = nullptr; }
void jbox_redraw(t_jbox *b) { if (b && b->b_boxflags & JBOX_FLAG_READY && fm_avvisi.ridisegna) fm_avvisi.ridisegna((t_object *)b); }
t_max_err jbox_notify(t_jbox *b, t_symbol *, t_symbol *msg, void *, void *dati) {
    if (msg == gensym("attr_modified") && dati) {
        long ac; t_atom *av;
        if (fm_attr_dato((t_object *)dati, "paint", &ac, &av) && ac && atom_getlong(av)) jbox_redraw(b);
    }
    return 0;
}
t_object *jbox_get_object(t_object *b) { return b ? ((t_jbox *)b)->b_firstin : nullptr; }
t_object *jbox_get_patcher(t_object *b) { return b ? ((t_jbox *)b)->b_patcher : nullptr; }
t_object *jbox_get_textfield(t_object *b) { return b ? ((t_jbox *)b)->b_textfield : nullptr; }
t_max_err jbox_get_patching_size(t_object *b, t_size *s) { t_rect &r = ((t_jbox *)b)->b_patching_rect; *s = {r.width, r.height}; return 0; }
t_max_err jbox_get_presentation_size(t_object *b, t_size *s) { t_rect &r = ((t_jbox *)b)->b_presentation_rect; *s = {r.width, r.height}; return 0; }
static void misura(t_object *b, t_rect &r, t_size *s, const char *nome) {
    r.width = s->width; r.height = s->height;
    // In Max questi passano dall'attributo: chi ascolta riceve attr_modified.
    if (t_attr *a = fm_attr_trova(b, gensym(nome))) fm_notifica(b, gensym("attr_modified"), a);
    jbox_redraw((t_jbox *)b);
}
t_max_err jbox_set_patching_size(t_object *b, t_size *s) { misura(b, ((t_jbox *)b)->b_patching_rect, s, "patching_rect"); return 0; }
t_max_err jbox_set_presentation_size(t_object *b, t_size *s) { misura(b, ((t_jbox *)b)->b_presentation_rect, s, "presentation_rect"); return 0; }
t_max_err jbox_get_rect_for_view(t_object *b, t_object *, t_rect *r) { *r = ((t_jbox *)b)->b_patching_rect; return 0; }
t_max_err jbox_set_fontname(t_object *b, t_symbol *s) { ((t_jbox *)b)->b_fontname = s; return 0; }
t_max_err jbox_set_fontsize(t_object *b, double d) { ((t_jbox *)b)->b_fontsize = d; return 0; }

// ---- Creazione

// Ciò che Max mette nel dizionario prima di chiamare la funzione "new":
// i valori iniziali dichiarati dalla classe, per gli attributi non indicati.
static void metti_iniziali(t_class *c, t_dictionary *d) {
    for (t_attr *a : CD(c)->attr) {
        long ac; t_atom *av;
        if (dictionary_hasentry(d, a->name)) continue;
        if (fm_attr_dato((t_object *)a, "default", &ac, &av) || fm_attr_dato((t_object *)a, "defaultname", &ac, &av))
            dictionary_appendatoms(d, a->name, ac, av);
    }
}
t_object *fm_crea_da_dizionario(t_object *patcher, t_dictionary *d) {
    t_symbol *nome = nullptr; dictionary_getsym(d, gensym("maxclass"), &nome);
    t_class *c = nome ? fm_classe(CLASS_BOX, nome) : nullptr;
    if (!c) { fm_manca("oggetto", nome ? nome->s_name : "senza maxclass"); return nullptr; }
    metti_iniziali(c, d);
    // Durante la creazione gli oggetti trovano patcher e dizionario in questi due simboli.
    t_symbol *P = gensym("#P"), *D = gensym("#D"); t_object *p0 = P->s_thing, *d0 = D->s_thing;
    P->s_thing = patcher; D->s_thing = (t_object *)d;
    t_atom a; atom_setobj(&a, d);
    t_object *x = (t_object *)object_new_typed(CLASS_BOX, nome, 1, &a);
    P->s_thing = p0; D->s_thing = d0;
    return x;
}
t_object *fm_crea_scatola(const char *testo) {
    long ac; t_atom *av; fm_leggi_atomi(testo, &ac, &av);
    if (!ac || av->a_type != A_SYM) { sysmem_freeptr(av); return nullptr; }
    t_dictionary *d = dictionary_new();
    dictionary_appendsym(d, gensym("maxclass"), av->a_w.w_sym);
    dictionary_appendstring(d, gensym("boxtext"), testo);
    attr_args_dictionary(d, ac - 1, av + 1);
    if (t_class *c = fm_classe(CLASS_BOX, av->a_w.w_sym))
        for (long i = 1; i < ac; i++) {
            const char *n = atom_getsym(av + i)->s_name;
            if (*n == '@' && !class_attr_get(c, gensym(n + 1))) object_error(nullptr, "%s: \"%s\" is not a valid attribute argument", c->c_sym->s_name, n + 1);
        }
    t_object *p = (t_object *)object_new_typed(CLASS_NOBOX, classe_patcher()->c_sym, 0, nullptr);
    t_object *x = fm_crea_da_dizionario(p, d);
    object_free(d); sysmem_freeptr(av);
    if (!x) object_free(p);
    return x;
}
t_object *newobject_fromdictionary(t_object *patcher, t_dictionary *d) { return fm_crea_da_dizionario(patcher, d); }
t_object *newobject_sprintf(t_object *patcher, C74_CONST char *fmt, ...) {
    char b[4096]; va_list a; va_start(a, fmt); vsnprintf(b, sizeof b, fmt, a); va_end(a);
    long ac; t_atom *av; fm_leggi_atomi(b, &ac, &av);
    t_dictionary *d = dictionary_new(); attr_args_dictionary(d, ac, av); sysmem_freeptr(av);
    t_object *x = fm_crea_da_dizionario(patcher, d); object_free(d);
    if (x && patcher && object_class(x)->c_flags & CLASS_FLAG_UIOBJECT) ((FmPatcher *)patcher)->dentro->push_back(x);
    return x;
}

// "print": bach lo crea per dare un nome alle righe sulla console.
struct FmPrint { t_object o; };
static void *print_new(t_symbol *, long, t_atom *) { return object_alloc(fm_classe(CLASS_BOX, gensym("print"))); }
static struct Print { Print() { class_register(CLASS_BOX, class_new("print", (method)print_new, 0, sizeof(FmPrint), 0, A_GIMME, 0)); } } print_pronto;
void fileusage_addpackage(void *, C74_CONST char *, t_atomarray *) { FM_MANCA(); }
void binbuf_insert(t_binbuf *, t_symbol *, short, t_atom *) { FM_MANCA(); }
short wind_advise_explain(t_object *, const char *s, const char *, const char *, const char *, const char *) { fm_manca("wind_advise_explain", s); return 1; }
