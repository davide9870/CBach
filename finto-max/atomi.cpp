// atomi.cpp — t_atom, liste di atomi, testo <-> atomi, t_atomarray.
#include "interno.h"
#include <string.h>
#include <math.h>

static t_symbol *vuoto() { static t_symbol *s = gensym(""); return s; }

t_max_err atom_setlong(t_atom *a, t_atom_long b) { if (!a) return MAX_ERR_INVALID_PTR; a->a_type = A_LONG; a->a_w.w_long = b; return 0; }
t_max_err atom_setfloat(t_atom *a, double b) { if (!a) return MAX_ERR_INVALID_PTR; a->a_type = A_FLOAT; a->a_w.w_float = b; return 0; }
t_max_err atom_setsym(t_atom *a, t_symbol *b) { if (!a) return MAX_ERR_INVALID_PTR; a->a_type = A_SYM; a->a_w.w_sym = b ? b : vuoto(); return 0; }
t_max_err atom_setobj(t_atom *a, void *b) { if (!a) return MAX_ERR_INVALID_PTR; a->a_type = A_OBJ; a->a_w.w_obj = (t_object *)b; return 0; }
long atom_gettype(C74_CONST t_atom *a) { return a ? a->a_type : A_NOTHING; }
t_atom_long atom_getlong(C74_CONST t_atom *a) {
    if (!a) return 0;
    if (a->a_type == A_LONG) return a->a_w.w_long;
    if (a->a_type == A_FLOAT) {   // un double fuori misura non ha un intero: meglio il limite che un caso indefinito
        double f = a->a_w.w_float;
        return f != f ? 0 : f >= 9.2233720368547758e18 ? INT64_MAX : f <= -9.2233720368547758e18 ? INT64_MIN : (t_atom_long)f;
    }
    return 0;
}
t_atom_float atom_getfloat(C74_CONST t_atom *a) {
    return !a ? 0 : a->a_type == A_FLOAT ? a->a_w.w_float : a->a_type == A_LONG ? (double)a->a_w.w_long : 0;
}
t_symbol *atom_getsym(C74_CONST t_atom *a) { return a && a->a_type == A_SYM && a->a_w.w_sym ? a->a_w.w_sym : vuoto(); }
void *atom_getobj(C74_CONST t_atom *a) { return a && a->a_type == A_OBJ ? a->a_w.w_obj : nullptr; }

t_max_err atom_alloc_array(long minsize, long *ac, t_atom **av, char *alloc) {
    if (alloc) *alloc = 0;
    if (*ac && *av) {
        if (*ac < minsize) return MAX_ERR_GENERIC;
    } else {
        *av = (t_atom *)sysmem_newptrclear(minsize * sizeof(t_atom));
        if (alloc) *alloc = 1;
    }
    *ac = minsize;
    return 0;
}
t_max_err atom_alloc(long *ac, t_atom **av, char *alloc) { return atom_alloc_array(1, ac, av, alloc); }
t_max_err atom_getlong_array(long ac, t_atom *av, long count, t_atom_long *vals) {
    for (long i = 0; i < count && i < ac; i++) vals[i] = atom_getlong(av + i);
    return 0;
}
t_max_err atom_setatom_array(long ac, t_atom *av, long count, t_atom *vals) {
    for (long i = 0; i < count && i < ac; i++) av[i] = vals[i];
    return 0;
}

// ---- Testo -> atomi

static bool parla_numero(const std::string &s, t_atom *a) {
    size_t i = 0, cifre = 0; bool punto = false, esp = false;
    if (s[i] == '-' || s[i] == '+') i++;
    for (; i < s.size(); i++) {
        char c = s[i];
        if (c >= '0' && c <= '9') cifre++;
        else if (c == '.' && !punto) punto = true;
        else break;
    }
    if (!cifre) return false;
    if (i < s.size() && (s[i] == 'e' || s[i] == 'E')) {
        size_t j = i + 1, n = 0;
        if (j < s.size() && (s[j] == '-' || s[j] == '+')) j++;
        while (j < s.size() && s[j] >= '0' && s[j] <= '9') j++, n++;
        if (n) { esp = true; i = j; }
    }
    if (i != s.size()) return false;
    if (punto || esp) atom_setfloat(a, strtod(s.c_str(), nullptr));
    else atom_setlong(a, strtoll(s.c_str(), nullptr, 10));
    return true;
}

// Legge un elemento da *p; false alla fine del testo.
static bool prossimo(const char *&p, const char *fine, t_atom *a) {
    while (p < fine && (*p == ' ' || *p == '\t' || *p == '\n' || *p == '\r')) p++;
    if (p >= fine || !*p) return false;
    if (*p == ',') { a->a_type = A_COMMA; a->a_w.w_long = 0; p++; return true; }
    if (*p == ';') { a->a_type = A_SEMI; a->a_w.w_long = 0; p++; return true; }
    std::string s; bool letterale = false;
    if (*p == '"') {
        letterale = true;
        for (p++; p < fine && *p && *p != '"'; p++) {
            if (*p == '\\' && p + 1 < fine) p++;
            s += *p;
        }
        if (p < fine && *p == '"') p++;
    } else {
        for (; p < fine && *p && !strchr(" \t\n\r,;", *p); p++) {
            if (*p == '\\' && p + 1 < fine && p[1]) { letterale = true; p++; }
            s += *p;
        }
    }
    if (letterale || !parla_numero(s, a)) atom_setsym(a, gensym(s.c_str()));
    return true;
}
void fm_leggi_atomi(const char *testo, long *ac, t_atom **av) {
    std::vector<t_atom> v; t_atom a;
    const char *p = testo ? testo : "", *fine = p + strlen(p);
    while (prossimo(p, fine, &a)) v.push_back(a);
    *ac = v.size();
    *av = (t_atom *)sysmem_newptrclear((v.size() + 1) * sizeof(t_atom));
    if (v.size()) memcpy(*av, v.data(), v.size() * sizeof(t_atom));
}
t_max_err atom_setparse(long *ac, t_atom **av, C74_CONST char *parsestr) {
    long n; t_atom *v; fm_leggi_atomi(parsestr, &n, &v);
    if (*ac && *av) {   // memoria di chi chiama
        if (n > *ac) n = *ac;
        memcpy(*av, v, n * sizeof(t_atom)); *ac = n; sysmem_freeptr(v);
    } else { *ac = n; *av = v; }
    return 0;
}
short readatom(char *outstr, char **text, long *n, long e, t_atom *ap) {
    const char *p = *text + *n, *q = p;
    if (!prossimo(p, *text + e, ap)) return 0;
    if (outstr) { size_t l = std::min<size_t>(p - q, 255); memcpy(outstr, q, l); outstr[l] = 0; }
    *n = p - *text;
    return ap->a_type;
}

// ---- Atomi -> testo

std::string fm_atomo_testo(const t_atom *a, long flags) {
    char b[512];
    switch (a->a_type) {
        case A_LONG: snprintf(b, sizeof b, "%lld", (long long)a->a_w.w_long); return b;
        case A_FLOAT: {
            double f = a->a_w.w_float;
            if (!isfinite(f)) return f != f ? "nan" : f > 0 ? "inf" : "-inf";
            snprintf(b, sizeof b, "%.*f", flags & OBEX_UTIL_ATOM_GETTEXT_NUM_HI_RES ? 15 : flags & OBEX_UTIL_ATOM_GETTEXT_NUM_LO_RES ? 4 : 6, f);
            std::string s = b;
            if (!(flags & OBEX_UTIL_ATOM_GETTEXT_FORCE_ZEROS))
                while (s.size() > 1 && s.back() == '0') s.pop_back();
            return s;
        }
        case A_SYM: {
            const char *t = atom_getsym(a)->s_name;
            bool virgolette = flags & OBEX_UTIL_ATOM_GETTEXT_SYM_FORCE_QUOTE;
            if (!(flags & OBEX_UTIL_ATOM_GETTEXT_SYM_NO_QUOTE) && (!*t || strpbrk(t, " \t\n\r"))) virgolette = true;
            std::string s = virgolette ? "\"" : "";
            for (; *t; t++) {
                if (!(flags & OBEX_UTIL_ATOM_GETTEXT_NOESCAPE) && strchr(virgolette ? "\"\\" : ",;\"\\", *t)) s += '\\';
                s += *t;
            }
            return virgolette ? s + "\"" : s;
        }
        case A_COMMA: return ",";
        case A_SEMI: return ";";
        case A_OBJ: snprintf(b, sizeof b, "<%s>", a->a_w.w_obj ? object_classname(a->a_w.w_obj)->s_name : "null"); return b;
    }
    return "";
}
t_max_err atom_gettext(long ac, t_atom *av, long *textsize, char **text, long flags) {
    std::string s;
    for (long i = 0; i < ac; i++) {
        if (i) s += flags & OBEX_UTIL_ATOM_GETTEXT_COMMA_DELIM ? ", " : " ";
        s += fm_atomo_testo(av + i, flags);
    }
    if (*textsize && *text) strncpy_zero(*text, s.c_str(), *textsize);
    else { *text = strdup(s.c_str()); *textsize = s.size() + 1; }
    return 0;
}
void postatom(t_atom *ap) { post("%s", fm_atomo_testo(ap, 0).c_str()); }

// ---- t_atomarray

static void atomarray_libera(t_atomarray *x) { sysmem_freeptr(x->av); }
static t_class *classe_atomarray() {
    static t_class *c;
    if (!c) { c = class_new("atomarray", (method)atomarray_new, (method)atomarray_libera, sizeof(t_atomarray), 0, A_CANT, 0); class_register(CLASS_NOBOX, c); }
    return c;
}
t_atomarray *atomarray_new(long ac, t_atom *av) {
    t_atomarray *x = (t_atomarray *)object_alloc(classe_atomarray());
    atomarray_setatoms(x, ac, av);
    return x;
}
t_max_err atomarray_setatoms(t_atomarray *x, long ac, t_atom *av) {
    t_atom *v = (t_atom *)sysmem_newptrclear(ac * sizeof(t_atom));
    if (ac) memcpy(v, av, ac * sizeof(t_atom));
    sysmem_freeptr(x->av); x->av = v; x->ac = ac;
    return 0;
}
t_max_err atomarray_getatoms(t_atomarray *x, long *ac, t_atom **av) { *ac = x->ac; *av = x->av; return 0; }
void atomarray_appendatom(t_atomarray *x, t_atom *a) {
    x->av = (t_atom *)sysmem_resizeptr(x->av, (x->ac + 1) * sizeof(t_atom));
    x->av[x->ac++] = *a;
}
