/* gambi.h — verso dei gambi scelto a mano e pause delle voci. Si aggiunge a ponte.h. */
#ifndef PONTE_GAMBI_H
#define PONTE_GAMBI_H

#include "ponte.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Da chiamare prima di ponte_disegna. Su un roll non fa nulla. Vedi gambi.cpp. */
PONTE_API void ponte_sistema(ponte_oggetto *o);

/* L'accordo numero "indice" (da 1, pause comprese) della battuta "misura" (da 1) della voce "voce" (da 1):
 * "verso i1 i2 ...", cioè il verso del gambo (1, -1) e i numeri degli accordi travati con lui (lui compreso).
 * Stringa vuota se non c'è. */
PONTE_API const char *ponte_compagni(ponte_oggetto *o, int voce, int misura, int indice);

#ifdef __cplusplus
}
#endif
#endif
