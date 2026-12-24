#pragma once
/* bach chiede la cartella dell'utente per trovare la sua cache. Nel port non
 * si va a cercare quella vera: è sempre /bach. */
#ifdef __cplusplus
extern "C" {
#endif
struct passwd { char *pw_dir; };
struct passwd *port_utente(void);
#ifdef __cplusplus
}
#endif
#define getpwuid(x) port_utente()
