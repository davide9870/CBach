// Il minimo di Max per provare le librerie da sole. Non è il finto Max: quello
// vero sta in finto-max/. Le altre funzioni dicono il proprio nome e si fermano.
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#include <stdarg.h>
char ultimo_errore[1024];
extern "C" {
t_ptr sysmem_newptr(t_ptr_size n) { return (t_ptr)malloc(n ? n : 1); }
t_ptr sysmem_newptrclear(t_ptr_size n) { return (t_ptr)calloc(1, n ? n : 1); }
t_ptr sysmem_resizeptr(void *p, t_ptr_size n) { return (t_ptr)realloc(p, n); }
void sysmem_freeptr(void *p) { free(p); }
void sysmem_copyptr(const void *a, void *b, t_ptr_size n) { memmove(b, a, n); }
char *strncpy_zero(char *d, const char *s, long n) { strncpy(d, s, n); if (n > 0) d[n - 1] = 0; return d; }
void error(const char *f, ...) { va_list a; va_start(a, f); vsnprintf(ultimo_errore, sizeof ultimo_errore, f, a); va_end(a); }
}
