// simboli.cpp — gensym, simboli comuni, testo.
#include "interno.h"
#include <stdarg.h>
#include <string.h>

static std::unordered_map<std::string, t_symbol *> &tavola() { static auto *t = new std::unordered_map<std::string, t_symbol *>; return *t; }

t_symbol *gensym(const char *s) {
    if (!s) s = "";
    auto &t = tavola();
    auto i = t.find(s);
    if (i != t.end()) return i->second;
    t_symbol *n = (t_symbol *)calloc(1, sizeof(t_symbol));
    n->s_name = strdup(s);
    t.emplace(s, n);
    return n;
}
t_symbol *gensym_tr(const char *s) { return gensym(s); }   // nessuna traduzione: l'interfaccia è in inglese
char *str_tr(const char *s) { return (char *)s; }
t_symbol *symbol_unique() {
    static unsigned n = 0; char b[32];
    snprintf(b, sizeof b, "u%09u", ++n);
    return gensym(b);
}

t_common_symbols_table *_common_symbols = nullptr;
t_common_symbols_table *common_symbols_gettable() { common_symbols_init(); return _common_symbols; }
void common_symbols_init() {
    if (_common_symbols) return;
    _common_symbols = (t_common_symbols_table *)calloc(1, sizeof(t_common_symbols_table));
    _common_symbols->version = COMMON_SYMBOLS_VERSION;
#define S(campo, testo) _common_symbols->campo = gensym(testo);
#include "simboli-comuni.inc"
#undef S
}

int snprintf_zero(char *buffer, size_t count, const char *format, ...) {
    va_list a; va_start(a, format);
    int n = vsnprintf(buffer, count, format, a);   // chiude sempre con lo zero
    va_end(a); return n;
}
char *strncpy_zero(char *dst, const char *src, long size) {
    if (size > 0) { size_t n = strnlen(src, size - 1); memmove(dst, src, n); dst[n] = 0; }
    return dst;
}
char *strncat_zero(char *dst, const char *src, long size) {
    long n = strnlen(dst, size);
    if (n < size) strncpy_zero(dst + n, src, size - n);
    return dst;
}

unsigned short *charset_utf8tounicode(char *s, long *outlen) {
    size_t n = strlen(s);
    unsigned short *o = (unsigned short *)sysmem_newptr((n + 1) * 2); long k = 0;
    for (const unsigned char *p = (unsigned char *)s; *p;) {
        unsigned c = *p++; int altri = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : c >= 0xC0 ? 1 : 0;
        if (altri) c &= 0x3F >> altri;
        while (altri-- && (*p & 0xC0) == 0x80) c = c << 6 | (*p++ & 0x3F);
        if (c >= 0x10000) { c -= 0x10000; o[k++] = 0xD800 | c >> 10; o[k++] = 0xDC00 | (c & 0x3FF); }
        else o[k++] = c;
    }
    o[k] = 0; if (outlen) *outlen = k;
    return o;
}
char *charset_unicodetoutf8(unsigned short *s, long len, long *outlen) {
    char *o = sysmem_newptr(len * 3 + 1); long k = 0;
    for (long i = 0; i < len; i++) {
        unsigned c = s[i];
        if (c >= 0xD800 && c < 0xDC00 && i + 1 < len) c = 0x10000 + ((c & 0x3FF) << 10) + (s[++i] & 0x3FF);
        if (c < 0x80) o[k++] = c;
        else if (c < 0x800) { o[k++] = 0xC0 | c >> 6; o[k++] = 0x80 | (c & 63); }
        else if (c < 0x10000) { o[k++] = 0xE0 | c >> 12; o[k++] = 0x80 | (c >> 6 & 63); o[k++] = 0x80 | (c & 63); }
        else { o[k++] = 0xF0 | c >> 18; o[k++] = 0x80 | (c >> 12 & 63); o[k++] = 0x80 | (c >> 6 & 63); o[k++] = 0x80 | (c & 63); }
    }
    o[k] = 0; if (outlen) *outlen = k;
    return o;
}
