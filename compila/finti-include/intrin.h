#pragma once
// Sostituisce <intrin.h> di Windows: atomiche con i builtin di clang.
#define _InterlockedIncrement(p) __sync_add_and_fetch(p,1)
#define _InterlockedDecrement(p) __sync_sub_and_fetch(p,1)
#define _InterlockedIncrement64(p) __sync_add_and_fetch(p,1)
#define _InterlockedDecrement64(p) __sync_sub_and_fetch(p,1)
#include <sys/stat.h>
#include <string.h>
#include <math.h>
#include <stdlib.h>
