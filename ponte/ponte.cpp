// ponte.cpp — i comandi di ponte.h, sopra il finto Max.
//
// bach arriva qui senza modifiche: le tre ext_main sono quelle dei tre
// oggetti originali, rinominate solo al momento di compilare.
#include "../finto-max/finto-max.h"
#include "../finto-max/disegno.h"
#include "foundation/llllobj.h"
#include "filtro.h"
#include "difese.h"
#include "ponte.h"
#include "ascolto.h"
#include "vista.h"
#include "notation/notation.h"
#include "max_keydefs.h"
#include <charconv>
#include <cmath>
#include <string>
#include <string.h>
#include <vector>

extern "C" void bach_ext_main(void *);
extern "C" void roll_ext_main(void *);
extern "C" void score_ext_main(void *);

struct Clic { double x, y; long mod; };
struct ponte_oggetto {
    t_object *x; t_object *patcher; bool distrutto; double densita = 1;
    ponte_oggetto *padrone = nullptr;    // solo per un inspector: il suo roll o score
    bool menu = false; Clic clic = {};   // il clic che ha aperto il menu, da ripetere
};

static std::string errore, testo;
static ponte_su_uscita su_uscita; static void *dati_uscita;
static ponte_su_console su_console; static void *dati_console;
static ponte_su_cambio su_cambio; static void *dati_cambio;
static ponte_su_richiesta su_richiesta; static void *dati_richiesta;
static std::vector<ponte_oggetto *> oggetti;
static std::vector<std::pair<int, std::string>> prima_dell_avviso;   // righe uscite prima di ponte_console
static bool avviato;
static int errori_visti;

static ponte_oggetto *di(t_object *x) { for (auto *o : oggetti) if (o->x == x) return o; return nullptr; }
static int fallito(int e, const std::string &s) { errore = s; return e; }

static void console(t_object *x, int livello, const char *t) {
    if (livello == FM_ERRORE) { errori_visti++; errore = t; }
    if (su_console) su_console(dati_console, di(x), livello, t);
    else prima_dell_avviso.push_back({livello, t});
}
// Il testo più corto che, riletto, dà lo stesso numero: 6433.33 e non 6433.329999999999927.
static char *numero(t_hatom *h, long) {
    if (h->h_type != H_DOUBLE || !std::isfinite(h->h_w.w_double)) return nullptr;
    char *b = (char *)bach_newptr(400), *f = std::to_chars(b, b + 398, h->h_w.w_double, std::chars_format::fixed).ptr;
    if (!memchr(b, '.', f - b)) *f++ = '.';
    *f = 0; return b;
}
static std::string llll_testo(t_llll *ll) {
    // Con le regole di virgolette dei file di bach, così il testo si può rileggere.
    char *b = nullptr; llll_to_text_buf(ll, &b, 0, BACH_DEFAULT_MAXDECIMALS, 0, LLLL_TE_SMART, LLLL_TB_SMART, numero);
    std::string s = b ? b : ""; if (b) bach_freeptr(b);
    return s;
}
static std::string atomi_testo(t_symbol *s, long ac, t_atom *av) {
    // bach manda gli llll in forma "nativa": un numero che indica una lista in memoria.
    if (s == gensym("bach.llll") && ac) {
        t_llll *ll = llll_retrieve_from_phonenumber_and_retain(atom_getlong(av));
        std::string r = llll_testo(ll); llll_release(ll); return r;
    }
    long n = 0; char *b = nullptr; std::string r;
    if (s && s != gensym("list") && s != gensym("int") && s != gensym("float")) r = s->s_name;
    if (ac) { atom_gettext(ac, av, &n, &b, OBEX_UTIL_ATOM_GETTEXT_NUM_HI_RES); r += (r.empty() ? "" : " ") + std::string(b); sysmem_freeptr(b); }
    return r;
}
static void cambiato(t_object *x, int cosa, const char *d) { if (su_cambio) if (ponte_oggetto *o = di(x)) su_cambio(dati_cambio, o, cosa, d); }
static void uscita(t_object *x, int n, t_symbol *s, long ac, t_atom *av) {
    ponte_oggetto *o = di(x); if (!o) return;
    if (su_uscita) su_uscita(dati_uscita, o, n, atomi_testo(s, ac, av).c_str());
    // L'ultima uscita di roll e score manda bang quando cambia il contenuto.
    if (s == gensym("bang") && n == llllobj_get_numouts(x, LLLL_OBJ_UI) - 1) cambiato(x, PONTE_CAMBIA_DATI, nullptr);
}
static void interazione(t_object *x, int cosa);
static void misura_finestra(ponte_oggetto *o);

extern "C" {

int ponte_versione() { return PONTE_VERSIONE; }
const char *ponte_errore() { return errore.c_str(); }

int ponte_avvia() {
    if (avviato) return PONTE_OK;
    fm_avvisi.console = console;
    fm_avvisi.uscita = uscita;
    fm_avvisi.ridisegna = [](t_object *x) { cambiato(x, PONTE_CAMBIA_DISEGNO, nullptr); };
    fm_avvisi.attributo = [](t_object *x, t_symbol *s) { cambiato(x, PONTE_CAMBIA_ATTRIBUTO, s->s_name); };
    fm_avvisi.interazione = interazione;
    // bach ricava la propria cartella dal posto in cui trova il suo file principale.
    fm_file_noto("bach.mxo", "/bach/extensions/bach.mxo");
    bach_ext_main(nullptr);
    if (!gensym("bach")->s_thing) return fallito(PONTE_RIFIUTATO, "bach did not start");
    // Al primo oggetto bach apre una finestra con i sostenitori del progetto.
    // Qui non ci sono finestre: la si segna come già mostrata, come fa bach
    // stesso. I ringraziamenti restano sulla console.
    ((t_bach *)gensym("bach")->s_thing)->b_ss = (t_object *)-1;
    roll_ext_main(nullptr);
    score_ext_main(nullptr);
    fm_avanza(0);
    if (!class_findbyname(CLASS_BOX, gensym("bach.roll")) || !class_findbyname(CLASS_BOX, gensym("bach.score")))
        return fallito(PONTE_RIFIUTATO, "bach.roll or bach.score was not registered");
    avviato = true;
    return PONTE_OK;
}

ponte_oggetto *ponte_crea(const char *tipo, const char *argomenti) {
    if (!avviato) { fallito(PONTE_NON_AVVIATO, "ponte_avvia() has not been called"); return nullptr; }
    if (!tipo || (strcmp(tipo, "roll") && strcmp(tipo, "score"))) { fallito(PONTE_ARGOMENTO, "type must be \"roll\" or \"score\""); return nullptr; }
    // In Max roll e score nascono con November for bach. Chi scrive un font negli
    // argomenti vince: viene dopo.
    std::string t = std::string("bach.") + tipo;
    for (const char *a : {"notationfont", "accidentalsfont", "articulationsfont"}) t += std::string(" @") + a + " \"" + FM_FONT_NOTE[0] + "\"";
    if (argomenti && *argomenti) t += std::string(" ") + argomenti;
    std::string male = difese_argomenti(argomenti ? argomenti : "");
    if (!male.empty()) { fallito(PONTE_RIFIUTATO, "could not create " + t + ": " + male); return nullptr; }
    t_object *x = fm_crea_scatola(t.c_str());
    if (!x) { fallito(PONTE_RIFIUTATO, "could not create " + t); return nullptr; }
    ponte_oggetto *o = new ponte_oggetto{x, jbox_get_patcher(x), false};
    oggetti.push_back(o);
    return o;
}
void ponte_distruggi(ponte_oggetto *o) {
    if (!o) return;
    for (size_t i = 0; i < oggetti.size(); i++) if (oggetti[i] == o) {
        if (o->menu) fm_menu_chiudi();
        if (o->padrone) {   // un inspector: come chiudere la sua finestra in Max
            ponte_oggetto *p = o->padrone;
            if (fm_testo_aperto(o->x)) fm_testo_chiudi();
            oggetti.erase(oggetti.begin() + i); object_free(o->patcher); delete o;
            if (su_richiesta) su_richiesta(dati_richiesta, p, PONTE_CHIUDE_INSPECTOR, nullptr);
            return;
        }
        if (ponte_oggetto *n = ponte_inspector(o)) { ponte_distruggi(n); ponte_distruggi(o); return; }
        oggetti.erase(oggetti.begin() + i);
        object_free(o->x); object_free(o->patcher); delete o;
        return;
    }
}
void ponte_ricevi(ponte_su_uscita avviso, void *dati) { su_uscita = avviso; dati_uscita = dati; }
void ponte_console(ponte_su_console avviso, void *dati) {
    su_console = avviso; dati_console = dati;
    if (avviso) { for (auto &r : prima_dell_avviso) avviso(dati, nullptr, r.first, r.second.c_str()); prima_dell_avviso.clear(); }
}
void ponte_avvisa(ponte_su_cambio avviso, void *dati) { su_cambio = avviso; dati_cambio = dati; }

static int controlla(ponte_oggetto *o) {
    if (!avviato) return fallito(PONTE_NON_AVVIATO, "ponte_avvia() has not been called");
    for (auto *p : oggetti) if (p == o) return PONTE_OK;
    return fallito(PONTE_ARGOMENTO, "no such object");
}
static std::string js(const char *s);
static int esito(int errori, long mancanti) {
    if (errori_visti != errori) return PONTE_RIFIUTATO;   // il testo è già in "errore"
    if (fm_mancanti_chiamate() != mancanti) return fallito(PONTE_MANCANTE, "a Max function that is not available yet was needed: see the console");
    return PONTE_OK;
}
int ponte_invia(ponte_oggetto *o, int ingresso, const char *messaggio) {
    if (int e = controlla(o)) return e;
    if (!messaggio || ingresso < 0) return fallito(PONTE_ARGOMENTO, "missing message");
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    long ac; t_atom *av; fm_leggi_atomi(messaggio, &ac, &av);
    FmDisegna di(o->x);   // exportimage disegna da qui
    // Come in una message box, la virgola separa più messaggi.
    int visti = 0; bool ignoto = false;
    for (long i = 0; i <= ac;) {
        long j = i; while (j < ac && av[j].a_type != A_COMMA && av[j].a_type != A_SEMI) j++;
        if (j > i) { visti++; if (filtro_messaggio(o->x, ingresso, j - i, av + i) == FILTRO_PASSA && !fm_invia(o->x, ingresso, nullptr, j - i, av + i)) ignoto = true; difese_dopo(o->x); }
        i = j + 1;
    }
    sysmem_freeptr(av);
    if (!visti) return fallito(PONTE_ARGOMENTO, "empty message");
    if (ignoto) return fallito(PONTE_SCONOSCIUTO, std::string("doesn't understand \"") + messaggio + "\"");
    return esito(errori, mancanti);
}
const char *ponte_chiedi(ponte_oggetto *o, const char *messaggio) {
    auto su = su_uscita; void *dati = dati_uscita; std::string r;
    su_uscita = [](void *d, ponte_oggetto *, int n, const char *t) {
        std::string &r = *(std::string *)d; r += (r.empty() ? "[[" : ",\n[") + std::to_string(n) + "," + js(t) + "]";
    };
    dati_uscita = &r;
    int e = ponte_invia(o, 0, messaggio);
    su_uscita = su; dati_uscita = dati;
    if (e && e != PONTE_MANCANTE) return nullptr;
    testo = (r.empty() ? "[" : r) + "]"; return testo.c_str();
}
int ponte_avanza(double ms) {
    if (!avviato) return fallito(PONTE_NON_AVVIATO, "ponte_avvia() has not been called");
    for (auto *o : oggetti) ascolto_controlla_loop(o->x);
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    fm_avanza(ms); return esito(errori, mancanti);
}

// ---- Elenchi

static std::string js(const char *s) {
    std::string o = "\"";
    for (; *s; s++) {
        if (*s == '"' || *s == '\\') { o += '\\'; o += *s; }
        else if ((unsigned char)*s < 32) { char b[8]; snprintf(b, sizeof b, "\\u%04x", *s); o += b; }
        else o += *s;
    }
    return o + "\"";
}
const char *ponte_messaggi(ponte_oggetto *o) {
    if (controlla(o)) return nullptr;
    testo = "[";
    fm_messaggi(object_class(o->x), [](void *, t_symbol *s, const char *tipi) {
        if (*tipi == A_CANT) return;   // chiamate interne di Max, non messaggi
        testo += (testo.size() > 1 ? ",\n{\"nome\":" : "{\"nome\":") + js(s->s_name) + "}";
    }, nullptr);
    testo += "]"; return testo.c_str();
}
const char *ponte_attributi(ponte_oggetto *o) {
    if (controlla(o)) return nullptr;
    testo = "[";
    fm_attributi(object_class(o->x), [](void *, t_object *a) {
        t_attr *t = (t_attr *)a; long ac; t_atom *av;
        if (t->flags & ATTR_GET_OPAQUE_USER && t->flags & ATTR_SET_OPAQUE_USER) return;
        if (fm_attr_dato(a, "invisible", &ac, &av) && ac && atom_getlong(av)) return;
        testo += (testo.size() > 1 ? ",\n{\"nome\":" : "{\"nome\":") + js(t->name->s_name) + ",\"tipo\":" + js(t->type->s_name) + ",\"quanti\":" + std::to_string(fm_attr_quanti(a));
        const char *campi[][2] = {{"category", "categoria"}, {"label", "etichetta"}, {"style", "stile"}, {"alias", "alias_di"}};
        for (auto &c : campi) if (fm_attr_dato(a, c[0], &ac, &av) && ac) testo += std::string(",\"") + c[1] + "\":" + js(atom_getsym(av)->s_name);
        if (fm_font_attributo(t->name)) testo += ",\"iniziale\":" + js(FM_FONT_NOTE[0]);
        else if (fm_attr_dato(a, "default", &ac, &av) || fm_attr_dato(a, "defaultname", &ac, &av)) testo += ",\"iniziale\":" + js(atomi_testo(nullptr, ac, av).c_str());
        if (fm_attr_dato(a, "enumvals", &ac, &av)) {
            testo += ",\"scelte\":[";
            for (long i = 0; i < ac; i++) testo += (i ? "," : "") + js(av[i].a_type == A_SYM ? av[i].a_w.w_sym->s_name : atomi_testo(nullptr, 1, av + i).c_str());
            testo += "]";
        } else if (fm_font_attributo(t->name)) testo += std::string(",\"scelte\":[") + js(FM_FONT_NOTE[0]) + "," + js(FM_FONT_NOTE[1]) + "]";
        testo += t->flags & (ATTR_SET_OPAQUE | ATTR_SET_OPAQUE_USER) ? ",\"sola_lettura\":true}" : ",\"sola_lettura\":false}";
    }, nullptr);
    testo += "]"; return testo.c_str();
}
const char *ponte_leggi(ponte_oggetto *o, const char *attributo) {
    if (controlla(o)) return nullptr;
    if (!attributo || !class_attr_get(object_class(o->x), gensym(attributo))) { fallito(PONTE_SCONOSCIUTO, std::string("no attribute \"") + (attributo ? attributo : "") + "\""); return nullptr; }
    long ac = 0; t_atom *av = nullptr;
    if (object_attr_getvalueof(o->x, gensym(attributo), &ac, &av)) { fallito(PONTE_RIFIUTATO, std::string("could not read \"") + attributo + "\""); return nullptr; }
    testo = atomi_testo(nullptr, ac, av); sysmem_freeptr(av);
    return testo.c_str();
}
int ponte_cambia(ponte_oggetto *o, const char *attributo, const char *valore) {
    if (int e = controlla(o)) return e;
    t_attr *a = attributo ? (t_attr *)class_attr_get(object_class(o->x), gensym(attributo)) : nullptr;
    if (!a) return fallito(PONTE_SCONOSCIUTO, std::string("no attribute \"") + (attributo ? attributo : "") + "\"");
    if (a->flags & (ATTR_SET_OPAQUE | ATTR_SET_OPAQUE_USER)) return fallito(PONTE_RIFIUTATO, std::string("\"") + attributo + "\" is read-only");
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    long ac; t_atom *av; fm_leggi_atomi(valore ? valore : "", &ac, &av);
    evnum_incr();
    if (!difese_attributo(o->x, gensym(attributo), ac, av)) { sysmem_freeptr(av); return PONTE_RIFIUTATO; }
    t_max_err e = object_attr_setvalueof(o->x, gensym(attributo), ac, av); sysmem_freeptr(av); difese_dopo(o->x);
    if (e && errori_visti == errori) return fallito(PONTE_RIFIUTATO, std::string("\"") + attributo + "\" did not accept the value");
    return esito(errori, mancanti);
}

// ---- Schermo

int ponte_misura(ponte_oggetto *o, double larghezza, double altezza, double densita) {
    if (int e = controlla(o)) return e;
    if (larghezza <= 0 || altezza <= 0 || densita <= 0) return fallito(PONTE_ARGOMENTO, "size must be positive");
    o->densita = densita;
    t_size s = {larghezza, altezza}; jbox_set_patching_size(o->x, &s);
    if (o->padrone) misura_finestra(o);
    return PONTE_OK;
}
int ponte_disegna(ponte_oggetto *o, void *superficie) {
    if (int e = controlla(o)) return e;
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    DifesaDisegno difesa(o->x);
    CursoreUdito cursore(o->x);   // mostra il cursore dove si sente: vedi ascolto.h
    if (!fm_disegna(o->x, superficie, o->densita)) return fallito(PONTE_ARGOMENTO, "this object cannot be drawn");
    return esito(errori, mancanti);
}
void ponte_schermo(const ponte_adattatore *a, void *dati) { fm_disegno_azzera(); fm_adattatore = a; fm_adattatore_dati = dati; }
// ---- Mouse e tastiera

void ponte_richieste(ponte_su_richiesta avviso, void *dati) { su_richiesta = avviso; dati_richiesta = dati; }

static void ripeti_clic(ponte_oggetto *o, int id) {
    o->menu = false; fm_menu_chiudi();
    if (id) {
        Clic c = o->clic;
        fm_menu_risposta(id);
        fm_mouse(o->x, "mousedown", c.x, c.y, c.mod, 0, 0);
        if (!fm_menu_risposta_usata()) console(o->x, FM_ERRORE, "the item under the menu is no longer there: nothing was done");
    }
    fm_mouse(o->x, "mouseup", o->clic.x, o->clic.y, o->clic.mod, 0, 0);
}
static long modificatori_max(int m) {
    return (m & PONTE_SHIFT ? eShiftKey : 0) | (m & PONTE_CMD ? eCommandKey : 0) | (m & PONTE_CTRL ? eControlKey : 0)
         | (m & PONTE_ALT ? eAltKey : 0) | (m & PONTE_BLOCMAIUSC ? eCapsLock : 0);
}
int ponte_mouse(ponte_oggetto *o, int evento, double x, double y, int tasto, int modificatori, double dx, double dy) {
    if (int e = controlla(o)) return e;
    static const char *nomi[] = {"mouseenter", "mousemove", "mouseleave", "mousedown", "mousedrag", "mouseup", "mousedoubleclick", "mousewheel"};
    if (evento < 0 || evento > PONTE_MOUSE_ROTELLA) return fallito(PONTE_ARGOMENTO, "no such mouse event");
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    if (evento == PONTE_MOUSE_GIU) {
        fm_testo_chiudi();   // in Max un clic fuori dal testo lo conferma
        for (auto *p : oggetti) if (p->menu) ripeti_clic(p, 0);
    } else if (o->menu) return PONTE_OK;
    long mod = modificatori_max(modificatori) | (tasto == 1 ? eLeftButton : tasto == 2 ? eRightButton : 0);
    evnum_incr();
    fm_mouse(o->x, nomi[evento], x, y, mod, dx, dy);
    if (evento == PONTE_MOUSE_GIU && fm_menu()) {
        o->menu = true; o->clic = {x, y, mod};
        std::string t = "{\"x\":" + std::to_string(x) + ",\"y\":" + std::to_string(y) + ",\"voci\":" + fm_menu() + "}";
        if (su_richiesta) su_richiesta(dati_richiesta, o, PONTE_CHIEDE_MENU, t.c_str());
    }
    return esito(errori, mancanti);
}
int ponte_menu(ponte_oggetto *o, int id) {
    if (int e = controlla(o)) return e;
    if (!o->menu) return fallito(PONTE_ARGOMENTO, "no menu is open");
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    ripeti_clic(o, id);
    return esito(errori, mancanti);
}
int ponte_tasto(ponte_oggetto *o, int codice, int modificatori, int carattere) {
    if (controlla(o)) return 0;
    // I codici di Max, e il carattere che Max dà ai tasti che non scrivono.
    static const struct { int ponte, max, carattere; } tasti[] = {
        {PONTE_TASTO_SU, JKEY_UPARROW, 30}, {PONTE_TASTO_GIU, JKEY_DOWNARROW, 31}, {PONTE_TASTO_SINISTRA, JKEY_LEFTARROW, 28},
        {PONTE_TASTO_DESTRA, JKEY_RIGHTARROW, 29}, {PONTE_TASTO_INVIO, JKEY_RETURN, 13}, {PONTE_TASTO_TAB, JKEY_TAB, 9},
        {PONTE_TASTO_ESC, JKEY_ESC, 27}, {PONTE_TASTO_CANCELLA, JKEY_BACKSPACE, 8}, {PONTE_TASTO_CANC, JKEY_DELETE, 127},
        {PONTE_TASTO_INIZIO, JKEY_HOME, 1}, {PONTE_TASTO_FINE, JKEY_END, 4}, {PONTE_TASTO_PAGINA_SU, JKEY_PAGEUP, 11}, {PONTE_TASTO_PAGINA_GIU, JKEY_PAGEDOWN, 12}};
    long k = codice, c = carattere, mod = modificatori_max(modificatori);
    for (auto &t : tasti) if (t.ponte == codice) { k = t.max; c = t.carattere; }
    if (!o->padrone && !fm_testo_aperto(o->x) && filtro_tasto(o->x, k, mod) == FILTRO_FATTO) return 1;
    return fm_tasto(o->x, k, mod, c);
}
int ponte_fuoco(ponte_oggetto *o, int preso) {
    if (int e = controlla(o)) return e;
    int errori = errori_visti; long mancanti = fm_mancanti_chiamate();
    if (!preso && fm_testo_aperto(o->x)) fm_testo_chiudi();
    fm_fuoco(o->x, preso);
    return esito(errori, mancanti);
}

// ---- Testo e inspector

static std::string numero_js(double d) { char b[40]; snprintf(b, sizeof b, "%.6g", d); return b; }
static std::string descrivi_testo(t_object *x) {
    t_fm_testo t; if (!fm_testo(x, &t)) return "";
    auto n = numero_js; int g = t.giustifica;
    return "{\"testo\":" + js(t.testo) + ",\"carattere\":" + js(t.carattere ? t.carattere->s_name : "") + ",\"corpo\":" + n(t.corpo)
        + ",\"colore\":[" + n(t.colore.red) + "," + n(t.colore.green) + "," + n(t.colore.blue) + "," + n(t.colore.alpha)
        + "],\"margini\":[" + n(t.sinistra) + "," + n(t.sopra) + "," + n(t.destra) + "," + n(t.sotto)
        + "],\"allinea\":\"" + (g & JGRAPHICS_TEXT_JUSTIFICATION_RIGHT ? "right" : g & JGRAPHICS_TEXT_JUSTIFICATION_HCENTERED ? "center" : "left")
        + "\",\"in_basso\":" + (g & JGRAPHICS_TEXT_JUSTIFICATION_BOTTOM ? "true" : "false") + ",\"a_capo\":" + (t.a_capo ? "true" : "false") + "}";
}
const char *ponte_testo(ponte_oggetto *o) {
    if (controlla(o)) return nullptr;
    testo = descrivi_testo(o->x);
    if (testo.empty()) { fallito(PONTE_RIFIUTATO, "no text field is open"); return nullptr; }
    return testo.c_str();
}
int ponte_scrivi(ponte_oggetto *o, const char *t) {
    if (int e = controlla(o)) return e;
    return t && fm_testo_scrivi(o->x, t) ? PONTE_OK : fallito(PONTE_RIFIUTATO, "no text field is open");
}
ponte_oggetto *ponte_inspector(ponte_oggetto *o) {
    if (controlla(o)) return nullptr;
    for (auto *p : oggetti) if (p->padrone == o) return p;
    return nullptr;
}

extern "C++" { std::string misure_toccate(t_object *o, int ripeti); void misure_elenco(t_object *o, const char *elenco, std::vector<t_llll *> &l); }
const char *ponte_leggi_misure(ponte_oggetto *o, const char *elenco) {
    if (controlla(o)) return nullptr;
    std::vector<t_llll *> l; misure_elenco(o->x, elenco, l); testo.clear();
    for (auto *m : l) { t_llll *f = llll_get(); llll_appendllll(f, m, 0, WHITENULL_llll); testo += llll_testo(f); testo += '\x01'; llll_free(f); }
    return testo.c_str();
}
// Come «refresh», ma butta solo i livelli disegnati, senza ricalcolare il brano.
void ponte_ridisegna(ponte_oggetto *o) { if (!controlla(o)) notationobj_invalidate_notation_static_layer_and_redraw((t_notation_obj *)o->x); }
const char *ponte_toccate(ponte_oggetto *o, int ripeti) { if (controlla(o)) return nullptr; testo = misure_toccate(o->x, ripeti); return testo.c_str(); }
int misure_sostituisci(t_object *o, const char *elenco);
int ponte_misure(ponte_oggetto *o, const char *elenco) { if (controlla(o)) return 0; int n = misure_sostituisci(o->x, elenco); difese_dopo(o->x); return n; }
double ponte_altezza(ponte_oggetto *o) {
    if (controlla(o)) return 0;
    t_size s; jbox_get_patching_size(o->x, &s); return s.height;
}

int ponte_scorre(ponte_oggetto *o, int verso) { return !controlla(o) && vista_scorre(o->x, verso); }

double ponte_vista(ponte_oggetto *o, int quale) { return controlla(o) ? (quale ? 0 : 1) : vista_parte(o->x, quale); }
void ponte_vista_vai(ponte_oggetto *o, double p) { if (!controlla(o)) vista_vai(o->x, p); }

int ponte_disattivato(ponte_oggetto *o, const char *attributo) {
    if (controlla(o) || !attributo) return 0;
    return object_attr_getdisabled(o->x, gensym(attributo)) != 0;
}

}

// L'inspector di bach prende la propria misura dalla finestra che lo contiene.
static void misura_finestra(ponte_oggetto *o) {
    t_size s; jbox_get_patching_size(o->x, &s);
    t_atom r[4]; atom_setfloat(r, 0); atom_setfloat(r + 1, 0); atom_setfloat(r + 2, s.width); atom_setfloat(r + 3, s.height);
    object_attr_setvalueof(o->patcher, gensym("rect"), 4, r);
}
static void interazione(t_object *x, int cosa) {
    ponte_oggetto *o = di(x);
    if (cosa == FM_FUOCO) {   // bach lo chiede solo per il suo inspector, dopo averlo aperto o richiamato
        if (!o) {
            ponte_oggetto *p = di((t_object *)((t_bach_inspector_ui *)x)->notation_obj); if (!p) return;
            o = new ponte_oggetto{x, jbox_get_patcher(x), false}; o->padrone = p; oggetti.push_back(o);
            misura_finestra(o);
        }
        if (su_richiesta) su_richiesta(dati_richiesta, o->padrone, PONTE_CHIEDE_INSPECTOR, nullptr);
        return;
    }
    if (!o || !su_richiesta) return;
    if (cosa == FM_TESTO_APERTO) su_richiesta(dati_richiesta, o, PONTE_CHIEDE_TESTO, descrivi_testo(x).c_str());
    if (cosa == FM_TESTO_CHIUSO) su_richiesta(dati_richiesta, o, PONTE_CHIUDE_TESTO, nullptr);
    if (cosa == FM_CURSORE) {
        int hx, hy; const char *n = fm_cursore(&hx, &hy);
        su_richiesta(dati_richiesta, o, PONTE_CHIEDE_CURSORE, ("{\"nome\":" + js(n) + ",\"x\":" + std::to_string(hx) + ",\"y\":" + std::to_string(hy) + "}").c_str());
    }
}
