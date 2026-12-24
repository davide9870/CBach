// Le funzioni usate da compila/piattaforma.h e dal finto pwd.h.
#include <string.h>
#include "pwd.h"

extern "C" void error(const char *fmt, ...);   // Max Console

extern "C" struct passwd *port_utente(void)
{
    static char cartella[] = "/bach";
    static struct passwd p = { cartella };
    return &p;
}

// Nessun comando viene eseguito. Creare la cartella della cache non serve
// (bach lo chiede a ogni avvio); tutto il resto si segnala, mai in silenzio.
extern "C" int port_comando(const char *comando)
{
    if (!strncmp(comando, "mkdir -p ", 9))
        return 0;
    error("not available outside Max: system command \"%s\"", comando);
    return -1;
}
