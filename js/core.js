/* Game logic without DOM: clock, periods, penalties, goals, saves and shootout. All times are in milliseconds. */
(function (root) {
    'use strict';

    const PROFILES = {
        extraliga: { name: 'Extraliga', periods: 3, periodMin: 15, penaltySec: 90, breakSec: 60, timeoutSec: 60 },
        liga1: { name: '1. liga', periods: 2, periodMin: 20, penaltySec: 60, breakSec: 60, timeoutSec: 60 },
        liga2: { name: '2. liga', periods: 2, periodMin: 20, penaltySec: 60, breakSec: 60, timeoutSec: 60 },
    };
    const PENALTY_TYPES = {
        minor: 'Základní',
        double: '2+2',
        major: '5 minut',
        misconduct: '10 min osobní',
    };
    const MAX_RUNNING = 2;
    const SHOOTOUT_SERIES = 3;
    const TEAMS = ['home', 'away'];

    function createGame(profile) {
        return {
            id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
            profile: { ...profile },
            running: false,
            period: 1,
            elapsed: 0, // within the current period
            played: 0, // whole game, used to bring back expired penalties after a clock correction
            breakLeft: 0,
            timeoutLeft: 0,
            events: [], // goals and penalties, the source of the match record
            penalties: [], // penalties not served yet
            expired: [],
            saves: [],
            goalies: { home: [{ id: 1, number: '' }], away: [{ id: 2, number: '' }] },
            goalie: { home: 1, away: 2 },
            shootout: [],
            info: {},
            nextId: 3,
        };
    }

    function periodLength(game) {
        return game.profile.periodMin * 60000;
    }

    function timeLeft(game) {
        return Math.max(0, periodLength(game) - game.elapsed);
    }

    function isFinished(game) {
        return game.period >= game.profile.periods && timeLeft(game) === 0;
    }

    /* Time from the start of the match, as written into the record. */
    function gameTime(game) {
        return (game.period - 1) * periodLength(game) + game.elapsed;
    }

    function penaltyDuration(game, type) {
        const base = game.profile.penaltySec * 1000;
        return { minor: base, double: 2 * base, major: 300000, misconduct: 600000 }[type];
    }

    /*
     * Penalties being served now. A player serves one at a time, misconduct after the others. At most MAX_RUNNING
     * penalties per team run at once; misconduct does not weaken the team, so it is not limited.
     */
    function runningPenalties(game, team) {
        const own = game.penalties.filter((penalty) => penalty.team === team);
        const busy = new Set();
        const running = new Set();
        let count = 0;
        for (const penalty of own.filter((item) => item.type !== 'misconduct')) {
            if (!busy.has(penalty.player)) {
                busy.add(penalty.player);
                if (count < MAX_RUNNING) {
                    count += 1;
                    running.add(penalty);
                }
            }
        }
        for (const penalty of own.filter((item) => item.type === 'misconduct')) {
            if (!busy.has(penalty.player)) {
                busy.add(penalty.player);
                running.add(penalty);
            }
        }
        return own.filter((penalty) => running.has(penalty));
    }

    function allRunning(game) {
        return TEAMS.flatMap((team) => runningPenalties(game, team));
    }

    /* Advance the clock or the break. Returns what happened so the UI can react. */
    function tick(game, ms) {
        const events = { expired: [], periodEnd: false, breakEnd: false, timeoutEnd: false, lastMinute: false };
        if (game.breakLeft > 0) {
            game.breakLeft = Math.max(0, game.breakLeft - ms);
            if (game.breakLeft === 0) {
                events.breakEnd = true;
                nextPeriod(game);
            }
            return events;
        }
        if (game.timeoutLeft > 0) {
            game.timeoutLeft = Math.max(0, game.timeoutLeft - ms);
            events.timeoutEnd = game.timeoutLeft === 0;
            return events;
        }
        if (!game.running) {
            return events;
        }
        const before = timeLeft(game);
        let rest = Math.min(ms, before);
        while (rest > 0) {
            const active = allRunning(game);
            const step = Math.min(rest, ...active.map((penalty) => penalty.remaining));
            game.elapsed += step;
            game.played += step;
            rest -= step;
            for (const penalty of active) {
                penalty.remaining -= step;
                if (penalty.remaining <= 0) {
                    game.penalties.splice(game.penalties.indexOf(penalty), 1);
                    game.expired.push({ penalty, at: game.played });
                    events.expired.push(penalty);
                }
            }
        }
        events.lastMinute = game.period === game.profile.periods && before > 60000 && timeLeft(game) <= 60000;
        if (timeLeft(game) === 0) {
            game.running = false;
            game.breakLeft = isFinished(game) ? 0 : game.profile.breakSec * 1000;
            events.periodEnd = true;
        }
        return events;
    }

    /* Positive ms puts time back on the clock (it ran too long); running penalties get the same time back. */
    function correctClock(game, ms) {
        const applied = Math.max(-timeLeft(game), Math.min(ms, game.elapsed));
        game.elapsed -= applied;
        game.played -= applied;
        if (timeLeft(game) > 0) {
            game.breakLeft = 0;
        }
        for (const penalty of allRunning(game)) {
            penalty.remaining = Math.max(0, Math.min(penalty.limit, penalty.remaining + applied));
        }
        game.expired = game.expired.filter((item) => {
            if (item.at <= game.played) {
                return true;
            }
            item.penalty.remaining = Math.min(item.penalty.limit, item.at - game.played);
            game.penalties.push(item.penalty);
            return false;
        });
        game.penalties = game.penalties.filter((penalty) => penalty.remaining > 0);
        game.penalties.sort((a, b) => a.id - b.id);
    }

    /* How much the clock has run since it was last started, for a face-off that has to be repeated. */
    function sinceStart(game) {
        const start = game.lastStart;
        return start && start.period === game.period ? Math.max(0, game.elapsed - start.elapsed) : 0;
    }

    function startClock(game) {
        game.running = true;
        game.timeoutLeft = 0; // the puck may be dropped before the timeout is counted down
        game.lastStart = { period: game.period, elapsed: game.elapsed };
    }

    /* Stops the clock and takes the last run back, penalties included. Returns the time returned. */
    function rewind(game) {
        const ran = sinceStart(game);
        game.running = false;
        correctClock(game, ran);
        delete game.lastStart;
        return ran;
    }

    /* Stops the game clock and counts the timeout down; a second call ends it early. */
    function toggleTimeout(game) {
        if (game.timeoutLeft > 0) {
            game.timeoutLeft = 0;
        } else if (!game.breakLeft && !isFinished(game)) {
            game.running = false;
            game.timeoutLeft = (game.profile.timeoutSec || 60) * 1000;
        }
    }

    function nextPeriod(game) {
        game.timeoutLeft = 0;
        game.running = false;
        game.breakLeft = 0;
        if (game.period < game.profile.periods) {
            game.period += 1;
            game.elapsed = 0;
        }
    }

    function addEvent(game, type, team, data) {
        const event = { id: game.nextId++, type, team, period: game.period, at: gameTime(game), ...data };
        game.events.push(event);
        return event;
    }

    function addGoal(game, team) {
        return addEvent(game, 'goal', team, { scorer: '', assist1: '', assist2: '' });
    }

    function addPenalty(game, team, player, type, duration = penaltyDuration(game, type)) {
        const event = addEvent(game, 'penalty', team, { player, penaltyType: type, duration });
        game.penalties.push({ id: event.id, team, player, type, limit: duration, remaining: duration });
        return event;
    }

    /* Removes the event from the record, together with the running penalty. */
    function removeEvent(game, id) {
        game.events = game.events.filter((event) => event.id !== id);
        game.penalties = game.penalties.filter((penalty) => penalty.id !== id);
        game.expired = game.expired.filter((item) => item.penalty.id !== id);
    }

    function setPlayer(game, id, field, value) {
        const event = game.events.find((item) => item.id === id);
        if (!event) {
            return;
        }
        event[field] = value;
        const penalty = game.penalties.find((item) => item.id === id);
        if (penalty && field === 'player') {
            penalty.player = value;
        }
    }

    /* Ends the serving of a penalty; it stays in the record. */
    function endPenalty(game, id) {
        const index = game.penalties.findIndex((penalty) => penalty.id === id);
        return index < 0 ? null : game.penalties.splice(index, 1)[0];
    }

    function restorePenalty(game, penalty) {
        game.penalties = game.penalties.filter((item) => item.id !== penalty.id);
        game.penalties.push(penalty);
        game.penalties.sort((a, b) => a.id - b.id);
    }

    function score(game, team) {
        return game.events.filter((event) => event.type === 'goal' && event.team === team).length;
    }

    /* The penalty a goal by `team` would end: the opponent must be short-handed. */
    function powerPlayPenalty(game, team) {
        const strength = (side) => runningPenalties(game, side).filter((penalty) => penalty.type !== 'misconduct');
        const theirs = strength(team === 'home' ? 'away' : 'home');
        if (theirs.length <= strength(team).length) {
            return null;
        }
        const minors = theirs.filter((penalty) => penalty.type === 'minor' || penalty.type === 'double');
        return minors.length ? minors.reduce((a, b) => (b.remaining < a.remaining ? b : a)) : null;
    }

    /* A goal ends a minor penalty, of a double minor only the half being served. */
    function endByGoal(game, id) {
        const penalty = game.penalties.find((item) => item.id === id);
        if (!penalty) {
            return;
        }
        const base = game.profile.penaltySec * 1000;
        if (penalty.type === 'double' && penalty.remaining > base) {
            penalty.remaining = base;
            penalty.limit = base;
        } else {
            endPenalty(game, id);
        }
    }

    function addSave(game, team) {
        const save = { id: game.nextId++, team, goalie: game.goalie[team], period: game.period };
        game.saves.push(save);
        return save;
    }

    function removeSave(game, id) {
        game.saves = game.saves.filter((save) => save.id !== id);
    }

    function currentGoalie(game, team) {
        return game.goalies[team].find((goalie) => goalie.id === game.goalie[team]);
    }

    /* Another goalie comes in; a returning one continues with their count. */
    function changeGoalie(game, team, number) {
        let goalie = game.goalies[team].find((item) => item.number === number);
        if (!goalie) {
            goalie = { id: game.nextId++, number };
            game.goalies[team].push(goalie);
        }
        game.goalie[team] = goalie.id;
    }

    /* Fills in or corrects the number of the goalie in net. */
    function numberGoalie(game, team, number) {
        const current = currentGoalie(game, team);
        const same = number && game.goalies[team].find((item) => item !== current && item.number === number);
        current.number = number;
        if (same) {
            game.saves.filter((save) => save.goalie === same.id).forEach((save) => {
                save.goalie = current.id;
            });
            game.goalies[team] = game.goalies[team].filter((item) => item !== same);
        }
    }

    function goalieSaves(game, team) {
        return game.goalies[team].map((goalie) => {
            const own = game.saves.filter((save) => save.goalie === goalie.id);
            const periods = Array.from({ length: game.profile.periods }, (_, i) => own
                .filter((save) => save.period === i + 1).length);
            return { number: goalie.number, periods, total: own.length };
        });
    }

    function addShot(game, team, player, scored) {
        const shot = { id: game.nextId++, team, player, scored };
        game.shootout.push(shot);
        return shot;
    }

    function removeShot(game, id) {
        game.shootout = game.shootout.filter((shot) => shot.id !== id);
    }

    /* Three shots each, then one each until decided. */
    function shootoutState(game) {
        const state = { winner: null };
        for (const team of TEAMS) {
            const shots = game.shootout.filter((shot) => shot.team === team);
            state[team] = { shots: shots.length, goals: shots.filter((shot) => shot.scored).length };
        }
        const { home, away } = state;
        const inSeries = home.shots <= SHOOTOUT_SERIES && away.shots <= SHOOTOUT_SERIES;
        for (const [team, own, other] of [['home', home, away], ['away', away, home]]) {
            const decided = inSeries
                ? own.goals > other.goals + SHOOTOUT_SERIES - other.shots
                : own.shots === other.shots && own.goals > other.goals;
            if (decided) {
                state.winner = team;
            }
        }
        return state;
    }

    /* Whether there is anything that must not get lost. */
    function hasData(game) {
        return Boolean(game.played || game.events.length || game.saves.length || game.shootout.length);
    }

    /* A rough check of a loaded backup, so that a wrong file does not break the application. */
    function isGame(game) {
        const lists = ['events', 'penalties', 'expired', 'saves', 'shootout'];
        return Boolean(game && game.profile && game.profile.periods && game.profile.periodMin && game.goalies
            && game.goalie && game.info && lists.every((name) => Array.isArray(game[name])));
    }

    /* "1:30" is minutes and seconds, "1,5" or "2" are minutes. Returns null for invalid input. */
    function parseDuration(text) {
        const value = text.trim().replace(',', '.');
        const clock = /^(\d{1,3}):([0-5]\d)$/.exec(value);
        const ms = clock ? (clock[1] * 60 + Number(clock[2])) * 1000 : Math.round(Number(value) * 60000);
        return Number.isFinite(ms) && ms > 0 ? ms : null;
    }

    function formatSeconds(seconds) {
        return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    }

    /* Time remaining, rounded up. */
    function formatTime(ms) {
        return formatSeconds(Math.ceil(ms / 1000));
    }

    /* Time played, rounded down, so that it matches the countdown. */
    function formatPlayed(ms) {
        return formatSeconds(Math.floor(ms / 1000));
    }

    const api = {
        PROFILES,
        PENALTY_TYPES,
        createGame,
        periodLength,
        timeLeft,
        isFinished,
        gameTime,
        penaltyDuration,
        runningPenalties,
        tick,
        correctClock,
        sinceStart,
        startClock,
        rewind,
        toggleTimeout,
        nextPeriod,
        addGoal,
        addPenalty,
        removeEvent,
        setPlayer,
        endPenalty,
        restorePenalty,
        score,
        powerPlayPenalty,
        endByGoal,
        addSave,
        removeSave,
        currentGoalie,
        changeGoalie,
        numberGoalie,
        goalieSaves,
        addShot,
        removeShot,
        shootoutState,
        hasData,
        isGame,
        parseDuration,
        formatTime,
        formatPlayed,
    };
    if (typeof module !== 'undefined') {
        module.exports = api;
    } else {
        root.Core = api;
    }
})(this);
