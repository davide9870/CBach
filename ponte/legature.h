/* legature.h — ciò che serve alle legature di portamento. Si aggiunge a ponte.h.
 *
 * Qui non c'è nessuna regola sulle legature: quelle stanno in script/legature.js.
 * Il ponte dice quali accordi ci sono e dove sono disegnati, e scrive in uno
 * slot il contenuto che riceve, senza passare dalla selezione.
 */
#ifndef PONTE_LEGATURE_H
#define PONTE_LEGATURE_H

#include "ponte.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Un numero che cambia quando cambiano accordi, legature di valore, note bloccate,
 * tipo e nome degli slot o contenuto di questo slot (da 1; 0: nessuno). Costa
 * poco: serve a non rileggere tutto a ogni disegno. La selezione non conta. */
PONTE_API double ponte_firma(ponte_oggetto *o, int slot);

/* 1 mentre è in corso un gesto del mouse: lo slot adesso non si può scrivere. */
PONTE_API int ponte_occupato(ponte_oggetto *o);

/* JSON, in ordine di voce e di tempo, senza le pause:
 *   [{"id":12,"voce":1,"onset":0,"durata":500,"scelto":true,"bloccato":true,"da":8,"a":15,
 *     "slot":["[ inizio 1 ]",""]}, ...]
 * id: quello che bach dà all'accordo; non si riusa, e undo lo riporta.
 * onset e durata in ms. da, a: accordi vicini a cui è legato di
 * valore con tutte le note. slot: il contenuto, nota per nota, solo se c'è.
 * I campi falsi mancano. */
PONTE_API const char *ponte_accordi(ponte_oggetto *o, int slot);

/* Dove sono disegnati gli accordi da "primo" ad "ultimo", della stessa voce, in
 * punti; nessuno, se nessuno è vicino alla parte visibile. JSON:
 *   {"sinistra":40,"accordi":[{"id":12,"gambo":1,"x":100.5,"punta":20,"alto":20,"basso":66,"sistema":0,
 *     "note":[[x,y,larghezza], ...],"alterazioni":[[x1,y1,x2,y2], ...]}, ...]}
 * sinistra: dove comincia la musica, dopo chiavi e armature.
 * gambo: 1 in su, -1 in giù, 0 se non si vede. x e punta sono del gambo. alto e
 * basso comprendono gambo e articolazioni, non le alterazioni. */
PONTE_API const char *ponte_posizioni(ponte_oggetto *o, int primo, int ultimo);

/* Scrive lo slot (da 1) di tutte le note di alcuni accordi: "[id contenuto] ...",
 * dove senza contenuto lo slot si svuota. info, se non è NULL, è prima la
 * definizione dello slot, come in "slotinfo": "[30 [name legato] [type llll]]".
 * undo: 1, tutto insieme è un solo passo di undo; 0, il passo non c'è. */
PONTE_API int ponte_scrivi_slot(ponte_oggetto *o, int slot, const char *info, const char *contenuti, int undo);

#ifdef __cplusplus
}
#endif
#endif
