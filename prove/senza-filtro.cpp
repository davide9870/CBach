// Prende il posto di ponte/filtro.cpp quando il crash test deve ritrovare i due crash già noti.
#include "../ponte/filtro.h"
int filtro_messaggio(t_object *, int, long, t_atom *) { return FILTRO_PASSA; }
int filtro_tasto(t_object *, long, long) { return FILTRO_PASSA; }
#include "../ponte/difese.h"
bool difese_attributo(t_object *, t_symbol *, long, t_atom *) { return true; }
std::string difese_argomenti(const char *) { return ""; }
void difese_dopo(t_object *) {}
DifesaDisegno::DifesaDisegno(t_object *) {}
DifesaDisegno::~DifesaDisegno() {}
