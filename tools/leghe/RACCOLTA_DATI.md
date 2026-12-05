# Raccolta dati delle leghe: sempre aperta

Marco, 05/12/2026: «manteniamo aperta, sia per la parte di allenamento con pesi che per cardio, la raccolta dati,
e teniamo gli occhi aperti per nuovi studi o campioni con i quali affinare i dati».

Le leghe non sono mai «finite»: ogni volta che esce un'indagine nuova, un campione più grande o uno studio che
misura meglio la popolazione, si confronta col modello e, se lo migliora, entra in `dati/`.

## Controllo automatico mensile

Dal 05/12/2026 un'attività pianificata dell'app Claude («Leghe TMS: controllo mensile di paper e dati nuovi», il
giorno 1 di ogni mese alle 9) cerca sul web paper, indagini e banche dati nuove su forza e resistenza della
popolazione e scrive l'elenco in `Doc/leghe-controlli/controllo-AAAA-MM.md` (fuori da git). Non scarica e non
cambia nulla: le segnalazioni si guardano insieme. I paper a pagamento li scarica Marco in
`TMS\Documentazione\Da Smistare`.

## Quando arriva un dato nuovo

1. Salvare il file grezzo in `tools/leghe/dati/` (o il paper in `TMS\Documentazione`, nome `Cognome_Anno_titolo`,
   e una riga in `FONTI.md`), con fonte, data di lettura e licenza.
2. Rilanciare `npm run leghe` e confrontare le soglie vecchie e nuove (`MODELLO.md` le elenca).
3. Se una soglia si sposta in modo visibile, dirlo a Marco con i numeri prima di pubblicare.
4. Aggiornare `LEGGIMI.md` (dati, limiti, riferimenti) e la riga «Ultimo controllo» qui sotto.

Le leghe si ricalcolano sempre dai dati grezzi dell'utente: cambiare il modello non tocca nulla di salvato.

## Pesi: fonti in uso, da ricontrollare

| fonte | cosa dà | quando ricontrollare |
|---|---|---|
| FitnessVolt, Strength Standards (API) | percentili palestra e gare, 14 alzate | ogni qualche mese: i campioni crescono |
| OpenPowerlifting | atleti in gara per anno, coda alta | ogni anno (dati aperti) |
| Eurostat EHIS (`hlth_ehis_pe9e`) | quota che fa rafforzamento muscolare | ondata 2025, risultati attesi verso il 2027 |
| Healthy People 2030 / NHIS; Health Survey for England | la stessa quota per USA e Regno Unito | ogni anno |
| Cooper Institute, norme della panca | non allenati per età | nuova edizione delle norme |

Da cercare: studi con massimali **misurati** su campioni casuali della popolazione (oggi il gruppo dei non allenati
viene da una clinica della forma fisica, quindi più forte del vero).

## Corsa: fonti in uso (dal 05/12/2026)

| fonte | file | per cosa |
|---|---|---|
| FRIEND registry, Kaminsky 2015, Tabella 3 | `dati/friend-vo2max.csv` | VO2max per sesso e decennio: la popolazione delle leghe |
| Eurostat demo_pjan 2024, per decenni | `dati/popolazione.json` (`eta_decenni`) | pesi dei decenni |
| RunRepeat, percentili di 35 milioni di arrivi | `dati/runrepeat-gare.csv` | controllo (non entra nel modello) |

Letti il 05/12/2026 (esito in `LEGGIMI.md` §8): FRIEND 2022, Peterman 2020, HUNT (Loe 2013, Aspenes 2011), SHIP (Koch 2009), NHANES (Wang 2010): la popolazione resta FRIEND 2015. Kaminsky 2017 (cicloergometro) è in cartella per le leghe della bici, se un giorno si faranno.
Da cercare: le norme del Cooper Institute sul test di 12 minuti e sulle 1,5 miglia (monografia a pagamento).

## Vogatore: fonti in uso (dal 05/12/2026)

| fonte | file | per cosa |
|---|---|---|
| Concept2, VO2 Max Calculator (dati di F. Hagerman) | pagina web (formula nelle domande frequenti) | dal tempo sui 2000 m al VO2max |
| FRIEND registry, Kaminsky 2015 (come la corsa) | `dati/friend-vo2max.csv` | la popolazione delle leghe |

Letti il 05/12/2026 (esito in `LEGGIMI.md` §9): Hagerman 1978 e 1984, Ingham 2002, Riechman 2002: la formula scelta non sopravvaluta mai; manca un controllo su persone non allenate.
Per un controllo come RunRepeat servirebbero le classifiche Concept2 (tempi sui 2000 m per sesso, età e peso): API con chiave.

## Cardio: altre fonti candidate (nuoto, bici, vogatore)

| fonte | cosa dà | note |
|---|---|---|
| Cooper Institute, norme di 1,5 miglia e 12 minuti | percentili per sesso ed età, popolazione generale | stessa famiglia delle norme della panca; campione più in forma della media |
| FRIEND registry (Kaminsky 2015 e 2017; FRIEND-I 2020; Peterman 2021) | VO2max misurato in laboratorio, percentili per decennio | dato medico solido; il VO2max di laboratorio è più alto del VDOT dei non corridori |
| RunRepeat (35 milioni di arrivi; State of Running) | percentili dei tempi di gara 5 km – maratona | pagine pubbliche, nessun file scaricabile |
| Arrivi delle 5 km USA 2024 (2,2 milioni, Outside) | mediana e fasce per sesso ed età | articolo, non paper |
| parkrun (studi scozzesi, Stirling) | 5 km di gente comune | i risultati sono pubblici, i termini vietano di scaricarli in massa |
| Graduatorie nazionali (Power of 10, FIDAL) | quanti corrono sotto un certo tempo | per la coda alta (Campione, Titano, Olimpico) |
| Concept2, classifiche del vogatore | tempi su 500 m, 2 km, 5 km, 30 min per sesso, peso ed età | API con chiave; termini d'uso da chiarire con Concept2 |
| US Masters Swimming, World Aquatics masters | tempi in vasca | solo chi gareggia: manca la popolazione |
| GoldenCheetah OpenData | potenza (W/kg) di migliaia di ciclisti | licenza da verificare; il TMS oggi non registra i watt |
| Special Eurobarometer 525 (2022) e quello del 2026 | quanti fanno sport e quale | per i pesi dei gruppi (quanti corrono, nuotano, pedalano) |

## Ultimo controllo

- 05/12/2026: raccolta delle fonti cardio candidate (ricerca sul web); nessun dato nuovo per i pesi.
- 05/12/2026: leghe della corsa fatte con FRIEND (popolazione) e RunRepeat (controllo); prossimo il vogatore.
- 05/12/2026: leghe del vogatore fatte con la formula di Concept2 (dati di Hagerman) e la popolazione FRIEND.
- 05/12/2026: letti gli articoli procurati da Marco (FRIEND 2015 e 2022, Peterman, HUNT, SHIP, NHANES, Hagerman, Ingham, Riechman): nessun cambio alle leghe.
