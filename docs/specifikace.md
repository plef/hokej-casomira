# Specifikace: pomocník časoměřiče

Stav k 22. 12. 2026. Otevřené otázky nejsou, další požadavky se ještě mohou přidat.

Označení: **[hotovo]** je naprogramované, **[později]** mimo první fázi.

## 1. Účel

Časoměřič sedí v boxu, nastaví tabuli a během zápasu ovládá čas, tresty a zvuky a zapisuje, co se stalo.
Musí stačit klávesnice a velká tlačítka, pohled je většinu času na ledu.

## 2. Profily soutěží

| Profil | Části | Trest | Stav |
|--------|-------|-------|------|
| Extraliga | 3 × 15 min | 1:30 | [hotovo] |
| 1. liga | 2 × 20 min | 1:00 | [hotovo] |
| 2. liga | 2 × 20 min | 1:00 | [hotovo] |

Pravidla soutěží (Hobby Hokej Brno, přečteno 22. 12. 2026):
[extraliga](https://hobbyhokejbrno.cz/liga.html), [1. liga](https://hobbyhokejbrno.cz/proslov1.html),
[2. liga](https://hobbyhokejbrno.cz/2lsoupisky.html).

- Hraje se na čistý čas.
- Přestávka mezi částmi trvá 1 minutu. Po skončení části se sám spustí odpočet a na konci zazní siréna. [hotovo]
- Prodloužení se nehraje. Nerozhodný zápas v základní části končí remízou.
- Při nerozhodném výsledku v play-off následují samostatné nájezdy: tři na každé straně, potom po jednom do rozhodnutí. Aplikace eviduje střelce a úspěšnost nájezdů a výsledek uvede v zápisu.
  [hotovo]
- Utkání řídí dva rozhodčí, hlavička zápisu má místo pro oba.

## 3. Časomíra

- Start, stop a ruční oprava času. [hotovo]
- Gól zastaví čas. [hotovo]
- Čas se spouští ve chvíli, kdy rozhodčí vhodí puk. Při opakovaném vhazování jedna klávesa vrátí čas i tresty
  na stav před posledním spuštěním. [hotovo]
- Timeout zastaví hru a odpočítá se zvlášť (výchozí 60 s, nastavitelné), na konci siréna. Mezerník ho ukončí
  a spustí čas. [hotovo]

## 4. Tresty

- Číslo hráče, strana a délka, výchozí délka podle profilu. [hotovo]
- Běží a zastavují se s časomírou, na straně může být víc vyloučených. [hotovo]
- Nejvýše dva běžící na stranu, další čeká. [hotovo]
- Po gólu v přesilovce se nabídne ukončení trestu, který by skončil nejdřív. [hotovo]

### Druhy trestů [hotovo]

| Druh | Délka | Oslabuje tým | Gól soupeře v přesilovce |
|------|-------|--------------|--------------------------|
| Základní | podle profilu (1:30 / 1:00) | ano | ukončí trest |
| 2+2 | dvojnásobek základního | ano | ukončí jen právě běžící polovinu |
| 5 minut | 5:00 | ano | neukončí |
| 10 minut osobní | 10:00 | ne | neukončí |

- Výchozí je základní trest, ostatní se volí jedním tlačítkem nebo klávesou při zadávání.
- Osobní trest běží s časomírou, ale nepočítá se do limitu dvou trestů.
- Více trestů jednoho hráče (například základní a osobní) se odpykává po sobě.

## 5. Zákroky brankářů [hotovo]

- Rychlé započtení zákroku tlačítkem i klávesou, zvlášť pro domácího a hostujícího brankáře.
- Musí jít naslepo a opakovaně, bez potvrzování, i za běžícího času.
- Počet je vidět na obrazovce a chybný zákrok jde vrátit.
- Návrh kláves: `A` domácí, `L` hosté.
- Zákroky se počítají zvlášť pro každého brankáře podle čísla. Střídání brankáře se zadá u dané strany a další
  zákroky se připisují novému. Vracející se brankář navazuje na svůj počet.
- Číslo brankáře jde doplnit i dodatečně, počítat zákroky lze i bez něj.

## 6. Zápis o zápase [hotovo]

Po skončení zápasu aplikace vytvoří zápis k tisku, který jde v tiskovém dialogu prohlížeče uložit jako PDF.
Obsahuje:

- góly: čas, strana, průběžný stav, číslo střelce a až dvou asistentů,
- vyloučení: čas, strana, číslo hráče, délka trestu,
- počty zákroků obou brankářů.

Zápis jde také stáhnout jako tabulku CSV. [hotovo]

Aplikace ukládá každou událost s herním časem.
Vrácená událost se ze zápisu odstraní.

Časy se počítají od začátku zápasu jako odehraný čas ve tvaru mm:ss. Například 4:30 odehrané ve druhé třetině
extraligy je 19:30.

### Podoba zápisu (schváleno)

Na výšku formátu A4:

1. Hlavička: soutěž, datum a čas začátku, místo, domácí a hosté, rozhodčí, časoměřič.
2. Výsledek: konečný stav a stav po třetinách či poločasech, v play-off i nájezdy (střelci a úspěšnost).
3. Góly: čas, tým, stav, střelec, asistence.
4. Vyloučení: čas, tým, číslo hráče, délka trestu.
5. Brankáři: za každého brankáře číslo, počet zákroků po třetinách či poločasech a celkem.
6. Podpisy rozhodčího a časoměřiče.

Údaje do hlavičky se vyplní před zápasem nebo kdykoli do vytvoření zápisu, žádný není povinný.

### Zadání gólu

- Gól se započte a čas zastaví hned, čísla hráčů se doplňují až potom.
- Pořadí: střelec, první asistent, druhý asistent. Asistenty lze vynechat (gól může být bez asistence).
- Zadávání neblokuje ostatní ovládání a čísla jde doplnit nebo opravit kdykoli do vytvoření zápisu.

## 7. Zvuky

- Siréna, gól a vyloučení. [hotovo]
- Sirénu na konci třetiny či poločasu jde v Nastavení vypnout. [hotovo]
- Hlášení, že běží poslední minuta zápasu (jen v poslední části), výchozí zapnuté a vypínatelné. [hotovo]
- Hlas hlášení jde vybrat z českých a anglických hlasů; s anglickým zazní hlášení anglicky. Bez znělky. [hotovo]
- Místo hlasu jde použít vlastní nahrávku, uloženou jen v prohlížeči. [hotovo]
- Zvuk gólu jde pro domácí i hosty zvlášť vybrat, vypnout nebo nahradit vlastním souborem. [hotovo]
- Hlášení vyloučených mluveným slovem. [později]

## 8. Aplikace Stadionu (tjsb.cz, krasohala)

- Zobrazení v rámu vedle naší aplikace. [naprogramováno, neověřeno]
- Společný start a stop. [později]

## 9. Spolehlivost [hotovo]

- Výpadek internetu nesmí aplikaci zastavit.
- Omylem zavřená aplikace nebo omylem založený nový zápas nesmí znamenat ztrátu dat.

## 10. Otevřené otázky

Žádné. Délky 5 a 10 minut jsou potvrzené pro všechny soutěže.