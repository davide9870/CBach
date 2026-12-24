// Kit per Max: apre gli 8 esempi, salva gli llll ed esporta le immagini.
// Si usa con kit.maxpat. JavaScript vecchio stile (ES5), come lo vuole l'oggetto js di Max.
inlets = 1;
outlets = 1;

var ESEMPI = [
	"roll-1-note-semplici",
	"roll-2-quarti-e-ottavi",
	"roll-3-slot-glissandi-curve",
	"roll-4-marker-e-voci",
	"score-1-metri",
	"score-2-gruppi-e-travature",
	"score-3-tempi-diversi",
	"score-4-legature-e-segni"
];
var ATTESA = 600; // millisecondi fra un passo e l'altro, per dare a bach il tempo di disegnare

var cartelle = [];  // la cartella del kit, scritta nei modi che Max accetta
var modo = 0;       // quale modo stiamo usando
var indice = 0;
var righe = [];
var riusciti = 0;
var inCorso = false;
var compito = null;

function bang() {
	if (inCorso) return;
	var percorso = String(this.patcher.filepath || "");
	var taglio = percorso.lastIndexOf("/");
	if (taglio < 0) {
		stato("ERROR: save kit.maxpat in its folder, then reopen it");
		return;
	}
	var base = percorso.substring(0, taglio + 1);
	cartelle = [base];
	var senzaDisco = base.replace(/^[^\/:]{2,}:\//, "/"); // "Macintosh HD:/Users" -> "/Users"; "C:/" resta com'è
	if (senzaDisco !== base) cartelle.push(senzaDisco);

	var prova = new File(base + "risultati/rapporto.txt", "write");
	if (!prova.isopen) {
		stato("ERROR: cannot write in the folder 'risultati' next to kit.maxpat");
		return;
	}
	prova.close();

	inCorso = true;
	modo = 0;
	indice = 0;
	riusciti = 0;
	righe = ["Kit per Max - rapporto", "Data: " + new Date(), "Max: " + max.version + " (" + max.os + ")", "Cartella: " + base, ""];
	dopo(apri);
}

function dopo(funzione) {
	compito = new Task(funzione, this);
	compito.schedule(ATTESA);
}

function oggetto() { return this.patcher.getnamed(ESEMPI[indice]); }
function uscita(estensione) { return "risultati/" + ESEMPI[indice] + "." + estensione; }

// L'accento grave dice a bach: prendi il resto come un nome solo, anche con spazi e parentesi.
// "write" invece legge il nome così com'è, quindi lì non va messo.
function perBach(relativo) { return "`" + cartelle[modo] + relativo; }

function apri() {
	var nome = ESEMPI[indice];
	stato("Working: " + nome + " (" + (indice + 1) + "/" + ESEMPI.length + ")");
	if (!oggetto()) {
		concludi(false, "nella patch manca l'oggetto " + nome);
		return;
	}
	// Svuota i risultati vecchi, così un file rimasto da prima non sembra appena salvato.
	svuota(uscita("txt"));
	svuota(uscita("llll"));
	svuota(uscita("png"));
	oggetto().message("clearall");
	oggetto().message("read", perBach("esempi/" + nome + ".txt"));
	dopo(immagine);
}

function immagine() {
	oggetto().message("exportimage", perBach(uscita("png")), "@view", "line");
	dopo(salva);
}

function salva() {
	oggetto().message("write", cartelle[modo] + uscita("llll"));
	oggetto().message("writetxt", perBach(uscita("txt")));
	dopo(controlla);
}

function controlla() {
	var errori = [];
	var attese = contaNote(leggi("esempi/" + ESEMPI[indice] + ".txt"));
	var trovate = contaNote(leggi(uscita("txt")));
	if (attese < 1) errori.push("esempio non trovato o vuoto");
	if (trovate < 0) errori.push("llll in testo non salvato");
	else if (trovate < attese) errori.push("note salvate " + trovate + ", attese " + attese);
	if (leggi(uscita("llll")).length === 0) errori.push("file .llll non salvato");
	var misura = misuraPng(uscita("png"));
	if (!misura) errori.push("immagine non salvata");

	if (errori.length && modo + 1 < cartelle.length) {
		righe.push("       (" + ESEMPI[indice] + ": riprovo con l'altro modo di scrivere la cartella; prima: " + errori.join("; ") + ")");
		modo++;
		dopo(apri);
		return;
	}
	if (errori.length) concludi(false, errori.join("; "));
	else concludi(true, trovate + " note" + (trovate > attese ? " (nell'esempio " + attese + ": bach può averne divise alcune con legature di valore)" : "") + ", immagine " + misura);
}

function concludi(bene, testo) {
	righe.push((bene ? "OK     " : "ERRORE ") + ESEMPI[indice] + ": " + testo);
	if (bene) riusciti++;
	else modo = 0;
	indice++;
	if (indice < ESEMPI.length) {
		dopo(apri);
		return;
	}
	righe.push("", "Riusciti: " + riusciti + " su " + ESEMPI.length);
	var f = new File(cartelle[0] + "risultati/rapporto.txt", "write");
	var scritto = f.isopen;
	if (scritto) {
		f.eof = 0;
		for (var i = 0; i < righe.length; i++) f.writeline(righe[i]);
		f.close();
	}
	for (var k = 0; k < righe.length; k++) post(righe[k] + "\n");
	inCorso = false;
	stato((riusciti === ESEMPI.length ? "DONE: " : "FINISHED WITH ERRORS: ") + riusciti + " of " + ESEMPI.length + (scritto ? " (see risultati/rapporto.txt)" : " (report not saved: see the Max Console)"));
}

function stato(testo) { outlet(0, "set", testo); }

// ---- file ----

function svuota(relativo) {
	var f = new File(cartelle[0] + relativo, "readwrite");
	if (!f.isopen) return;
	f.eof = 0;
	f.close();
}

function leggi(relativo) {
	var f = new File(cartelle[0] + relativo, "read");
	if (!f.isopen) return "";
	var testo = "";
	while (f.position < f.eof) {
		var pezzo = f.readstring(4096);
		if (!pezzo || !pezzo.length) break;
		testo += pezzo;
	}
	f.close();
	return testo;
}

// Restituisce "larghezza x altezza" se il file è davvero un PNG, altrimenti null.
function misuraPng(relativo) {
	var f = new File(cartelle[0] + relativo, "read");
	if (!f.isopen) return null;
	var b = f.eof >= 24 ? f.readbytes(24) : null;
	f.close();
	if (!b || b.length < 24 || b[0] !== 137 || b[1] !== 80 || b[2] !== 78 || b[3] !== 71) return null;
	return (b[16] * 16777216 + b[17] * 65536 + b[18] * 256 + b[19]) + "x" + (b[20] * 16777216 + b[21] * 65536 + b[22] * 256 + b[23]);
}

// ---- conteggio delle note in un llll scritto in testo ----

// Restituisce -1 se il testo non è un roll o uno score completo.
function contaNote(testo) {
	var pezzi = testo.match(/"(?:[^"\\]|\\.)*"|[\[\]()]|[^\s\[\]()"]+/g);
	if (!pezzi || (pezzi[0] !== "roll" && pezzi[0] !== "score")) return -1;
	var radice = [];
	var pila = [radice];
	for (var i = 1; i < pezzi.length; i++) {
		var p = pezzi[i];
		if (p === "[" || p === "(") {
			var nuova = [];
			pila[pila.length - 1].push(nuova);
			pila.push(nuova);
		} else if (p === "]" || p === ")") {
			pila.pop();
			if (!pila.length) return -1;
		} else pila[pila.length - 1].push(p);
	}
	if (pila.length !== 1) return -1;
	var totale = 0;
	for (var v = 0; v < radice.length; v++)
		if (radice[v] instanceof Array && radice[v][0] instanceof Array) totale += note(radice[v]); // le altre liste sono l'intestazione
	return totale;
}

function numero(x) { return typeof x === "string" && /^[-+]?\d/.test(x); }
function altezza(x) { return numero(x) || (typeof x === "string" && /^[A-Ga-g][#bxqd^v]*-?\d+/.test(x)); }

function note(lista) {
	var n = 0;
	var accordo = numero(lista[0]);
	for (var i = 0; i < lista.length; i++) {
		if (!(lista[i] instanceof Array)) continue;
		if (accordo) {
			if (altezza(lista[i][0])) n++;
		} else if (lista[i][0] !== "leveltype") n += note(lista[i]);
	}
	return n;
}
