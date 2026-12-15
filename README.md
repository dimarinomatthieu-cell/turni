# I miei turni

App per il telefono (PWA): carichi il PDF del piano dei turni, scegli il tuo nome e i turni vanno nel calendario del telefono.

- **Funziona offline.** Il PDF viene letto dal telefono e non viene inviato a nessuno.
- **Per tutti.** Ognuno scrive il proprio nome; se non viene trovato, l'app mostra i nomi presenti nel piano.
- **Calendario.** Crea un file `.ics`: su iPhone "Aggiungi tutti", su Android si apre con il calendario Samsung o Google.
- **Android:** dal PDF ricevuto (WhatsApp, email…) puoi fare *Condividi → I miei turni*.
- **Codici.** Gli orari dei codici si impostano in *Impostazioni e codici turno*. Le caselle mai viste vengono mostrate una volta per dire che codice sono, poi l'app le ricorda.

I dati (nome, impostazioni, ultimi turni) restano solo nel telefono, in `localStorage`. Nel repository non ci sono piani turni né dati personali.

Piani supportati: PDF esportati da POLYPOINT / PEP (nomi e date come testo, caselle come piccole immagini).

Sito: https://dimarinomatthieu-cell.github.io/turni/ (GitHub Pages dal branch `main`, cartella root).

`vendor/` contiene [pdf.js](https://github.com/mozilla/pdf.js) 3.11.174 (licenza Apache 2.0, vedi `vendor/LICENSE-pdfjs.txt`).
