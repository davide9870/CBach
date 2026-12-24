// disegno.cpp — jgraphics, livelli, superfici, testo.
//
// Qui bach disegna su superfici astratte: percorsi, testo e copie passano
// all'adattatore grafico (ponte.h, "Schermo"), che li traduce per il browser o
// per il nativo. Senza adattatore, o senza superficie, i segni si scartano, ma
// il giro del disegno resta intero: bach vi calcola le posizioni che usa il mouse.
#include "interno.h"
#include "disegno.h"
#include "jit.common.h"
#include <algorithm>
#include <map>
#include <math.h>
#include <string.h>

const ponte_adattatore *fm_adattatore; void *fm_adattatore_dati;
#define A fm_adattatore
#define AD_ fm_adattatore_dati

// ---- Superfici

struct t_jsurface {
    int w, h;
    double densita;
    void *s = nullptr;                    // superficie dell'adattatore, creata quando serve
    std::vector<unsigned char> pixel;     // RGBA; vuoto se bach non scrive i singoli pixel
    bool da_caricare = false;
    std::string risorsa;
};
static double densita_ora = 1;            // della vista che si sta disegnando
static void *superficie_di(t_jsurface *s) {
    if (!s || !A) return nullptr;
    if (!s->s) s->s = s->risorsa.empty() ? A->crea(AD_, s->w, s->h, s->densita) : A->risorsa(AD_, s->risorsa.c_str(), &s->w, &s->h);
    if (s->s && s->da_caricare) { A->pixel(AD_, s->s, s->pixel.data(), s->w, s->h); s->da_caricare = false; }
    return s->s;
}
t_jsurface *jgraphics_image_surface_create(t_jgraphics_format, int w, int h) { return new t_jsurface{std::max(w, 0), std::max(h, 0), densita_ora}; }
t_jsurface *jgraphics_image_surface_create_for_data(unsigned char *d, t_jgraphics_format f, int w, int h, int passo, method libera, void *arg) {
    t_jsurface *s = new t_jsurface{w, h, 1}; s->pixel.resize(4L * w * h); s->da_caricare = true;
    int n = f == JGRAPHICS_FORMAT_A8 ? 1 : f == JGRAPHICS_FORMAT_ARGB32 || passo >= 4 * w ? 4 : 3;
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
        const unsigned char *q = d + (long)y * passo + x * n; unsigned char *r = &s->pixel[4L * (y * w + x)];
        if (n == 1) r[0] = r[1] = r[2] = 0, r[3] = q[0];
        else r[0] = q[2], r[1] = q[1], r[2] = q[0], r[3] = f == JGRAPHICS_FORMAT_ARGB32 ? q[3] : 255;   // in memoria B, G, R, A
    }
    if (libera) ((void (*)(void *))libera)(arg);
    return s;
}
t_jsurface *jgraphics_image_surface_create_from_resource(const void *, const char *nome) { t_jsurface *s = new t_jsurface{0, 0, 1}; s->risorsa = nome; return s; }
const char *fm_superficie_risorsa(t_jsurface *s) { return s ? s->risorsa.c_str() : ""; }
void jgraphics_surface_destroy(t_jsurface *s) {
    if (!s) return;
    if (s->s && A && s->risorsa.empty()) A->distruggi(AD_, s->s);
    delete s;
}
int jgraphics_image_surface_get_width(t_jsurface *s) { superficie_di(s); return s ? s->w : 0; }
int jgraphics_image_surface_get_height(t_jsurface *s) { superficie_di(s); return s ? s->h : 0; }
static bool dentro(t_jsurface *s, int x, int y) { return s && x >= 0 && y >= 0 && x < s->w && y < s->h; }
void jgraphics_image_surface_set_pixel(t_jsurface *s, int x, int y, t_jrgba c) {
    if (!dentro(s, x, y)) return;
    if (s->pixel.empty()) { s->pixel.assign(4L * s->w * s->h, 0); s->densita = 1; }
    double v[4] = {c.red, c.green, c.blue, c.alpha};
    for (int i = 0; i < 4; i++) s->pixel[4L * (y * s->w + x) + i] = lround(std::clamp(v[i], 0., 1.) * 255);
    s->da_caricare = true;
}
void jgraphics_image_surface_get_pixel(t_jsurface *s, int x, int y, t_jrgba *c) {
    *c = {0, 0, 0, 0}; if (!dentro(s, x, y)) return;
    if (s->pixel.empty()) { fm_manca_disegno("jgraphics_image_surface_get_pixel (di una superficie disegnata)"); return; }
    unsigned char *p = &s->pixel[4L * (y * s->w + x)]; *c = {p[0] / 255., p[1] / 255., p[2] / 255., p[3] / 255.};
}
static t_max_err scrivi_immagine(t_jsurface *s, const char *nome, short cartella, const char *formato, long dpi) {
    void *q = superficie_di(s); const unsigned char *d = nullptr; long n = 0;
    if (!q || !A->immagine || !A->immagine(AD_, q, formato, dpi, &d, &n)) { fm_manca("esportazione di un'immagine", "(serve un adattatore grafico)"); return MAX_ERR_GENERIC; }
    t_filehandle f; if (path_createsysfile(nome, cartella, 0, &f)) return MAX_ERR_GENERIC;
    t_ptr_size k = n; t_max_err e = sysfile_write(f, &k, d); sysfile_seteof(f, k); sysfile_close(f);
    return e;
}
t_max_err jgraphics_image_surface_writepng(t_jsurface *s, const char *nome, short cartella, long dpi) { return scrivi_immagine(s, nome, cartella, "png", dpi); }
t_max_err jgraphics_image_surface_writejpeg(t_jsurface *s, const char *nome, short cartella) { return scrivi_immagine(s, nome, cartella, "jpeg", 72); }

// ---- Pennello

typedef std::vector<double> Percorso;
struct t_jpath { Percorso p; };
struct t_jgraphics {
    void *s;                              // NULL: i segni si scartano
    double densita = 1;                       // della superficie
    double c[4] = {0, 0, 0, 1};
    double spessore = 1;
    Percorso p;
    bool aperto = false;                  // c'è un punto da cui continuare
};
static void metti(t_jgraphics *g, std::initializer_list<double> v) { g->p.insert(g->p.end(), v); }
static void riempi(t_jgraphics *g, const Percorso &p) { if (g->s && !p.empty()) A->riempi(AD_, g->s, p.data(), p.size(), g->c); }
static void traccia(t_jgraphics *g, const Percorso &p, double w) { if (g->s && !p.empty() && w > 0) A->traccia(AD_, g->s, p.data(), p.size(), w, g->c); }

t_jgraphics *jgraphics_create(t_jsurface *s) { return new t_jgraphics{superficie_di(s), s->densita}; }
void jgraphics_destroy(t_jgraphics *g) { delete g; }
void jgraphics_set_source_rgba(t_jgraphics *g, double r, double v, double b, double a) {
    if (!g) return;
    double c[4] = {r, v, b, a}; for (int i = 0; i < 4; i++) g->c[i] = std::clamp(c[i], 0., 1.);
}
void jgraphics_set_source_jrgba(t_jgraphics *g, t_jrgba *c) { jgraphics_set_source_rgba(g, c->red, c->green, c->blue, c->alpha); }
void jgraphics_set_line_width(t_jgraphics *g, double w) { if (g) g->spessore = w; }
void jgraphics_new_path(t_jgraphics *g) { if (g) { g->p.clear(); g->aperto = false; } }
void jgraphics_move_to(t_jgraphics *g, double x, double y) { if (g) { metti(g, {0, x, y}); g->aperto = true; } }
void jgraphics_line_to(t_jgraphics *g, double x, double y) { if (g) { metti(g, {g->aperto ? 1. : 0., x, y}); g->aperto = true; } }
void jgraphics_curve_to(t_jgraphics *g, double a, double b, double c, double d, double x, double y) {
    if (!g) return;
    if (!g->aperto) jgraphics_move_to(g, a, b);
    metti(g, {2, a, b, c, d, x, y});
}
void jgraphics_close_path(t_jgraphics *g) { if (g && g->aperto) { metti(g, {3}); g->aperto = false; } }
void jgraphics_ovalarc(t_jgraphics *g, double xc, double yc, double rx, double ry, double da, double a) {
    if (!g) return;
    // Archi di Bézier di un ottavo di giro al massimo: l'errore è sotto il milionesimo del raggio.
    int n = std::max(1, (int)ceil(fabs(a - da) / (JGRAPHICS_PI / 4))); double q = (a - da) / n, k = 4. / 3 * tan(q / 4);
    jgraphics_line_to(g, xc + rx * cos(da), yc + ry * sin(da));
    for (int i = 0; i < n; i++) {
        double t = da + i * q, u = t + q;
        jgraphics_curve_to(g, xc + rx * (cos(t) - k * sin(t)), yc + ry * (sin(t) + k * cos(t)),
                           xc + rx * (cos(u) + k * sin(u)), yc + ry * (sin(u) - k * cos(u)), xc + rx * cos(u), yc + ry * sin(u));
    }
}
void jgraphics_arc(t_jgraphics *g, double x, double y, double r, double da, double a) { jgraphics_ovalarc(g, x, y, r, r, da, a); }
static Percorso rettangolo(double x, double y, double w, double h) { return {0, x, y, 1, x + w, y, 1, x + w, y + h, 1, x, y + h, 3}; }
void jgraphics_rectangle(t_jgraphics *g, double x, double y, double w, double h) {
    if (!g) return;
    Percorso r = rettangolo(x, y, w, h); g->p.insert(g->p.end(), r.begin(), r.end()); g->aperto = false;
}
void jgraphics_rectangle_rounded(t_jgraphics *g, double x, double y, double w, double h, double ow, double oh) {
    if (!g) return;
    double rx = std::min(ow, w) / 2, ry = std::min(oh, h) / 2;
    if (rx <= 0 || ry <= 0) return jgraphics_rectangle(g, x, y, w, h);
    double k = 0.5522847498, a = rx * (1 - k), b = ry * (1 - k), X = x + w, Y = y + h;
    metti(g, {0, x + rx, y, 1, X - rx, y, 2, X - a, y, X, y + b, X, y + ry, 1, X, Y - ry, 2, X, Y - b, X - a, Y, X - rx, Y,
              1, x + rx, Y, 2, x + a, Y, x, Y - b, x, Y - ry, 1, x, y + ry, 2, x, y + b, x + a, y, x + rx, y, 3});
    g->aperto = false;
}
void jgraphics_fill_preserve(t_jgraphics *g) { if (g) riempi(g, g->p); }
void jgraphics_fill(t_jgraphics *g) { if (g) { riempi(g, g->p); jgraphics_new_path(g); } }
void jgraphics_stroke_preserve(t_jgraphics *g) { if (g) traccia(g, g->p, g->spessore); }
void jgraphics_stroke(t_jgraphics *g) { if (g) { traccia(g, g->p, g->spessore); jgraphics_new_path(g); } }
void jgraphics_line_draw_fast(t_jgraphics *g, double x1, double y1, double x2, double y2, double w) { if (g) traccia(g, {0, x1, y1, 1, x2, y2}, w); }
void jgraphics_rectangle_fill_fast(t_jgraphics *g, double x, double y, double w, double h) { if (g) riempi(g, rettangolo(x, y, w, h)); }
void jgraphics_rectangle_draw_fast(t_jgraphics *g, double x, double y, double w, double h, double b) {
    // In JUCE questo bordo sta tutto dentro il rettangolo.
    if (g) traccia(g, rettangolo(x + b / 2, y + b / 2, w - b, h - b), b);
}
t_jpath *jgraphics_copy_path(t_jgraphics *g) { return g ? new t_jpath{g->p} : nullptr; }
void jgraphics_path_destroy(t_jpath *p) { delete p; }
void jgraphics_append_path(t_jgraphics *g, t_jpath *p) { if (g && p) { g->p.insert(g->p.end(), p->p.begin(), p->p.end()); g->aperto = !p->p.empty(); } }
static void copia(t_jgraphics *g, void *s, t_rect da, t_rect a) {
    double d[4] = {da.x, da.y, da.width, da.height}, e[4] = {a.x, a.y, a.width, a.height};
    if (g->s && s && da.width > 0 && da.height > 0) A->copia(AD_, g->s, s, d, e, g->c[3]);
}
void jgraphics_image_surface_draw(t_jgraphics *g, t_jsurface *s, t_rect da, t_rect a) { if (g && s) copia(g, superficie_di(s), da, a); }

// ---- Livelli: superfici che bach conserva fra un disegno e l'altro

struct Livello { t_jsurface *s; t_jgraphics *g; bool valido; };
static std::map<std::pair<t_object *, t_symbol *>, Livello> livelli;
static t_jgraphics *pennello_ora;         // quello della vista che si sta disegnando
static void libera(Livello &l) { delete l.g; jgraphics_surface_destroy(l.s); }
t_jgraphics *jbox_start_layer(t_object *b, t_object *, t_symbol *nome, double w, double h) {
    Livello &l = livelli[{b, nome}]; int W = ceil(w), H = ceil(h);
    bool scarta = !pennello_ora || !pennello_ora->s;     // giro senza superficie
    if (l.valido && l.s->w == W && l.s->h == H && l.s->densita == densita_ora && !scarta) return nullptr;
    libera(l);
    l = {new t_jsurface{W, H, densita_ora}, nullptr, false};
    return l.g = new t_jgraphics{scarta ? nullptr : superficie_di(l.s), densita_ora};
}
t_max_err jbox_end_layer(t_object *b, t_object *, t_symbol *nome) {
    auto i = livelli.find({b, nome}); if (i == livelli.end() || !i->second.g) return MAX_ERR_GENERIC;
    // Un livello scartato non vale per il prossimo disegno vero.
    i->second.valido = i->second.g->s != nullptr;
    delete i->second.g; i->second.g = nullptr; return 0;
}
t_max_err jbox_invalidate_layer(t_object *b, t_object *, t_symbol *nome) {
    for (auto &l : livelli) if (l.first.first == b && (!nome || l.first.second == nome)) l.second.valido = false;
    return 0;
}
t_max_err jbox_paint_layer(t_object *b, t_object *, t_symbol *nome, double x, double y) {
    auto i = livelli.find({b, nome}); if (i == livelli.end() || !pennello_ora) return MAX_ERR_GENERIC;
    t_jsurface *s = i->second.s; if (!s->s) return 0;
    copia(pennello_ora, s->s, {0, 0, (double)s->w, (double)s->h}, {x, y, (double)s->w, (double)s->h});
    return 0;
}
void fm_livelli_togli(t_object *b) {
    for (auto i = livelli.begin(); i != livelli.end();) if (i->first.first == b) { libera(i->second); i = livelli.erase(i); } else ++i;
}
void fm_disegno_azzera() {
    for (auto &l : livelli) libera(l.second);
    livelli.clear();
}
t_object *patcherview_get_jgraphics(t_object *) { return (t_object *)pennello_ora; }
bool fm_disegna(t_object *x, void *superficie, double densita) {
    FmMetodo *m = fm_metodo(x, gensym("paint")); if (!m) return false;
    t_jgraphics *g0 = pennello_ora; double d0 = densita_ora;
    t_jgraphics g{A ? superficie : nullptr, densita};
    pennello_ora = &g; densita_ora = densita; FmDisegna di(x);
    ((void (*)(t_object *, t_object *))m->m.messlist_entry.m_fun)(x, jpatcher_get_firstview(jbox_get_patcher(x)));
    pennello_ora = g0; densita_ora = d0;
    return true;
}

// ---- Font e misure

static const char SCRITTO_BRAVURA[] = "NovemberForBach";
static bool dinamiche_bravura = false;    // nell'oggetto che si sta disegnando
// bravura: ogni segno si disegna con Bravura; dinamiche: solo le dinamiche.
struct t_jfont { std::string famiglia; bool corsivo, grassetto; double corpo; bool bravura, dinamiche; };
t_jfont *jfont_create(const char *f, t_jgraphics_font_slant c, t_jgraphics_font_weight g, double corpo) {
    bool b = f && !strcmp(f, SCRITTO_BRAVURA);
    return new t_jfont{b ? "November for bach" : f && *f ? f : "Arial", c == JGRAPHICS_FONT_SLANT_ITALIC, g == JGRAPHICS_FONT_WEIGHT_BOLD, corpo,
                       b, dinamiche_bravura && f && !strcmp(f, "November for bach")};
}
void jfont_destroy(t_jfont *f) { delete f; }
static ponte_font per_fuori(const t_jfont *f) { return {f->famiglia.c_str(), f->corsivo, f->grassetto, f->corpo}; }

struct Metrica { const char *famiglia; int stile; double sopra, sotto; const int *codici; const short *larghezze; int quanti; };
#include "metriche.inc"
static const Metrica *metrica(const t_jfont *f) {
    int stile = f->corsivo * 2 + f->grassetto; const Metrica *simile = nullptr;
    for (const Metrica &m : METRICHE) if (!strcasecmp(m.famiglia, f->famiglia.c_str())) { if (m.stile == stile) return &m; if (!simile) simile = &m; }
    return simile;
}
static int utf8(const char *&s) {
    unsigned char c = *s++; if (c < 0x80) return c;
    int n = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : 1, v = c & (0x3F >> n);
    while (n-- && (*s & 0xC0) == 0x80) v = v << 6 | (*s++ & 0x3F);
    return v;
}
// Le larghezze dei font di bach stanno in una tabella: così la disposizione è la
// stessa in nativo, in Node e in ogni browser. Per gli altri si chiede all'adattatore.
// Il risultato è in precisione semplice, come in JUCE: nello score decide, all'ultima
// cifra, se una travatura è inclinata o piatta.
static float larga(const t_jfont *f, const std::string &s, double *sopra, double *sotto) {
    const Metrica *m = metrica(f); double w = 0; bool tutto = m != nullptr;
    if (m) {
        *sopra = m->sopra * f->corpo; *sotto = m->sotto * f->corpo;
        for (const char *p = s.c_str(); *p;) {
            int c = utf8(p); const int *i = std::lower_bound(m->codici, m->codici + m->quanti, c);
            if (i < m->codici + m->quanti && *i == c) w += m->larghezze[i - m->codici]; else tutto = false;
        }
        w *= f->corpo / 1000;
    }
    if (tutto) return w;
    if (A && A->misura) { ponte_font q = per_fuori(f); double a, b; w = A->misura(AD_, s.c_str(), &q, &a, &b); if (!m) *sopra = a, *sotto = b; return w; }
    fm_manca_disegno(("misura del testo in " + f->famiglia + " (stimata)").c_str());
    if (!m) *sopra = .9 * f->corpo, *sotto = .2 * f->corpo;
    return .5 * f->corpo * s.size();
}
static std::vector<std::string> righe(const std::string &t) {
    std::vector<std::string> r(1);
    for (char c : t) if (c == '\n') r.emplace_back(); else if (c != '\r') r.back() += c;
    return r;
}
void jfont_text_measure(t_jfont *f, const char *testo, double *w, double *h) {
    double W = 0, H = 0, a = 0, b = 0;
    if (f) for (auto &r : righe(testo ? testo : "")) { W = std::max<double>(W, larga(f, r, &a, &b)); H += a + b; }
    if (w) *w = W; if (h) *h = H;
}
t_max_err jfont_getfontlist(long *n, t_symbol ***v) {
    std::vector<t_symbol *> l; for (const Metrica &m : METRICHE) { t_symbol *s = gensym(m.famiglia); if (std::find(l.begin(), l.end(), s) == l.end()) l.push_back(s); }
    *n = l.size(); *v = (t_symbol **)sysmem_newptr(l.size() * sizeof(t_symbol *)); std::copy(l.begin(), l.end(), *v); return 0;
}

// ---- Bravura al posto di November
// bach ha misure complete solo per «November for bach»: per Bravura le sue tabelle
// sono segnate "TO DO", e pause, codette e articolazioni cadono fuori posto. Perciò
// a chi sceglie Bravura bach dispone tutto con November, e qui cambia il segno disegnato.
// I due casi si distinguono dal nome che bach conserva: per lui SCRITTO_BRAVURA è
// November (non guarda spazi e maiuscole), per noi vuol dire Bravura.

struct Cambio { int da, a; double destra, su, scala; };
#include "bravura.inc"
const char *const FM_FONT_NOTE[2] = {"Bravura", "November for bach"};
bool fm_font_attributo(t_symbol *n) { return n == gensym("notationfont") || n == gensym("accidentalsfont") || n == gensym("articulationsfont"); }
void fm_font_entra(std::vector<t_atom> &v) {
    if (v.size() != 1 || v[0].a_type != A_SYM) return;
    std::string s = v[0].a_w.w_sym->s_name;
    s.erase(std::remove_if(s.begin(), s.end(), [](char c) { return c == '"' || c == ' '; }), s.end());
    if (!strcasecmp(s.c_str(), "Bravura")) atom_setsym(&v[0], gensym(SCRITTO_BRAVURA));
}
void fm_font_esce(std::vector<t_atom> &v) {
    if (v.size() == 1 && v[0].a_type == A_SYM && v[0].a_w.w_sym == gensym(SCRITTO_BRAVURA)) atom_setsym(&v[0], gensym("Bravura"));
}
// Il font delle dinamiche in bach è fisso, e non si può scegliere: segue notationfont.
FmDisegna::FmDisegna(t_object *x) : prima(dinamiche_bravura) {
    long ac = 0; t_atom *av = nullptr; t_symbol *n = gensym("notationfont");
    dinamiche_bravura = fm_attr_trova(x, n) && !object_attr_getvalueof(x, n, &ac, &av) && ac == 1 && atom_getsym(av) == gensym("Bravura");
    sysmem_freeptr(av);
}
FmDisegna::~FmDisegna() { dinamiche_bravura = prima; }
static bool dinamica(int c) { return c == 188 || c == 189 || c == 190 || (c >= 192 && c <= 206); }
static std::string in_utf8(int c) {
    if (c < 0x80) return {(char)c};
    if (c < 0x800) return {(char)(0xC0 | c >> 6), (char)(0x80 | (c & 63))};
    return {(char)(0xE0 | c >> 12), (char)(0x80 | (c >> 6 & 63)), (char)(0x80 | (c & 63))};
}
static void scrivi(const t_jgraphics *g, const std::string &testo, const t_jfont *f, double x, double y, const double *colore) {
    ponte_font q = per_fuori(f);
    if (!f->bravura && !f->dinamiche) { A->testo(AD_, g->s, testo.c_str(), &q, x, y, colore); return; }
    // La linea di base va sul pixel intero come farebbe November; poi si corregge.
    double sopra, sotto, base = ceil(y * g->densita - 1e-6) / g->densita;
    for (const char *p = testo.c_str(); *p;) {
        std::string segno = in_utf8(utf8(p)); const char *t = segno.c_str(); int c = utf8(t); bool trovato = false;
        if (f->bravura || dinamica(c)) for (const Cambio &k : BRAVURA) if (k.da == c) {
            ponte_font b = {"Bravura", 0, 0, q.corpo * k.scala}; trovato = true;
            A->testo(AD_, g->s, in_utf8(k.a).c_str(), &b, x + k.destra * q.corpo, base - k.su * q.corpo, colore);
        }
        // Senza un segno corrispondente resta quello di November.
        if (!trovato && c != ' ') A->testo(AD_, g->s, segno.c_str(), &q, x, y, colore);
        x += larga(f, segno, &sopra, &sotto);
    }
}

// ---- Testo in un riquadro

struct t_jtextlayout { std::string t; t_jfont f; t_rect r; int giustifica, modo; double c[4] = {0, 0, 0, 1}; };
t_jtextlayout *jtextlayout_create() { return new t_jtextlayout{}; }
void jtextlayout_destroy(t_jtextlayout *t) { delete t; }
void jtextlayout_settextcolor(t_jtextlayout *t, t_jrgba *c) { double v[4] = {c->red, c->green, c->blue, c->alpha}; for (int i = 0; i < 4; i++) t->c[i] = std::clamp(v[i], 0., 1.); }
void jtextlayout_set(t_jtextlayout *t, const char *s, t_jfont *f, double x, double y, double w, double h, t_jgraphics_text_justification g, t_jgraphics_textlayout_flags modo) {
    t->t = s ? s : ""; if (f) t->f = *f; t->r = {x, y, w, h}; t->giustifica = g; t->modo = modo;
}
void jtextlayout_draw(t_jtextlayout *t, t_jgraphics *g) {
    if (!g || !g->s || t->t.empty() || !(t->f.corpo > 0)) return;
    double a, b; std::vector<std::string> r;
    if (t->modo & JGRAPHICS_TEXTLAYOUT_NOWRAP) {
        r = righe(t->t);
        if ((t->modo & JGRAPHICS_TEXTLAYOUT_USEELLIPSIS) == JGRAPHICS_TEXTLAYOUT_USEELLIPSIS) for (auto &x : r) if (larga(&t->f, x, &a, &b) > t->r.width) {
            do { do x.pop_back(); while (!x.empty() && (x.back() & 0xC0) == 0x80); if (!x.empty() && (x.back() & 0xC0) == 0xC0) x.pop_back(); }
            while (!x.empty() && larga(&t->f, x + "...", &a, &b) > t->r.width);
            x += "...";
        }
    } else for (auto &x : righe(t->t)) {
        // A capo fra le parole; una parola più larga del riquadro resta intera.
        std::string riga; size_t i = 0;
        while (i < x.size()) {
            size_t j = x.find(' ', i); j = j == std::string::npos ? x.size() : j + 1;
            std::string p = x.substr(i, j - i), q = riga + p; while (!q.empty() && q.back() == ' ') q.pop_back();
            if (!riga.empty() && larga(&t->f, q, &a, &b) > t->r.width) { r.push_back(riga); riga = p; } else riga += p;
            i = j;
        }
        r.push_back(riga);
    }
    int k = t->giustifica; larga(&t->f, "", &a, &b);
    double alta = (a + b) * r.size(), y = t->r.y;
    if (k & JGRAPHICS_TEXT_JUSTIFICATION_BOTTOM) y += t->r.height - alta;
    else if (k & JGRAPHICS_TEXT_JUSTIFICATION_VCENTERED) y += (t->r.height - alta) / 2;
    for (auto &s : r) {
        double p, q, x = t->r.x, w = k & (JGRAPHICS_TEXT_JUSTIFICATION_RIGHT | JGRAPHICS_TEXT_JUSTIFICATION_HCENTERED) ? larga(&t->f, s, &p, &q) : 0;
        if (k & JGRAPHICS_TEXT_JUSTIFICATION_RIGHT) x += t->r.width - w;
        else if (k & JGRAPHICS_TEXT_JUSTIFICATION_HCENTERED) x += (t->r.width - w) / 2;
        if (!s.empty()) scrivi(g, s, &t->f, x, y + a, t->c);
        y += a + b;
    }
}

// ---- Trascinamento, schermi, mouse e menu: Filo 2B
#define DISEGNO() fm_manca_disegno(__func__)
void jdrag_box_add(t_object *, t_object *, t_symbol *) { DISEGNO(); }
long jdrag_matchdragrole(t_object *, t_symbol *, long) { DISEGNO(); return 0; }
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

// ---- Jitter: bach lo usa solo per disegnare in una matrice
void *jit_object_findregistered(t_symbol *) { FM_MANCA(); return 0; }
void *jit_object_method_imp(void *, void *, void *, void *, void *, void *, void *, void *, void *, void *) { FM_MANCA(); return 0; }
t_symbol *_jit_sym_char, *_jit_sym_class_jit_matrix, *_jit_sym_float32, *_jit_sym_float64, *_jit_sym_getdata, *_jit_sym_getinfo, *_jit_sym_lock, *_jit_sym_long, *_jit_sym_setinfo;
static struct Jit { Jit() {
    _jit_sym_char = gensym("char"); _jit_sym_class_jit_matrix = gensym("class_jit_matrix"); _jit_sym_float32 = gensym("float32");
    _jit_sym_float64 = gensym("float64"); _jit_sym_getdata = gensym("getdata"); _jit_sym_getinfo = gensym("getinfo");
    _jit_sym_lock = gensym("lock"); _jit_sym_long = gensym("long"); _jit_sym_setinfo = gensym("setinfo");
} } jit_pronto;
