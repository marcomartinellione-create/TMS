# Modello delle leghe: parametri e controlli

> Generato da `node tools/leghe/genera.js`: non modificare a mano. Il metodo è in `LEGGIMI.md`.

## Pesi della mescolanza (adulti occidentali, stesso sesso)

| sesso | non allenati (N) | allenati con sovraccarichi (G) | powerlifter in gara (P) |
|---|---|---|---|
| M | 70,6 % | 29,3 % | 0,0199 % |
| F | 77,5 % | 22,4 % | 0,0113 % |

## Non allenati: norme Cooper della panca (kg/peso corporeo), una lognormale per fascia d'età

| sesso | età | peso nella popolazione | mediana | σ (log) | R² |
|---|---|---|---|---|---|
| M | 18-19 | 2,7 % | 1,124 | 0,252 | 0,992 |
| M | 20-29 | 14,2 % | 1,074 | 0,247 | 0,999 |
| M | 30-39 | 16,3 % | 0,933 | 0,221 | 1,000 |
| M | 40-49 | 17,4 % | 0,843 | 0,211 | 0,998 |
| M | 50-59 | 17,8 % | 0,749 | 0,209 | 1,000 |
| M | 60+ | 31,6 % | 0,684 | 0,201 | 0,997 |
| F | 18-19 | 2,4 % | 0,618 | 0,230 | 0,989 |
| F | 20-29 | 12,6 % | 0,649 | 0,257 | 0,993 |
| F | 30-39 | 14,8 % | 0,568 | 0,228 | 0,999 |
| F | 40-49 | 16,2 % | 0,518 | 0,234 | 0,996 |
| F | 50-59 | 17,0 % | 0,461 | 0,231 | 0,995 |
| F | 60+ | 37,0 % | 0,445 | 0,287 | 0,974 |

## Palestra (G) e powerlifter (P): μ(peso) = a + b·x + c·x², con x = ln(peso); σ unica

Scarto = differenza fra i percentili pubblicati e il modello, in % del valore, sulle classi chiuse: mediana, 90° percentile e massimo dal 50° percentile in su (la parte che decide le leghe alte). Le classi aperte restano fuori dall'adattamento.

| alzata | sesso | gruppo | persone | a | b | c | σ | R² di μ | scarto mediano | 90° scarto | massimo da p50 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| squat | M | G | 387.047 | -15,248 | 8,393 | -0,872 | 0,256 | 0,999 | 2,8 % | 5,6 % | 7,0 % |
| squat | M | P | 348.018 | -11,397 | 6,843 | -0,696 | 0,187 | 0,997 | 2,5 % | 6,0 % | 8,2 % |
| squat | F | G | 23.346 | -8,668 | 5,520 | -0,576 | 0,287 | 0,975 | 3,3 % | 9,8 % | 11,1 % |
| squat | F | P | 145.879 | -15,720 | 9,263 | -1,044 | 0,217 | 0,950 | 3,2 % | 7,2 % | 9,7 % |
| bench-press | M | G | 397.825 | -16,824 | 8,968 | -0,935 | 0,222 | 0,999 | 2,2 % | 5,7 % | 6,5 % |
| bench-press | M | P | 436.180 | -9,355 | 5,696 | -0,561 | 0,199 | 0,998 | 2,5 % | 6,1 % | 14,8 % |
| bench-press | F | G | 23.158 | -18,431 | 10,008 | -1,118 | 0,267 | 0,972 | 2,9 % | 8,2 % | 14,9 % |
| bench-press | F | P | 177.690 | -13,417 | 7,940 | -0,893 | 0,255 | 0,954 | 2,5 % | 6,0 % | 9,3 % |
| deadlift | M | G | 370.892 | -18,018 | 9,752 | -1,028 | 0,240 | 0,998 | 2,8 % | 7,2 % | 7,8 % |
| deadlift | M | P | 356.369 | -10,689 | 6,753 | -0,704 | 0,163 | 0,997 | 2,1 % | 5,5 % | 7,9 % |
| deadlift | F | G | 21.388 | -10,269 | 6,315 | -0,663 | 0,274 | 0,984 | 2,5 % | 13,0 % | 18,7 % |
| deadlift | F | P | 153.153 | -12,326 | 7,828 | -0,885 | 0,187 | 0,971 | 2,0 % | 5,9 % | 8,9 % |
| front-squat | M | G | 96.552 | -15,120 | 8,297 | -0,869 | 0,251 | 0,977 | 3,6 % | 7,3 % | 7,4 % |
| front-squat | F | G | 7854 | 1,901 | 0,526 | 0,000 | 0,264 | 0,952 | 3,2 % | 12,6 % | 14,5 % |
| sumo-deadlift | M | G | 56.523 | -15,298 | 8,631 | -0,910 | 0,257 | 0,992 | 3,0 % | 8,4 % | 9,0 % |
| sumo-deadlift | F | G | 5654 | 3,326 | 0,300 | 0,000 | 0,271 | 0,644 | 3,5 % | 11,3 % | 22,3 % |
| power-clean | M | G | 37.054 | -10,701 | 6,205 | -0,632 | 0,226 | 0,987 | 2,4 % | 8,5 % | 9,0 % |
| power-clean | F | G | 3151 | 0,821 | 0,739 | 0,000 | 0,241 | 0,906 | 4,9 % | 12,2 % | 20,4 % |
| incline-bench-press | M | G | 111.583 | -13,421 | 7,356 | -0,752 | 0,219 | 0,995 | 2,3 % | 5,8 % | 6,3 % |
| incline-bench-press | F | G | 4283 | 0,560 | 0,740 | 0,000 | 0,269 | 0,898 | 4,0 % | 23,4 % | 25,4 % |
| overhead-press | M | G | 378.460 | -14,313 | 7,654 | -0,789 | 0,211 | 0,999 | 2,2 % | 5,1 % | 5,9 % |
| overhead-press | F | G | 20.299 | -18,345 | 9,859 | -1,109 | 0,230 | 0,965 | 3,3 % | 11,2 % | 11,6 % |
| push-press | M | G | 29.762 | -11,903 | 6,669 | -0,678 | 0,213 | 0,990 | 3,0 % | 9,6 % | 11,9 % |
| push-press | F | G | 3558 | 0,607 | 0,758 | 0,000 | 0,269 | 0,967 | 5,5 % | 9,5 % | 23,9 % |
| snatch-press | M | G | 12.426 | 0,039 | 0,892 | 0,000 | 0,232 | 0,980 | 2,2 % | 8,2 % | 12,7 % |
| snatch-press | F | G | 1105 | 1,139 | 0,545 | 0,000 | 0,240 | 0,709 | 7,8 % | 24,0 % | 34,5 % |
| dip | M | G | 126.100 | -7,119 | 4,681 | -0,448 | 0,160 | 0,999 | 1,0 % | 3,7 % | 7,6 % |
| dip | F | G | 4886 | 2,184 | 0,495 | 0,000 | 0,199 | 0,737 | 5,5 % | 12,0 % | 13,5 % |
| chin-up | M | G | 181.897 | -6,891 | 4,569 | -0,440 | 0,134 | 0,998 | 0,7 % | 3,4 % | 6,8 % |
| chin-up | F | G | 9401 | 1,188 | 0,721 | 0,000 | 0,150 | 0,993 | 3,8 % | 9,0 % | 9,0 % |
| pull-up | M | G | 191.049 | -11,093 | 6,506 | -0,663 | 0,137 | 0,998 | 1,3 % | 4,8 % | 13,5 % |
| pull-up | F | G | 9358 | 1,737 | 0,586 | 0,000 | 0,160 | 0,912 | 4,3 % | 10,6 % | 9,8 % |
| pendlay-row | M | G | 199.837 | -16,582 | 8,840 | -0,925 | 0,241 | 0,996 | 2,1 % | 5,2 % | 6,5 % |
| pendlay-row | F | G | 9097 | 1,098 | 0,649 | 0,000 | 0,263 | 0,849 | 3,0 % | 8,8 % | 9,0 % |

## Prove a campione: percentuale della popolazione, punteggio e lega

**Panca piana — uomo di 80 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 40 | 1,7 % | 1 | 6 | legno |
| 60 | 28,4 % | 1 | 97 | legno |
| 80 | 62,5 % | 3 | 241 | bronzo |
| 100 | 84,8 % | 7 | 354 | argento |
| 120 | 95,3 % | 21 | 507 | platino |
| 140 | 98,8 % | 85 | 638 | diamante |
| 160 | 99,7 % | 390 | 741 | campione |
| 180 | 100,0 % | 2100 | 832 | titano |
| 200 | 100,0 % | 25.317 | 940 | olimpico |

**Squat — uomo di 80 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 60 | 5,9 % | 1 | 18 | legno |
| 80 | 30,9 % | 1 | 107 | legno |
| 100 | 57,8 % | 2 | 224 | bronzo |
| 120 | 76,9 % | 4 | 309 | argento |
| 140 | 88,6 % | 9 | 385 | argento |
| 160 | 94,9 % | 20 | 496 | oro |
| 180 | 97,9 % | 47 | 592 | platino |
| 200 | 99,2 % | 119 | 662 | diamante |
| 240 | 99,9 % | 883 | 791 | campione |

**Stacco da terra — uomo di 80 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 80 | 12,2 % | 1 | 38 | legno |
| 100 | 35,0 % | 2 | 124 | legno |
| 120 | 57,0 % | 2 | 222 | bronzo |
| 140 | 73,9 % | 4 | 293 | bronzo |
| 160 | 85,5 % | 7 | 359 | argento |
| 180 | 92,6 % | 14 | 443 | oro |
| 200 | 96,5 % | 29 | 538 | platino |
| 240 | 99,3 % | 150 | 678 | diamante |
| 280 | 99,9 % | 936 | 795 | campione |

**Panca piana — donna di 62 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 20 | 4,3 % | 1 | 14 | legno |
| 30 | 34,1 % | 2 | 120 | legno |
| 40 | 68,5 % | 3 | 266 | bronzo |
| 50 | 87,3 % | 8 | 373 | argento |
| 60 | 95,4 % | 22 | 509 | platino |
| 70 | 98,4 % | 64 | 618 | diamante |
| 80 | 99,5 % | 202 | 701 | campione |
| 100 | 100,0 % | 2172 | 833 | titano |
| 120 | 100,0 % | 23.866 | 937 | olimpico |

**Squat — donna di 62 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 40 | 16,5 % | 1 | 53 | legno |
| 50 | 39,9 % | 2 | 146 | legno |
| 60 | 62,1 % | 3 | 240 | bronzo |
| 80 | 87,4 % | 8 | 374 | argento |
| 100 | 96,2 % | 26 | 530 | platino |
| 120 | 98,9 % | 93 | 644 | diamante |
| 140 | 99,7 % | 342 | 733 | campione |
| 160 | 99,9 % | 1285 | 811 | titano |

**Stacco da terra — donna di 62 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 50 | 18,6 % | 1 | 60 | legno |
| 60 | 37,9 % | 2 | 137 | legno |
| 80 | 71,8 % | 4 | 282 | bronzo |
| 100 | 89,0 % | 9 | 389 | argento |
| 120 | 96,1 % | 26 | 527 | platino |
| 140 | 98,7 % | 77 | 630 | diamante |
| 160 | 99,6 % | 240 | 711 | campione |
| 180 | 99,9 % | 775 | 783 | campione |

**Trazioni prone — uomo di 80 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 60 | 12,9 % | 1 | 41 | legno |
| 70 | 27,3 % | 1 | 92 | legno |
| 80 | 41,6 % | 2 | 154 | legno |
| 90 | 54,5 % | 2 | 214 | bronzo |
| 100 | 67,7 % | 3 | 262 | bronzo |
| 110 | 80,2 % | 5 | 325 | argento |
| 120 | 89,6 % | 10 | 395 | argento |
| 140 | 97,9 % | 47 | 591 | platino |

**Military press — uomo di 80 kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)

| kg | più forte di | 1 su | punteggio | lega |
|---|---|---|---|---|
| 30 | 7,4 % | 1 | 23 | legno |
| 40 | 33,6 % | 2 | 118 | legno |
| 50 | 60,1 % | 3 | 232 | bronzo |
| 60 | 79,8 % | 5 | 323 | argento |
| 70 | 91,6 % | 12 | 426 | oro |
| 80 | 97,1 % | 34 | 558 | platino |
| 90 | 99,1 % | 111 | 657 | diamante |
| 100 | 99,7 % | 391 | 741 | campione |

## Dove cominciano le leghe (kg di 1RM)

| alzata | sesso | peso | bronzo | argento | oro | platino | diamante | campione | titano | olimpico |
|---|---|---|---|---|---|---|---|---|---|---|
| squat | M | 80 | 94 | 118 | 143 | 160 | 181 | 211 | 242 | 279 |
| bench-press | M | 80 | 72 | 90 | 108 | 119 | 133 | 151 | 172 | 195 |
| deadlift | M | 80 | 113 | 142 | 171 | 191 | 214 | 247 | 281 | 321 |
| squat | F | 62 | 54 | 68 | 84 | 96 | 110 | 132 | 156 | 191 |
| bench-press | F | 62 | 34 | 43 | 52 | 59 | 68 | 80 | 94 | 113 |
| deadlift | F | 62 | 66 | 83 | 102 | 115 | 132 | 157 | 184 | 223 |
| bench-press | M | 100 | 82 | 102 | 122 | 135 | 150 | 172 | 195 | 221 |
| bench-press | M | 65 | 59 | 73 | 88 | 97 | 108 | 124 | 140 | 159 |

## Controlli del metodo (uomo di 83 kg, panca)

| riferimento | kg | più forte di | lega |
|---|---|---|---|
| mediana di palestra | 92.6 | 79,5 % | argento |
| 90° di palestra | 119.5 | 95,7 % | platino |
| 99° di palestra | 147.3 | 99,4 % | diamante |
| mediana dei powerlifter | 125 | 97,0 % | platino |
| 99° dei powerlifter | 187.5 | 100,0 % | titano |

## Sensibilità (panca, uomo di 80 kg: kg dove comincia la lega)

| variante | bronzo | argento | oro | platino | diamante | campione | titano | olimpico |
|---|---|---|---|---|---|---|---|---|
| modello | 72 | 90 | 108 | 119 | 133 | 151 | 172 | 195 |
| powerlifter ×0,5 | 72 | 90 | 108 | 119 | 133 | 151 | 171 | 194 |
| powerlifter ×2 | 72 | 90 | 108 | 119 | 133 | 152 | 172 | 195 |
| allenati −25 % | 70 | 87 | 105 | 116 | 130 | 149 | 170 | 192 |
| allenati +25 % | 74 | 92 | 110 | 121 | 135 | 153 | 173 | 196 |

# Corsa

## VO2max della popolazione: registro FRIEND, una normale per decennio

Scarto = differenza fra i percentili pubblicati (5°–95°) e la normale, in % del valore: massimo su tutti e massimo dal 50° in su.

| sesso | età | persone | peso nella popolazione | media | dev. standard | R² | scarto massimo | massimo da p50 |
|---|---|---|---|---|---|---|---|---|
| M | 20-29 | 513 | 17,0 % | 47,5 | 11,4 | 0,999 | 2,4 % | 1,0 % |
| M | 30-39 | 963 | 16,3 % | 43,0 | 10,0 | 0,998 | 2,4 % | 1,5 % |
| M | 40-49 | 1327 | 17,4 % | 39,1 | 9,7 | 0,995 | 4,3 % | 3,3 % |
| M | 50-59 | 1078 | 17,8 % | 34,2 | 9,0 | 0,988 | 7,4 % | 4,9 % |
| M | 60-69 | 593 | 15,3 % | 29,6 | 7,9 | 0,994 | 4,8 % | 4,8 % |
| M | 70-79 | 137 | 16,3 % | 26,4 | 7,3 | 0,977 | 11,7 % | 8,3 % |
| F | 20-29 | 410 | 14,9 % | 38,0 | 10,5 | 0,998 | 4,9 % | 1,3 % |
| F | 30-39 | 608 | 14,8 % | 31,2 | 8,1 | 0,993 | 5,5 % | 3,5 % |
| F | 40-49 | 843 | 16,2 % | 28,2 | 7,6 | 0,987 | 7,6 % | 5,5 % |
| F | 50-59 | 805 | 17,0 % | 24,6 | 5,9 | 0,980 | 7,1 % | 5,1 % |
| F | 60-69 | 408 | 15,7 % | 20,8 | 4,9 | 0,993 | 4,6 % | 3,9 % |
| F | 70-79 | 98 | 21,3 % | 18,4 | 3,5 | 0,995 | 3,9 % | 1,0 % |

## Dove cominciano le leghe (VDOT e tempi equivalenti di Daniels)

**Uomini**

| lega | VDOT | 5 km | 10 km | mezza | maratona |
|---|---|---|---|---|---|
| bronzo | 35,9 | 26:24 | 54:50 | 2:01:35 | 4:10:53 |
| argento | 44,6 | 21:58 | 45:34 | 1:41:02 | 3:29:52 |
| oro | 52,7 | 19:03 | 39:31 | 1:27:27 | 3:02:25 |
| platino | 57,5 | 17:40 | 36:39 | 1:21:02 | 2:49:19 |
| diamante | 63,0 | 16:21 | 33:56 | 1:14:57 | 2:36:48 |
| campione | 69,8 | 14:57 | 31:04 | 1:08:30 | 2:23:29 |
| titano | 76,6 | 13:48 | 28:45 | 1:03:17 | 2:12:38 |
| olimpico | 84,6 | 12:40 | 26:25 | 58:05 | 2:01:43 |

**Donne**

| lega | VDOT | 5 km | 10 km | mezza | maratona |
|---|---|---|---|---|---|
| bronzo | 24,3 | 36:26 | 1:15:54 | 2:47:27 | 5:41:13 |
| argento | 31,8 | 29:14 | 1:00:47 | 2:14:40 | 4:36:46 |
| oro | 39,5 | 24:20 | 50:29 | 1:51:58 | 3:51:46 |
| platino | 44,5 | 22:01 | 45:39 | 1:41:12 | 3:30:13 |
| diamante | 50,2 | 19:51 | 41:11 | 1:31:12 | 3:10:01 |
| campione | 57,3 | 17:43 | 36:45 | 1:21:16 | 2:49:47 |
| titano | 64,0 | 16:07 | 33:28 | 1:13:53 | 2:34:36 |
| olimpico | 71,7 | 14:36 | 30:22 | 1:06:57 | 2:20:15 |

## Controllo con le gare (RunRepeat, 35 milioni di arrivi): dove cadono i tempi di chi gareggia

I percentili sono «più veloci di»: il 10 % dei partecipanti chiude sotto quel tempo.

| sesso | distanza | il più veloce | tempo | VDOT | adulti con VO2max più basso | lega |
|---|---|---|---|---|---|---|
| M | 5 km | 1 % | 17:30 | 58,2 | 95,5 % | platino |
| M | 5 km | 10 % | 23:26 | 41,4 | 66,6 % | bronzo |
| M | 5 km | 50 % | 31:28 | 29,1 | 27,8 % | legno |
| M | 10 km | 1 % | 34:24 | 62,0 | 97,6 % | platino |
| M | 10 km | 10 % | 45:11 | 45,0 | 76,1 % | argento |
| M | 10 km | 50 % | 57:15 | 34,1 | 44,2 % | legno |
| M | maratona | 1 % | 2:44:18 | 59,6 | 96,4 % | platino |
| M | maratona | 10 % | 3:22:40 | 46,5 | 79,3 % | argento |
| M | maratona | 50 % | 4:14:29 | 35,3 | 48,0 % | legno |
| M | mezza | 1 % | 1:18:37 | 59,6 | 96,4 % | platino |
| M | mezza | 10 % | 1:40:35 | 44,8 | 75,6 % | argento |
| M | mezza | 50 % | 1:59:48 | 36,5 | 52,1 % | bronzo |
| F | 5 km | 1 % | 21:39 | 45,4 | 95,6 % | platino |
| F | 5 km | 10 % | 28:24 | 32,9 | 77,8 % | argento |
| F | 5 km | 50 % | 37:28 | 23,5 | 46,4 % | legno |
| F | 10 km | 1 % | 41:12 | 50,2 | 98,0 % | platino |
| F | 10 km | 10 % | 53:35 | 36,9 | 86,0 % | argento |
| F | 10 km | 50 % | 1:06:54 | 28,4 | 64,9 % | bronzo |
| F | maratona | 1 % | 3:11:35 | 49,7 | 97,8 % | platino |
| F | maratona | 10 % | 3:49:22 | 40,1 | 90,6 % | oro |
| F | maratona | 50 % | 4:42:09 | 31,0 | 73,0 % | bronzo |
| F | mezza | 1 % | 1:35:55 | 47,4 | 96,8 % | platino |
| F | mezza | 10 % | 1:57:01 | 37,6 | 87,1 % | argento |
| F | mezza | 50 % | 2:24:03 | 29,3 | 67,9 % | bronzo |

## Sensibilità (uomini, 5 km: tempo dove comincia la lega)

| variante | bronzo | argento | oro | platino | diamante | campione | titano | olimpico |
|---|---|---|---|---|---|---|---|---|
| modello (normale) | 26:24 | 21:58 | 19:03 | 17:40 | 16:21 | 14:57 | 13:48 | 12:40 |
| lognormale per decennio | 27:05 | 22:25 | 19:07 | 17:26 | 15:45 | 13:52 | 12:16 | 10:35 |
| popolazione meno in forma (VO2max −10 %) | 28:50 | 24:02 | 20:51 | 19:20 | 17:54 | 16:22 | 15:07 | 13:52 |
| solo adulti dai 18 ai 49 anni | 22:42 | 19:48 | 17:43 | 16:39 | 15:36 | 14:25 | 13:25 | 12:24 |
