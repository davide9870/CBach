// disegno.h — ciò che il ponte e gli altri file chiedono al disegno.
#pragma once
#include "finto-max.h"
#include "../ponte/ponte.h"
#include <vector>
extern const ponte_adattatore *fm_adattatore; extern void *fm_adattatore_dati;
/* Chiama "paint". superficie NULL: tutto il giro, ma i segni si scartano.
 * false se l'oggetto non si disegna. */
bool fm_disegna(t_object *x, void *superficie, double densita);
void fm_livelli_togli(t_object *scatola);     /* quando la scatola sparisce */
void fm_disegno_azzera();                     /* quando cambia l'adattatore */
/* Bravura negli attributi del font di bach (vedi disegno.cpp). "entra" cambia il
 * valore da dare a bach, "esce" lo rimette come l'ha scritto chi usa il programma. */
extern const char *const FM_FONT_NOTE[2];     /* i font dei segni musicali che ci sono; il primo è quello di partenza */
bool fm_font_attributo(t_symbol *nome);
void fm_font_entra(std::vector<t_atom> &v);
void fm_font_esce(std::vector<t_atom> &v);
/* Dentro questo blocco si disegna x: le dinamiche seguono il suo notationfont. */
struct FmDisegna { bool prima; FmDisegna(t_object *x); ~FmDisegna(); };
const char *fm_superficie_risorsa(t_jsurface *s);   /* "cursor_note"; "" se non viene da una risorsa */
