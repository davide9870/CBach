/* In Max roll, score e l'oggetto bach sono tre file separati, quindi possono
 * usare gli stessi nomi per cose diverse. Qui finiscono in un solo programma:
 * ogni nome ripetuto prende davanti quello del suo modulo.
 * MODULO viene da compila.sh. Se ne spunta un altro, il collegamento si ferma
 * con «multiple definition» e il nome va aggiunto qui.
 *
 * Avvio dei moduli: bach_ext_main, roll_ext_main, score_ext_main. */
#pragma once
#define MODULO_NOME2(m, n) m##_##n
#define MODULO_NOME1(m, n) MODULO_NOME2(m, n)
#define MODULO_NOME(n) MODULO_NOME1(MODULO, n)

#define ext_main                                      MODULO_NOME(ext_main)
#define clipboard                                     MODULO_NOME(clipboard)
#define note_get_num_breakpoints                      MODULO_NOME(note_get_num_breakpoints)
#define dumpselection_get_start_end_router            MODULO_NOME(dumpselection_get_start_end_router)
#define notation_obj_full_acc_repr_getattr            MODULO_NOME(notation_obj_full_acc_repr_getattr)
#define notation_obj_keys_as_symlist_getattr          MODULO_NOME(notation_obj_keys_as_symlist_getattr)
#define notation_obj_clefs_as_symlist_getattr         MODULO_NOME(notation_obj_clefs_as_symlist_getattr)
#define notation_obj_hidevoices_as_charlist_getattr   MODULO_NOME(notation_obj_hidevoices_as_charlist_getattr)
#define notation_obj_voiceuspacing_as_floatlist_getattr MODULO_NOME(notation_obj_voiceuspacing_as_floatlist_getattr)
