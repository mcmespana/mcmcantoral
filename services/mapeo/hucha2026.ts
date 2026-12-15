/**
 * El mapeo de direcciones de los Villancicos Solidarios 2026 (Edificio Hucha,
 * Castellón, 19/12/2026), tal cual sale de Google Docs → «Descargar →
 * Markdown» (`2026 - Mapeo Edificio Hucha`). Es la semilla que se importa
 * sola al montaje de Villancicos (`semilla.ts`) y el caso de prueba del
 * importador (`__tests__/mapeoImportar.test.ts`).
 */
export const HUCHA_2026_MD = `**Entradas → Banco F**

| \\# | Origen | Destino | Canal Manguera | Canal Mesa | Medio | DCA |
| ----- | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | Unidireccional 1 (Jesús) | Mesa \\#1 | \\- | IP1 | Shure SM Inalámbrico | 5 y 6 |
| 2 | Unidireccional 2 (Chica 2\\) | QU-PAC | D2 | IP22 | Shure Beta | 5 y 6 |
| 3 | Unidireccional 3 (Chica 3\\) | QU-PAC | D3 | IP23 | Shure Beta | 5 y 6 |
| 4 | Unidireccional 4 (Chica 4\\) | QU-PAC | D4 | IP24 | Shure SM | 5 y 6 |
|  |  |  |  |  |  |  |
| 5 | Unidireccional 5 (Chica 5\\) | QU-PAC | D5 | IP25 | Shure SM  | 5 y 6 |
| 6 | Unidireccional 6 (Chica 6\\) | QU-PAC | D6 | IP26 | Shure SM  | 5 y 6 |
| 7 | Unidireccional 7 (Chicx 1\\) | QU-PAC | D7 | IP27 | Unidireccional Burriana 1 | 5 y 7 |
| 8 | Unidireccional 8 (Chico 2\\) | QU-PAC | D8 | IP28 | Unidireccional Burriana 2 | 5 y 7 |
|  |  |  |  |  |  |  |
| 9 | Unidireccional 9 (Músicos) | Mesa \\#9 | \\- | IP9 | Shure SM Inalámbrico | 5 y 7 |
| 10 | Unidireccional 10 (Piano) | Mesa \\#10+TLK | \\- | IP10 | Shure SM | 5 y 7 |
| 11 |  |  |  |  |  |  |
| 12 |  |  |  |  |  |  |
|  |  |  |  |  |  |  |
| 13 | Ambiental 1 | Manguera | A13 | IP13 | Ambiental burriana 1 | 4 |
| 14 | Ambiental 2 | Manguera | A14 | IP14 | Ambiental burriana 2 | 4 |
| 15 | Ambiental 3 | Manguera | A15 | IP15 | Ambiental burriana 3 | 4 |
| 16 | Ambiental 4 | Manguera | A16 | IP16 | Ambiental burriana 4 | 4 |
|  |  |  |  |  |  |  |
| 17 | Guitarra Acus \\#1 (Jesús) | Manguerini | B1 | IP17 | Jack \\+ Caja Inyección (latiguillo) o Inal 4 | 2 y 3 |
| 18 | Guit Acus \\#2 (INAL3) | Mesa | ¿B2? | IP18 | Inalambrico Sennheiser 3 // jack | 2 y 3 |
| 19 | Bajo | Mesa | \\- | \\#21 | Caja inyección pasiva \\+ Jack ampli | 3 |
| 20 | Guitarra Eléctrica | Mesa | \\- | IP20 | Shure SM57 | 3 |
|  |  |  |  |  |  |  |
| 21 | Pianos | USB B | B3 | IP39-4o | Cable USB a Mac |  |
| 22 | Trompeta | Manguerini | B4? | IP22 | Carini DPA \\+ Canon largo | 3 |
| 23 | Violín | Manguerini | B5? | \\#23 |  Caja inyección \\+ jack | 3 |
| 24 | DCA Batería |  |  | DCA 1 |  | 1 |

| DCA | Nº | Boton |
| :---: | :---: | :---: |
| Bateria | 1 | 9 |
| Guitarras | 2 | 10 |
| Intrumentos (no bat) | 3 | 11 |
| Ambientales | 4 | 12 |
| Unis | 5 | 13 |
| Unis Chicas | 6 | 14 |
| Unis Chicos | 7 | 15 |
| Piano | 8 | 16 |

| Mute Groups | Nº |
| :---: | :---: |
| Monitores | 1 |
| PA  | 2 |
| TODO MENOS MUSICA | 3 |
| TODO TODO | 4 |
| FX Chorus | 5 |
| FX Delay | 6 |

	

| Assign | Nº |
| :---: | :---: |
| Rec Ready |  |
| Rec Play |  |
| Rec Stop |  |
| Clear PAFL |  |
|  |  |
|  |  |

| Assign Encoders | Nº |
| :---: | :---: |
| Reverb Voces | 1 |
| Reverb Instrumentos | 2 |
| Música | 3 |
| Presentador  | 4 |

**Entradas/Faders/Strip Assign 🡪 Banco E**

| \\# | Origen | Destino | Canal Manguera | Canal Mesa | Medio | DCA |
| ----- | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | DCA Bateria | Mesa | \\- | \\- | DCA | 1 |
| 2 | DCA Guitarras | Mesa | \\- | \\- | DCA | 2 |
| 3 | DCA Instrumentos | Mesa | \\- | \\- | DCA | 3 |
| 4 | DCA Ambientales | Mesa | \\- | \\- | DCA | 4 |
|  |  |  |  |  |  |  |
| 5 | DCA Unis | Mesa | \\- | \\- | DCA | 5 |
| 6 | DCA Unis Chicas | Mesa | \\- | \\- | DCA | 6 |
| 7 | DCA Unis Chicos | Mesa | \\- | \\- | DCA | 7 |
| 8 | DCA Piano | Mesa | \\- | \\- | DCA | 8 |
|  |  |  |  |  |  |  |
| 9 | Bombo | Manguera | A3 | IP3 | Micro de bombo | 1 |
| 10 | Caja | Manguera | A4 | IP4 | Carini | 1 |
| 11 | Charles | Manguera | A5 | IP5 | Ambiental t.bone | 1 |
| 12 | Tom 1 | Manguera | A8 | IP8 | ?? |  |
|  |  |  |  |  |  |  |
| 13 | Tom 2 | Manguera | A9 | IP29  | Revisar input mesa libre |  |
| 14 | Tom 3 | Manguera | A10 | IP30 | Revisar input mesa libre |  |
| 15 | OH L | Manguera | A6 | IP6 | 2 x Ambientales Rhode | 1 |
| 16 | OH R | Manguera | A7 | IP7 |  | 1 |
|  |  |  |  |  |  |  |
| 17 | DCA Bateria | Mesa | \\- | \\- | DCA | 1 |
| 18 |  |  |  |  |  |  |
| 19 |  |  |  |  |  |  |
| 20 |  |  |  |  |  |  |
|  |  |  |  |  |  |  |
| 21 | Presentador | Mesa \\#11 | \\- | IP11 | Inal Sennheiser PRES | . |
| 22 | Música | Mesa ST3 | \\- | ST3 | iPad | \\- |
| 23 | MTX 1 – Altavoces MAIN YAMAHA |  |  |  | MTX1 Linkada a Main |  |
| 24 | MTX 2 – Altavoces MAIN JBL |  |  |  | MTX1 Linkada a Main |  |

**Salidas/Envíos**

| Origen | Destino | Canal Mesa | Canal Manguera | Medio |
| :---: | :---: | :---: | :---: | :---: |
| MTX1 L  | Altavoces YMH | OUT DIG 3 | QU-PAC OUT 3  | Canon  |
| MTX 1 R | Altavoces YMH | OUT DIG 4 | QU-PAC OUT 4 |  Canon |
| MTX 2 L | Altavoces JBL | OUT DIG 5 | QU-PAC OUT 5 | Canon |
| MTX 2 R | Altavoces JBL | OUT DIG 6 | QU-PAC OUT 6 | Canon |
| MIX MON 1 (VOX1)  | Monitor 1 Yamaha | OUT DIG 1 | QU-PAC OUT 1 | Canon |
| MIX MON 2 (VOX2)  | Monitor 2 Yamaha | OUT DIG 2 | QU-PAC  OUT 2 | Canon |
| MIX MON 3 (MUS)  | Monitor 3 Huevo 1 | OUT 3 \\- ALT A | Jack largo | Canon  |
| MIX MON 4 (AMB)  | Monitor 4 Behringer | OUT DIG 7 | QU-PAC OUT 7 | Canon  |
| MIX MON 5 (BAT)  | Altavoz Huevo 2 | OUT 5 \\- ALT B | Jack Largo  | Canon  |
| MIX MON 6 (PIANO)  | Ampli de piano | OUT 6 | \\- | Canon hembra-Jack  |
| DIR OUT PIANO | Ampli de Piano | OUT 9 | Piano directo output 1 | Canon hembra-Jack |

`;
