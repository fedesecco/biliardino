# Partita condivisa — PLAY

## Ambito e provenienza

Baseline retrospettiva approvata dal proprietario il 2026-11-13; decisioni in [open-questions.md](../open-questions.md). Tutti i record hanno **Type: Requirement; Status: Accepted; Implementation: Implemented**, salvo gli scostamenti espliciti sotto. Evidenza: ispezione del sorgente e dei test, non conferma dello schema distribuito; esecuzioni in [verification.md](../verification.md).

Fonti: `apps/web/src/app/core/app-store.service.ts` (`startPlay`, `changePlay`, `applyActivePlay`, `synchronizePlay`, `subscribeToPlayChanges`, `retryPlaySync`, `assertPlayWritable`), `apps/web/src/app/features/play/play-page.ts` e `.html`, `supabase/migrations/202611050001_shared_active_play.sql` (`active_play`, `start_play`, `mutate_play`). Per composizione squadre: [PICK](team-selection.md); calcoli e statistiche: [ELO](ratings.md); archivio e cancellazione: [HIST](history.md). Permessi: [AUTH](access.md), senza ridefinirne qui la politica. Eredita [GEN-002 e GEN-003](../general.md); confine RPC: [ARCH-002](../architecture.md).

## PLAY-001 — Un solo tavolo condiviso

Esiste uno slot `active_play` identificato da `id=true`, con revisione non negativa e fasi `selection`, `playing`, `confirming`, `correcting`. In selezione non esistono round, squadre o punti; nelle altre fasi esistono un `round_id` e due giocatori per colore. I candidati non schierati costituiscono la panchina. In UI la partita attiva è mostrata solo all'utente riconosciuto da AUTH; la lettura SQL dello slot è invece pubblicamente concessa dalla migrazione: il nascondimento UI **non** è una garanzia di riservatezza.

Code: tabella `active_play`, `AppStore.playDraft`, `playScore`, `playConfirming`. Tests: `app-store-live.spec.ts`, «loads an already running game including the shared bench and preferences» verifica squadre, panchina e preferenze da snapshot simulato; «does not read or subscribe to a game while logged out, including reconnect events» verifica il client, non RLS/grant reali. Il proprietario conferma la lettura pubblica API e il solo nascondimento UI: autorità [AUTH-005](access.md).

## PLAY-002 — Avvio e selezione locale

Prima dell'avvio le scelte sono locali all'istanza dello store e sopravvivono alla navigazione, non sono una bozza persistita condivisa. Sono modificabili dall'utente AUTH anche mentre lo snapshot iniziale è in attesa o offline, ma non durante un comando pendente. L'avvio richiede almeno quattro selezionati e connessione sincronizzata. `start_play` riceve candidati, preferenze, modalità e revisione attesa; accetta solo la fase `selection`, array monodimensionali non nulli, candidati distinti/non nulli, almeno quattro, esistenti e attivi, preferenze distinte e modalità non nulla. La compatibilità delle preferenze e il sorteggio seguono PICK-001–PICK-004. All'esito crea un nuovo UUID di round, squadre e 0–0, passa a `playing`, incrementa la revisione.

Un errore non scarta deliberatamente la selezione locale; lo store tenta una risincronizzazione e propaga l'errore alla pagina. Una partita già iniziata altrove viene recuperata senza sovrascriverla. Code: `PlayPage.canSelect`, `canCreateTeams`, `createTeams`; `start_play`. Tests: `play-page.spec.ts`, «shows editable player selection while the shared snapshot loads, then opens an active game», «keeps pre-start selections local across navigation», «keeps local selection editable offline but disables team creation until reconnected», «shows start errors without discarding the local selection» controllano DOM, conteggi, disabilitazioni e messaggio, con store simulato.

## PLAY-003 — Segnapunti e correzione
Implementation: Partially implemented


Ogni punteggio rimane tra 0 e 6 e il 6–6 è vietato. Un goal è ammesso solo in `playing` o `correcting`; raggiungere 6 porta a `confirming`, senza richiedere due reti di scarto. In conferma la UI mostra una dialog col risultato e le azioni Conferma, Correggi, Cambia. `correct` è ammesso solo da `confirming` e apre `correcting` **senza abbassare i punti**. `undo` sottrae uno al colore indicato, rifiuta valori negativi e, se rimuove l'ultimo 6 in conferma, passa a `correcting`; annullare un punto della squadra perdente può invece lasciare la conferma aperta. La UI non aggiunge punti durante `confirming`, non supera 6 e non sottrae da zero.

Un risultato finale valido deve poter essere riconfermato dopo «Correggi», anche senza cambiamenti al punteggio: non occorre togliere e riaggiungere artificialmente il sesto goal. **Scostamento attuale:** `finish` è consentito soltanto da `confirming`, mentre `correct` mantiene 6–4 ma passa a `correcting`; manca il percorso di riconferma diretta. L'intento è stato deciso dal proprietario; nessun fix applicativo è incluso nell'adozione.

Code: `mutate_play`, vincoli tabella, `PlayPage.addGoal`, `removeGoal`, `correctScore`, `confirmMatch`. Tests: «renders shared game, score, correction and cancellation state from the store» verifica rendering di stati iniettati, **non** queste transizioni SQL. Mancano prove backend automatiche dei confini 0, 6, 6–6 e di tutti gli archi di fase.

## PLAY-004 — Conferma, giro successivo e annullamento
Status: Superseded
Superseded by: PLAY-007

Il contratto precedente tentava una nuova estrazione automatica dopo il salvataggio. Dalla release 1.9 il proprietario richiede il ritorno alla selezione, senza un nuovo giro automatico.

## PLAY-005 — Concorrenza e idempotenza circoscritta

`start_play` e `mutate_play` bloccano lo stesso slot con `FOR UPDATE`. Ogni modifica accettata aumenta `revision`. Round o revisione obsoleti restituiscono HTTP `409` (SQLSTATE `PT409`), senza retry automatico di PostgREST; input/fase non validi mantengono `22023`, utente non autorizzato `42501`. Non esiste fusione automatica di due goal concorrenti: il comando obsoleto viene rifiutato e il client recupera lo stato server, senza applicazioni ottimistiche. Il precedente SQLSTATE `40001` innescava retry indefiniti in PostgREST 14.

Solo `finish` ha una deduplicazione esplicita: se esiste una partita con `source_round_id` richiesto, restituisce lo slot corrente prima del controllo round/revisione, anche se un altro giro è già iniziato. Il vincolo unico completa questa protezione. Non vale per goal, undo, cancel o start; cancellare la partita rimuove anche il riferimento usato per riconoscere un vecchio finish. Le autorizzazioni e la chiusura dei vecchi RPC diretti appartengono ad AUTH.

Code: [migrazione dei conflitti sulle RPC](../../supabase/migrations/20261119185013_stop_stale_play_rpc_retries.sql). Evidenza del rilascio: [verifiche](../verification.md).

Tests: `app-store-live.spec.ts`, «rejects a stale command and displays the authoritative score instead of optimistic data» verifica risincronizzazione con errore simulato; `play-page.spec.ts`, «does not change the score optimistically while a command is pending» verifica punti invariati e pulsanti disabilitati. Mancano test reali su due transazioni concorrenti, doppio finish, retry dopo nuovo giro/cancellazione e rollback completo.

## PLAY-006 — Recupero e disconnessione

Il client abilita mutazioni solo dopo conferma della sottoscrizione database Realtime e lettura dello snapshot; il solo socket `joined`/`SUBSCRIBED` non basta. Applica esclusivamente revisioni maggiori, ignorando snapshot/eventi vecchi o uguali. Recupera lo stato al ritorno visibile e alla nuova sottoscrizione; offline/interruzione disabilitano le modifiche ma conservano l'ultima partita visibile. Il retry esplicito rimuove e ricrea il canale, impedendo rientri sovrapposti. Gli epoch impediscono a risposte tardive dopo logout o perdita connessione di riabilitare modifiche. Logout rimuove canale e stato condiviso dal client.

La UI presenta errore e retry anche nella dialog finale, senza nascondere la partita; la selezione iniziale rimane visibile durante l'attesa. Code: costruttore AppStore, `synchronizePlay`, `retryPlaySync`, `subscribeToPlayChanges`, `applyActivePlay`, template gioco. Tests: tutti i casi di `app-store-live.spec.ts` ispezionati, compresi «does not replace a newer realtime score with a delayed initial snapshot», «does not confuse a joined socket with an active database subscription», «does not unlock editing when a snapshot completes after the connection was lost», «clears the game on logout and ignores late events and pending snapshots»; `play-page.spec.ts` verifica anche gioco read-only sia normale sia in conferma e retry. Sono simulazioni del client, non prova di consegna Realtime o resilienza multi-dispositivo reale.

## PLAY-007 — Conferma e ritorno alla selezione

Supersedes: PLAY-004

Confermare registra il risultato con `source_round_id` e aggiorna ELO, serie e priorità nella stessa transazione. Poi torna alla selezione, senza estrarre automaticamente. Lo slot conserva candidati, preferenze e modalità, mentre round, squadre e punteggio sono azzerati. Un nuovo avvio è esplicito e segue PLAY-002. `cancel` torna alla stessa selezione senza salvare. Il client ripristina la rosa quando esce dalla partita.

Restano notifica, aggiornamento dei dati e rilevamento dei riconoscimenti dopo il salvataggio. Una disattivazione successiva all'avvio non dovrebbe perdere il risultato già giocato: `record_match` richiede ancora i partecipanti attivi; questo limite preesistente è separato dalla rimozione del sorteggio automatico.

Implementation: Partially implemented
Code: `mutate_play` nella migrazione `202611280001_play_round_controls.sql`, `AppStore.changePlay`, `applyActivePlay`. Tests: `app-store-live.spec.ts`.

## PLAY-008 — Comandi a punteggio zero

A 0–0, la schermata della partita attiva offre «Scambia squadre» al centro e «Ri-estrai» in alto a destra. Fuori dallo 0–0 entrambi i comandi sono nascosti e il server li rifiuta. Valgono le autorizzazioni e la concorrenza di PLAY-005/PLAY-006.

«Scambia squadre» inverte i colori delle due coppie del giro corrente senza alterare candidati, preferenze o modalità. «Ri-estrai» avvia un nuovo giro 0–0 nello stesso slot con gli stessi candidati, preferenze originali e modalità, riapplicando PICK-002/PICK-003; il risultato può coincidere. Nessuno dei comandi registra una partita o modifica le priorità. Se la nuova estrazione fallisce, il giro corrente resta intatto.

Code: `mutate_play` nella migrazione `202611280001_play_round_controls.sql`, `AppStore.changePlay`, `PlayPage`. Tests: `play-page.spec.ts`.

## Storia e limiti

- `CHANGELOG.md` 1.1.0 descrive conservazione durante navigazione; 1.8.0 introduce sincronizzazione e recupero dopo reload. La bozza iniziale rimane locale (PLAY-002).
- Restano parziali la riconferma di PLAY-003 e il salvataggio con un partecipante disattivato di PLAY-007.
- Lacune di verifica: integrazione SQL con AUTH, sequenze di fasi, rollback, gare fra comandi e due browser reali. Le esecuzioni disponibili sono separate dalle prove mancanti in [verification.md](../verification.md).
