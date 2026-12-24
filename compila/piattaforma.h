/* Per i pochi file di bach che hanno un ramo solo per Mac e uno solo per
 * Windows, e senza nessuno dei due non compilano o non fanno nulla.
 * Scegliamo il ramo Mac, senza toccare bach.
 *
 * Prima si leggono gli header senza MAC_VERSION, così le strutture sono
 * identiche a quelle degli altri file; solo dopo la si definisce. */
#pragma once
#include <string>
#include <map>
#include <vector>
#include <unordered_set>
#include <algorithm>
#include <stdlib.h>
#include <unistd.h>
#include <pwd.h>
#include "notation/notation.h"
#include "foundation/llll_files.h"
#include "graphics/bach_graphics.h"
#include "graphics/bach_cursors.h"
#include "bell/ast.hpp"
#include "bell/pvManager.hpp"
#include "bell/bach_codableobj.hpp"

/* I comandi di sistema del Mac (mkdir, unzip, open...) qui non esistono. */
extern "C" int port_comando(const char *comando);
#define system(c) port_comando(c)
#define MAC_VERSION 1
