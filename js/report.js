/* The match record for printing. All user input goes in as text, never as HTML. */
(function (root) {
    'use strict';

    const TEAMS = ['home', 'away'];

    function element(tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    }

    function table(title, head, rows) {
        const section = document.createElement('section');
        const node = document.createElement('table');
        const body = rows.length ? rows : [head.map((_, i) => (i ? '' : '—'))];
        for (const [tag, cells] of [['th', head], ...body.map((row) => ['td', row])]) {
            const line = document.createElement('tr');
            line.append(...cells.map((cell) => element(tag, cell)));
            node.append(line);
        }
        section.append(element('h2', title), node);
        return section;
    }

    function formatStart(value) {
        return value ? new Date(value).toLocaleString('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    }

    function build(game, names) {
        const { info, profile } = game;
        const goals = game.events.filter((event) => event.type === 'goal');
        const penalties = game.events.filter((event) => event.type === 'penalty');
        const periods = Array.from({ length: profile.periods }, (_, i) => i + 1);
        const partLabel = (i) => `${i}. ${profile.periods === 2 ? 'poločas' : 'třetina'}`;

        const header = table('Zápas', ['Údaj', 'Hodnota'], [
            ['Soutěž', profile.name],
            ['Začátek', formatStart(info.start)],
            ['Místo', info.place || ''],
            ['Domácí', names.home],
            ['Hosté', names.away],
            ['Rozhodčí', [info.referee1, info.referee2].filter(Boolean).join(', ')],
            ['Časoměřič', info.timekeeper || ''],
        ]);

        let result = `${Core.score(game, 'home')} : ${Core.score(game, 'away')}`;
        if (game.shootout.length) {
            const state = Core.shootoutState(game);
            result += `, nájezdy ${state.home.goals} : ${state.away.goals}`;
        }
        const byPeriod = table('Výsledek', ['Tým', ...periods.map(partLabel), 'Celkem'], TEAMS.map((team) => [
            names[team],
            ...periods.map((i) => String(goals.filter((goal) => goal.team === team && goal.period === i).length)),
            String(Core.score(game, team)),
        ]));
        byPeriod.append(element('p', `Konečný stav: ${result}`));

        const running = { home: 0, away: 0 };
        const goalRows = goals.map((goal) => {
            running[goal.team] += 1;
            return [
                Core.formatPlayed(goal.at),
                names[goal.team],
                `${running.home}:${running.away}`,
                goal.scorer,
                [goal.assist1, goal.assist2].filter(Boolean).join(', '),
            ];
        });
        const penaltyRows = penalties.map((penalty) => [
            Core.formatPlayed(penalty.at),
            names[penalty.team],
            penalty.player,
            Core.formatTime(penalty.duration),
            Core.PENALTY_TYPES[penalty.penaltyType],
        ]);
        const goalieRows = TEAMS.flatMap((team) => Core.goalieSaves(game, team).map((goalie) => [
            names[team],
            goalie.number,
            ...goalie.periods.map(String),
            String(goalie.total),
        ]));

        const nodes = [
            element('h1', 'Zápis o utkání'),
            header,
            byPeriod,
            table('Góly', ['Čas', 'Tým', 'Stav', 'Střelec', 'Asistence'], goalRows),
            table('Vyloučení', ['Čas', 'Tým', 'Hráč', 'Trest', 'Druh'], penaltyRows),
            table('Zákroky brankářů', ['Tým', 'Brankář', ...periods.map(partLabel), 'Celkem'], goalieRows),
        ];
        if (game.shootout.length) {
            nodes.push(table('Samostatné nájezdy', ['Tým', 'Hráč', 'Výsledek'], game.shootout.map((shot) => [
                names[shot.team], shot.player, shot.scored ? 'gól' : 'neproměnil',
            ])));
        }
        const signatures = document.createElement('div');
        signatures.className = 'signatures';
        signatures.append(element('span', '1. rozhodčí'), element('span', '2. rozhodčí'), element('span', 'Časoměřič'));
        nodes.push(signatures);
        return nodes;
    }

    root.Report = { build };
})(this);
