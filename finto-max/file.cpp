// file.cpp — percorsi e file. Un "path" di Max è un numero che indica una
// cartella: qui è la posizione in un elenco.
#include "interno.h"
#include <map>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

struct _filestruct { FILE *f; };
static std::vector<std::string> cartelle = {"."};
static short numero(const std::string &c) {
    for (size_t i = 0; i < cartelle.size(); i++) if (cartelle[i] == c) return i;
    cartelle.push_back(c); return cartelle.size() - 1;
}
static std::string intero(short p, const char *nome) {
    if (nome[0] == '/' || p < 0 || p >= (short)cartelle.size()) return nome;
    return *nome ? cartelle[p] + "/" + nome : cartelle[p];
}
static void dividi(const std::string &s, std::string &c, std::string &n) {
    size_t i = s.rfind('/');
    if (i == std::string::npos) { c = "."; n = s; } else { c = i ? s.substr(0, i) : "/"; n = s.substr(i + 1); }
}
static bool esiste(const std::string &s, bool *cartella = nullptr) {
    struct stat t; if (stat(s.c_str(), &t)) return false;
    if (cartella) *cartella = S_ISDIR(t.st_mode);
    return true;
}
short path_getdefault() { return 0; }
short path_frompotentialpathname(C74_CONST char *name, short *path, char *filename) {
    std::string c, n; dividi(name, c, n); if (!esiste(c)) return MAX_ERR_GENERIC;
    *path = numero(c); strncpy_zero(filename, n.c_str(), MAX_FILENAME_CHARS); return 0;
}
// File che in Max si trovano nelle cartelle di ricerca, dichiarati da chi avvia.
static std::map<std::string, std::string> &noti() { static auto *m = new std::map<std::string, std::string>; return *m; }
void fm_file_noto(const char *nome, const char *percorso) { noti()[nome] = percorso; }
short path_frompathname(C74_CONST char *name, short *path, char *filename) {
    // Anche i file noti si trovano già qui: fuori da Mac e Windows bach, se deve
    // passare da locatefile_extended, lascia vuoto il percorso.
    if (noti().count(name)) {
        std::string c, n; dividi(noti()[name], c, n);
        *path = numero(c); strncpy_zero(filename, n.c_str(), MAX_FILENAME_CHARS); return 0;
    }
    bool cart; if (!esiste(name, &cart)) return MAX_ERR_GENERIC;
    if (cart) { *path = numero(name); *filename = 0; return 0; }
    return path_frompotentialpathname(name, path, filename);
}
short path_topathname(C74_CONST short path, C74_CONST char *file, char *name) { strncpy_zero(name, intero(path, file).c_str(), MAX_PATH_CHARS); return 0; }
short path_topotentialname(C74_CONST short path, C74_CONST char *file, char *name, short check) {
    std::string s = intero(path, file); strncpy_zero(name, s.c_str(), MAX_PATH_CHARS); return check && !esiste(s) ? MAX_ERR_GENERIC : 0;
}
t_max_err path_toabsolutesystempath(C74_CONST short path, C74_CONST char *file, char *out) { return path_topathname(path, file, out); }
short path_nameconform(C74_CONST char *src, char *dst, long, long) { strncpy_zero(dst, src, MAX_PATH_CHARS); return 0; }
void path_splitnames(C74_CONST char *pathname, char *foldername, char *filename) {
    std::string c, n; dividi(pathname, c, n);
    strncpy_zero(foldername, c.c_str(), MAX_PATH_CHARS); strncpy_zero(filename, n.c_str(), MAX_FILENAME_CHARS);
}
short locatefile_extended(char *name, short *path, t_fourcc *outtype, C74_CONST t_fourcc *, short) {
    if (noti().count(name)) {
        std::string c, n; dividi(noti()[name], c, n); *path = numero(c); strcpy(name, n.c_str());
        if (outtype) *outtype = 0;
        return 0;
    }
    bool cart; if (!esiste(name, &cart)) return 1;
    if (outtype) *outtype = cart ? 'fold' : 0;
    std::string c, n; dividi(name, c, n); *path = numero(c); strcpy(name, n.c_str());
    return 0;
}
short path_fileinfo(C74_CONST char *name, C74_CONST short path, t_fileinfo *) { return esiste(intero(path, name)) ? 0 : MAX_ERR_GENERIC; }
// Le finestre di scelta sono dell'adattatore. Diverso da zero: "ha annullato".
short open_dialog(char *, short *, t_fourcc *, t_fourcc *, short) { FM_MANCA(); return 1; }
short saveasdialog_extended(char *, short *, t_fourcc *, t_fourcc *, short) { FM_MANCA(); return 1; }

static short apri(const std::string &s, const char *modo, t_filehandle *ref) {
    FILE *f = fopen(s.c_str(), modo); if (!f) { *ref = nullptr; return MAX_ERR_GENERIC; }
    *ref = new _filestruct{f}; return 0;
}
short path_opensysfile(C74_CONST char *name, C74_CONST short path, t_filehandle *ref, short perm) { return apri(intero(path, name), perm == READ_PERM ? "rb" : "r+b", ref); }
short path_createsysfile(C74_CONST char *name, short path, t_fourcc, t_filehandle *ref) { return apri(intero(path, name), "w+b", ref); }
t_max_err sysfile_close(t_filehandle f) { if (f) { fclose(f->f); delete f; } return 0; }
t_max_err sysfile_read(t_filehandle f, t_ptr_size *count, void *buf) {
    t_ptr_size n = fread(buf, 1, *count, f->f); bool corto = n < *count; *count = n; return corto ? MAX_ERR_GENERIC : 0;
}
t_max_err sysfile_write(t_filehandle f, t_ptr_size *count, const void *buf) {
    t_ptr_size n = fwrite(buf, 1, *count, f->f); bool corto = n < *count; *count = n; return corto ? MAX_ERR_GENERIC : 0;
}
t_max_err sysfile_seteof(t_filehandle f, t_ptr_size n) { fflush(f->f); return ftruncate(fileno(f->f), n) ? MAX_ERR_GENERIC : 0; }
t_max_err sysfile_geteof(t_filehandle f, t_ptr_size *n) { long p = ftell(f->f); fseek(f->f, 0, SEEK_END); *n = ftell(f->f); fseek(f->f, p, SEEK_SET); return 0; }
t_max_err sysfile_setpos(t_filehandle f, t_sysfile_pos_mode m, t_ptr_int o) {
    return fseek(f->f, o, m == SYSFILE_FROMLEOF ? SEEK_END : m == SYSFILE_FROMMARK ? SEEK_CUR : SEEK_SET) ? MAX_ERR_GENERIC : 0;
}
t_max_err sysfile_writetextfile(t_filehandle f, t_handle h, t_sysfile_text_flags) {
    t_ptr_size n = strnlen(*h, sysmem_handlesize(h)); return sysfile_write(f, &n, *h);
}
// Serve a ricaricare un file di codice cambiato da un altro programma: roll e score non ne usano.
void *filewatcher_new(t_object *, C74_CONST short, C74_CONST char *) { FM_MANCA(); return nullptr; }
void filewatcher_start(void *) { FM_MANCA(); }
void filewatcher_stop(void *) { FM_MANCA(); }
t_max_err sysfile_readtextfile(t_filehandle f, t_handle h, t_ptr_size maxlen, t_sysfile_text_flags flags) {
    t_ptr_size n; sysfile_geteof(f, &n); fseek(f->f, 0, SEEK_SET);
    if (maxlen && n > maxlen) n = maxlen;
    if (sysmem_resizehandle(h, n + 1)) return MAX_ERR_OUT_OF_MEM;
    n = fread(*h, 1, n, f->f); (*h)[n] = 0;
    // Max consegna sempre gli a capo della piattaforma.
    t_ptr_size k = 0; for (t_ptr_size i = 0; i < n; i++) { if ((*h)[i] == '\r') { (*h)[k++] = '\n'; if (i + 1 < n && (*h)[i + 1] == '\n') i++; } else (*h)[k++] = (*h)[i]; }
    (*h)[k] = 0; sysmem_resizehandle(h, k + (flags & TEXT_NULL_TERMINATE ? 1 : 0));
    return 0;
}
