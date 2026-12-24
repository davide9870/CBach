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
 * ponte la passa così com'è. */
PONTE_API int ponte_disegna(ponte_oggetto *o, void *superficie);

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

#ifdef __cplusplus
}
#endif
#endif
