// Esegue pezzi veri di bach e delle sue librerie, senza oggetti di Max.
#include <stdio.h>
#include <string.h>
#include <math.h>
#include "foundation/bach.h"
#include "math/rational.h"
#include "libraries/kiss_fft/kiss_fft.h"
#include "libraries/mxml/mxml.h"
#include "libraries/SDIF-3.11.4-src/include/sdif.h"

extern char ultimo_errore[];
t_rational xml_name_and_dots_to_value(const char *chordtype, long dots);
extern "C" int port_comando(const char *);
std::string bach_get_cache_path(void);

static int falliti;
static void prova(const char *nome, bool ok) { printf("%s %s\n", ok ? "ok    " : "FALLITA", nome); falliti += !ok; }

int main()
{
    prova("tipi: long, puntatori e t_atom_long a 64 bit", sizeof(long) == 8 && sizeof(void *) == 8 && sizeof(t_atom_long) == 8 && sizeof(t_atom) == 16);

    t_rational r = rat_rat_sum(genrat(1, 3), genrat(1, 6));
    prova("frazioni: 1/3 + 1/6 = 1/2", r.r_num == 1 && r.r_den == 2);
    r = rat_rat_prod(genrat(3000000019LL, 7), genrat(7, 3000000019LL * 2));
    prova("frazioni: numeri oltre 32 bit", r.r_num == 1 && r.r_den == 2);

    r = xml_name_and_dots_to_value("quarter", 1);
    prova("MusicXML: semiminima col punto = 3/8", r.r_num == 3 && r.r_den == 8);
    ultimo_errore[0] = 0;
    r = xml_name_and_dots_to_value("pippo", 0);
    prova("eccezioni: durata sconosciuta, bach la segnala e continua", r.r_num == 0 && !strcmp(ultimo_errore, "Bad chord type: pippo"));

    const int N = 64; kiss_fft_cpx in[N], out[N];
    for (int i = 0; i < N; i++) { in[i].r = cos(2 * M_PI * 5 * i / N); in[i].i = 0; }
    kiss_fft_cfg c = kiss_fft_alloc(N, 0, NULL, NULL); kiss_fft(c, in, out); free(c);
    bool ok = true;
    for (int i = 0; i < N; i++) ok &= fabs(hypot(out[i].r, out[i].i) - (i == 5 || i == N - 5 ? N / 2. : 0)) < 1e-9;
    prova("FFT: un coseno dà le due righe giuste", ok);

    mxml_node_t *x = mxmlLoadString(NULL, "<?xml version=\"1.0\"?><note><step>C</step><alter>0.5</alter></note>", MXML_OPAQUE_CALLBACK);
    mxml_node_t *n = x ? mxmlFindElement(x, x, "alter", NULL, NULL, MXML_DESCEND) : NULL;
    prova("MusicXML: lettura", n && mxmlGetOpaque(n) && !strcmp(mxmlGetOpaque(n), "0.5"));
    mxml_node_t *doc = mxmlNewXML("1.0"), *e = mxmlNewElement(doc, "note");
    mxmlElementSetAttr(e, "id", "a&b"); mxmlNewInteger(mxmlNewElement(e, "octave"), 4);
    char b[512] = ""; mxmlSaveString(doc, b, sizeof b, MXML_NO_CALLBACK);
    prova("MusicXML: scrittura", strstr(b, "id=\"a&amp;b\"") && strstr(b, "<octave>4</octave>"));
    if (x) mxmlDelete(x); mxmlDelete(doc);

    // SDIF: un frame 1TRC con due parziali, scritto e riletto.
    const char *f = "/tmp/prova.sdif"; SdifSignature trc = SdifSignatureConst('1', 'T', 'R', 'C');
    SdifGenInit("");
    SdifFileT *s = SdifFOpen(f, eWriteFile); double v[2][4] = {{1, 440, .5, 0}, {2, 880.25, .25, 1}};
    ok = s != NULL;
    if (s) {
        SdifFWriteGeneralHeader(s); SdifFWriteAllASCIIChunks(s);
        SdifFWriteFrameAndOneMatrix(s, trc, 1, 0.5, trc, eFloat8, 2, 4, v); SdifFClose(s);
    }
    s = SdifFOpen(f, eReadFile); size_t letti = 0; double w[2][4] = {};
    if (s) {
        SdifFReadGeneralHeader(s); SdifFReadAllASCIIChunks(s);
        SdifFReadFrameHeader(s); SdifFReadMatrixHeader(s);
        ok &= SdifFCurrTime(s) == 0.5 && SdifFCurrNbRow(s) == 2 && SdifFCurrNbCol(s) == 4;
        for (int i = 0; i < 2 && ok; i++) { letti += SdifFReadOneRow(s); for (int j = 0; j < 4; j++) w[i][j] = SdifFCurrOneRowCol(s, j + 1); }
        SdifFClose(s);
    }
    prova("SDIF: due parziali scritti e riletti uguali", ok && letti && !memcmp(v, w, sizeof v));
    SdifGenKill(); remove(f);

    prova("cartella della cache: ramo Mac attivo", bach_get_cache_path() == "/bach/Library/Application Support/bach/cache");
    ultimo_errore[0] = 0; port_comando("unzip x.mxl");
    prova("comandi di sistema: segnalati con il loro nome", strstr(ultimo_errore, "unzip x.mxl"));

    printf(falliti ? "%d prove fallite\n" : "tutte riuscite\n", falliti);
    return falliti != 0;
}
