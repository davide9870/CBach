// difese.h — evita da fuori gli errori di bach trovati dal crash test.
// L'elenco, con i numeri delle cause, è in prove/crash-casi.txt.
#pragma once
#include "filtro.h"
#include <string>

// Come filtro_messaggio (vedi filtro.h), che la chiama per prima.
int difese_messaggio(t_object *x, int ingresso, long ac, t_atom *av);
// Prima di cambiare un attributo. Può correggere i valori in "av". false: non si
// cambia, l'errore è sulla console.
bool difese_attributo(t_object *x, t_symbol *nome, long ac, t_atom *av);
// Gli argomenti con cui nasce un oggetto. "" se vanno bene, altrimenti che cosa non va.
std::string difese_argomenti(const char *argomenti);
// Dopo un messaggio o un attributo: rifà i conti se si sta suonando, e chiude la
// finestra dello slot quando la sua nota o pausa non c'è più.
void difese_dopo(t_object *x);
// Vive mentre bach disegna.
struct DifesaDisegno { t_object *x; char prima; DifesaDisegno(t_object *); ~DifesaDisegno(); };
