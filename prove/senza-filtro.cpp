// Prende il posto di ponte/filtro.cpp quando il crash test deve ritrovare i due crash già noti.
#include "../ponte/filtro.h"
int filtro_messaggio(t_object *, int, long, t_atom *) { return FILTRO_PASSA; }
