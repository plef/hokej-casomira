/* The match record: one set of tables, shown for printing or written as CSV. */
(function (root) {
    'use strict';

    const Core = typeof require === 'function' ? require('./core.js') : root.Core;
    const TEAMS = ['home', 'away'];

    function formatStart(value) {
        return value ? new Date(value).toLocaleString('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    }

    /* Spreadsheets read "19:30" as hours and minutes, so tables get hours, minutes and seconds. */
    function clock(seconds) {
        const two = (value) => String(value).padStart(2, '0');
        return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
    }

    /*
     * All input goes in as text. `forTable` changes the notation of times and of the score, which a spreadsheet
     * would otherwise turn into something else.
     */
    function sections(game, names, forTable = false) {
        const { info, profile } = game;
        const goals = game.events.filter((event) => event.type === 'goal');
        const penalties = game.events.filter((event) => event.type === 'penalty');
        const periods = Array.from({ length: profile.periods }, (_, i) => i + 1);
        const partLabel = (i) => `${i}. ${profile.periods === 2 ? 'poločas' : 'třetina'}`;
        const played = (ms) => (forTable ? clock(Math.floor(ms / 1000)) : Core.formatPlayed(ms));
        const length = (ms) => (forTable ? clock(Math.ceil(ms / 1000)) : Core.formatTime(ms));

        let result = `${Core.score(game, 'home')} : ${Core.score(game, 'away')}`;
        if (game.shootout.length) {
            const state = Core.shootoutState(game);
            result += `, nájezdy ${state.home.goals} : ${state.away.goals}`;
        }

        const running = { home: 0, away: 0 };
        const goalRows = goals.map((goal) => {
            running[goal.team] += 1;
            const state = forTable ? [String(running.home), String(running.away)] : [`${running.home}:${running.away}`];
            return [
                played(goal.at),
                names[goal.team],
                ...state,
                goal.scorer,
                [goal.assist1, goal.assist2].filter(Boolean).join(', '),
            ];
        });

        const list = [
            {
                title: 'Zápas',
                head: ['Údaj', 'Hodnota'],
                rows: [
                    ['Soutěž', profile.name],
                    ['Začátek', formatStart(info.start)],
                    ['Místo', info.place || ''],
                    ['Domácí', names.home],
                    ['Hosté', names.away],
                    ['Rozhodčí', [info.referee1, info.referee2].filter(Boolean).join(', ')],
                    ['Časoměřič', info.timekeeper || ''],
                ],
            },
            {
                title: 'Výsledek',
                head: ['Tým', ...periods.map(partLabel), 'Celkem'],
                rows: TEAMS.map((team) => [
                    names[team],
                    ...periods.map((i) => String(goals.filter((g) => g.team === team && g.period === i).length)),
                    String(Core.score(game, team)),
                ]),
                note: `Konečný stav: ${result}`,
            },
            {
                title: 'Góly',
                head: ['Čas', 'Tým', ...(forTable ? ['Stav domácí', 'Stav hosté'] : ['Stav']), 'Střelec', 'Asistence'],
                rows: goalRows,
            },
            {
                title: 'Vyloučení',
                head: ['Čas', 'Tým', 'Hráč', 'Trest', 'Druh'],
                rows: penalties.map((penalty) => [
                    played(penalty.at),
                    names[penalty.team],
                    penalty.player,
                    length(penalty.duration),
                    Core.PENALTY_TYPES[penalty.penaltyType],
                ]),
            },
            {
                title: 'Zákroky brankářů',
                head: ['Tým', 'Brankář', ...periods.map(partLabel), 'Celkem'],
                rows: TEAMS.flatMap((team) => Core.goalieSaves(game, team).map((goalie) => [
                    names[team],
                    goalie.number,
                    ...goalie.periods.map(String),
                    String(goalie.total),
                ])),
            },
        ];
        if (game.shootout.length) {
            list.push({
                title: 'Samostatné nájezdy',
                head: ['Tým', 'Hráč', 'Výsledek'],
                rows: game.shootout.map((shot) => [names[shot.team], shot.player, shot.scored ? 'gól' : 'neproměnil']),
            });
        }
        return list;
    }

    /* Excel with Czech settings splits CSV at semicolons. */
    const SEPARATOR = ';';

    /* A cell that would be run as a formula is kept as text; one with the separator or a quote is quoted. */
    function cell(value) {
        const text = /^[=+\-@]/.test(value) ? `'${value}` : value.replace(/[\t\r\n]+/g, ' ');
        return text.includes(SEPARATOR) || text.includes('"') ? `"${text.replaceAll('"', '""')}"` : text;
    }

    /* The mark at the start makes Excel read the file as UTF-8. */
    function toCsv(game, names) {
        const blocks = sections(game, names, true).map((section) => [
            [section.title],
            section.head,
            ...section.rows,
            ...(section.note ? [[section.note]] : []),
        ]);
        return '\ufeff' + blocks
            .map((rows) => rows.map((row) => row.map(cell).join(SEPARATOR)).join('\r\n'))
            .join('\r\n\r\n') + '\r\n';
    }

    function element(tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    }

    function table({ title, head, rows, note }) {
        const section = document.createElement('section');
        const node = document.createElement('table');
        const body = rows.length ? rows : [head.map((_, i) => (i ? '' : '—'))];
        for (const [tag, cells] of [['th', head], ...body.map((row) => ['td', row])]) {
            const line = document.createElement('tr');
            line.append(...cells.map((value) => element(tag, value)));
            node.append(line);
        }
        section.append(element('h2', title), node, ...(note ? [element('p', note)] : []));
        return section;
    }

    function build(game, names) {
        const signatures = document.createElement('div');
        signatures.className = 'signatures';
        signatures.append(element('span', '1. rozhodčí'), element('span', '2. rozhodčí'), element('span', 'Časoměřič'));
        return [element('h1', 'Zápis o utkání'), ...sections(game, names).map(table), signatures];
    }

    const api = { build, sections, toCsv };
    if (typeof module !== 'undefined') {
        module.exports = api;
    } else {
        root.Report = api;
    }
})(this);
