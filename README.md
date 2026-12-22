# Hokejová časomíra

Pomocník časoměřiče: časomíra, skóre, tresty, zákroky brankářů, zvuky a zápis o utkání, ovládané hlavně
z klávesnice. Vedle může být v rámu aplikace Stadionu, která řídí tabuli u ledové plochy.

Čisté HTML, CSS a JavaScript. Nic se nesestavuje a po stažení funguje i bez internetu.
Požadavky jsou v [docs/specifikace.md](docs/specifikace.md).

## Spuštění

Otevřete `index.html` v prohlížeči.

## Profily

| Profil | Části | Trest | Přestávka |
|--------|-------|-------|-----------|
| Extraliga | 3 × 15 min | 1:30 | 1 min |
| 1. liga | 2 × 20 min | 1:00 | 1 min |
| 2. liga | 2 × 20 min | 1:00 | 1 min |

Hodnoty jde upravit v Nastavení.

## Zvuky

- Siréna na konci třetiny či poločasu, v Nastavení ji jde vypnout.
- Mluvené hlášení poslední minuty zápasu, ve výchozím stavu zapnuté, v Nastavení ho jde vypnout.
  Hlas jde v Nastavení vybrat z českých a anglických hlasů (anglický hlásí anglicky); tlačítkem Vyzkoušet
  hlášení ho ověřte před zápasem.
- Místo hlasu jde v Nastavení nahrát vlastní nahrávku (m4a, mp3 nebo wav, do 700 kB). Zůstává jen v tomto
  prohlížeči. Osobní hlas z macOS webová stránka použít nemůže.
- Zvuk gólu jde v Nastavení vybrat zvlášť pro domácí a pro hosty (fanfára, lodní siréna, varhany, bez zvuku)
  nebo nahrát vlastní soubor do 700 kB. Spuštění časomíry ho ukončí.
- Siréna na konci přestávky a zvuk vyloučení.

## Klávesy

Klávesy se určují podle fyzické polohy, popisky odpovídají anglické klávesnici. Dají se změnit v Nastavení.

| Klávesa | Akce |
|---------|------|
| Mezerník | start / stop časomíry i trestů |
| U | timeout: zastaví hru a spustí odpočet, druhým stiskem ho ukončí |
| R | opakované bully: zastaví čas a vrátí ho i s tresty na stav před posledním spuštěním |
| Q / P | gól domácí / hosté (zastaví čas) |
| A / L | zákrok brankáře domácích / hostů |
| Z (na české Y) / M | vyloučení domácí / hosté |
| B | siréna |
| Backspace | zpět (poslední gól, trest, zákrok nebo nájezd) |
| šipka nahoru / dolů | oprava času o 1 s, jen při zastaveném čase |

## Zadávání

- **Vyloučení:** číslo hráče, šipkami nahoru a dolů druh trestu, Enter.
- **Gól:** započte se hned. Napište střelce, Enter, asistenty a Enter. Prázdná asistence zadání ukončí.
- **Po gólu v přesilovce:** nejdřív Enter (ukončit trest) nebo Esc (ponechat), potom čísla ke gólu.
- **Doplnění a opravy:** v Průběhu zápasu pod tlačítky. Křížek u běžícího trestu ho jen ukončí, křížek
  v průběhu zápasu událost smaže ze zápisu.

## Zápis

Tlačítko Zápis zastaví čas a zobrazí zápis. Odtud ho lze:

- vytisknout nebo v tiskovém dialogu uložit jako PDF,
- stáhnout jako tabulku CSV (oddělovač středník, jak čeká český Excel).

V tabulce jsou časy ve tvaru hodiny:minuty:sekundy a stav zápasu ve dvou sloupcích, aby je tabulkový procesor
nepřevedl na něco jiného.

## Aby se data neztratila

- Zápas se průběžně ukládá v prohlížeči. Po zavření nebo pádu se obnoví se zastaveným časem a pokud časomíra
  běžela, nabídne odečtení doby, po kterou byla aplikace zavřená.
- Nový zápas, změna profilu i obnovení jiného zápasu ten současný uloží do Uložených zápasů (posledních 30).
- Zálohu zápasu jde stáhnout do souboru a zase nahrát. Udělejte to po důležitém zápase: vymazání dat prohlížeče
  smaže i Uložené zápasy.
- Aplikace běží jen v jednom okně, druhé se zamkne.
- Bez internetu funguje otevřená ze souboru. Otevřená z webové adresy se po první návštěvě načte i bez připojení.
- Data patří k prohlížeči a adrese: stejný zápas neuvidíte v jiném prohlížeči ani po otevření z jiné adresy.
- Po obnovení aplikace už nejde použít Zpět na dřívější kroky. Opravit je jde v Průběhu zápasu.

## Aplikace Stadionu

Adresa se zadává v Nastavení. **Propojení neexistuje:** start a stop je potřeba provést i v aplikaci Stadionu.
Po kliknutí do rámu patří klávesy Stadionu, na to aplikace upozorní.

## Testy

```bash
node --test
```
