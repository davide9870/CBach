// disegno.h — ciò che il ponte e gli altri file chiedono al disegno.
#pragma once
#include "finto-max.h"
#include "../ponte/ponte.h"
extern const ponte_adattatore *fm_adattatore; extern void *fm_adattatore_dati;
/* Chiama "paint". superficie NULL: tutto il giro, ma i segni si scartano.
 * false se l'oggetto non si disegna. */
bool fm_disegna(t_object *x, void *superficie, double densita);
void fm_livelli_togli(t_object *scatola);     /* quando la scatola sparisce */
void fm_disegno_azzera();                     /* quando cambia l'adattatore */
/* Con che font si vedono i segni musicali: "November for bach" (come in Max) o
 * "Bravura". Per bach non cambia niente. false se il font non c'è. */
bool fm_font_note(const char *famiglia);
const char *fm_superficie_risorsa(t_jsurface *s);   /* "cursor_note"; "" se non viene da una risorsa */
