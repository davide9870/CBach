// interno.h — strutture condivise fra i file del finto Max. Non serve a chi sta fuori.
#pragma once
#include "finto-max.h"
#include "ext_globalsymbol.h"
#include "ext_hashtab.h"
#include "ext_systhread.h"
#include "ext_path.h"
#include "ext_sysfile.h"
#include "ext_charset.h"
#include "ext_obex_util.h"
#include <string>
#include <set>
#include <vector>
#include <unordered_map>

// Attributo di una classe, di un oggetto o di un altro attributo.
struct AttrDati {
    long posizione = -1;        // dove sta il valore nell'oggetto; -1 = valore proprio
    long conta = 0;             // dove sta il numero di elementi; 0 = fisso
    long quanti = 1;
    bool lista = false;
    bool ha_min = false, ha_max = false;
    double min = 0, max = 0;
    std::vector<t_atom> valore; // usato quando posizione è -1
    std::vector<t_attr *> attr; // attributi dell'attributo: label, style, default...
};
struct FmAttr { t_attr a; AttrDati *d; };
#define AD(x) (((FmAttr *)(x))->d)

struct FmMetodo { t_method_object m; std::vector<t_attr *> *attr; };

struct ClasseDati {
    std::vector<t_attr *> attr;
    std::unordered_map<t_symbol *, t_attr *> attr_per_nome;
    std::vector<FmMetodo *> metodi;
    std::unordered_map<t_symbol *, FmMetodo *> metodo_per_nome;
    t_hashtab *tabella_metodi = nullptr;
    // valori "appiccicosi": si aggiungono a ogni attributo o metodo creato dopo
    std::vector<std::pair<t_symbol *, t_attr *>> sticky_attr, sticky_metodo;
    std::vector<char> tipi_new;
};
#define CD(c) ((ClasseDati *)(c)->c_extra)

struct FmUscita { t_object o; t_object *di; long ordine; t_symbol *tipo; };

// Ciò che Max tiene accanto a ogni oggetto.
struct Accanto {
    std::unordered_map<t_symbol *, t_object *> voci;   // "#P", "#D"...
    std::vector<FmUscita *> uscite;                    // in ordine di creazione: l'ultima è a sinistra
    std::vector<void *> ascoltano;                     // chi riceve notify
    std::vector<t_attr *> attr;                        // attributi del solo oggetto
    std::set<t_symbol *> disattivati;                  // attributi in grigio nell'inspector
    long ingresso = 0;
};
Accanto &accanto(void *x);
Accanto *accanto_se(void *x);
void accanto_togli(void *x);

t_class *fm_classe(t_symbol *spazio, t_symbol *nome);
t_attr *fm_attr_trova(void *x, t_symbol *nome);
t_max_err fm_attr_metti(void *x, t_attr *a, long ac, t_atom *av);
t_max_err fm_attr_prendi(void *x, t_attr *a, long *ac, t_atom **av);
FmMetodo *fm_metodo(void *x, t_symbol *nome);
t_max_err fm_chiama(void *x, FmMetodo *m, t_symbol *s, long ac, t_atom *av, t_atom *rv);
void fm_notifica(void *x, t_symbol *msg, void *dati);
void fm_scrivi(t_object *x, int livello, const char *testo);
void fm_dimentica_rimandati(void *x);
bool fm_e_dizionario(void *x);
void fm_tempo_avanza_evento();
std::string fm_atomo_testo(const t_atom *a, long flags);
