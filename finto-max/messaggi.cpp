// messaggi.cpp — chiamate ai metodi, ingressi, uscite, console.
//
// In WebAssembly chiamare una funzione con una firma diversa dalla sua blocca
// il programma, e Max lo fa di continuo. Si compila con
// EMULATE_FUNCTION_POINTER_CASTS; qui basta che ogni argomento stia al suo
// posto e che i double viaggino da double.
#include "interno.h"
#include <stdarg.h>
#include <string.h>

// ---- Chiamate con argomenti di tipo noto

struct Arg { bool reale; t_ptr_int i; double f; };
template <class... T> static void *lancia(method m, const Arg *a, int n, T... t) {
    if (!n) return ((void *(*)(T...))m)(t...);
    if constexpr (sizeof...(T) > MSG_MAXARG) return nullptr;
    else return a->reale ? lancia(m, a + 1, n - 1, t..., a->f) : lancia(m, a + 1, n - 1, t..., a->i);
}

t_max_err fm_chiama(void *x, FmMetodo *m, t_symbol *s, long ac, t_atom *av, t_atom *rv) {
    const char *t = m->m.messlist_entry.m_type; method f = m->m.messlist_entry.m_fun;
    if (rv) { rv->a_type = A_NOTHING; rv->a_w.w_long = 0; }
    if (*t == A_GIMME) { ((void *(*)(void *, t_symbol *, long, t_atom *))f)(x, s, ac, av); return 0; }
    if (*t == A_GIMMEBACK) { ((void *(*)(void *, t_symbol *, long, t_atom *, t_atom *))f)(x, s, ac, av, rv); return 0; }
    if (*t == A_CANT) return MAX_ERR_GENERIC;
    if (*t >= A_DEFER) { fm_manca("metodo differito", s->s_name); return MAX_ERR_GENERIC; }
    Arg a[MSG_MAXARG]; int n = 0;
    for (; *t && n < MSG_MAXARG; t++, n++) {
        t_atom *v = n < ac ? av + n : nullptr; a[n] = {false, 0, 0};
        if (!v && (*t == A_LONG || *t == A_FLOAT || *t == A_SYM || *t == A_OBJ)) {
            object_error((t_object *)x, "missing argument for message \"%s\"", s->s_name); return MAX_ERR_GENERIC;
        }
        bool numero = v && (v->a_type == A_LONG || v->a_type == A_FLOAT);
        switch (*t) {
            case A_LONG: case A_DEFLONG: if (v && !numero) goto sbagliato; a[n].i = atom_getlong(v); break;
            case A_FLOAT: case A_DEFFLOAT: if (v && !numero) goto sbagliato; a[n].reale = true; a[n].f = atom_getfloat(v); break;
            case A_SYM: case A_DEFSYM: if (v && v->a_type != A_SYM) goto sbagliato; a[n].i = (t_ptr_int)atom_getsym(v); break;
            case A_OBJ: a[n].i = (t_ptr_int)atom_getobj(v); break;
            default: fm_manca("tipo di argomento", s->s_name); return MAX_ERR_GENERIC;
        }
    }
    lancia(f, a, n, x);
    return 0;
sbagliato:
    object_error((t_object *)x, "bad arguments for message \"%s\"", s->s_name);
    return MAX_ERR_GENERIC;
}

void *object_method_imp(void *x, void *sym, void *p1, void *p2, void *p3, void *p4, void *p5, void *p6, void *p7, void *p8) {
    if (!x || NOGOOD(x)) return nullptr;
    FmMetodo *m = fm_metodo(x, (t_symbol *)sym);
    if (!m) { fm_manca("object_method", (std::string(object_classname(x)->s_name) + ": " + ((t_symbol *)sym)->s_name).c_str()); return nullptr; }
    typedef void *(*F)(void *, void *, void *, void *, void *, void *, void *, void *, void *);
    return ((F)m->m.messlist_entry.m_fun)(x, p1, p2, p3, p4, p5, p6, p7, p8);
}
static void *niente(void *) { return nullptr; }
method object_method_direct_getmethod(t_object *x, t_symbol *sym) {
    FmMetodo *m = NOGOOD(x) ? nullptr : fm_metodo(x, sym);
    if (m) return m->m.messlist_entry.m_fun;
    fm_manca("object_method_direct", sym->s_name);
    return (method)niente;
}
void *object_method_direct_getobject(t_object *x, t_symbol *) { return x; }

// Con s nullo il messaggio è tutto negli atomi, come in una message box.
static bool consegna(t_object *x, t_symbol *s, long ac, t_atom *av, t_atom *rv, bool dentro) {
    static t_symbol *sint = gensym("int"), *sfloat = gensym("float"), *slist = gensym("list"), *sany = gensym("anything");
    if (!s) {
        if (!ac) return false;
        if (av->a_type == A_SYM) { s = av->a_w.w_sym; ac--; av++; }
        else s = ac > 1 ? slist : av->a_type == A_FLOAT ? sfloat : sint;
    }
    FmMetodo *m = fm_metodo(x, s);
    if (!m && ac) {   // int, float e list si sostituiscono a vicenda
        if (s == sint) m = fm_metodo(x, sfloat);
        else if (s == sfloat) m = fm_metodo(x, sint);
        if (!m && (s == sint || s == sfloat)) m = fm_metodo(x, slist);
    }
    if (m && *m->m.messlist_entry.m_type != A_CANT) { fm_chiama(x, m, s, ac, av, rv); return true; }
    if (t_attr *a = fm_attr_trova(x, s)) {
        if (!(a->flags & (dentro ? ATTR_SET_OPAQUE : ATTR_SET_OPAQUE | ATTR_SET_OPAQUE_USER))) { object_attr_setvalueof(x, s, ac, av); return true; }
    }
    if ((m = fm_metodo(x, sany)) && *m->m.messlist_entry.m_type != A_CANT) { fm_chiama(x, m, s, ac, av, rv); return true; }
    return false;
}
t_max_err object_method_typed(void *x, t_symbol *s, long ac, t_atom *av, t_atom *rv) {
    if (!x || NOGOOD(x)) return MAX_ERR_INVALID_PTR;
    if (consegna((t_object *)x, s, ac, av, rv, true)) return 0;
    fm_manca("object_method_typed", (std::string(object_classname(x)->s_name) + ": " + (s ? s->s_name : "?")).c_str());
    return MAX_ERR_GENERIC;
}
t_max_err object_method_parse(t_object *x, t_symbol *s, C74_CONST char *parsestr, t_atom *rv) {
    long ac; t_atom *av; fm_leggi_atomi(parsestr, &ac, &av);
    t_max_err e = object_method_typed(x, s, ac, av, rv); sysmem_freeptr(av); return e;
}
int fm_invia(t_object *x, long ingresso, t_symbol *s, long ac, t_atom *av) {
    if (NOGOOD(x)) return 0;
    long prima = accanto(x).ingresso;
    accanto(x).ingresso = ingresso;
    fm_tempo_avanza_evento();
    bool si = consegna(x, s, ac, av, nullptr, false);
    if (accanto_se(x)) accanto(x).ingresso = prima;
    return si;
}

// ---- Ingressi e uscite

struct FmProxy { t_object o; t_object *di; long id; long *dove; };
static t_class *classe_proxy() { static t_class *c; if (!c) c = class_new("proxy", 0, 0, sizeof(FmProxy), 0, A_CANT, 0); return c; }
void *proxy_new(void *x, long id, long *stuffloc) {
    FmProxy *p = (FmProxy *)object_alloc(classe_proxy());
    p->di = (t_object *)x; p->id = id; p->dove = stuffloc;
    return p;
}
long proxy_getinlet(t_object *x) { Accanto *a = accanto_se(x); return a ? a->ingresso : 0; }

static t_class *classe_uscita() { static t_class *c; if (!c) c = class_new("outlet", 0, 0, sizeof(FmUscita), 0, A_CANT, 0); return c; }
void *outlet_new(void *x, C74_CONST char *s) {
    FmUscita *u = (FmUscita *)object_alloc(classe_uscita());
    Accanto &a = accanto(x);
    u->di = (t_object *)x; u->tipo = s ? gensym(s) : nullptr; u->ordine = a.uscite.size();
    a.uscite.push_back(u);
    return u;
}
void *bangout(void *x) { return outlet_new(x, "bang"); }
void *intout(void *x) { return outlet_new(x, "int"); }
void *floatout(void *x) { return outlet_new(x, "float"); }
void *listout(void *x) { return outlet_new(x, "list"); }
void *outlet_anything(t_outlet *o, t_symbol *s, short ac, t_atom *av) {
    FmUscita *u = (FmUscita *)o; if (!u) return nullptr;
    // Le uscite nascono da destra a sinistra: l'ultima creata è la numero 0.
    if (fm_avvisi.uscita) fm_avvisi.uscita(u->di, accanto(u->di).uscite.size() - 1 - u->ordine, s, ac, av);
    return (void *)1;
}
void *outlet_list(t_outlet *o, t_symbol *, short ac, t_atom *av) { return outlet_anything(o, gensym("list"), ac, av); }
void *outlet_bang(t_outlet *o) { return outlet_anything(o, gensym("bang"), 0, nullptr); }
void *outlet_int(t_outlet *o, t_atom_long n) { t_atom a; atom_setlong(&a, n); return outlet_anything(o, gensym("int"), 1, &a); }
void *outlet_float(t_outlet *o, double f) { t_atom a; atom_setfloat(&a, f); return outlet_anything(o, gensym("float"), 1, &a); }

// ---- Console

t_fm_avvisi fm_avvisi;
void fm_scrivi(t_object *x, int livello, const char *testo) {
    if (fm_avvisi.console) fm_avvisi.console(x, livello, testo);
    else fprintf(stderr, "%s%s\n", livello == FM_ERRORE ? "[errore] " : livello == FM_ATTENZIONE ? "[attenzione] " : "", testo);
}
static void scrivi_v(t_object *x, int livello, const char *fmt, va_list a) {
    va_list b; va_copy(b, a);
    int n = vsnprintf(nullptr, 0, fmt, b); va_end(b);
    std::string s(n > 0 ? n : 0, 0); vsnprintf(&s[0], s.size() + 1, fmt, a);
    fm_scrivi(x, livello, s.c_str());
}
#define SCRIVE(nome, x, livello) { va_list a; va_start(a, nome); scrivi_v(x, livello, nome, a); va_end(a); }
void post(C74_CONST char *fmt, ...) SCRIVE(fmt, nullptr, FM_NOTA)
// In Max cpost scrive sulla console del sistema, non su quella di Max.
void cpost(C74_CONST char *fmt, ...) { va_list v; va_start(v, fmt); vfprintf(stderr, fmt, v); va_end(v); fputc('\n', stderr); }
void error(C74_CONST char *fmt, ...) SCRIVE(fmt, nullptr, FM_ERRORE)
void object_post(t_object *x, C74_CONST char *s, ...) SCRIVE(s, x, FM_NOTA)
void object_warn(t_object *x, C74_CONST char *s, ...) SCRIVE(s, x, FM_ATTENZIONE)
void object_error(t_object *x, C74_CONST char *s, ...) SCRIVE(s, x, FM_ERRORE)
void object_error_obtrusive(t_object *x, C74_CONST char *s, ...) SCRIVE(s, x, FM_ERRORE)
void object_bug(t_object *x, C74_CONST char *s, ...) SCRIVE(s, x, FM_ERRORE)

// ---- Ciò che manca

static std::vector<std::pair<std::string, long>> &mancanti() { static auto *v = new std::vector<std::pair<std::string, long>>; return *v; }
static long mancanti_n;
void fm_manca(const char *nome, const char *dettaglio) {
    mancanti_n++;
    std::string s = nome; if (dettaglio) s += std::string(" ") + dettaglio;
    for (auto &p : mancanti()) if (p.first == s) { p.second++; return; }
    mancanti().push_back({s, 1});
    fm_scrivi(nullptr, FM_ATTENZIONE, ("finto Max, non ancora disponibile: " + s).c_str());
}
void fm_manca_disegno(const char *nome) { fm_manca(nome); mancanti_n--; }
long fm_mancanti_chiamate() { return mancanti_n; }
void fm_mancanti_elenca(void (*f)(void *, const char *, long), void *dati) { for (auto &p : mancanti()) f(dati, p.first.c_str(), p.second); }
