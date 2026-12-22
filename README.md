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

## Klávesy

Klávesy se určují podle fyzické polohy, popisky odpovídají anglické klávesnici. Dají se změnit v Nastavení.

| Klávesa | Akce |
|---------|------|
| Mezerník | start / stop časomíry i trestů |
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

Tlačítko Zápis (PDF) zastaví čas a zobrazí zápis. V tiskovém dialogu zvolte uložení do PDF.
Data zápasu jsou uložená jen v prohlížeči. **Nový zápas je smaže**, zápis proto uložte předem.

## Aplikace Stadionu

Adresa se zadává v Nastavení. **Propojení neexistuje:** start a stop je potřeba provést i v aplikaci Stadionu.
Po kliknutí do rámu patří klávesy Stadionu, na to aplikace upozorní.

## Testy

```bash
node --test
```
