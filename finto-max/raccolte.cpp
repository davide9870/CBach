// raccolte.cpp — t_hashtab e t_dictionary.
#include "interno.h"
#include <string.h>
#include <list>

// ---- Hashtab. Le chiavi sono confrontate per indirizzo (bach ci mette anche
// puntatori che non sono simboli) e si scorrono in ordine di inserimento.

struct TabDati { std::list<t_hashtab_entry *> ordine; std::unordered_map<t_symbol *, std::list<t_hashtab_entry *>::iterator> per_chiave; };
#define TD(x) ((TabDati *)(x)->reserved)

static void libera_valore(t_hashtab *x, t_hashtab_entry *e) {
    long f = x->flags | e->flags;
    if (!e->value || f & (OBJ_FLAG_REF | OBJ_FLAG_DATA)) return;
    if (f & OBJ_FLAG_MEMORY) sysmem_freeptr(e->value);
    else object_free(e->value);
}
static t_class *classe_voce() {
    static t_class *c;
    if (!c) c = class_new("hashtab_entry", 0, 0, sizeof(t_hashtab_entry), 0, A_CANT, 0);
    return c;
}
static void butta(t_hashtab_entry *e) { object_free(e); }
static void tab_libera(t_hashtab *x) { hashtab_clear(x); delete TD(x); }
static t_class *classe_tab() {
    static t_class *c;
    if (!c) {
        c = class_new("hashtab", (method)hashtab_new, (method)tab_libera, sizeof(t_hashtab), 0, A_CANT, 0);
        class_addmethod(c, (method)hashtab_readonly, "readonly", A_CANT, 0);
        class_addmethod(c, (method)hashtab_flags, "flags", A_CANT, 0);
        class_register(CLASS_NOBOX, c);
    }
    return c;
}
t_hashtab *hashtab_new(long slotcount) {
    t_hashtab *x = (t_hashtab *)object_alloc(classe_tab());
    x->slotcount = slotcount ? slotcount : HASH_DEFSLOTS;
    x->reserved = new TabDati;
    return x;
}
void hashtab_readonly(t_hashtab *x, long r) { x->readonly = r; }
void hashtab_flags(t_hashtab *x, long flags) { x->flags = flags; }
t_atom_long hashtab_getsize(t_hashtab *x) { return x ? TD(x)->ordine.size() : 0; }
t_max_err hashtab_store(t_hashtab *x, t_symbol *key, t_object *val) {
    if (!x) return MAX_ERR_INVALID_PTR;
    auto i = TD(x)->per_chiave.find(key);
    if (i != TD(x)->per_chiave.end()) {
        t_hashtab_entry *e = *i->second;
        if (e->value != val) { libera_valore(x, e); e->value = val; }
        return 0;
    }
    t_hashtab_entry *e = (t_hashtab_entry *)object_alloc(classe_voce());
    e->key = key; e->value = val; e->parent = x;
    TD(x)->per_chiave[key] = TD(x)->ordine.insert(TD(x)->ordine.end(), e);
    return 0;
}
t_max_err hashtab_lookup(t_hashtab *x, t_symbol *key, t_object **val) {
    *val = nullptr;
    if (!x) return MAX_ERR_INVALID_PTR;
    auto i = TD(x)->per_chiave.find(key);
    if (i == TD(x)->per_chiave.end()) return MAX_ERR_GENERIC;
    *val = (*i->second)->value;
    return 0;
}
t_max_err hashtab_delete(t_hashtab *x, t_symbol *key) {
    if (!x) return MAX_ERR_INVALID_PTR;
    auto i = TD(x)->per_chiave.find(key);
    if (i == TD(x)->per_chiave.end()) return MAX_ERR_GENERIC;
    t_hashtab_entry *e = *i->second;
    TD(x)->ordine.erase(i->second); TD(x)->per_chiave.erase(i);
    libera_valore(x, e); butta(e);
    return 0;
}
t_max_err hashtab_clear(t_hashtab *x) {
    if (!x) return MAX_ERR_INVALID_PTR;
    std::list<t_hashtab_entry *> via; via.swap(TD(x)->ordine); TD(x)->per_chiave.clear();
    for (auto *e : via) { libera_valore(x, e); butta(e); }
    return 0;
}
t_max_err hashtab_funall(t_hashtab *x, method fun, void *arg) {
    if (!x) return MAX_ERR_INVALID_PTR;
    // La funzione può cancellare la voce che riceve: si va avanti prima di chiamarla.
    for (auto i = TD(x)->ordine.begin(); i != TD(x)->ordine.end();) {
        t_hashtab_entry *e = *i++;
        ((void *(*)(t_hashtab_entry *, void *))fun)(e, arg);
    }
    return 0;
}

t_max_err hashtab_methodall_imp(void *x, void *s, void *p1, void *p2, void *p3, void *p4, void *p5, void *p6, void *p7, void *p8) {
    if (!x) return MAX_ERR_INVALID_PTR;
    for (auto *e : std::vector<t_hashtab_entry *>(TD((t_hashtab *)x)->ordine.begin(), TD((t_hashtab *)x)->ordine.end()))
        object_method_imp(e->value, s, p1, p2, p3, p4, p5, p6, p7, p8);
    return 0;
}

// ---- Dizionari

// "lista": Max scrive fra parentesi quadre anche un solo valore, se è entrato con dictionary_appendatoms.
struct Voce { t_symbol *chiave; std::vector<t_atom> atomi; bool stringa = false, lista = false; std::string testo; };
struct FmDiz { t_dictionary d; std::vector<Voce *> *voci; };
#define VV(x) (*((FmDiz *)(x))->voci)

static void voce_svuota(Voce *v) {
    for (auto &a : v->atomi) if (a.a_type == A_OBJ && a.a_w.w_obj) object_free(a.a_w.w_obj);
    v->atomi.clear();
}
static void diz_libera(FmDiz *x) { for (auto *v : *x->voci) { voce_svuota(v); delete v; } delete x->voci; }
static t_class *classe_diz() {
    static t_class *c;
    if (!c) { c = class_new("dictionary", (method)dictionary_new, (method)diz_libera, sizeof(FmDiz), 0, A_CANT, 0); class_register(CLASS_NOBOX, c); }
    return c;
}
bool fm_e_dizionario(void *x) { return x && object_class(x) == classe_diz(); }
t_dictionary *dictionary_new() { FmDiz *x = (FmDiz *)object_alloc(classe_diz()); x->voci = new std::vector<Voce *>; return &x->d; }
static Voce *trova(const t_dictionary *d, t_symbol *k) { if (d) for (auto *v : VV(d)) if (v->chiave == k) return v; return nullptr; }
static Voce *pronta(t_dictionary *d, t_symbol *k) {
    Voce *v = trova(d, k);
    if (v) { voce_svuota(v); v->stringa = v->lista = false; } else { v = new Voce; v->chiave = k; VV(d).push_back(v); }
    return v;
}
t_max_err dictionary_appendatoms(t_dictionary *d, t_symbol *key, long argc, t_atom *argv) {
    if (!d) return MAX_ERR_INVALID_PTR;
    std::vector<t_atom> nuovi(argv, argv + argc);   // argv può venire dalla voce stessa
    Voce *v = pronta(d, key); v->atomi = nuovi; v->lista = true; return 0;
}
static t_max_err aggiungi_uno(t_dictionary *d, t_symbol *key, t_atom a) {
    if (!d) return MAX_ERR_INVALID_PTR;
    pronta(d, key)->atomi.assign(1, a); return 0;
}
t_max_err dictionary_appendlong(t_dictionary *d, t_symbol *key, t_atom_long v) { t_atom a; atom_setlong(&a, v); return aggiungi_uno(d, key, a); }
t_max_err dictionary_appendsym(t_dictionary *d, t_symbol *key, t_symbol *v) { t_atom a; atom_setsym(&a, v); return aggiungi_uno(d, key, a); }
t_max_err dictionary_appenddictionary(t_dictionary *d, t_symbol *key, t_object *v) { t_atom a; atom_setobj(&a, v); return aggiungi_uno(d, key, a); }
t_max_err dictionary_appendstring(t_dictionary *d, t_symbol *key, const char *s) {
    if (!d) return MAX_ERR_INVALID_PTR;
    Voce *v = pronta(d, key); v->stringa = true; v->testo = s;
    t_atom a; atom_setsym(&a, gensym(s)); v->atomi.push_back(a); return 0;
}
long dictionary_hasentry(const t_dictionary *d, t_symbol *key) { return trova(d, key) != nullptr; }
// Gli atomi restano del dizionario: chi li riceve non li libera.
t_max_err dictionary_getatoms(const t_dictionary *d, t_symbol *key, long *argc, t_atom **argv) {
    Voce *v = trova(d, key);
    *argc = v ? v->atomi.size() : 0; *argv = v ? v->atomi.data() : nullptr;
    return v ? 0 : MAX_ERR_GENERIC;
}
t_max_err dictionary_getlong(const t_dictionary *d, t_symbol *key, t_atom_long *val) {
    Voce *v = trova(d, key); if (!v || v->atomi.empty()) return MAX_ERR_GENERIC;
    *val = atom_getlong(&v->atomi[0]); return 0;
}
t_max_err dictionary_getfloat(const t_dictionary *d, t_symbol *key, double *val) {
    Voce *v = trova(d, key); if (!v || v->atomi.empty()) return MAX_ERR_GENERIC;
    *val = atom_getfloat(&v->atomi[0]); return 0;
}
t_max_err dictionary_getsym(const t_dictionary *d, t_symbol *key, t_symbol **val) {
    Voce *v = trova(d, key); if (!v || v->atomi.empty() || v->atomi[0].a_type != A_SYM) return MAX_ERR_GENERIC;
    *val = v->atomi[0].a_w.w_sym; return 0;
}
t_max_err dictionary_getstring(const t_dictionary *d, t_symbol *key, const char **val) {
    Voce *v = trova(d, key); if (!v || !v->stringa) return MAX_ERR_GENERIC;
    *val = v->testo.c_str(); return 0;
}
t_max_err dictionary_getdictionary(const t_dictionary *d, t_symbol *key, t_object **val) {
    Voce *v = trova(d, key); if (!v || v->atomi.empty() || !fm_e_dizionario(atom_getobj(&v->atomi[0]))) return MAX_ERR_GENERIC;
    *val = v->atomi[0].a_w.w_obj; return 0;
}

// ---- JSON, il formato dei file di Max

struct Json {
    const char *p; bool ok = true;
    void spazi() { while (*p && strchr(" \t\r\n", *p)) p++; }
    bool c(char x) { spazi(); if (*p != x) return false; p++; return true; }
    std::string stringa() {
        std::string s;
        if (!c('"')) { ok = false; return s; }
        for (; *p && *p != '"'; p++) {
            if (*p != '\\') { s += *p; continue; }
            switch (*++p) {
                case 'n': s += '\n'; break; case 't': s += '\t'; break; case 'r': s += '\r'; break;
                case 'b': s += '\b'; break; case 'f': s += '\f'; break;
                case 'u': {
                    unsigned short u[2]; long n = 1; char h[5] = {0};
                    strncpy(h, p + 1, 4); if (strlen(h) < 4) { ok = false; return s; }
                    u[0] = strtoul(h, 0, 16); p += 4;
                    if (u[0] >= 0xD800 && u[0] < 0xDC00 && p[1] == '\\' && p[2] == 'u' && strnlen(p + 3, 4) == 4) { strncpy(h, p + 3, 4); u[1] = strtoul(h, 0, 16); n = 2; p += 6; }
                    char *t = charset_unicodetoutf8(u, n, nullptr); s += t; sysmem_freeptr(t); break;
                }
                case 0: ok = false; return s;
                default: s += *p;
            }
        }
        if (*p == '"') p++; else ok = false;
        return s;
    }
    t_dictionary *oggetto() {
        t_dictionary *d = dictionary_new();
        if (!c('{')) { ok = false; return d; }
        if (c('}')) return d;
        do {
            t_symbol *k = gensym(stringa().c_str());
            if (!c(':')) ok = false;
            if (!ok) return d;
            spazi();
            if (*p == '"') { std::string s = stringa(); dictionary_appendstring(d, k, s.c_str()); }
            else if (*p == '[') { std::vector<t_atom> v; lista(v); dictionary_appendatoms(d, k, v.size(), v.data()); }
            else { t_atom a; valore(&a); aggiungi_uno(d, k, a); }
        } while (ok && c(','));
        if (!c('}')) ok = false;
        return d;
    }
    void lista(std::vector<t_atom> &v) {
        c('['); if (c(']')) return;
        do {
            spazi(); t_atom a;
            if (*p == '[') { ok = false; return; }   // una lista dentro una lista non è un valore di Max
            valore(&a); v.push_back(a);
        } while (ok && c(','));
        if (!c(']')) ok = false;
    }
    void valore(t_atom *a) {
        spazi();
        if (*p == '"') { atom_setsym(a, gensym(stringa().c_str())); return; }
        if (*p == '{') { atom_setobj(a, oggetto()); return; }
        if (!strncmp(p, "true", 4)) { atom_setlong(a, 1); p += 4; return; }
        if (!strncmp(p, "false", 5)) { atom_setlong(a, 0); p += 5; return; }
        if (!strncmp(p, "null", 4)) { atom_setlong(a, 0); p += 4; return; }
        char *f; double x = strtod(p, &f);
        if (f == p) { atom_setlong(a, 0); ok = false; return; }
        bool reale = false; for (const char *q = p; q < f; q++) if (strchr(".eE", *q)) reale = true;
        if (reale) atom_setfloat(a, x); else atom_setlong(a, strtoll(p, nullptr, 10));
        p = f;
    }
};
t_max_err dictionary_read(const char *filename, short path, t_dictionary **d) {
    *d = nullptr;
    t_filehandle f; if (path_opensysfile(filename, path, &f, READ_PERM)) return MAX_ERR_GENERIC;
    t_handle h = sysmem_newhandle(0); sysfile_readtextfile(f, h, 0, TEXT_NULL_TERMINATE); sysfile_close(f);
    Json j{*h}; t_dictionary *r = j.oggetto(); sysmem_freehandle(h);
    if (!j.ok) { object_free(r); return MAX_ERR_GENERIC; }
    *d = r; return 0;
}
static std::string js(const char *s) {
    std::string o = "\"";
    for (; *s; s++) switch (*s) {
        case '"': o += "\\\""; break; case '\\': o += "\\\\"; break;
        case '\n': o += "\\n"; break; case '\t': o += "\\t"; break; case '\r': o += "\\r"; break;
        default: if ((unsigned char)*s < 32) { char b[8]; snprintf(b, 8, "\\u%04x", *s); o += b; } else o += *s;
    }
    return o + "\"";
}
static std::string diz_testo(t_dictionary *d, std::string rientro);
static std::string atomo_json(t_atom *a, std::string r) {
    if (fm_e_dizionario(atom_getobj(a))) return diz_testo((t_dictionary *)atom_getobj(a), r);
    if (a->a_type == A_SYM) return js(a->a_w.w_sym->s_name);
    if (a->a_type == A_FLOAT) {
        char b[64]; snprintf(b, sizeof b, "%.17g", a->a_w.w_float);
        if (!strpbrk(b, ".e")) strcat(b, ".0");
        return b;
    }
    return fm_atomo_testo(a, 0);
}
static std::string diz_testo(t_dictionary *d, std::string r) {
    std::string s = "{\n", r2 = r + "\t"; bool primo = true;
    for (auto *v : VV(d)) {
        s += (primo ? "" : ",\n") + r2 + js(v->chiave->s_name) + " : "; primo = false;
        if (v->atomi.size() == 1 && !v->lista) s += atomo_json(&v->atomi[0], r2);
        else { s += "[ "; for (size_t i = 0; i < v->atomi.size(); i++) s += (i ? ", " : "") + atomo_json(&v->atomi[i], r2); s += " ]"; }
    }
    return s + "\n" + r + "}";
}
t_max_err dictionary_write(t_dictionary *d, const char *filename, short path) {
    t_filehandle f; if (path_createsysfile(filename, path, 'JSON', &f)) return MAX_ERR_GENERIC;
    std::string s = diz_testo(d, "") + "\n"; t_ptr_size n = s.size();
    t_max_err e = sysfile_write(f, &n, s.data()); sysfile_close(f); return e;
}
