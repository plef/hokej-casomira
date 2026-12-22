'use strict';

const test = require('node:test');
const assert = require('node:assert');
const Core = require('../js/core.js');
const Store = require('../js/store.js');

function fakeStorage() {
    const items = new Map();
    return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
}

test('the current match survives a reload', () => {
    const store = Store.create(fakeStorage());
    const game = Core.createGame(Core.PROFILES.extraliga);
    Core.addGoal(game, 'home');
    assert.strictEqual(store.save({ game }), true);
    assert.strictEqual(Core.score(store.load().game, 'home'), 1);
});

test('the archive keeps one copy of every match, newest first', () => {
    const store = Store.create(fakeStorage());
    const first = Core.createGame(Core.PROFILES.extraliga);
    const second = Core.createGame(Core.PROFILES.liga1);
    store.archive(first);
    store.archive(second);
    store.archive(first);
    assert.deepStrictEqual(store.archived().map((entry) => entry.game.id), [first.id, second.id]);
});

test('the own recording is kept apart from the match', () => {
    const store = Store.create(fakeStorage());
    assert.strictEqual(store.recording('announcement'), '');
    store.saveRecording('announcement', 'data:audio/wav;base64,AAAA');
    store.saveRecording('goal', 'data:audio/wav;base64,BBBB');
    store.save({ game: null });
    assert.strictEqual(store.recording('announcement'), 'data:audio/wav;base64,AAAA');
    assert.strictEqual(store.recording('goal'), 'data:audio/wav;base64,BBBB');
    store.saveRecording('announcement', '');
    assert.strictEqual(store.recording('announcement'), '');
});

test('damaged data are kept aside and a full storage is reported', () => {
    const storage = fakeStorage();
    storage.items.set('hokej-casomira-2', '{broken');
    assert.deepStrictEqual(Store.create(storage).load(), {});
    assert.strictEqual(storage.items.get('hokej-casomira-2-broken-hokej-casomira-2'), '{broken');
    const full = Store.create({ getItem: () => null, setItem: () => { throw new Error('quota'); } });
    assert.strictEqual(full.save({}), false);
});

test('a backup is recognised and an empty match has no data', () => {
    const game = Core.createGame(Core.PROFILES.extraliga);
    assert.strictEqual(Core.isGame(JSON.parse(JSON.stringify(game))), true);
    assert.strictEqual(Core.isGame({ profile: {} }), false);
    assert.strictEqual(Core.hasData(game), false);
    Core.addSave(game, 'home');
    assert.strictEqual(Core.hasData(game), true);
});
