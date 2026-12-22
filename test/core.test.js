'use strict';

const test = require('node:test');
const assert = require('node:assert');
const Core = require('../js/core.js');

function startedGame(profileId = 'extraliga') {
    const game = Core.createGame(Core.PROFILES[profileId]);
    game.running = true;
    return game;
}

function serving(game, id) {
    return game.penalties.find((penalty) => penalty.id === id);
}

test('profiles set period and penalty lengths', () => {
    assert.strictEqual(Core.periodLength(startedGame('extraliga')), 15 * 60000);
    assert.strictEqual(Core.periodLength(startedGame('liga2')), 20 * 60000);
    assert.strictEqual(Core.penaltyDuration(startedGame('extraliga'), 'double'), 180000);
    assert.strictEqual(Core.penaltyDuration(startedGame('liga1'), 'minor'), 60000);
});

test('the third penalty of a team waits, misconduct does not count', () => {
    const game = startedGame();
    Core.addPenalty(game, 'home', '1', 'minor', 60000);
    Core.addPenalty(game, 'home', '2', 'minor');
    const third = Core.addPenalty(game, 'home', '3', 'minor');
    const misconduct = Core.addPenalty(game, 'home', '4', 'misconduct');
    Core.tick(game, 70000);
    assert.strictEqual(serving(game, third.id).remaining, 80000);
    assert.strictEqual(serving(game, misconduct.id).remaining, 530000);
});

test('a player serves misconduct after the other penalty', () => {
    const game = startedGame();
    const misconduct = Core.addPenalty(game, 'away', '7', 'misconduct');
    Core.addPenalty(game, 'away', '7', 'minor');
    Core.tick(game, 100000);
    assert.strictEqual(serving(game, misconduct.id).remaining, 590000);
});

test('the end of a period starts the break and the break starts the next period', () => {
    const game = startedGame();
    game.elapsed = Core.periodLength(game) - 30000;
    const penalty = Core.addPenalty(game, 'home', '5', 'minor');
    assert.strictEqual(Core.tick(game, 60000).periodEnd, true);
    assert.strictEqual(game.breakLeft, 60000);
    assert.strictEqual(Core.tick(game, 60000).breakEnd, true);
    assert.strictEqual(game.period, 2);
    assert.strictEqual(serving(game, penalty.id).remaining, 60000);
});

test('there is no break and no overtime after the last period', () => {
    const game = startedGame('liga1');
    game.period = 2;
    Core.tick(game, Core.periodLength(game));
    assert.strictEqual(Core.isFinished(game), true);
    assert.strictEqual(game.breakLeft, 0);
    Core.nextPeriod(game);
    assert.strictEqual(game.period, 2);
});

test('the last minute is reported once and only in the last period', () => {
    const game = startedGame('liga1');
    game.elapsed = Core.periodLength(game) - 61000;
    assert.strictEqual(Core.tick(game, 2000).lastMinute, false);
    game.period = 2;
    game.elapsed = Core.periodLength(game) - 61000;
    assert.strictEqual(Core.tick(game, 2000).lastMinute, true);
    assert.strictEqual(Core.tick(game, 2000).lastMinute, false);
});

test('a repeated face-off takes the last run back, penalties included', () => {
    const game = Core.createGame(Core.PROFILES.extraliga);
    const penalty = Core.addPenalty(game, 'home', '3', 'minor', 60000);
    Core.startClock(game);
    Core.tick(game, 59000);
    game.running = false;
    Core.startClock(game);
    Core.tick(game, 2500);
    assert.strictEqual(game.penalties.length, 0);
    assert.strictEqual(Core.rewind(game), 2500);
    assert.strictEqual(game.running, false);
    assert.strictEqual(game.elapsed, 59000);
    assert.strictEqual(serving(game, penalty.id).remaining, 1000);
    assert.strictEqual(Core.rewind(game), 0);
});

test('a timeout stops the game, counts down and ends by itself or with the next start', () => {
    const game = startedGame();
    const penalty = Core.addPenalty(game, 'home', '3', 'minor');
    Core.toggleTimeout(game);
    assert.strictEqual(game.running, false);
    assert.strictEqual(Core.tick(game, 30000).timeoutEnd, false);
    assert.strictEqual(Core.tick(game, 30000).timeoutEnd, true);
    assert.strictEqual(game.elapsed, 0);
    assert.strictEqual(serving(game, penalty.id).remaining, 90000);
    Core.toggleTimeout(game);
    Core.startClock(game);
    assert.strictEqual(game.timeoutLeft, 0);
});

test('events are timed from the start of the match', () => {
    const game = startedGame();
    game.period = 2;
    Core.tick(game, 270500);
    assert.strictEqual(Core.formatPlayed(Core.addGoal(game, 'home').at), '19:30');
    assert.strictEqual(Core.score(game, 'home'), 1);
});

test('a clock correction gives time back to penalties, expired ones too', () => {
    const game = startedGame();
    const penalty = Core.addPenalty(game, 'home', '9', 'minor', 60000);
    Core.tick(game, 65000);
    assert.strictEqual(game.penalties.length, 0);
    Core.correctClock(game, 10000);
    assert.strictEqual(serving(game, penalty.id).remaining, 5000);
});

test('a goal ends a minor, half of a double minor, but not a major', () => {
    const game = startedGame();
    assert.strictEqual(Core.powerPlayPenalty(game, 'home'), null);
    const double = Core.addPenalty(game, 'away', '4', 'double');
    Core.tick(game, 10000);
    Core.endByGoal(game, Core.powerPlayPenalty(game, 'home').id);
    assert.strictEqual(serving(game, double.id).remaining, 90000);
    Core.endByGoal(game, double.id);
    assert.strictEqual(serving(game, double.id), undefined);
    Core.addPenalty(game, 'away', '8', 'major');
    assert.strictEqual(Core.powerPlayPenalty(game, 'home'), null);
});

test('saves are counted per goalie and period', () => {
    const game = startedGame();
    Core.addSave(game, 'home');
    Core.numberGoalie(game, 'home', '30');
    Core.changeGoalie(game, 'home', '1');
    game.period = 2;
    Core.addSave(game, 'home');
    Core.addSave(game, 'home');
    Core.changeGoalie(game, 'home', '30');
    Core.addSave(game, 'home');
    assert.deepStrictEqual(Core.goalieSaves(game, 'home'), [
        { number: '30', periods: [1, 1, 0], total: 2 },
        { number: '1', periods: [0, 2, 0], total: 2 },
    ]);
});

test('the shootout is decided in the series or by one shot each', () => {
    const game = startedGame();
    const shoot = (team, scored) => Core.addShot(game, team, '1', scored);
    shoot('home', true);
    shoot('away', false);
    shoot('home', true);
    assert.strictEqual(Core.shootoutState(game).winner, null);
    shoot('away', false);
    assert.strictEqual(Core.shootoutState(game).winner, 'home');
    game.shootout = [];
    for (let i = 0; i < 3; i += 1) {
        shoot('home', false);
        shoot('away', false);
    }
    shoot('home', false);
    assert.strictEqual(Core.shootoutState(game).winner, null);
    shoot('away', true);
    assert.strictEqual(Core.shootoutState(game).winner, 'away');
});

test('duration input accepts clock and decimal minutes', () => {
    assert.strictEqual(Core.parseDuration('1:30'), 90000);
    assert.strictEqual(Core.parseDuration('1,5'), 90000);
    assert.strictEqual(Core.parseDuration('x'), null);
    assert.strictEqual(Core.formatTime(89001), '1:30');
});
