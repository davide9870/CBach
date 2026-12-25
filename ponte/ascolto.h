/* ascolto.h — ciò che serve a chi fa suonare roll e score. Si aggiunge a ponte.h.
 *
 * Chi suona fa correre bach un po' in anticipo sul suono, così ogni nota parte
 * al suo istante esatto anche se la pagina ha un attimo di ritardo. Il cursore
 * va invece mostrato dove si sente: se ne occupano ponte_cursore e
 * ponte_ritardo_cursore, senza toccare il modo in cui bach avanza.
 */
#ifndef PONTE_ASCOLTO_H
#define PONTE_ASCOLTO_H

#include "ponte.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Il tempo degli orologi di Max, in millisecondi. Letto dentro un avviso di
 * uscita è l'istante esatto di quell'uscita. */
PONTE_API double ponte_adesso(void);

/* Invia un messaggio e restituisce le risposte a chi chiama, senza passarle a
 * ponte_ricevi: [[uscita,"testo"], ...] in JSON. NULL se bach lo rifiuta. */
PONTE_API const char *ponte_chiedi(ponte_oggetto *o, const char *messaggio);

/* Tutte le note che "play" farebbe uscire, dall'inizio alla fine, come le scrive
 * bach e nella forma di ponte_chiedi. Tiene conto di solo e mute. Non sposta il
 * cursore e non manda avvisi di uscita. NULL se l'oggetto sta suonando. */
PONTE_API const char *ponte_note(ponte_oggetto *o);

/* Dov'era il cursore "ritardo" millisecondi fa, in millisecondi dall'inizio
 * del pezzo; tiene conto dei giri di loop. NAN se l'oggetto non sta suonando. */
PONTE_API double ponte_cursore(ponte_oggetto *o, double ritardo);

/* Da qui in poi ogni disegno mostra il cursore con questo ritardo. */
PONTE_API void ponte_ritardo_cursore(double millisecondi);

/* 1 se la vista di un roll o di uno score può ancora scorrere in verticale: verso
 * il basso con verso > 0, verso l'alto con verso < 0. 1 anche con la finestra di uno
 * slot aperta, che usa la rotella per sé. Serve a chi deve decidere se
 * la rotella muove la notazione o la pagina che la contiene. */
PONTE_API int ponte_scorre(ponte_oggetto *o, int verso);

#ifdef __cplusplus
}

/* ---- Solo per ponte.cpp --------------------------------------------- */

/* Si crea prima di chiamare il disegno di bach e si distrugge subito dopo:
 * in mezzo il cursore di bach vale quello che si sente. */
class CursoreUdito {
public:
    explicit CursoreUdito(void *x);
    ~CursoreUdito();
private:
    void *x; double ms, ux; bool cambiato;
};

/* Un loop lungo zero fa girare bach per sempre nello stesso istante. Va
 * chiamata prima di far avanzare il tempo. */
void ascolto_controlla_loop(void *x);

bool vista_scorre(void *x, int verso);
#endif
#endif
