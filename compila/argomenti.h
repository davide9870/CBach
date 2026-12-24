/* argomenti.h — solo per WebAssembly, solo per i file di tipo «arg» in file.txt.
 *
 * Alcune funzioni di bach ricevono un numero variabile di interi e li leggono
 * come "long":  fill_unicodeChar_array(a, 4, 'A', '?', 'B', '@').
 * Su Mac funziona, perché ogni argomento occupa 8 byte. In WebAssembly un int
 * ne occupa 4: la lettura prende due valori per volta e i caratteri della
 * notazione escono sbagliati. Tutte le chiamate di questi file passano int,
 * quindi qui si legge un int. bach resta com'è. */
#pragma once
#include <stdarg.h>
#include <type_traits>
#undef va_arg
#define va_arg(ap, T) ((T)__builtin_va_arg(ap, std::conditional<std::is_same<T, long>::value, int, T>::type))
