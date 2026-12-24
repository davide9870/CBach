/* finto-max.h — ciò che il ponte e l'adattatore usano del finto Max.
 *
 * Il resto (le funzioni che bach chiama) sta negli header originali di Max.
 * Qui dentro non deve comparire nulla che riguardi il browser.
 */
#ifndef FINTO_MAX_H
#define FINTO_MAX_H

#include "ext.h"
#include "ext_obex.h"
#include "ext_dictionary.h"
#include "ext_atomarray.h"
#include "jpatcher_api.h"
#include "jgraphics.h"

/* Una funzione o un comando di Max che non c'è ancora si annuncia con il
 * proprio nome: una riga sulla console la prima volta, e un conteggio. */
void fm_manca(const char *nome, const char *dettaglio = nullptr);
#define FM_MANCA() fm_manca(__func__)
/* Lo stesso per ciò che serve solo a vedere: si annuncia, ma non conta fra le
 * mancanze che possono cambiare i dati. */
void fm_manca_disegno(const char *nome);
long fm_mancanti_chiamate();                  /* quante finora, disegno escluso */
void fm_mancanti_elenca(void (*f)(void *dati, const char *nome, long volte), void *dati);

/* Avvisi verso l'esterno. */
enum { FM_NOTA = 0, FM_ATTENZIONE = 1, FM_ERRORE = 2 };
typedef struct {
    void (*console)(t_object *x, int livello, const char *testo);
    void (*uscita)(t_object *x, int uscita, t_symbol *s, long ac, t_atom *av); /* da sinistra */
    void (*ridisegna)(t_object *x);
    void (*attributo)(t_object *x, t_symbol *nome);
} t_fm_avvisi;
extern t_fm_avvisi fm_avvisi;

/* Crea una scatola come se il suo testo fosse stato scritto in un patcher:
 * "bach.roll 2 @tonedivision 4". Restituisce NULL se non riesce. */
t_object *fm_crea_scatola(const char *testo);
t_object *fm_crea_da_dizionario(t_object *patcher, t_dictionary *d);

/* Manda un messaggio a un ingresso (0 = a sinistra), con le regole di Max:
 * metodo, poi attributo, poi "get" + attributo, poi "anything".
 * 0 se il messaggio non esiste per quell'oggetto. */
int fm_invia(t_object *x, long ingresso, t_symbol *s, long ac, t_atom *av);

/* Porta avanti il tempo; con 0 esegue solo ciò che è rimandato. */
void fm_avanza(double ms);
// In Max un file si trova per nome nelle cartelle di ricerca: qui lo si dichiara.
void fm_file_noto(const char *nome, const char *percorso);
double fm_adesso();

/* Classi, messaggi e attributi registrati. */
long fm_messaggi(t_class *c, void (*f)(void *dati, t_symbol *nome, const char *tipi), void *dati);
long fm_attributi(t_class *c, void (*f)(void *dati, t_object *attributo), void *dati);
long fm_attr_quanti(t_object *attributo);
/* Un dato dell'attributo ("label", "style", "category", "default"...);
 * 0 se bach non lo ha dato. */
int fm_attr_dato(t_object *attributo, const char *quale, long *ac, t_atom **av);

/* Testo scritto come in una message box -> atomi. Si libera con sysmem_freeptr. */
void fm_leggi_atomi(const char *testo, long *ac, t_atom **av);

#endif
