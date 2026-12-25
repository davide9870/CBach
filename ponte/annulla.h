/* annulla.h — riconoscere i propri passi nell'annulla di bach. Si aggiunge a ponte.h.
 *
 * Uno script che cambia il roll con un messaggio, e insieme tiene un dato suo che
 * bach non conosce, deve sapere quando quel passo viene annullato o rifatto. Qui
 * mette un numero sul passo; bach lo porta con sé, da annulla a ripeti e ritorno.
 */
#ifndef PONTE_ANNULLA_H
#define PONTE_ANNULLA_H

#include "ponte.h"

#ifdef __cplusplus
extern "C" {
#endif

/* I numeri più piccoli sono i nomi che bach dà ai propri passi. */
#define PONTE_PRIMO_SEGNO 1000000

/* Mette il segno sull'ultimo passo, quello che "undo" annullerebbe adesso.
 * PONTE_ARGOMENTO se non c'è nessun passo o se il segno è troppo piccolo. */
PONTE_API int ponte_segna_passo(ponte_oggetto *o, int segno);

/* Il segno più vicino al presente: fra i passi da annullare con ripeti = 0, fra
 * quelli da ripetere con ripeti = 1. 0 se nessun passo ha un segno. */
PONTE_API int ponte_segno(ponte_oggetto *o, int ripeti);

#ifdef __cplusplus
}
#endif
#endif
