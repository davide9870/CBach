// interazione.cpp — mouse, tasti, cursori, menu.
//
// Il finto Max riceve gli eventi già tradotti nei codici di Max e li passa ai
// metodi della scatola, con gli argomenti che darebbe Max. Ciò che bach chiede
// di mostrare (un menu, un cursore) resta qui finché chi sta fuori lo legge.
#include "interno.h"
#include "max_keydefs.h"
#include <string.h>

static void avvisa(t_object *x, int cosa) { if (fm_avvisi.interazione) fm_avvisi.interazione(x, cosa); }
static t_object *vista_di(t_object *x) { return jpatcher_get_firstview(jbox_get_patcher(x)); }
static method metodo(t_object *x, const char *nome) { return zgetfn(x, gensym(nome)); }

// ---- Menu
//
// In Max jpopupmenu_popup aspetta la scelta e la restituisce. Qui non si può
// aspettare: la pagina resterebbe ferma. La prima volta il menu si descrive e la
// risposta è 0, «nessuna scelta»; quando la scelta arriva, si ripete lo stesso
// clic e questa volta la risposta è pronta. Vale solo se il menu è lo stesso.

struct FmVoce { int id; std::string testo; bool segno, spenta, linea; struct FmMenu *sotto; };
struct FmMenu { std::vector<FmVoce> voci; };
static std::string menu_chiesto; static bool menu_aperto, risposta_pronta; static int risposta; static std::string risposta_a;

t_jpopupmenu *jpopupmenu_create() { return (t_jpopupmenu *)new FmMenu; }
void jpopupmenu_destroy(t_jpopupmenu *m) { delete (FmMenu *)m; }
void jpopupmenu_setfont(t_jpopupmenu *, t_jfont *) {}   // il carattere del menu lo sceglie chi lo mostra
void jpopupmenu_additem(t_jpopupmenu *m, int id, const char *t, t_jrgba *, int segno, int spenta, t_jsurface *) {
    ((FmMenu *)m)->voci.push_back({id, t ? t : "", segno != 0, spenta != 0, false, nullptr});
}
void jpopupmenu_addseperator(t_jpopupmenu *m) { ((FmMenu *)m)->voci.push_back({0, "", false, false, true, nullptr}); }
void jpopupmenu_addsubmenu(t_jpopupmenu *m, const char *t, t_jpopupmenu *s, int spento) {
    ((FmMenu *)m)->voci.push_back({0, t ? t : "", false, spento != 0, false, (FmMenu *)s});
}
static std::string js(const std::string &s) {
    std::string o = "\"";
    for (char c : s) {
        if (c == '"' || c == '\\') { o += '\\'; o += c; }
        else if ((unsigned char)c < 32) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); o += b; }
        else o += c;
    }
    return o + "\"";
}
static std::string descrivi(FmMenu *m) {
    std::string s = "[";
    for (auto &v : m->voci) {
        if (s.size() > 1) s += ",";
        if (v.linea) { s += "{\"linea\":true}"; continue; }
        s += "{\"testo\":" + js(v.testo);
        if (v.sotto) s += ",\"voci\":" + descrivi(v.sotto); else s += ",\"id\":" + std::to_string(v.id);
        if (v.segno) s += ",\"segno\":true";
        if (v.spenta) s += ",\"spenta\":true";
        s += "}";
    }
    return s + "]";
}
int jpopupmenu_popup(t_jpopupmenu *m, t_pt, int) {
    std::string d = descrivi((FmMenu *)m);
    if (risposta_pronta) {
        risposta_pronta = false;
        if (d == risposta_a) return risposta;
        fm_scrivi(nullptr, FM_ERRORE, "the menu changed while it was open: nothing was done");
        return 0;
    }
    menu_chiesto = d; menu_aperto = true;
    return 0;
}
const char *fm_menu() { return menu_aperto ? menu_chiesto.c_str() : nullptr; }
void fm_menu_chiudi() { menu_aperto = false; }
void fm_menu_risposta(int id) { risposta_a = menu_chiesto; risposta = id; risposta_pronta = true; menu_aperto = false; }
bool fm_menu_risposta_usata() { bool usata = !risposta_pronta; risposta_pronta = false; return usata; }

// ---- Puntatore

static double mx, my, spinta_x, spinta_y; static bool spinto;
void jmouse_getposition_global(int *x, int *y) { if (x) *x = (int)mx; if (y) *y = (int)my; }
// Una pagina non può spostare il puntatore vero: si annota, e chi trascina
// continua a contare da lì (vedi fm_mouse).
void jmouse_setposition_box(t_object *, t_object *, double x, double y) { spinta_x = x - mx; spinta_y = y - my; spinto = true; }

static std::string cursore = "arrow"; static int cur_x, cur_y;
static void metti_cursore(t_object *x, const std::string &nome, int hx, int hy) {
    if (nome == cursore) return;
    cursore = nome; cur_x = hx; cur_y = hy; avvisa(x, FM_CURSORE);
}
void jmouse_setcursor(t_object *, t_object *x, t_jmouse_cursortype t) {
    static const char *nomi[] = {"none", "arrow", "wait", "ibeam", "crosshair", "copying", "pointinghand", "dragginghand", "resize_leftright",
        "resize_updown", "resize_fourway", "resize_topedge", "resize_bottomedge", "resize_leftedge", "resize_rightedge", "resize_topleftcorner",
        "resize_toprightcorner", "resize_bottomleftcorner", "resize_bottomrightcorner"};
    if ((size_t)t < sizeof nomi / sizeof *nomi) metti_cursore(x, nomi[t], 0, 0); else fm_manca("jmouse_setcursor", "di un tipo sconosciuto");
}
void jmouse_setcursor_surface(t_object *, t_object *x, t_jsurface *s, int hx, int hy) {
    const char *n = fm_superficie_risorsa(s);
    if (n) metti_cursore(x, n, hx, hy); else fm_manca("jmouse_setcursor_surface", "di una superficie senza nome");
}
const char *fm_cursore(int *hx, int *hy) { *hx = cur_x; *hy = cur_y; return cursore.c_str(); }

// ---- Eventi

typedef void (*f_mouse)(t_object *, t_object *, t_pt, long);
typedef void (*f_rotella)(t_object *, t_object *, t_pt, long, double, double);
typedef long (*f_tasto)(t_object *, t_object *, long, long, long);
typedef long (*f_filtro)(t_object *, t_object *, long *, long *, long *);
typedef void (*f_fuoco)(t_object *, t_object *);

bool fm_mouse(t_object *x, const char *evento, double px, double py, long mod, double dx, double dy) {
    static double ox, oy;   // quanto bach ha spostato il puntatore durante questo trascinamento
    if (!strcmp(evento, "mousedown")) ox = oy = 0;
    method m = metodo(x, evento); if (!m) return false;
    mx = px + ox; my = py + oy; spinto = false;
    t_pt p = {mx, my};
    if (!strcmp(evento, "mousewheel")) ((f_rotella)m)(x, vista_di(x), p, mod, dx, dy);
    else ((f_mouse)m)(x, vista_di(x), p, mod);
    if (spinto) { ox += spinta_x; oy += spinta_y; }
    if (!strcmp(evento, "mouseup")) ox = oy = 0;
    return true;
}
bool fm_tasto(t_object *x, long codice, long mod, long carattere) {
    evnum_incr();
    if (fm_testo_aperto(x)) {   // come in Max: prima la scatola, poi il campo di testo
        method f = metodo(x, "keyfilter");
        if (f && !((f_filtro)f)(x, vista_di(x), &codice, &mod, &carattere)) return true;
        t_fm_testo t;   // in Max Esc chiude il campo, e anche Invio se il campo non va a capo con Invio
        if (codice != JKEY_ESC && (codice != JKEY_RETURN || !fm_testo(x, &t) || t.vuole_invio)) return false;
        fm_testo_chiudi(); return true;
    }
    method m = metodo(x, "key");
    return m && ((f_tasto)m)(x, vista_di(x), codice, mod, carattere);
}
void fm_fuoco(t_object *x, bool preso) { if (method m = metodo(x, preso ? "focusgained" : "focuslost")) ((f_fuoco)m)(x, vista_di(x)); }
void jbox_grabfocus(t_jbox *b) { avvisa((t_object *)b, FM_FUOCO); }
