/* ponte.h — i pochi comandi con cui l'esterno usa bach.roll e bach.score.
 *
 * È lo stesso file per WebAssembly e per nativo: qui non compare nulla del
 * browser, di Max o di bach. Chi sta fuori vede solo numeri e testo UTF-8.
 *
 * Convenzioni
 * - Tutte le chiamate arrivano dallo stesso thread.
 * - I dati passano come testo llll, scritto come in bach.
 * - Un testo restituito resta valido fino alla chiamata successiva al ponte:
 *   chi lo vuole tenere lo copia. Non si libera mai da fuori.
 * - Le funzioni che possono fallire restituiscono PONTE_OK oppure un codice
 *   d'errore; quelle che danno un testo o un oggetto restituiscono NULL.
 *   In entrambi i casi ponte_errore() dice che cosa è andato storto.
 * - Gli avvisi arrivano durante la chiamata che li provoca. Dentro un avviso
 *   si può leggere, ma non distruggere l'oggetto che lo ha mandato.
 */
#ifndef PONTE_H
#define PONTE_H

#ifdef __cplusplus
extern "C" {
#endif

/* Cresce quando cambia qualcosa che esiste già, non quando si aggiunge. */
#define PONTE_VERSIONE 1

#define PONTE_API __attribute__((visibility("default"), used))

typedef struct ponte_oggetto ponte_oggetto;

typedef enum {
    PONTE_OK = 0,
    PONTE_NON_AVVIATO = 1,   /* manca ponte_avvia() */
    PONTE_ARGOMENTO = 2,     /* oggetto nullo, testo che non è un llll... */
    PONTE_SCONOSCIUTO = 3,   /* messaggio o attributo che bach non registra */
    PONTE_RIFIUTATO = 4,     /* bach ha segnalato un errore */
    PONTE_MANCANTE = 5       /* serve una funzione di Max non ancora scritta */
} ponte_esito;

/* ---- Avvio ---------------------------------------------------------- */

/* Prepara il finto Max, l'oggetto bach e le classi roll e score.
 * Chiamarla di nuovo non fa nulla. */
PONTE_API int ponte_avvia(void);
PONTE_API int ponte_versione(void);

/* Descrizione dell'ultimo errore, in inglese perché si mostra. Mai NULL. */
PONTE_API const char *ponte_errore(void);

/* ---- Oggetti -------------------------------------------------------- */

/* tipo: "roll" oppure "score".
 * argomenti: come nella scatola in Max, per esempio "@bgcolor 1 1 1 1";
 * NULL se non ce ne sono. */
PONTE_API ponte_oggetto *ponte_crea(const char *tipo, const char *argomenti);
PONTE_API void ponte_distruggi(ponte_oggetto *o);

/* ---- Messaggi e uscite ---------------------------------------------- */

/* Invia un messaggio scritto come in una message box: "addchord [...]",
 * "dump", oppure un llll intero. Gli ingressi si contano da 0, da sinistra.
 * Le risposte arrivano dalle uscite. */
PONTE_API int ponte_invia(ponte_oggetto *o, int ingresso, const char *messaggio);

/* Le uscite si contano da 0, da sinistra. */
typedef void (*ponte_su_uscita)(void *dati, ponte_oggetto *o, int uscita, const char *llll);
PONTE_API void ponte_ricevi(ponte_su_uscita avviso, void *dati);

/* Quello che bach scriverebbe nella Max Console, e le funzioni mancanti del
 * finto Max, con il loro nome. o è NULL se la riga non viene da un oggetto. */
typedef enum { PONTE_NOTA = 0, PONTE_ATTENZIONE = 1, PONTE_ERRORE = 2 } ponte_livello;
typedef void (*ponte_su_console)(void *dati, ponte_oggetto *o, int livello, const char *testo);
PONTE_API void ponte_console(ponte_su_console avviso, void *dati);

/* ---- Messaggi e attributi registrati -------------------------------- */

/* JSON, ricavato da ciò che bach registra davvero:
 *   messaggi:  [{"nome":"addchord"}, ...]
 *   attributi: [{"nome":"bgcolor","tipo":"float64","quanti":4,
 *                "categoria":"Color","etichetta":"...","stile":"rgba",
 *                "iniziale":"1. 1. 1. 1.","scelte":["..."],
 *                "sola_lettura":false}, ...]
 * I campi che bach non dà mancano. */
PONTE_API const char *ponte_messaggi(ponte_oggetto *o);
PONTE_API const char *ponte_attributi(ponte_oggetto *o);

/* Valore scritto come in Max, senza il nome: "1. 1. 1. 1.". */
PONTE_API const char *ponte_leggi(ponte_oggetto *o, const char *attributo);
PONTE_API int ponte_cambia(ponte_oggetto *o, const char *attributo, const char *valore);

/* ---- Schermo -------------------------------------------------------- */

/* Misure in punti; densita è il numero di pixel per punto. */
PONTE_API int ponte_misura(ponte_oggetto *o, double larghezza, double altezza, double densita);

/* Disegna sulla superficie data. Che cosa sia lo decide l'adattatore: il
 * ponte la passa così com'è, e deve essere già pulita. Con NULL, o senza
 * adattatore, fa tutto il giro ma scarta i segni: serve a chi vuole solo le
 * posizioni, che bach calcola mentre disegna. */
PONTE_API int ponte_disegna(ponte_oggetto *o, void *superficie);

/* Chi sa disegnare davvero: il browser, o una libreria grafica in nativo.
 * Coordinate in punti, colori rosso-verde-blu-alfa fra 0 e 1.
 * Un percorso è una fila di numeri: 0 x y (vai a), 1 x y (linea),
 * 2 x1 y1 x2 y2 x y (curva), 3 (chiudi). */
typedef struct { const char *famiglia; int corsivo, grassetto; double corpo; } ponte_font;
typedef struct {
    /* Superficie nascosta e trasparente, di larghezza x altezza punti. */
    void *(*crea)(void *dati, double larghezza, double altezza, double densita);
    void (*distruggi)(void *dati, void *s);
    void (*riempi)(void *dati, void *s, const double *percorso, int numeri, const double *colore);
    /* Estremi tagliati, angoli a punta. */
    void (*traccia)(void *dati, void *s, const double *percorso, int numeri, double spessore, const double *colore);
    /* Una riga; x è il bordo sinistro, y la linea di base. */
    void (*testo)(void *dati, void *s, const char *utf8, const ponte_font *f, double x, double y, const double *colore);
    /* da e a: x, y, larghezza, altezza. */
    void (*copia)(void *dati, void *s, void *origine, const double *da, const double *a, double alfa);
    /* Sostituisce il contenuto: 4 byte per pixel, RGBA, alfa non premoltiplicato. */
    void (*pixel)(void *dati, void *s, const unsigned char *rgba, int larghezza, int altezza);
    /* Immagine di bach, per esempio "cursor_note"; NULL se non c'è. */
    void *(*risorsa)(void *dati, const char *nome, int *larghezza, int *altezza);
    /* Larghezza di una riga, e quanto il font sta sopra e sotto la linea di base. */
    double (*misura)(void *dati, const char *utf8, const ponte_font *f, double *sopra, double *sotto);
    /* File "png" o "jpeg" con il contenuto; 0 se non si può. */
    int (*immagine)(void *dati, void *s, const char *formato, double dpi, const unsigned char **byte, long *quanti);
} ponte_adattatore;
/* Uno solo per tutti gli oggetti; a non si copia. NULL per toglierlo. */
PONTE_API void ponte_schermo(const ponte_adattatore *a, void *dati);

/* ---- Mouse e tastiera ----------------------------------------------- */

typedef enum {
    PONTE_SHIFT = 1,
    PONTE_CMD = 2,           /* Cmd su Mac, Ctrl altrove: decide l'adattatore */
    PONTE_CTRL = 4,
    PONTE_ALT = 8,
    PONTE_BLOCMAIUSC = 16
} ponte_modificatori;

typedef enum {
    PONTE_MOUSE_ENTRA, PONTE_MOUSE_MUOVE, PONTE_MOUSE_ESCE,
    PONTE_MOUSE_GIU, PONTE_MOUSE_TRASCINA, PONTE_MOUSE_SU,
    PONTE_MOUSE_DOPPIO, PONTE_MOUSE_ROTELLA
} ponte_mouse_evento;

/* tasto: 0 nessuno, 1 sinistro, 2 destro.
 * dx e dy valgono solo per la rotella, altrimenti sono 0. */
PONTE_API int ponte_mouse(ponte_oggetto *o, int evento, double x, double y,
                          int tasto, int modificatori, double dx, double dy);

/* codice: il carattere Unicode in minuscolo, oppure uno di questi.
 * carattere: ciò che si scriverebbe in un testo, 0 se nulla.
 * Restituisce 1 se bach ha usato il tasto, 0 se va lasciato alla pagina. */
typedef enum {
    PONTE_TASTO_SU = 0x110000, PONTE_TASTO_GIU, PONTE_TASTO_SINISTRA, PONTE_TASTO_DESTRA,
    PONTE_TASTO_INVIO, PONTE_TASTO_TAB, PONTE_TASTO_ESC,
    PONTE_TASTO_CANCELLA,    /* Backspace */
    PONTE_TASTO_CANC,        /* cancella in avanti */
    PONTE_TASTO_INIZIO, PONTE_TASTO_FINE, PONTE_TASTO_PAGINA_SU, PONTE_TASTO_PAGINA_GIU
} ponte_tasti;
PONTE_API int ponte_tasto(ponte_oggetto *o, int codice, int modificatori, int carattere);

/* Il riquadro prende o perde la tastiera. Perderla chiude il testo aperto. */
PONTE_API int ponte_fuoco(ponte_oggetto *o, int preso);

/* ---- Ciò che bach chiede di mostrare --------------------------------- */

/* Menu, campi di testo, cursori e inspector li disegna chi sta fuori. */
typedef enum {
    PONTE_CHIEDE_MENU,       /* dettaglio: JSON {"x":..,"y":..,"voci":[...]} */
    PONTE_CHIEDE_TESTO,      /* dettaglio: JSON, vedi ponte_testo */
    PONTE_CHIUDE_TESTO,      /* dettaglio NULL */
    PONTE_CHIEDE_CURSORE,    /* dettaglio: JSON {"nome":"cursor_note","x":10,"y":10} */
    PONTE_CHIEDE_INSPECTOR,  /* da mostrare in primo piano: ponte_inspector(o) */
    PONTE_CHIUDE_INSPECTOR   /* ponte_inspector(o) non vale più */
} ponte_richiesta;
typedef void (*ponte_su_richiesta)(void *dati, ponte_oggetto *o, int cosa, const char *dettaglio);
PONTE_API void ponte_richieste(ponte_su_richiesta avviso, void *dati);

/* Menu. Ogni voce è {"testo","id"}, {"testo","voci"} per un sottomenu, oppure
 * {"linea":true}; "segno" e "spenta" compaiono solo se veri. Si apre con un clic
 * destro. Finché è aperto il mouse non arriva a bach; ponte_menu lo chiude, con
 * l'id scelto o con 0. Un nuovo clic lo chiude senza scegliere. */
PONTE_API int ponte_menu(ponte_oggetto *o, int id);

/* Campo di testo aperto, o NULL:
 *   {"testo":"p","carattere":"Arial","corpo":12,"colore":[r,g,b,a],
 *    "margini":[sinistra,sopra,destra,sotto],"allinea":"left|center|right",
 *    "in_basso":false,"a_capo":true}
 * Chi sta fuori mostra il campo, vi scrive e a ogni modifica passa il testo intero
 * a ponte_scrivi. I tasti vanno prima a ponte_tasto: se dà 1 (Tab, Invio, Esc) li
 * ha usati bach, se dà 0 sono del campo. */
PONTE_API const char *ponte_testo(ponte_oggetto *o);
PONTE_API int ponte_scrivi(ponte_oggetto *o, const char *testo);

/* L'inspector di bach è un oggetto a parte: riceve ponte_misura, ponte_disegna,
 * ponte_mouse e ponte_tasto come gli altri. NULL se è chiuso. ponte_distruggi
 * sull'inspector lo chiude; distruggere il roll o lo score chiude anche il suo. */
PONTE_API ponte_oggetto *ponte_inspector(ponte_oggetto *o);

/* ---- Tempo ---------------------------------------------------------- */

/* Porta avanti gli orologi di Max di questi millisecondi ed esegue in ordine
 * ciò che scade. Senza questa chiamata il tempo è fermo, quindi le prove
 * danno sempre lo stesso risultato. Con 0 esegue solo i lavori rimandati. */
PONTE_API int ponte_avanza(double millisecondi);

/* ---- Cambiamenti ---------------------------------------------------- */

typedef enum {
    PONTE_CAMBIA_DISEGNO,    /* va ridisegnato; dettaglio NULL */
    PONTE_CAMBIA_DATI,       /* è cambiato il contenuto; dettaglio NULL */
    PONTE_CAMBIA_ATTRIBUTO   /* dettaglio: nome dell'attributo */
} ponte_cambiamento;
typedef void (*ponte_su_cambio)(void *dati, ponte_oggetto *o, int cosa, const char *dettaglio);
PONTE_API void ponte_avvisa(ponte_su_cambio avviso, void *dati);

/* ---- Aggiunte ------------------------------------------------------- */

/* 1 se bach ha messo l'attributo in grigio nell'inspector, perché con i valori
 * attuali non ha effetto; altrimenti 0. Si può leggere e cambiare lo stesso. */
PONTE_API int ponte_disattivato(ponte_oggetto *o, const char *attributo);

/* L'altezza attuale dell'oggetto. Con altre chiavi o voci bach cambia da sé quella data
 * con ponte_misura, come in Max; chi ha un riquadro fisso la ridà con ponte_misura. */
PONTE_API double ponte_altezza(ponte_oggetto *o);
PONTE_API const char *ponte_leggi_misure(ponte_oggetto *o, const char *elenco);
PONTE_API const char *ponte_toccate(ponte_oggetto *o, int ripeti);
PONTE_API void ponte_ridisegna(ponte_oggetto *o);
PONTE_API int ponte_misure(ponte_oggetto *o, const char *elenco);
// La barra orizzontale della pagina (vista.h). quale 0: parte della musica che sta nel riquadro; 1: posizione da 0 a 1.
PONTE_API double ponte_vista(ponte_oggetto *o, int quale);
PONTE_API void ponte_vista_vai(ponte_oggetto *o, double posizione);

#ifdef __cplusplus
}
#endif
#endif
