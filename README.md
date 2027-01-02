# Boccaccio

App personale sul Decameron. Si apre dal link di GitHub Pages e si installa su Android, iPhone, Windows e Mac.

Questo archivio contiene soltanto la struttura vuota. Testi, note, commenti ed esercizi stanno in un archivio GitHub privato e non vanno mai copiati qui. L'app li legge con una chiave che resta sul dispositivo. La chiave del docente apre `boccaccio-dati`, con tutti i contenuti. La chiave della classe apre in sola lettura `boccaccio-dati-allievi`, che contiene i contenuti preparati per la classe. Quando si installa l'app, la chiave resta anche dentro la sua icona, così dopo la pulizia dei dati del browser l'app si riapre da sola.

## Primo accesso

La schermata iniziale spiega come creare la chiave, una volta sola. Il telefono si collega poi dal computer, con «Collega il mio telefono». Gli allievi entrano con il codice o con il link della pagina «Accesso per la classe».

Per togliere la chiave da un dispositivo si preme «Esci» e si disinstalla l'app.

Alla scadenza della chiave se ne crea una nuova. Se perdi un dispositivo, elimina la chiave su GitHub, in Settings, Developer settings, Personal access tokens.

## Testo ridotto

Nella pagina del testo di Proemio e Introduzione l'interruttore «Testo ridotto» mostra soltanto i passi scelti per la classe. Il codice è in `ridotto.js`. I passi, i numeri di riga e il riassunto stanno negli archivi privati, in `dati/testi/inizio-ridotto.json`.
