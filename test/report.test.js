'use strict';

const test = require('node:test');
const assert = require('node:assert');
const Core = require('../js/core.js');
const Report = require('../js/report.js');

const NAMES = { home: 'A; "B"', away: '=1+1' };

function playedGame() {
    const game = Core.createGame(Core.PROFILES.extraliga);
    Core.startClock(game);
    game.period = 2;
    Core.tick(game, 270000);
    Core.addGoal(game, 'home').scorer = '17';
    Core.addPenalty(game, 'away', '8', 'minor');
    return game;
}

test('the table has times a spreadsheet keeps and the score in two columns', () => {
    const lines = Report.toCsv(playedGame(), NAMES).split('\r\n');
    assert.ok(lines[0].startsWith('\ufeffZápas'));
    assert.ok(lines.includes('0:19:30;"A; ""B""";1;0;17;'));
    assert.ok(lines.includes("0:19:30;'=1+1;8;0:01:30;Základní"));
});

test('values with the separator are quoted and formulas are kept as text', () => {
    const csv = Report.toCsv(playedGame(), NAMES);
    assert.ok(csv.includes('Domácí;"A; ""B"""\r\n'));
    assert.ok(csv.includes("Hosté;'=1+1\r\n"));
});

test('the printed record keeps the short notation', () => {
    const goals = Report.sections(playedGame(), NAMES).find((section) => section.title === 'Góly');
    assert.deepStrictEqual(goals.rows[0].slice(0, 3), ['19:30', 'A; "B"', '1:0']);
});
