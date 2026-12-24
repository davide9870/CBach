// memoria.cpp — sysmem_*: la memoria di Max. bach mescola sysmem_freeptr e
// strdup, quindi deve restare compatibile con malloc e free.
#include "interno.h"
#ifdef __APPLE__
#include <malloc/malloc.h>
#define malloc_usable_size malloc_size
#else
#include <malloc.h>
#endif
#include <stdlib.h>
#include <string.h>

// Max garantisce puntatori validi anche per zero byte.
t_ptr sysmem_newptr(t_ptr_size size) { return (t_ptr)malloc(size ? size : 1); }
t_ptr sysmem_newptrclear(t_ptr_size size) { return (t_ptr)calloc(1, size ? size : 1); }
t_ptr sysmem_resizeptr(void *ptr, t_ptr_size newsize) { return (t_ptr)realloc(ptr, newsize ? newsize : 1); }
t_ptr sysmem_resizeptrclear(void *ptr, t_ptr_size newsize) {
    size_t prima = ptr ? malloc_usable_size(ptr) : 0;
    char *p = (char *)realloc(ptr, newsize ? newsize : 1);
    size_t dopo = p ? malloc_usable_size(p) : 0;
    if (p && dopo > prima) memset(p + prima, 0, dopo - prima);
    return p;
}
// Come su Mac: può dare più di quanto si è chiesto.
t_ptr_size sysmem_ptrsize(void *ptr) { return ptr ? malloc_usable_size(ptr) : 0; }
// In qualche punto bach rilegge un blocco subito dopo averlo liberato: per esempio
// cancella un elemento di una lista e poi ne legge il successivo. Su Mac di solito
// il contenuto è ancora lì; in WebAssembly no. Perciò un blocco piccolo si libera
// davvero solo dopo altre 4096 liberazioni.
// Per cercare errori di memoria con valgrind: -DFM_LIBERA_SUBITO.
void sysmem_freeptr(void *ptr) {
#ifndef FM_LIBERA_SUBITO
    static void *attesa[4096]; static unsigned n;
    if (ptr && malloc_usable_size(ptr) <= 4096) std::swap(ptr, attesa[n++ % 4096]);
#endif
    free(ptr);
}
void sysmem_copyptr(const void *src, void *dst, t_ptr_size bytes) { memmove(dst, src, bytes); }

// Un handle è un puntatore a un puntatore; la misura sta subito dopo.
struct Maniglia { char *p; t_ptr_size n; };
t_handle sysmem_newhandle(t_ptr_size size) {
    Maniglia *h = (Maniglia *)malloc(sizeof(Maniglia));
    h->p = (char *)malloc(size + 1); h->n = size;
    return (t_handle)h;
}
t_handle sysmem_newhandleclear(t_ptr_size size) {
    t_handle h = sysmem_newhandle(size); memset(*h, 0, size + 1); return h;
}
t_ptr_size sysmem_handlesize(t_handle h) { return h ? ((Maniglia *)h)->n : 0; }
long sysmem_resizehandle(t_handle h, t_ptr_size n) {
    Maniglia *m = (Maniglia *)h; char *p = (char *)realloc(m->p, n + 1);
    if (!p) return MAX_ERR_OUT_OF_MEM;
    m->p = p; m->n = n; return 0;
}
t_max_err sysmem_ptrandhand(void *p, t_handle h, t_ptr_size size) {   // aggiunge in coda
    t_ptr_size n = sysmem_handlesize(h);
    if (sysmem_resizehandle(h, n + size)) return MAX_ERR_OUT_OF_MEM;
    memcpy(*h + n, p, size); return 0;
}
void sysmem_freehandle(t_handle h) { if (h) { free(*h); free(h); } }
