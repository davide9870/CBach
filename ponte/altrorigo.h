/* altrorigo.h — le note disegnate sull'altro rigo. Vedi altrorigo.cpp. */
#ifndef PONTE_ALTRORIGO_H
#define PONTE_ALTRORIGO_H
struct _notation_obj;
void ponte_aggancia_altrorigo();
/* Da chiamare a ogni disegno, con bach già a posto e il suo mutex preso. */
void ponte_affianca(struct _notation_obj *r);
#endif
