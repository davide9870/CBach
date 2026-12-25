// filtro.h — controlla i messaggi prima che arrivino a bach.
// Serve solo per i messaggi e i tasti che fanno chiudere bach (vedi DIARIO.md e difese.h).
#pragma once
#include "../finto-max/finto-max.h"

enum { FILTRO_PASSA, FILTRO_FATTO, FILTRO_FERMATO };

// PASSA: il messaggio va a bach così com'è. FATTO: il filtro l'ha già eseguito
// con altri messaggi di bach. FERMATO: non si esegue, l'errore è sulla console.
int filtro_messaggio(t_object *x, int ingresso, long ac, t_atom *av);

// Lo stesso per i tasti, con i codici di max_keydefs.h.
int filtro_tasto(t_object *x, long codice, long mod);
