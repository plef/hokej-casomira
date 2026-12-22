/* User interface: rendering, keyboard shortcuts and persistence. */
function main() {
    'use strict';

    const TEAMS = { home: 'Domácí', away: 'Hosté' };
    /* Names of the own goal files; the home one keeps the name from before the teams were told apart. */
    const GOAL_FILES = { home: 'goal', away: 'goal-away' };
    const ACTIONS = {
        toggle: ['Start / stop', 'Space'],
        rewind: ['Vrátit poslední spuštění', 'KeyR'],
        timeout: ['Timeout', 'KeyU'],
        goalHome: ['Gól domácí', 'KeyQ'],
        goalAway: ['Gól hosté', 'KeyP'],
        saveHome: ['Zákrok domácího brankáře', 'KeyA'],
        saveAway: ['Zákrok hostujícího brankáře', 'KeyL'],
        penaltyHome: ['Vyloučení domácí', 'KeyZ'],
        penaltyAway: ['Vyloučení hosté', 'KeyM'],
        horn: ['Siréna', 'KeyB'],
        undo: ['Zpět', 'Backspace'],
    };
    const FORMS = ['#penalty-form', '#goal-form', '#goalie-form'];
    const $ = (selector) => document.querySelector(selector);

    const store = Store.create(localStorage);
    const saved = store.load();
    const settings = {
        profileId: saved.profileId || 'extraliga',
        /* Field by field, so that a profile saved earlier gets the fields added since then. */
        profiles: Object.fromEntries(Object.entries(Core.PROFILES)
            .map(([id, profile]) => [id, { ...profile, ...(saved.profiles || {})[id] }])),
        keys: Object.fromEntries(Object.entries(ACTIONS).map(([action, [, code]]) => [action, code])),
        stadionUrl: saved.stadionUrl || '',
        periodHorn: saved.periodHorn !== false,
        lastMinute: saved.lastMinute !== false,
        voice: saved.voice || '',
        goalSounds: { home: saved.goalSound || 'fanfare', away: saved.goalSound || 'fanfare', ...saved.goalSounds },
    };
    Object.assign(settings.keys, saved.keys);
    let game = saved.game || Core.createGame(settings.profiles[settings.profileId]);
    /* Never resume on its own, only offer to take off the time the application was closed. */
    if (game.running && saved.savedAt) {
        game.lostMs = Math.max(0, Date.now() - saved.savedAt);
    }
    game.running = false;
    let history = [];
    let lastTick = performance.now();
    let formTeam = null;
    let goalId = null;
    let penaltyType = 'minor';
    let suggestion = null;
    let layout = null;

    function save() {
        $('#storage-warning').hidden = store.save({ ...settings, game, savedAt: Date.now() });
    }

    function teamName(team) {
        return game.info[team] || TEAMS[team];
    }

    function advance() {
        const now = performance.now();
        const events = Core.tick(game, now - lastTick);
        lastTick = now;
        if (events.breakEnd || events.timeoutEnd || (events.periodEnd && settings.periodHorn)) {
            Sound.horn();
        } else if (events.expired.length) {
            Sound.penalty();
        }
        if (events.lastMinute && settings.lastMinute) {
            Sound.lastMinute(settings.voice, store.recording('announcement'));
        }
    }

    /* Every state change goes through here, so the clock is up to date before it. */
    function act(change) {
        advance();
        change();
        save();
        render();
    }

    function toggle() {
        act(() => {
            if (!game.running && !game.breakLeft && Core.timeLeft(game) > 0) {
                Core.startClock(game);
            } else {
                game.running = false;
            }
            if (game.running) {
                Sound.stopGoal(); // a long goal song must not go on during play
                delete game.lostMs;
            }
            if (game.running && !game.info.start) {
                const now = new Date();
                game.info.start = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            }
        });
    }

    /* A repeated face-off: back to the time the clock was last started at. Backspace takes it back. */
    function rewind() {
        act(() => {
            const start = game.lastStart;
            const ran = Core.rewind(game);
            if (ran) {
                history.push(() => {
                    game.running = true;
                    Core.tick(game, ran);
                    game.running = false;
                    game.lastStart = start;
                });
            }
        });
    }

    function timeout() {
        act(() => Core.toggleTimeout(game));
    }

    function goal(team) {
        act(() => {
            game.running = false;
            const { id } = Core.addGoal(game, team);
            history.push(() => Core.removeEvent(game, id));
            const penalty = Core.powerPlayPenalty(game, team);
            suggestion = penalty && penalty.id;
            openGoalForm(id);
        });
        Sound.goal(settings.goalSounds[team], store.recording(GOAL_FILES[team]));
    }

    function addSave(team) {
        act(() => {
            const { id } = Core.addSave(game, team);
            history.push(() => Core.removeSave(game, id));
        });
    }

    /* End the serving of a penalty, either completely or the way a goal does it. */
    function endPenalty(id, end) {
        act(() => {
            const penalty = game.penalties.find((item) => item.id === id);
            if (penalty) {
                const before = { ...penalty };
                const playedThen = game.played;
                const wasRunning = Core.runningPenalties(game, penalty.team).includes(penalty);
                history.push(() => {
                    const served = wasRunning ? game.played - playedThen : 0;
                    Core.restorePenalty(game, { ...before, remaining: Math.max(1, before.remaining - served) });
                });
                end(game, id);
            }
        });
    }

    function answerSuggestion(accept) {
        const id = suggestion;
        suggestion = null;
        if (accept) {
            endPenalty(id, Core.endByGoal);
        } else {
            render();
        }
        focusGoalForm();
    }

    function undo() {
        act(() => {
            const revert = history.pop();
            if (revert) {
                revert();
            }
            suggestion = null;
        });
    }

    function closeForms() {
        for (const form of FORMS) {
            $(form).hidden = true;
        }
        formTeam = null;
        goalId = null;
        document.activeElement.blur();
    }

    function openForm(selector, team, title) {
        closeForms();
        formTeam = team;
        $(selector).hidden = false;
        $(`${selector} strong`).textContent = `${title}: ${teamName(team)}`;
    }

    function selectPenaltyType(type) {
        penaltyType = type;
        for (const button of $('#penalty-types').children) {
            button.classList.toggle('selected', button.dataset.type === type);
        }
        $('#penalty-duration').value = Core.formatTime(Core.penaltyDuration(game, type));
    }

    function openPenaltyForm(team) {
        openForm('#penalty-form', team, 'Vyloučení');
        $('#penalty-player').value = '';
        selectPenaltyType('minor');
        $('#penalty-player').focus();
    }

    function submitPenalty(event) {
        event.preventDefault();
        const player = $('#penalty-player').value.trim();
        const duration = Core.parseDuration($('#penalty-duration').value);
        if (!/^\d{1,2}$/.test(player) || duration === null) {
            $(duration === null ? '#penalty-duration' : '#penalty-player').focus();
            return;
        }
        const team = formTeam;
        act(() => {
            const { id } = Core.addPenalty(game, team, player, penaltyType, duration);
            history.push(() => Core.removeEvent(game, id));
        });
        closeForms();
        Sound.penalty();
    }

    function openGoalForm(id) {
        const event = game.events.find((item) => item.id === id);
        openForm('#goal-form', event.team, 'Gól');
        goalId = id;
        for (const input of document.querySelectorAll('#goal-form input')) {
            input.value = event[input.dataset.field];
        }
        focusGoalForm();
    }

    /* Waits for the answer about the penalty, so that Enter is not ambiguous. */
    function focusGoalForm() {
        if (goalId !== null && !suggestion) {
            $('#goal-form input').focus();
        }
    }

    function nextGoalField(input) {
        const inputs = [...document.querySelectorAll('#goal-form input')];
        const next = inputs[inputs.indexOf(input) + 1];
        if (next && input.value) {
            next.focus();
        } else {
            closeForms();
        }
    }

    function openGoalieForm(team) {
        openForm('#goalie-form', team, 'Brankář');
        $('#goalie-number').value = '';
        $('#goalie-number').focus();
    }

    function submitGoalie(change) {
        const number = $('#goalie-number').value.trim();
        if (!/^\d{1,2}$/.test(number)) {
            $('#goalie-number').focus();
            return;
        }
        const team = formTeam;
        act(() => change(game, team, number));
        closeForms();
    }

    function resetScreen() {
        history = [];
        suggestion = null;
        closeForms();
        $('#shootout').hidden = true;
    }

    /* Puts the current match into the archive and continues with another one. */
    function openGame(next) {
        advance();
        game.running = false;
        if (Core.hasData(game) && !store.archive(game)) {
            alert('Zápas se nepodařilo uložit, proto zůstává otevřený. Stáhněte si zálohu.');
            return false;
        }
        game = next;
        game.running = false;
        const profile = Object.entries(settings.profiles).find(([, item]) => item.name === game.profile.name);
        if (profile) {
            [settings.profileId] = profile;
            $('#profile').value = settings.profileId;
        }
        resetScreen();
        save();
        render();
        return true;
    }

    function newGame() {
        const { place, timekeeper } = game.info;
        const next = Core.createGame(settings.profiles[settings.profileId]);
        Object.assign(next.info, { place, timekeeper });
        return openGame(next);
    }

    function download(content, type, extension) {
        const blob = new Blob([content], { type });
        const link = make('a', { href: URL.createObjectURL(blob) });
        link.download = `zapas-${(game.info.start || new Date().toISOString()).slice(0, 10)}.${extension}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    const teamNames = () => ({ home: teamName('home'), away: teamName('away') });

    function renderArchive() {
        const items = store.archived().map(({ savedAt, game: item }) => {
            const teams = `${item.info.home || TEAMS.home} – ${item.info.away || TEAMS.away}`;
            const result = `${Core.score(item, 'home')}:${Core.score(item, 'away')}`;
            const title = `${new Date(savedAt).toLocaleString('cs-CZ')}  ${item.profile.name}  ${teams}  ${result}`;
            const button = make('button', { type: 'button', textContent: 'Obnovit' });
            button.addEventListener('click', () => {
                if (openGame(structuredClone(item))) {
                    $('#archive').close();
                }
            });
            return make('li', {}, make('span', { textContent: title }), button);
        });
        $('#archive ul').replaceChildren(...items);
    }

    async function importBackup(input) {
        const [file] = input.files;
        input.value = '';
        if (!file) {
            return;
        }
        let next = null;
        try {
            next = JSON.parse(await file.text());
        } catch {
            next = null;
        }
        if (!Core.isGame(next)) {
            alert('Soubor není záloha zápasu.');
        } else if (openGame(next)) {
            $('#archive').close();
        }
    }

    const run = {
        toggle,
        rewind,
        timeout,
        goalHome: () => goal('home'),
        goalAway: () => goal('away'),
        saveHome: () => addSave('home'),
        saveAway: () => addSave('away'),
        penaltyHome: () => openPenaltyForm('home'),
        penaltyAway: () => openPenaltyForm('away'),
        horn: () => Sound.horn(),
        undo,
    };

    function keyName(code) {
        const names = { Space: 'Mezerník', Backspace: '⌫' };
        const fromLayout = layout && layout.get(code);
        return names[code] || (fromLayout ? fromLayout.toUpperCase() : code.replace(/^(Key|Digit)/, ''));
    }

    /* Rebuild lists only on change, otherwise a click could land on a just replaced button. */
    function update(element, signature, build) {
        const value = JSON.stringify(signature);
        if (element.dataset.signature !== value) {
            element.dataset.signature = value;
            element.replaceChildren(...build());
        }
    }

    function make(tag, properties = {}, ...children) {
        const element = Object.assign(document.createElement(tag), properties);
        element.append(...children);
        return element;
    }

    function removeButton(id, title) {
        const button = make('button', { type: 'button', textContent: '✕', title });
        button.dataset.remove = id;
        return button;
    }

    function renderPenalties(element, team) {
        const running = Core.runningPenalties(game, team);
        const rows = game.penalties.filter((penalty) => penalty.team === team).map((penalty) => {
            const waiting = !running.includes(penalty);
            const type = penalty.type === 'minor' ? '' : `  ${Core.PENALTY_TYPES[penalty.type]}`;
            const text = `#${penalty.player}  ${Core.formatTime(penalty.remaining)}${type}${waiting ? '  čeká' : ''}`;
            return [penalty.id, text, waiting];
        });
        update(element, rows, () => rows.map(([id, text, waiting]) => make(
            'li',
            { className: waiting ? 'waiting' : '' },
            make('span', { textContent: text }),
            removeButton(id, 'Ukončit trest (v zápisu zůstane)'),
        )));
    }

    function numberInput(event, field, label) {
        const input = make('input', { value: event[field], inputMode: 'numeric', maxLength: 2 });
        input.dataset.id = event.id;
        input.dataset.field = field;
        return make('label', {}, label, input);
    }

    function logItem(event) {
        const what = event.type === 'goal'
            ? [numberInput(event, 'scorer', 'střelec'), numberInput(event, 'assist1', 'A1'),
                numberInput(event, 'assist2', 'A2')]
            : [numberInput(event, 'player', 'hráč'),
                `${Core.formatTime(event.duration)} ${Core.PENALTY_TYPES[event.penaltyType]}`];
        const title = `${Core.formatPlayed(event.at)}  ${event.type === 'goal' ? 'Gól' : 'Trest'} `
            + teamName(event.team);
        const remove = removeButton(event.id, 'Smazat ze zápisu');
        return make('li', {}, make('span', { textContent: title }), ...what, remove);
    }

    function renderLog() {
        const list = $('#log ol');
        if (!list.contains(document.activeElement)) {
            const events = [...game.events].reverse();
            update(list, [events, game.info.home, game.info.away], () => events.map(logItem));
        }
    }

    function shootoutColumn(form) {
        const { team } = form.dataset;
        const shots = game.shootout.filter((shot) => shot.team === team);
        update(form.querySelector('ul'), shots, () => shots.map((shot) => make(
            'li',
            {},
            make('span', { textContent: `#${shot.player}  ${shot.scored ? 'gól' : 'neproměnil'}` }),
            removeButton(shot.id, 'Smazat nájezd'),
        )));
        form.querySelector('h4').textContent = `${teamName(team)}: ${shots.filter((shot) => shot.scored).length}`;
    }

    function renderShootout() {
        const draw = Core.isFinished(game) && Core.score(game, 'home') === Core.score(game, 'away');
        $('#open-shootout').hidden = !draw && !game.shootout.length;
        const { winner } = Core.shootoutState(game);
        $('#shootout h3').textContent = winner
            ? `Nájezdy rozhodnuty: vítězí ${teamName(winner)}`
            : 'Samostatné nájezdy';
        document.querySelectorAll('#shootout form').forEach(shootoutColumn);
    }

    function renderRestored() {
        $('#restored').hidden = !game.lostMs;
        if (game.lostMs) {
            const lost = Core.formatTime(game.lostMs);
            $('#restored span').textContent = 'Zápas je obnovený. Časomíra při zavření běžela a teď stojí. '
                + `Od zavření uplynulo ${lost}, porovnejte s tabulí.`;
            $('#subtract').textContent = `Odečíst ${lost}`;
        }
    }

    function render() {
        renderRestored();
        $('#rewind').disabled = !Core.sinceStart(game);
        const inBreak = game.breakLeft > 0;
        const finished = Core.isFinished(game);
        const inTimeout = game.timeoutLeft > 0;
        const pause = inBreak ? game.breakLeft : game.timeoutLeft;
        $('#clock').textContent = Core.formatTime(inBreak || inTimeout ? pause : Core.timeLeft(game));
        $('#clock').classList.toggle('running', game.running);
        $('#clock').classList.toggle('break', inBreak || inTimeout);
        $('#timeout-label').textContent = inTimeout ? 'Ukončit timeout' : 'Timeout';
        $('#timeout').disabled = inBreak || finished;
        const part = `${game.period}. ${game.profile.periods === 2 ? 'poločas' : 'třetina'}`;
        let period = part;
        if (inBreak) {
            period = `Přestávka po: ${part}`;
        } else if (inTimeout) {
            period = `Timeout, ve hře zbývá ${Core.formatTime(Core.timeLeft(game))}`;
        } else if (finished) {
            period = 'Konec zápasu';
        } else if (game.period === game.profile.periods && Core.timeLeft(game) <= 60000) {
            period = `${part}, poslední minuta`;
        }
        $('#period').textContent = period;
        $('#next-period').disabled = game.period >= game.profile.periods;
        $('#toggle').textContent = `${game.running ? 'Zastavit' : 'Spustit'} (${keyName(settings.keys.toggle)})`;
        $('#toggle').disabled = inBreak || finished;
        for (const element of document.querySelectorAll('.team')) {
            const { team } = element.dataset;
            const goalie = Core.currentGoalie(game, team);
            const saves = game.saves.filter((item) => item.goalie === goalie.id).length;
            element.querySelector('h2').textContent = teamName(team);
            element.querySelector('.score').textContent = Core.score(game, team);
            element.querySelector('.goalie span').textContent = `Brankář #${goalie.number || '?'}, zákroky: ${saves}`;
            renderPenalties(element.querySelector('ul'), team);
        }
        for (const element of document.querySelectorAll('kbd[data-key]')) {
            element.textContent = keyName(settings.keys[element.dataset.key]);
        }
        const penalty = game.penalties.find((item) => item.id === suggestion);
        if (!penalty) {
            suggestion = null;
        }
        $('#suggestion').hidden = !penalty;
        if (penalty) {
            const half = penalty.type === 'double' && penalty.remaining > game.profile.penaltySec * 1000;
            $('#suggestion span').textContent = `Gól v přesilovce: ukončit ${half ? 'polovinu trestu' : 'trest'} `
                + `#${penalty.player} (${teamName(penalty.team)})?`;
        }
        renderShootout();
        renderLog();
    }

    function renderStadion() {
        const url = settings.stadionUrl;
        $('#stadion').hidden = !url;
        if (url && $('#frame').getAttribute('src') !== url) {
            $('#frame').src = url;
        }
    }

    /* Voices differ between computers, a chosen one that is missing here stays selectable. */
    function renderVoices(selected) {
        const voices = Sound.voices();
        const options = voices.map((voice) => {
            const language = voice.lang.startsWith('cs') ? 'česky' : 'anglicky';
            const network = voice.localService ? '' : ', vyžaduje internet';
            return new Option(`${voice.name} (${language}${network})`, voice.name);
        });
        const recorded = Boolean(store.recording('announcement'));
        if (recorded) {
            options.unshift(new Option('Vlastní nahrávka', Sound.RECORDING));
        }
        $('#delete-recording').hidden = !recorded;
        if (selected && selected !== Sound.RECORDING && !voices.some((voice) => voice.name === selected)) {
            options.push(new Option(`${selected} (na tomto počítači chybí)`, selected));
        }
        $('#voice').replaceChildren(new Option('Automaticky (česky)', ''), ...options);
        $('#voice').value = selected === Sound.RECORDING && !recorded ? '' : selected;
    }

    const goalBlock = (team, part) => $(`[data-goal="${team}"] ${part}`);

    function renderGoalSound(team, selected) {
        const recorded = Boolean(store.recording(GOAL_FILES[team]));
        const options = Object.entries(Sound.GOAL_SOUNDS).map(([id, { name }]) => new Option(name, id));
        if (recorded) {
            options.unshift(new Option('Vlastní soubor', Sound.RECORDING));
        }
        goalBlock(team, 'select').replaceChildren(...options, new Option('Bez zvuku', 'none'));
        goalBlock(team, 'select').value = selected === Sound.RECORDING && !recorded ? 'fanfare' : selected;
        goalBlock(team, '.delete').hidden = !recorded;
    }

    /* Accepts a short file the browser can really play. */
    async function loadRecording(input, name, show) {
        const [file] = input.files;
        input.value = '';
        if (!file) {
            return;
        }
        if (file.size > 700 * 1024) {
            alert('Soubor je příliš velký, nejvýše 700 kB.');
            return;
        }
        const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.addEventListener('load', () => resolve(reader.result));
            reader.readAsDataURL(file);
        });
        const playable = await new Promise((resolve) => {
            const audio = new Audio();
            audio.addEventListener('loadedmetadata', () => resolve(true));
            audio.addEventListener('error', () => resolve(false));
            audio.src = dataUrl;
        });
        if (!playable) {
            alert('Tento soubor prohlížeč neumí přehrát. Zkuste m4a, mp3 nebo wav.');
        } else if (!store.saveRecording(name, dataUrl)) {
            alert('Soubor se nepodařilo uložit do prohlížeče.');
        } else {
            show(Sound.RECORDING);
        }
    }

    function renderSettings() {
        renderVoices(settings.voice);
        for (const team of Object.keys(TEAMS)) {
            goalBlock(team, 'legend').textContent = `Zvuk gólu: ${teamName(team)}`;
            renderGoalSound(team, settings.goalSounds[team]);
        }
        $('#stadion-url').value = settings.stadionUrl;
        $('#period-horn').checked = settings.periodHorn;
        $('#last-minute').checked = settings.lastMinute;
        for (const input of document.querySelectorAll('[id^="set-"]')) {
            input.value = settings.profiles[settings.profileId][input.id.slice(4)];
        }
        $('#bindings').replaceChildren(...Object.entries(ACTIONS).map(([action, [title]]) => {
            const button = make('button', { type: 'button', textContent: keyName(settings.keys[action]) });
            button.dataset.bind = action;
            return make('label', {}, title, button);
        }));
    }

    function showReport() {
        act(() => {
            game.running = false;
        });
        closeForms();
        $('#report article').replaceChildren(...Report.build(game, teamNames()));
        $('#report').hidden = false;
        $('main').hidden = true;
    }

    function hideReport() {
        $('#report').hidden = true;
        $('main').hidden = false;
    }

    function onKeyDown(event) {
        if (!$('#report').hidden) {
            if (event.code === 'Escape') {
                hideReport();
            }
            return;
        }
        if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        const action = Object.keys(ACTIONS).find((name) => settings.keys[name] === event.code);
        const input = event.target instanceof HTMLInputElement ? event.target : null;
        const arrow = { ArrowUp: -1, ArrowDown: 1 }[event.code];
        if (input && event.code === 'Backspace') {
            return;
        }
        if (action) {
            event.preventDefault();
            if (!event.repeat) {
                run[action]();
            }
        } else if (suggestion && (event.code === 'Enter' || event.code === 'Escape')) {
            event.preventDefault();
            if (!event.repeat) {
                answerSuggestion(event.code === 'Enter');
            }
        } else if (event.code === 'Escape') {
            closeForms();
        } else if (event.code === 'Enter' && input && input.closest('#goal-form')) {
            event.preventDefault();
            nextGoalField(input);
        } else if (event.code === 'Enter' && input && input.closest('#log')) {
            input.blur();
            render();
        } else if (arrow && input && input.closest('#penalty-form')) {
            event.preventDefault();
            const types = Object.keys(Core.PENALTY_TYPES);
            selectPenaltyType(types[(types.indexOf(penaltyType) + arrow + types.length) % types.length]);
        } else if (input) {
            /* The Czech layout types accented letters on the digit row, take the physical key instead. */
            const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code);
            if (digit && input.inputMode === 'numeric' && event.key !== digit[1] && !event.shiftKey) {
                event.preventDefault();
                if (input.value.length < input.maxLength) {
                    input.setRangeText(digit[1], input.selectionStart, input.selectionEnd, 'end');
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        } else if (arrow && !game.running) {
            event.preventDefault();
            act(() => Core.correctClock(game, -arrow * 1000));
        }
    }

    for (const [id, profile] of Object.entries(settings.profiles)) {
        $('#profile').append(new Option(profile.name, id));
    }
    $('#profile').value = settings.profileId;
    $('#profile').addEventListener('change', (event) => {
        const untouched = !Core.hasData(game);
        if (untouched || confirm('Změna profilu začne nový zápas. Pokračovat?')) {
            settings.profileId = event.target.value;
            if (untouched) {
                game.profile = { ...settings.profiles[settings.profileId] };
                save();
                render();
            } else {
                newGame();
            }
        } else {
            event.target.value = settings.profileId;
        }
        event.target.blur();
    });
    $('#new-game').addEventListener('click', () => {
        if (confirm('Začít nový zápas? Tento zůstane v Uložených zápasech.')) {
            newGame();
        }
    });
    $('#open-archive').addEventListener('click', () => {
        renderArchive();
        $('#archive').showModal();
    });
    $('#export').addEventListener('click', () => download(JSON.stringify(game), 'application/json', 'json'));
    $('#import').addEventListener('change', (event) => importBackup(event.target));
    $('#subtract').addEventListener('click', () => act(() => {
        game.running = true;
        Core.tick(game, game.lostMs);
        game.running = false;
        delete game.lostMs;
    }));
    $('#keep-time').addEventListener('click', () => act(() => delete game.lostMs));
    $('#next-period').addEventListener('click', () => {
        if (!Core.timeLeft(game) || confirm('Část ještě neskončila. Přejít na další?')) {
            act(() => Core.nextPeriod(game));
        }
    });
    $('#toggle').addEventListener('click', toggle);
    $('#rewind').addEventListener('click', rewind);
    $('#timeout').addEventListener('click', timeout);
    $('#horn').addEventListener('click', run.horn);
    $('#undo').addEventListener('click', undo);
    $('#suggestion-yes').addEventListener('click', () => answerSuggestion(true));
    $('#suggestion-no').addEventListener('click', () => answerSuggestion(false));
    for (const button of document.querySelectorAll('[data-close]')) {
        button.addEventListener('click', closeForms);
    }
    for (const [type, name] of Object.entries(Core.PENALTY_TYPES)) {
        const button = make('button', { type: 'button', textContent: name });
        button.dataset.type = type;
        button.addEventListener('click', () => selectPenaltyType(type));
        $('#penalty-types').append(button);
    }
    $('#penalty-form').addEventListener('submit', submitPenalty);
    $('#goalie-form').addEventListener('submit', (event) => {
        event.preventDefault();
        submitGoalie(Core.changeGoalie);
    });
    $('#goalie-rename').addEventListener('click', () => submitGoalie(Core.numberGoalie));
    $('#goal-form').addEventListener('submit', (event) => event.preventDefault());
    $('#goal-form').addEventListener('input', (event) => {
        act(() => Core.setPlayer(game, goalId, event.target.dataset.field, event.target.value.trim()));
    });
    $('#log').addEventListener('input', (event) => {
        const { id, field } = event.target.dataset;
        act(() => Core.setPlayer(game, Number(id), field, event.target.value.trim()));
    });
    $('#log').addEventListener('focusout', () => setTimeout(render));
    $('#log').addEventListener('click', (event) => {
        const id = Number(event.target.dataset.remove);
        if (id && confirm('Smazat událost ze zápisu?')) {
            document.activeElement.blur();
            act(() => Core.removeEvent(game, id));
            if (id === goalId) {
                closeForms();
            }
        }
    });
    for (const button of document.querySelectorAll('[data-adjust]')) {
        button.addEventListener('click', () => act(() => Core.correctClock(game, button.dataset.adjust * 1000)));
    }
    for (const element of document.querySelectorAll('.teams > .team')) {
        const { team } = element.dataset;
        element.querySelector('.goal').addEventListener('click', () => goal(team));
        element.querySelector('.penalty').addEventListener('click', () => openPenaltyForm(team));
        element.querySelector('.save').addEventListener('click', () => addSave(team));
        element.querySelector('.change').addEventListener('click', () => openGoalieForm(team));
        element.querySelector('.unsave').addEventListener('click', () => act(() => {
            const last = game.saves.findLast((item) => item.goalie === game.goalie[team]);
            if (last) {
                Core.removeSave(game, last.id);
            }
        }));
        element.querySelector('ul').addEventListener('click', (event) => {
            if (event.target.dataset.remove) {
                endPenalty(Number(event.target.dataset.remove), Core.endPenalty);
            }
        });
    }

    for (const form of document.querySelectorAll('#shootout form')) {
        const { team } = form.dataset;
        const player = make('input', { inputMode: 'numeric', maxLength: 2, placeholder: 'číslo' });
        const scored = make('button', { type: 'submit', textContent: 'Gól' });
        const missed = make('button', { type: 'button', textContent: 'Neproměnil' });
        form.append(make('h4'), player, scored, missed, make('ul'));
        const shoot = (result) => {
            const number = player.value.trim();
            if (!/^\d{1,2}$/.test(number)) {
                player.focus();
                return;
            }
            player.value = '';
            act(() => {
                const { id } = Core.addShot(game, team, number, result);
                history.push(() => Core.removeShot(game, id));
            });
        };
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            shoot(true);
        });
        missed.addEventListener('click', () => shoot(false));
        form.addEventListener('click', (event) => {
            if (event.target.dataset.remove) {
                act(() => Core.removeShot(game, Number(event.target.dataset.remove)));
            }
        });
    }
    $('#open-shootout').addEventListener('click', () => {
        $('#shootout').hidden = !$('#shootout').hidden;
    });

    $('#open-report').addEventListener('click', showReport);
    $('#close-report').addEventListener('click', hideReport);
    $('#print').addEventListener('click', () => window.print());
    $('#save-csv').addEventListener('click', () => {
        download(Report.toCsv(game, teamNames()), 'text/csv;charset=utf-8', 'csv');
    });

    $('#open-info').addEventListener('click', () => {
        for (const input of document.querySelectorAll('[data-info]')) {
            input.value = game.info[input.dataset.info] || '';
        }
        $('#info').showModal();
    });
    $('#info').addEventListener('close', () => act(() => {
        for (const input of document.querySelectorAll('[data-info]')) {
            game.info[input.dataset.info] = input.value.trim();
        }
    }));

    $('#open-settings').addEventListener('click', () => {
        renderSettings();
        $('#settings').showModal();
    });
    $('#settings').addEventListener('close', () => {
        const profile = settings.profiles[settings.profileId];
        for (const input of document.querySelectorAll('[id^="set-"]')) {
            if (input.value && input.checkValidity()) {
                profile[input.id.slice(4)] = Number(input.value);
            }
        }
        settings.periodHorn = $('#period-horn').checked;
        settings.lastMinute = $('#last-minute').checked;
        settings.voice = $('#voice').value;
        for (const team of Object.keys(TEAMS)) {
            settings.goalSounds[team] = goalBlock(team, 'select').value;
        }
        if ($('#stadion-url').checkValidity()) {
            settings.stadionUrl = $('#stadion-url').value;
        }
        act(() => {
            game.profile = { ...profile };
            game.elapsed = Math.min(game.elapsed, Core.periodLength(game));
            game.period = Math.min(game.period, game.profile.periods);
        });
        renderStadion();
    });
    $('#test-last-minute').addEventListener('click', () => {
        Sound.lastMinute($('#voice').value, store.recording('announcement'));
    });
    $('#recording').addEventListener('change', (event) => {
        loadRecording(event.target, 'announcement', renderVoices);
    });
    for (const team of Object.keys(TEAMS)) {
        const name = GOAL_FILES[team];
        goalBlock(team, 'input').addEventListener('change', (event) => {
            loadRecording(event.target, name, (selected) => renderGoalSound(team, selected));
        });
        goalBlock(team, '.test').addEventListener('click', () => {
            Sound.goal(goalBlock(team, 'select').value, store.recording(name));
        });
        goalBlock(team, '.delete').addEventListener('click', () => {
            if (confirm('Smazat vlastní zvuk gólu?')) {
                Sound.stopGoal();
                store.saveRecording(name, '');
                renderGoalSound(team, 'fanfare');
            }
        });
    }
    $('#settings').addEventListener('close', () => Sound.stopGoal());
    $('#delete-recording').addEventListener('click', () => {
        if (confirm('Smazat vlastní nahrávku?')) {
            store.saveRecording('announcement', '');
            renderVoices('');
        }
    });
    if (window.speechSynthesis) {
        speechSynthesis.addEventListener('voiceschanged', () => renderVoices($('#voice').value));
    }
    $('#bindings').addEventListener('click', (event) => {
        const button = event.target.closest('[data-bind]');
        if (!button) {
            return;
        }
        button.textContent = '…';
        button.addEventListener('keydown', (press) => {
            press.preventDefault();
            press.stopPropagation();
            const used = Object.keys(ACTIONS).some((name) => settings.keys[name] === press.code);
            if (!used && !['Escape', 'Enter', 'Tab'].includes(press.code)) {
                settings.keys[button.dataset.bind] = press.code;
            }
            renderSettings();
        }, { once: true });
    });

    /* Buttons must not keep focus, otherwise Space or Enter would press them again. */
    document.addEventListener('mousedown', (event) => {
        if (event.target.closest('button') && !event.target.closest('dialog')) {
            event.preventDefault();
        }
    });
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', () => setTimeout(() => {
        $('#focus-warning').hidden = document.activeElement !== $('#frame');
    }));
    window.addEventListener('focus', () => {
        $('#focus-warning').hidden = true;
    });
    $('#focus-warning').addEventListener('click', () => {
        $('#frame').blur();
        window.focus();
        $('#focus-warning').hidden = true;
    });
    window.addEventListener('beforeunload', (event) => {
        if (game.running || Core.hasData(game)) {
            event.preventDefault();
        }
    });
    /* Save the exact state whenever the window is hidden or closed. */
    for (const type of ['pagehide', 'visibilitychange']) {
        window.addEventListener(type, () => {
            advance();
            save();
        });
    }
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
        navigator.keyboard.getLayoutMap().then((map) => {
            layout = map;
            render();
        }).catch(() => {});
    }

    let lastSave = 0;
    setInterval(() => {
        const ticking = game.running || game.breakLeft > 0 || game.timeoutLeft > 0;
        advance();
        if (ticking) {
            render();
            const idle = !(game.running || game.breakLeft || game.timeoutLeft);
            if (idle || performance.now() - lastSave > 1000) {
                lastSave = performance.now();
                save();
            }
        }
    }, 100);

    save();
    render();
    renderStadion();
    /* Ask the browser not to throw the data away when it runs out of space. */
    if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist();
    }
}

/* Only one window may work with the match, two would overwrite each other. */
(function () {
    'use strict';

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('sw.js');
    }
    document.querySelector('#retry').addEventListener('click', () => location.reload());
    if (!navigator.locks) {
        main();
        return;
    }
    navigator.locks.request('hokej-casomira', { ifAvailable: true }, (lock) => {
        if (!lock) {
            document.querySelector('#locked').hidden = false;
            document.querySelector('main').hidden = true;
            return undefined;
        }
        main();
        return new Promise(() => {}); // held until the window is closed
    });
})();
