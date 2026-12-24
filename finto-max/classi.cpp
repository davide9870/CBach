// classi.cpp — classi, oggetti, metodi e attributi di Max.
//
// Una classe è un t_class vero, come lo vede bach. Ciò che bach non guarda
// (elenchi di metodi e attributi) sta in ClasseDati, appeso a c_extra.
// Ciò che Max tiene accanto a ogni oggetto sta in Accanto.
#include "interno.h"
#include "disegno.h"
#include <stdarg.h>
#include <string.h>
#include <algorithm>

// ---- Accanto

static std::unordered_map<void *, Accanto> &tutti() { static auto *t = new std::unordered_map<void *, Accanto>; return *t; }
Accanto &accanto(void *x) { return tutti()[x]; }
Accanto *accanto_se(void *x) { auto i = tutti().find(x); return i == tutti().end() ? nullptr : &i->second; }
void accanto_togli(void *x) { tutti().erase(x); }

// ---- Classi

static std::unordered_map<t_symbol *, std::unordered_map<t_symbol *, t_class *>> &spazi() {
    static auto *s = new std::unordered_map<t_symbol *, std::unordered_map<t_symbol *, t_class *>>; return *s;
}
t_class *fm_classe(t_symbol *spazio, t_symbol *nome) {
    auto &s = spazi()[spazio]; auto i = s.find(nome);
    return i == s.end() ? nullptr : i->second;
}
t_class *class_findbyname(t_symbol *spazio, t_symbol *nome) { return fm_classe(spazio, nome); }

t_class *class_new(C74_CONST char *name, C74_CONST method mnew, C74_CONST method mfree, long size, C74_CONST method mmenu, short type, ...) {
    t_class *c = (t_class *)calloc(1, sizeof(t_class));
    c->c_sym = c->c_filename = gensym(name);
    c->c_freefun = mfree;
    c->c_size = size;
    c->c_menufun = mmenu;
    ClasseDati *d = new ClasseDati; c->c_extra = d;
    va_list a; va_start(a, type);
    for (int t = type; t && d->tipi_new.size() < MSG_MAXARG; t = va_arg(a, int)) d->tipi_new.push_back(t);
    va_end(a);
    c->c_newmess = (t_messlist *)calloc(1, sizeof(t_messlist));
    c->c_newmess->m_sym = c->c_sym; c->c_newmess->m_fun = mnew;
    for (size_t i = 0; i < d->tipi_new.size(); i++) c->c_newmess->m_type[i] = d->tipi_new[i];
    // Le macro di Max (ob_sym, ob_class) trovano la classe nella voce prima
    // di quella a cui punta l'oggetto.
    c->c_messlist = (t_messlist *)calloc(2, sizeof(t_messlist));
    c->c_messlist[0].m_sym = (t_symbol *)c;
    return c;
}
t_max_err class_register(t_symbol *spazio, t_class *c) {
    if (!c) return MAX_ERR_INVALID_PTR;
    spazi()[spazio][c->c_sym] = c;
    c->c_flags |= CLASS_FLAG_REGISTERED;
    if (spazio == CLASS_BOX) c->c_flags |= CLASS_FLAG_BOX;
    return 0;
}
// In Max lega il nome dell'oggetto al file che lo contiene: qui i file non ci sono.
void class_setname(char *, char *) {}

// ---- Metodi

static t_class *classe_metodo() {
    static t_class *c;
    if (!c) c = class_new("method", 0, 0, sizeof(FmMetodo), 0, A_CANT, 0);
    return c;
}
t_max_err class_addmethod(t_class *c, C74_CONST method m, C74_CONST char *name, ...) {
    if (!c) return MAX_ERR_INVALID_PTR;
    ClasseDati *d = CD(c); t_symbol *s = gensym(name);
    FmMetodo *&f = d->metodo_per_nome[s];
    if (!f) {   // la stessa parola ridefinita sostituisce la precedente
        f = (FmMetodo *)object_alloc(classe_metodo());
        f->attr = new std::vector<t_attr *>;
        d->metodi.push_back(f);
        if (d->tabella_metodi) hashtab_store(d->tabella_metodi, s, (t_object *)f);
    }
    t_messlist &e = f->m.messlist_entry;
    e.m_sym = s; e.m_fun = m; memset(e.m_type, 0, sizeof e.m_type);
    va_list a; va_start(a, name);
    for (int i = 0, t; i < MSG_MAXARG && (t = va_arg(a, int)); i++) e.m_type[i] = t;
    va_end(a);
    for (auto &st : d->sticky_metodo) f->attr->push_back(st.second);
    return 0;
}
void *class_extra_lookup(t_class *c, t_symbol *s) {
    if (s != gensym("methods")) { fm_manca("class_extra_lookup", s->s_name); return nullptr; }
    ClasseDati *d = CD(c);
    if (!d->tabella_metodi) {
        d->tabella_metodi = hashtab_new(0); hashtab_flags(d->tabella_metodi, OBJ_FLAG_REF);
        for (auto *f : d->metodi) hashtab_store(d->tabella_metodi, f->m.messlist_entry.m_sym, (t_object *)f);
    }
    return d->tabella_metodi;
}
FmMetodo *fm_metodo(void *x, t_symbol *nome) {
    t_class *c = object_class(x); if (!c) return nullptr;
    auto &m = CD(c)->metodo_per_nome; auto i = m.find(nome);
    return i == m.end() ? nullptr : i->second;
}
method zgetfn(t_object *x, t_symbol *s) { FmMetodo *m = fm_metodo(x, s); return m ? m->m.messlist_entry.m_fun : nullptr; }

// ---- Attributi

static t_max_err attr_setmethod(t_attr *a, t_symbol *quale, method m) {
    if (quale == gensym("get")) a->get = m;
    else if (quale == gensym("set")) a->set = m;
    else return MAX_ERR_GENERIC;
    return 0;
}
static t_symbol *attr_getname(t_attr *a) { return a->name; }
static t_symbol *attr_gettype(t_attr *a) { return a->type; }
static t_max_err attr_setname(t_attr *a, t_symbol *s) { a->name = s; return 0; }
static t_ptr_int attr_getflags(t_attr *a) { return a->flags; }
static t_max_err attr_setflags(t_attr *a, t_ptr_int f) { a->flags = f; return 0; }
static void attr_libera(t_attr *a) { delete AD(a); }
static t_class *classe_attr() {
    static t_class *c;
    if (!c) {
        c = class_new("attribute", 0, (method)attr_libera, sizeof(FmAttr), 0, A_CANT, 0);
        class_addmethod(c, (method)attr_setmethod, "setmethod", A_CANT, 0);
        class_addmethod(c, (method)attr_getname, "getname", A_CANT, 0);
        class_addmethod(c, (method)attr_gettype, "gettype", A_CANT, 0);
        class_addmethod(c, (method)attr_setname, "setname", A_CANT, 0);
        class_addmethod(c, (method)attr_getflags, "getflags", A_CANT, 0);
        class_addmethod(c, (method)attr_setflags, "setflags", A_CANT, 0);
    }
    return c;
}
static t_attr *attr_nuovo(const char *nome, const t_symbol *tipo, long flags) {
    t_attr *a = (t_attr *)object_alloc(classe_attr());
    ((FmAttr *)a)->d = new AttrDati;
    a->name = gensym(nome); a->type = (t_symbol *)tipo; a->flags = flags;
    return a;
}
t_object *attr_offset_new(C74_CONST char *name, C74_CONST t_symbol *type, long flags, C74_CONST method mget, C74_CONST method mset, long offset) {
    t_attr *a = attr_nuovo(name, type, flags);
    a->get = mget; a->set = mset; AD(a)->posizione = offset;
    return (t_object *)a;
}
t_object *attr_offset_array_new(C74_CONST char *name, t_symbol *type, long size, long flags, method mget, method mset, long offsetcount, long offset) {
    t_attr *a = (t_attr *)attr_offset_new(name, type, flags, mget, mset, offset);
    AD(a)->quanti = size; AD(a)->conta = offsetcount; AD(a)->lista = true;
    return (t_object *)a;
}
t_object *attribute_new_parse(C74_CONST char *attrname, t_symbol *type, long flags, C74_CONST char *parsestr) {
    long ac; t_atom *av; fm_leggi_atomi(parsestr, &ac, &av);
    if (!type) type = ac && av->a_type == A_LONG ? gensym("long") : ac && av->a_type == A_FLOAT ? gensym("float64") : gensym("symbol");
    t_attr *a = attr_nuovo(attrname, type, flags);
    AD(a)->valore.assign(av, av + ac); AD(a)->quanti = ac; AD(a)->lista = ac > 1;
    sysmem_freeptr(av);
    return (t_object *)a;
}
t_object *object_clone(t_object *x) {
    if (object_class(x) != classe_attr()) { fm_manca("object_clone", object_classname(x)->s_name); return nullptr; }
    t_attr *a = (t_attr *)x, *b = attr_nuovo(a->name->s_name, a->type, a->flags);
    b->get = a->get; b->set = a->set; *AD(b) = *AD(a);
    return (t_object *)b;
}
t_max_err attr_addfilter_clip(void *x, double min, double max, long usemin, long usemax) {
    if (!x) return MAX_ERR_INVALID_PTR;
    AttrDati *d = AD(x); d->ha_min = usemin; d->ha_max = usemax; d->min = min; d->max = max;
    return 0;
}
static t_attr *cerca(std::vector<t_attr *> &v, t_symbol *n) { for (auto *a : v) if (a->name == n) return a; return nullptr; }
static void aggiungi(std::vector<t_attr *> &v, t_attr *a) { for (auto *&b : v) if (b->name == a->name) { b = a; return; } v.push_back(a); }

t_max_err class_addattr(t_class *c, t_object *attr) {
    if (!c || !attr) return MAX_ERR_INVALID_PTR;
    ClasseDati *d = CD(c); t_attr *a = (t_attr *)attr;
    auto i = d->attr_per_nome.find(a->name);
    if (i != d->attr_per_nome.end()) *std::find(d->attr.begin(), d->attr.end(), i->second) = a;
    else d->attr.push_back(a);
    d->attr_per_nome[a->name] = a;
    for (auto &s : d->sticky_attr) aggiungi(AD(a)->attr, s.second);
    return 0;
}
void *class_attr_get(t_class *c, t_symbol *n) {
    if (!c) return nullptr;
    auto &m = CD(c)->attr_per_nome; auto i = m.find(n);
    return i == m.end() ? nullptr : i->second;
}
t_max_err class_sticky(t_class *c, t_symbol *quale, t_symbol *s, t_object *o) {
    auto &v = quale == gensym("sticky_method") ? CD(c)->sticky_metodo : CD(c)->sticky_attr;
    for (auto &p : v) if (p.first == s) { p.second = (t_attr *)o; return 0; }
    v.push_back({s, (t_attr *)o});
    return 0;
}
t_max_err class_sticky_clear(t_class *c, t_symbol *quale, t_symbol *s) {
    auto &v = quale == gensym("sticky_method") ? CD(c)->sticky_metodo : CD(c)->sticky_attr;
    if (!s) v.clear();
    else v.erase(std::remove_if(v.begin(), v.end(), [&](auto &p) { return p.first == s; }), v.end());
    return 0;
}
t_max_err class_attr_addattr_parse(t_class *c, C74_CONST char *attrname, C74_CONST char *attrname2, t_symbol *type, long flags, C74_CONST char *parsestr) {
    t_attr *a = (t_attr *)class_attr_get(c, gensym(attrname));
    if (!a) {
        fm_manca("class_attr_addattr_parse", (std::string(c->c_sym->s_name) + ": attributo " + attrname).c_str());
        return MAX_ERR_GENERIC;
    }
    aggiungi(AD(a)->attr, (t_attr *)attribute_new_parse(attrname2, type, flags, parsestr));
    return 0;
}
t_max_err class_attr_addattr_format(t_class *c, C74_CONST char *attrname, C74_CONST char *attrname2, C74_CONST t_symbol *type, long flags, C74_CONST char *fmt, ...) {
    t_attr *a = (t_attr *)class_attr_get(c, gensym(attrname)); if (!a) return MAX_ERR_GENERIC;
    t_attr *b = attr_nuovo(attrname2, type, flags);
    va_list v; va_start(v, fmt);
    for (const char *f = fmt; *f; f++) {
        t_atom x;
        switch (*f) {
            case 's': atom_setsym(&x, va_arg(v, t_symbol *)); break;
            case 'c': case 'l': atom_setlong(&x, (int)va_arg(v, long)); break;   // chi chiama passa quasi sempre un int: in WebAssembly il resto degli 8 byte non è suo
            case 'f': case 'd': atom_setfloat(&x, va_arg(v, double)); break;
            case 'a': x = *va_arg(v, t_atom *); break;
            case 'o': atom_setobj(&x, va_arg(v, void *)); break;
            default: fm_manca("class_attr_addattr_format", fmt); va_end(v); return MAX_ERR_GENERIC;
        }
        AD(b)->valore.push_back(x);
    }
    va_end(v);
    AD(b)->quanti = AD(b)->valore.size();
    aggiungi(AD(a)->attr, b);
    return 0;
}
t_max_err object_addattr_parse(t_object *x, C74_CONST char *attrname, t_symbol *type, long flags, C74_CONST char *parsestr) {
    if (!x) return MAX_ERR_INVALID_PTR;
    t_attr *a = (t_attr *)attribute_new_parse(attrname, type, flags, parsestr);
    if (object_class(x) == classe_metodo()) aggiungi(*((FmMetodo *)x)->attr, a);
    else if (object_class(x) == classe_attr()) aggiungi(AD(x)->attr, a);
    else aggiungi(accanto(x).attr, a);
    return 0;
}

t_attr *fm_attr_trova(void *x, t_symbol *nome) {
    if (!x) return nullptr;
    if (object_class(x) == classe_attr()) return cerca(AD(x)->attr, nome);
    if (Accanto *k = accanto_se(x)) if (t_attr *a = cerca(k->attr, nome)) return a;
    return (t_attr *)class_attr_get(object_class(x), nome);
}

// Tipi dei valori nella struttura dell'oggetto, come li scrivono le macro CLASS_ATTR_*.
enum Tipo { T_CHAR, T_LONG, T_ATOM_LONG, T_INT32, T_FLOAT32, T_FLOAT64, T_SYM, T_ATOM, T_OBJ, T_IGNOTO };
static Tipo tipo_di(t_attr *a) {
    static std::unordered_map<t_symbol *, Tipo> t = {
        {gensym("char"), T_CHAR}, {gensym("long"), T_LONG}, {gensym("atom_long"), T_ATOM_LONG}, {gensym("int32"), T_INT32},
        {gensym("float32"), T_FLOAT32}, {gensym("float64"), T_FLOAT64}, {gensym("symbol"), T_SYM}, {gensym("atom"), T_ATOM},
        {gensym("object"), T_OBJ}, {gensym("pointer"), T_OBJ}};
    auto i = t.find(a->type);
    if (i != t.end()) return i->second;
    fm_manca("attributo di tipo", a->type ? a->type->s_name : "?");
    return T_IGNOTO;
}
static size_t misura(Tipo t) {
    static const size_t m[] = {sizeof(char), sizeof(long), sizeof(t_atom_long), 4, sizeof(float), sizeof(double), sizeof(void *), sizeof(t_atom), sizeof(void *), 0};
    return m[t];
}
static void leggi_valore(Tipo t, const char *p, t_atom *a) {
    switch (t) {
        case T_CHAR: atom_setlong(a, *(signed char *)p); break;
        case T_LONG: atom_setlong(a, *(long *)p); break;
        case T_ATOM_LONG: atom_setlong(a, *(t_atom_long *)p); break;
        case T_INT32: atom_setlong(a, *(t_int32 *)p); break;
        case T_FLOAT32: atom_setfloat(a, *(float *)p); break;
        case T_FLOAT64: atom_setfloat(a, *(double *)p); break;
        case T_SYM: atom_setsym(a, *(t_symbol **)p); break;
        case T_ATOM: *a = *(t_atom *)p; break;
        case T_OBJ: atom_setobj(a, *(void **)p); break;
        case T_IGNOTO: atom_setlong(a, 0); break;
    }
}
static void scrivi_valore(Tipo t, char *p, t_atom *a) {
    switch (t) {
        case T_CHAR: *(char *)p = atom_getlong(a); break;
        case T_LONG: *(long *)p = atom_getlong(a); break;
        case T_ATOM_LONG: *(t_atom_long *)p = atom_getlong(a); break;
        case T_INT32: *(t_int32 *)p = atom_getlong(a); break;
        case T_FLOAT32: *(float *)p = atom_getfloat(a); break;
        case T_FLOAT64: *(double *)p = atom_getfloat(a); break;
        case T_SYM: *(t_symbol **)p = atom_getsym(a); break;
        case T_ATOM: *(t_atom *)p = *a; break;
        case T_OBJ: *(void **)p = atom_getobj(a); break;
        case T_IGNOTO: break;
    }
}
t_max_err fm_attr_metti(void *x, t_attr *a, long ac, t_atom *av) {
    AttrDati *d = AD(a);
    std::vector<t_atom> v(av, av + (ac > 0 ? ac : 0));
    if (d->ha_min || d->ha_max)
        for (auto &e : v) {
            if (e.a_type == A_LONG) {
                if (d->ha_min && e.a_w.w_long < d->min) e.a_w.w_long = (t_atom_long)d->min;
                if (d->ha_max && e.a_w.w_long > d->max) e.a_w.w_long = (t_atom_long)d->max;
            } else if (e.a_type == A_FLOAT) {
                if (d->ha_min && e.a_w.w_float < d->min) e.a_w.w_float = d->min;
                if (d->ha_max && e.a_w.w_float > d->max) e.a_w.w_float = d->max;
            }
        }
    if (fm_font_attributo(a->name)) fm_font_entra(v);
    if (a->set) return (t_max_err)((void *(*)(void *, void *, long, t_atom *))a->set)(x, a, v.size(), v.data());
    if (d->posizione < 0) { d->valore = v; return 0; }
    Tipo t = tipo_di(a); if (t == T_IGNOTO) return MAX_ERR_GENERIC;
    long n = std::min<long>(v.size(), d->quanti);
    for (long i = 0; i < n; i++) scrivi_valore(t, (char *)x + d->posizione + i * misura(t), &v[i]);
    if (d->conta) *(long *)((char *)x + d->conta) = n;
    return 0;
}
// Come in Max: se *ac e *av sono già pieni la memoria è di chi chiama,
// altrimenti si crea e chi chiama la libera.
t_max_err fm_attr_prendi(void *x, t_attr *a, long *ac, t_atom **av) {
    AttrDati *d = AD(a);
    if (a->get) return (t_max_err)((void *(*)(void *, void *, long *, t_atom **))a->get)(x, a, ac, av);
    std::vector<t_atom> v;
    if (d->posizione < 0) v = d->valore;
    else {
        Tipo t = tipo_di(a); if (t == T_IGNOTO) return MAX_ERR_GENERIC;
        long n = d->conta ? *(long *)((char *)x + d->conta) : d->quanti;
        v.resize(n);
        for (long i = 0; i < n; i++) leggi_valore(t, (char *)x + d->posizione + i * misura(t), &v[i]);
    }
    if (fm_font_attributo(a->name)) fm_font_esce(v);
    long n = v.size();
    if (*ac && *av) n = std::min(n, *ac);
    else *av = (t_atom *)sysmem_newptrclear((n + 1) * sizeof(t_atom));
    if (n) memcpy(*av, v.data(), n * sizeof(t_atom));
    *ac = n;
    return 0;
}

// Un attributo che manca a una classe del finto Max è una nostra lacuna. Se manca a
// una classe di bach, come in Max il comando fallisce e basta.
static bool nostra(void *x) { const char *n = object_classname(x)->s_name; return strncmp(n, "bach", 4) != 0; }
t_max_err object_attr_setvalueof(void *x, t_symbol *s, long ac, t_atom *av) {
    t_attr *a = fm_attr_trova(x, s);
    if (!a) { if (x && nostra(x)) fm_manca("object_attr_setvalueof", (std::string(object_classname(x)->s_name) + ": attributo " + s->s_name).c_str()); return MAX_ERR_GENERIC; }
    if (a->flags & ATTR_SET_OPAQUE) return MAX_ERR_GENERIC;
    t_max_err e = fm_attr_metti(x, a, ac, av);
    if (!e) {
        fm_notifica(x, gensym("attr_modified"), a);
        if (fm_avvisi.attributo) fm_avvisi.attributo((t_object *)x, a->name);
    }
    return e;
}
t_max_err object_attr_getvalueof(void *x, t_symbol *s, long *ac, t_atom **av) {
    t_attr *a = fm_attr_trova(x, s);
    if (!a) { if (x && nostra(x)) fm_manca("object_attr_getvalueof", (std::string(object_classname(x)->s_name) + ": attributo " + s->s_name).c_str()); return MAX_ERR_GENERIC; }
    if (a->flags & ATTR_GET_OPAQUE) return MAX_ERR_GENERIC;
    return fm_attr_prendi(x, a, ac, av);
}
static t_atom uno(void *x, t_symbol *s) {
    long ac = 0; t_atom *av = nullptr, r; atom_setlong(&r, 0);
    if (!object_attr_getvalueof(x, s, &ac, &av) && ac) r = *av;
    sysmem_freeptr(av);
    return r;
}
t_atom_long object_attr_getlong(void *x, t_symbol *s) { t_atom a = uno(x, s); return atom_getlong(&a); }
t_object *object_attr_getobj(void *x, t_symbol *s) { t_atom a = uno(x, s); return (t_object *)atom_getobj(&a); }
t_max_err object_attr_setlong(void *x, t_symbol *s, t_atom_long c) { t_atom a; atom_setlong(&a, c); return object_attr_setvalueof(x, s, 1, &a); }
t_max_err object_attr_setchar(void *x, t_symbol *s, char c) { return object_attr_setlong(x, s, c); }
t_max_err object_attr_setfloat(void *x, t_symbol *s, t_atom_float c) { t_atom a; atom_setfloat(&a, c); return object_attr_setvalueof(x, s, 1, &a); }
t_max_err object_attr_setsym(void *x, t_symbol *s, t_symbol *c) { t_atom a; atom_setsym(&a, c); return object_attr_setvalueof(x, s, 1, &a); }
t_max_err object_attr_setjrgba(void *x, t_symbol *s, t_jrgba *c) {
    t_atom a[4]; double v[] = {c->red, c->green, c->blue, c->alpha};
    for (int i = 0; i < 4; i++) atom_setfloat(a + i, v[i]);
    return object_attr_setvalueof(x, s, 4, a);
}
t_max_err object_attr_setcolor(t_object *x, t_symbol *s, t_jrgba *c) { return object_attr_setjrgba(x, s, c); }
// Disattivato = in grigio nell'inspector; il valore si può cambiare lo stesso.
t_max_err object_attr_setdisabled(t_object *x, t_symbol *s, long c) {
    if (!fm_attr_trova(x, s)) return MAX_ERR_GENERIC;
    if (c) accanto(x).disattivati.insert(s); else accanto(x).disattivati.erase(s);
    return 0;
}
long object_attr_getdisabled(t_object *x, t_symbol *s) { Accanto *a = accanto_se(x); return a && a->disattivati.count(s); }

t_max_err atoms_to_jrgba(long ac, t_atom *av, t_jrgba *c) {
    if (ac < 3) return MAX_ERR_GENERIC;
    c->red = atom_getfloat(av); c->green = atom_getfloat(av + 1); c->blue = atom_getfloat(av + 2);
    c->alpha = ac > 3 ? atom_getfloat(av + 3) : 1;
    return 0;
}
t_max_err jgraphics_attr_setrgba(t_object *x, t_object *attr, long ac, t_atom *av) {
    if (!ac) return 0;
    t_jrgba c; if (atoms_to_jrgba(ac, av, &c)) return MAX_ERR_GENERIC;
    memcpy((char *)x + AD(attr)->posizione, &c, sizeof c);
    return 0;
}
// Colore vecchio a tre numeri, legato a un colore nuovo a quattro: l'alfa resta com'è.
t_max_err jgraphics_attr_setrgb_alias(t_object *x, t_object *attr, long ac, t_atom *av) {
    if (ac < 3) return ac ? MAX_ERR_GENERIC : 0;
    double *c = (double *)((char *)x + AD(attr)->posizione);
    for (int i = 0; i < 3; i++) { double v = atom_getfloat(av + i); c[i] = av[i].a_type == A_LONG ? v / 255. : v; }
    return 0;
}
long jrgba_compare(t_jrgba *a, t_jrgba *b) { return a->red == b->red && a->green == b->green && a->blue == b->blue && a->alpha == b->alpha; }

// Applica un dizionario agli attributi, nell'ordine in cui la classe li dichiara.
void attr_dictionary_process(void *x, t_dictionary *d) {
    if (!x || !d) return;
    for (t_attr *a : std::vector<t_attr *>(CD(object_class(x))->attr)) {
        long ac; t_atom *av;
        if (a->flags & ATTR_SET_OPAQUE || dictionary_getatoms(d, a->name, &ac, &av)) continue;
        fm_attr_metti(x, a, ac, av);
    }
}
// "@nome valore valore @altro ..." -> dizionario.
void attr_args_dictionary(t_dictionary *d, short ac, t_atom *av) {
    for (long i = 0; i < ac;) {
        const char *n = atom_getsym(av + i)->s_name;
        if (*n != '@') { i++; continue; }
        long j = i + 1;
        while (j < ac && *atom_getsym(av + j)->s_name != '@') j++;
        dictionary_appendatoms(d, gensym(n + 1), j - i - 1, av + i + 1);
        i = j;
    }
}
// Posizione del primo "@": prima ci sono gli argomenti normali.
long attr_args_offset(short ac, t_atom *av) {
    long i = 0; while (i < ac && !(av[i].a_type == A_SYM && *av[i].a_w.w_sym->s_name == '@')) i++;
    return i;
}
void attr_args_process(void *x, short ac, t_atom *av) {
    t_dictionary *d = dictionary_new(); attr_args_dictionary(d, ac, av);
    attr_dictionary_process(x, d); object_free(d);
}
t_dictionary *object_dictionaryarg(long ac, t_atom *av) {
    for (long i = 0; i < ac; i++) if (fm_e_dizionario(atom_getobj(av + i))) return (t_dictionary *)av[i].a_w.w_obj;
    return nullptr;
}

// ---- Oggetti

t_class *object_class(void *x) { return NOGOOD(x) ? nullptr : ob_class(x); }
t_symbol *object_classname(void *x) { t_class *c = object_class(x); return c ? c->c_sym : nullptr; }

void *object_alloc(t_class *c) {
    if (!c) return nullptr;
    t_object *x = (t_object *)calloc(1, c->c_size);
    x->o_messlist = c->c_messlist + 1; x->o_magic = MAGIC;
    return x;
}
t_max_err object_free(void *x) {
    if (!x) return 0;
    if (NOGOOD(x)) { fm_scrivi(nullptr, FM_ERRORE, "finto Max: object_free di qualcosa che non è un oggetto"); return MAX_ERR_INVALID_PTR; }
    t_class *c = object_class(x);
    if (accanto_se(x)) fm_notifica(x, gensym("free"), nullptr);
    if (c->c_freefun) ((void *(*)(void *))c->c_freefun)(x);
    if (Accanto *a = accanto_se(x)) {
        for (auto *u : a->uscite) free(u);
        fm_dimentica_rimandati(x);
        accanto_togli(x);
        for (auto &p : tutti()) { auto &v = p.second.ascoltano; v.erase(std::remove(v.begin(), v.end(), x), v.end()); }
    }
    ((t_object *)x)->o_magic = 0;
    free(x);
    return 0;
}
void freeobject(void *x) { object_free(x); }

void *object_new_typed(t_symbol *spazio, t_symbol *nome, long ac, t_atom *av) {
    t_class *c = fm_classe(spazio, nome);
    if (!c) { fm_manca("object_new_typed: classe", nome->s_name); return nullptr; }
    if (!c->c_newmess->m_fun) return nullptr;
    if (c->c_newmess->m_type[0] != A_GIMME) { fm_manca("object_new_typed: argomenti della classe", nome->s_name); return nullptr; }
    return ((void *(*)(t_symbol *, long, t_atom *))c->c_newmess->m_fun)(nome, ac, av);
}
void *object_new_imp(void *spazio, void *nome, void *p1, void *p2, void *p3, void *p4, void *p5, void *p6, void *p7, void *p8) {
    t_class *c = fm_classe((t_symbol *)spazio, (t_symbol *)nome);
    if (!c) { fm_manca("object_new: classe", ((t_symbol *)nome)->s_name); return nullptr; }
    typedef void *(*F)(void *, void *, void *, void *, void *, void *, void *, void *);
    return c->c_newmess->m_fun ? ((F)c->c_newmess->m_fun)(p1, p2, p3, p4, p5, p6, p7, p8) : nullptr;
}
void *newinstance(t_symbol *s, short ac, t_atom *av) { return object_new_typed(CLASS_BOX, s, ac, av); }

t_max_err object_obex_lookup(void *x, t_symbol *key, t_object **val) {
    *val = nullptr;
    Accanto *a = accanto_se(x); if (!a) return MAX_ERR_GENERIC;
    auto i = a->voci.find(key); if (i == a->voci.end()) return MAX_ERR_GENERIC;
    *val = i->second; return 0;
}

// Registrazione e notifiche. bach registra gli oggetti con sé stessi: così
// ricevono "attr_modified" quando cambia un loro attributo.
void *object_register(t_symbol *, t_symbol *, void *x) { return x; }
t_max_err object_attach_byptr(void *x, void *registeredobject) {
    if (!x || !registeredobject) return MAX_ERR_INVALID_PTR;
    auto &v = accanto(registeredobject).ascoltano;
    if (std::find(v.begin(), v.end(), x) == v.end()) v.push_back(x);
    return 0;
}
t_max_err object_attach_byptr_register(void *x, void *object_to_attach, t_symbol *) { return object_attach_byptr(x, object_to_attach); }
t_max_err object_detach_byptr(void *x, void *registeredobject) {
    Accanto *a = accanto_se(registeredobject); if (!a) return MAX_ERR_GENERIC;
    auto &v = a->ascoltano; v.erase(std::remove(v.begin(), v.end(), x), v.end());
    return 0;
}
void fm_notifica(void *x, t_symbol *msg, void *dati) {
    Accanto *a = accanto_se(x); if (!a) return;
    static t_symbol *notify = gensym("notify");
    for (void *y : std::vector<void *>(a->ascoltano))
        if (!NOGOOD(y)) if (FmMetodo *m = fm_metodo(y, notify))
            ((void *(*)(void *, t_symbol *, t_symbol *, void *, void *))m->m.messlist_entry.m_fun)(y, object_classname(x), msg, x, dati);
}

// ---- Per chi sta fuori

long fm_messaggi(t_class *c, void (*f)(void *, t_symbol *, const char *), void *dati) {
    for (auto *m : CD(c)->metodi) f(dati, m->m.messlist_entry.m_sym, m->m.messlist_entry.m_type);
    return CD(c)->metodi.size();
}
long fm_attributi(t_class *c, void (*f)(void *, t_object *), void *dati) {
    for (auto *a : CD(c)->attr) f(dati, (t_object *)a);
    return CD(c)->attr.size();
}
long fm_attr_quanti(t_object *a) { return AD(a)->quanti; }
int fm_attr_dato(t_object *a, const char *quale, long *ac, t_atom **av) {
    t_attr *b = cerca(AD(a)->attr, gensym(quale)); if (!b) return 0;
    *ac = AD(b)->valore.size(); *av = AD(b)->valore.data(); return 1;
}
