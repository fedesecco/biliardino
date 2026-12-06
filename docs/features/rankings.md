# Classifica generale e classifica mensile

Documento canonico del prefisso `RANK`; [indice SpecLedger](../README.md). La pagina `/classifiche` è `AnalyticsPage`; `RankingPage` è incorporata nella card globale, non una seconda rotta pubblica autonoma.

## Stato della ricostruzione

Tutti i record hanno **Type: Requirement**, **Status: Accepted**, **Implementation: Implemented**, salvo RANK-002, RANK-003 e RANK-004. Baseline e decisioni del proprietario del 2026-11-13 in [open-questions.md](../open-questions.md). Evidenza dal sorgente e dalle asserzioni ispezionate; esecuzioni in [verification.md](../verification.md), non verifica SQL o visuale.

Inherits: [GEN-001](../general.md) per il calendario Europe/Rome, [GEN-002](../general.md) per errori/caricamento osservati, [GEN-003](../general.md) e [accesso](access.md) per navigazione e consultazione. Architecture: [ARCH-002](../architecture.md). Premi persistenti, parti dell'avatar e riconoscimenti sono definiti in [AWARD](awards-avatars.md), non dalla posizione visiva di una card.

## RANK-001 — Statistiche globali comprensive dello storico

La graduatoria deriva dalla vista `player_statistics`, con una riga per ogni giocatore, anche inattivo o senza partite, e non dal solo elenco dei giocatori selezionabili. Per ogni giocatore sono disponibili ELO corrente, partite, vittorie, sconfitte, goal fatti/subiti, differenza reti, percentuale di vittorie, serie corrente e tipo avatar. Non è osservato un filtro temporale per le statistiche globali.

Le partite contano quando il giocatore compare in `match_players`; vittoria e sconfitta si determinano confrontando il punteggio della propria squadra con quello avversario, non richiedendo che il vincitore abbia esattamente 6 goal. Questo include i risultati importati con regole legacy. Senza partite i conteggi, GF−GS e winrate sono zero; il winrate è `100 × vittorie / partite`, arrotondato a un decimale. L'ELO esposto è quello persistito sul giocatore, non una somma calcolata dal componente.

Code: [202610280001_avatar_types.sql](../../supabase/migrations/202610280001_avatar_types.sql), definizione corrente di `player_statistics`; [AppStore](../../apps/web/src/app/core/app-store.service.ts), `loadStatistics`, conversioni numeriche e filtro delle righe prive di ID/nome; [ranking-page.html](../../apps/web/src/app/features/ranking/ranking-page.html), colonne ELO/partite/winrate/GF−GS e riepilogo vittorie/sconfitte. Le partite legacy sono ammesse dalla [migrazione import](../../supabase/migrations/202607230002_import_legacy_history.sql), vincoli `legacy_rules`; formula e replay ELO sono definiti in [ELO-001 ed ELO-003](ratings.md).

Tests: [ranking-page.spec.ts](../../apps/web/src/app/features/ranking/ranking-page.spec.ts) fornisce statistiche simulate; non verifica la vista SQL. Gap: nessuna asserzione SQL individuata per aggregazione, assenza di partite, giocatori inattivi o punteggi legacy. La presenza di fixture numeriche non prova il calcolo del server.

Verification: interrogare in ambiente isolato una rosa con giocatore senza partite, risultati correnti e risultati legacy, e confrontare ogni aggregato con il relativo storico.

## RANK-002 — Soglia di dieci partite e posizione globale

La graduatoria è ordinata per ELO numerico decrescente, senza arrotondare il valore prima del confronto. Sotto 10 partite il giocatore rimane nell'ordine ELO ma non riceve una posizione ufficiale: `—`, stato accessibile `Non classificabile`, scala di grigi e partite mancanti. Da 10 partite è qualificato. I non qualificati non consumano posizioni.

**Pari merito accettato:** fra i soli qualificati, uguale ELO significa stessa posizione e stessi vantaggi; la posizione successiva salta tanti posti quanti sono gli ex aequo. Esempi: `1, 1, 3` e `1, 2, 2, 4`, non `1, 1, 2`. Un non qualificato intercalato non modifica il conteggio. L'ID crescente può stabilizzare la presentazione degli ex aequo, ma non separarne posizione o vantaggi.

Code: [globalRankingRows](../../apps/web/src/app/core/global-ranking.ts), `AppStore.globalRanking` e [RankingPage](../../apps/web/src/app/features/ranking/ranking-page.ts).

Tests: `ranking-page.spec.ts` esercita soglia, non qualificati intercalati, pari merito e salto delle posizioni.
Verification: soglie 0/9/10, pari merito in prima/seconda/terza posizione, non qualificati intercalati e confronto coerente con medaglie e anteprima. Il verde del test senza parità non dimostra conformità al nuovo chiarimento.

## RANK-003 — Pelle dell'avatar per le prime tre posizioni

La posizione ufficiale [RANK-002](#rank-002--soglia-di-dieci-partite-e-posizione-globale) assegna la pelle oro alla posizione 1, argento alla 2 e bronzo alla 3, anche a pari merito. Con `1, 1, 3` due giocatori hanno la pelle oro e uno bronzo, nessuno argento. Gli inattivi restano eleggibili da dieci partite.

È uno stato corrente della pelle, del bordo e del nome, non un trofeo. Nei riconoscimenti e nelle parti distintive si chiama «Badge di classifica» (AWARD-006/007). Il limite di tre persone nell'anteprima non limita i beneficiari.

Code: `AppStore.globalMedals` e `globalMedalFor` applicano RANK-002. Descrizioni in `GLOBAL_MEDAL_DETAILS` ([recognitions.ts](../../apps/web/src/app/core/recognitions/recognitions.ts)).

Tests: `app-store-live.spec.ts` esercita le medaglie con pari ELO, diverso numero di partite e soglia.

Verification: verificare il computed e un consumatore reale su parità e soglie, non soltanto un mock che restituisce già il colore atteso.

## RANK-004 — Due card espandibili e anteprime

`/classifiche` presenta due card, globale e mensile, inizialmente chiuse e apribili/chiudibili indipendentemente nella stessa pagina, senza navigazione. Quando una card è aperta la sua anteprima scompare e compare la graduatoria completa; la card opposta mantiene il proprio stato. Trigger, regioni e pannelli usano `aria-expanded`, `aria-controls`, `aria-hidden` e `inert` per i contenuti chiusi.

L'anteprima globale mostra **soltanto i primi tre giocatori qualificati**, non le prime tre posizioni complete: il proprietario ha scelto di troncare a tre persone anche se un gruppo di ex aequo prosegue. Le posizioni e i vantaggi mostrati restano quelli ufficiali RANK-002/RANK-003 (ad esempio 1, 1, 3), non il numero della card. Per stabilizzare il taglio di un pareggio si usa ID crescente, senza cambiare il pari merito. Le righe complete aprono il profilo; le anteprime appartengono al pulsante di espansione, non sono link individuali.

I titoli sono «Classifica generale» e «Classifica mensile». Su mobile, quando una card è aperta, l'intestazione con i suoi comandi resta in cima durante lo scorrimento della card e lascia il posto alla successiva.

Non ci sono immagini dei trofei nelle card. L'icona dorata della globale, accanto al filtro, apre un unico dialog con le tre opere annuali ingrandite, non interattive, e il conto alla rovescia condiviso. L'icona è visibile tutto l'anno se esistono opere registrate per l'anno corrente di Roma (GEN-001). I trofei assegnati negli anni precedenti rimangono in vetrina e nelle bacheche (AWARD-009/010).

L'icona dorata della mensile apre il trofeo del mese in qualunque giorno, usando la coppa segnaposto se manca l'illustrazione (AWARD-004). Le icone non espandono né chiudono la classifica. Il dettaglio mostra l'opera grande e il conto alla rovescia previsto: per il mensile, il primo del mese seguente alle 03:05 UTC secondo lo schedule GMT verificato; per l'annuale, la mezzanotte di Roma prevista da AWARD-010. Scaduto il timer, il dettaglio distingue un trofeo assegnato da un'assegnazione non pubblicata.
Il dialog si chiude cliccando sullo sfondo esterno o premendo `Escape` e non mostra un pulsante di chiusura.

Code: [AnalyticsPage](../../apps/web/src/app/features/analytics/analytics-page.ts), `globalLeaders`, `globalRankingOpen`, `monthlyRankingOpen`, `monthlyStandings`, `monthlyLeaders`; [template](../../apps/web/src/app/features/analytics/analytics-page.html), card, `app-ranking-page [embedded]`, pannelli.

Tests: [analytics-page.spec.ts](../../apps/web/src/app/features/analytics/analytics-page.spec.ts):

- `shows both ranking cards collapsed initially`: due card chiuse e `aria-hidden`.
- `opens and closes the complete global ranking without navigating`: toggle, link al profilo, anteprima rimossa/ripristinata e URL immutato.
- `opens and closes the monthly ranking without navigating`: due righe mensili e toggle senza navigazione.
- `previews the first three monthly standings rather than the global ELO order`: ordine mensile separato dal globale e anteprima arrotondata all'intero.

- [trophies.spec.ts](../../apps/web-e2e/src/trophies.spec.ts) verifica il dialog annuale con tre medaglie non interattive, un solo timer e chiusura dal backdrop.

Gap: anteprima globale con meno di dieci partite, tastiera/focus dei pannelli, stati vuoti/errori e comportamento su aggiornamenti realtime mentre una card è aperta.

Verification: espansione con dati qualificati/non qualificati, tre persone a pari ELO e un quarto escluso dall'anteprima ma con gli stessi vantaggi, senza navigazione.

## RANK-005 — Classifica mensile sul saldo ELO del mese di Roma

Inherits: [GEN-001](../general.md).

Il server raggruppa per giocatore e mese di `matches.played_at` in Europe/Rome, somma tutti gli `elo_delta` e arrotonda a due decimali. Solo chi ha partecipato almeno una volta nel mese ha una riga. Non sono osservate soglie di dieci partite, esclusioni degli inattivi o esclusioni dei saldi nulli/negativi dalla graduatoria mensile.

La vista corrente assegna posizioni uniche con `row_number()`, ordinando per saldo ELO decrescente e poi per ID del giocatore crescente. Un pareggio nel saldo non produce ex aequo. Lo store richiede soltanto il mese corrente calcolato con `romeMonthKey(new Date())`; la pagina usa il mese della prima riga, o il mese di Roma corrente se non ci sono righe. Risultati per un giocatore non presente nelle statistiche vengono omessi dalla visualizzazione, senza ricalcolare il `rank` server.

Il saldo positivo mostra `+`; l'anteprima è arrotondata all'intero, la tabella espansa espone fino a due decimali e l'unità ELO. La disponibilità dell'illustrazione non condiziona il calcolo della classifica ([AWARD-004](awards-avatars.md)). I volti temporanei e la finalizzazione del premio sono regole diverse ([AWARD-001](awards-avatars.md), [AWARD-003](awards-avatars.md)).

Confine temporale: `loadMonthlyAwards` sceglie il mese al momento della richiesta; non è presente un timer dedicato al cambio mese nel costruttore dello store. Refresh iniziale, variazioni di giocatori/partite e aggiornamenti `monthly_champions` ricaricano i dati. Non viene rivendicato un aggiornamento automatico esatto a mezzanotte per una pagina lasciata immobile.

Code: [202609280002_unique_monthly_ranks.sql](../../supabase/migrations/202609280002_unique_monthly_ranks.sql), `monthly_elo_rankings`; `AppStore.loadMonthlyAwards`, `subscribeToChanges`; `AnalyticsPage.monthStart`, `toAwardStanding`, `monthlyStandings`.

Tests: `previews the first three monthly standings rather than the global ELO order` include una riga di un altro mese che non appare, saldi negativi e valori decimali. Gli artwork usano mesi simulati nei test; nessun caso controlla la query reale, gli aggregati SQL, uno spareggio server o il passaggio di mese.

Verification: integrazione SQL/client con timestamp al confine del mese, parità del saldo, inattivi e aggiornamento della pagina a cavallo del mese; non inferire esito dall'helper del calendario isolato.


## RANK-006 — Filtro dei non qualificati nella classifica generale

Accanto al titolo della classifica generale, un controllo con icona consente di nascondere e ripristinare chi non ha raggiunto dieci partite. All'apertura della pagina il filtro è attivo e questi giocatori sono nascosti nell'elenco completo; l'utente può disattivarlo per mostrarli. Il controllo non apre né chiude la card, non cambia posizioni, riconoscimenti o classifica mensile, e comunica lo stato anche senza affidarsi al colore.

Verification: passaggio tra lista completa e soli qualificati, soglia 9/10, assenza di qualificati e indipendenza dall'espansione.

## Decisioni accettate

Il pari merito globale condivide posizione e vantaggi. L'anteprima mostra solo qualificati e si limita a tre persone anche se tronca un gruppo.

Restano confermati inattivi inclusi, soglia dieci solo nella generale, classifica mensile per saldo senza soglia e **posizioni mensili uniche** con spareggio per ID. Il chiarimento dei pari merito riguarda la classifica generale, non introduce co-vincitori mensili. Nessuna garanzia di aggiornamento esatto a mezzanotte è dedotta dalla presenza di Realtime.

## Storia, senza autorità concorrente

- [CHANGELOG 1.0.0](../../CHANGELOG.md): classifica ELO e statistiche, compreso grafico ELO/vittorie per colore allora presenti. Non prova che quelle visualizzazioni siano ancora attive; non compaiono nei template attuali ispezionati.
- [202607230003_legacy_statistics.sql](../../supabase/migrations/202607230003_legacy_statistics.sql): passaggio da vittoria esattamente a 6 al confronto dei punteggi, conservato nella vista corrente.
- [CHANGELOG 1.3.0](../../CHANGELOG.md): soglia dieci partite e rimozione della statistica vittorie per colore.
- [CHANGELOG 1.3.1](../../CHANGELOG.md): unificazione delle sezioni e pagina globale allora dedicata; lo stato corrente 1.8.0 è l'espansione incorporata descritta in RANK-004.
- [Migrazione premi iniziale](../../supabase/migrations/202608050002_monthly_elo_champions.sql): `dense_rank` mensile, sostituito da `row_number` nella migrazione del 28 settembre. [CHANGELOG 1.4.0](../../CHANGELOG.md) registra posizioni uniche e rimozione della classifica settimanale; la storia dei riconoscimenti è in [AWARD](awards-avatars.md).

## Limiti di verifica

Ispezionati componenti ranking/analytics, template, test, calcoli/store pertinenti e tutte le versioni individuate delle viste statistiche e classifica mensile. Nessun database live, job cron o rendering nel browser è stato esercitato. I test di pagina simulano lo store; copertura SQL e assegnazione globale reale restano distinte e non accertate da quei test.
