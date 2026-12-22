/* Synthesized sound effects, so the app needs no audio files and works offline. */
(function (root) {
    'use strict';

    let context = null;

    /* notes: [frequency, start in seconds, length in seconds] */
    function play(type, notes, volume = 0.3) {
        context = context || new AudioContext();
        context.resume();
        for (const [frequency, start, length] of notes) {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            const from = context.currentTime + start;
            oscillator.type = type;
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0, from);
            gain.gain.linearRampToValueAtTime(volume, from + 0.02);
            gain.gain.setValueAtTime(volume, from + length - 0.05);
            gain.gain.linearRampToValueAtTime(0, from + length);
            oscillator.connect(gain).connect(context.destination);
            oscillator.start(from);
            oscillator.stop(from + length);
        }
    }

    /* The sentence follows the language of the voice. */
    const LAST_MINUTE = { cs: 'Poslední minuta zápasu.', en: 'Last minute of the game.' };

    /*
     * A brass-like note: two slightly detuned saws and a sine an octave below, through a filter that opens with
     * the attack and closes again, which takes the sharp edge off.
     */
    function brass(frequency, start, length) {
        context = context || new AudioContext();
        context.resume();
        const from = context.currentTime + start;
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, from);
        filter.frequency.linearRampToValueAtTime(1400, from + 0.08);
        filter.frequency.linearRampToValueAtTime(900, from + length);
        gain.gain.setValueAtTime(0, from);
        gain.gain.linearRampToValueAtTime(0.15, from + 0.05);
        gain.gain.setValueAtTime(0.15, from + length - 0.1);
        gain.gain.linearRampToValueAtTime(0, from + length);
        filter.connect(gain).connect(context.destination);
        for (const [type, pitch, detune] of [['sawtooth', 1, -7], ['sawtooth', 1, 7], ['sine', 0.5, 0]]) {
            const oscillator = context.createOscillator();
            oscillator.type = type;
            oscillator.frequency.value = frequency * pitch;
            oscillator.detune.value = detune;
            oscillator.connect(filter);
            oscillator.start(from);
            oscillator.stop(from + length);
        }
    }

    /* The echo of a hall: noise dying away. */
    function hall(seconds) {
        const length = Math.round(context.sampleRate * seconds);
        const impulse = context.createBuffer(2, length, context.sampleRate);
        for (let channel = 0; channel < 2; channel += 1) {
            const data = impulse.getChannelData(channel);
            for (let i = 0; i < length; i += 1) {
                data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
            }
        }
        const reverb = context.createConvolver();
        reverb.buffer = impulse;
        return reverb;
    }

    /*
     * An electric organ: sine waves mixed like drawbars, a slow wobble like a rotating speaker and the hall around.
     * notes: [frequency, start in seconds, length in seconds]
     */
    function organ(notes) {
        context = context || new AudioContext();
        context.resume();
        const now = context.currentTime;
        const end = now + Math.max(...notes.map(([, start, length]) => start + length));
        const bus = context.createGain();
        const wet = context.createGain();
        const wobble = context.createOscillator();
        const depth = context.createGain();
        bus.gain.value = 0.11;
        wet.gain.value = 0.25;
        wobble.frequency.value = 6;
        depth.gain.value = 7; // cents
        wobble.connect(depth);
        bus.connect(context.destination);
        bus.connect(hall(1.4)).connect(wet).connect(context.destination);
        for (const [frequency, start, length] of notes) {
            const from = now + start;
            const gain = context.createGain();
            gain.gain.setValueAtTime(0, from);
            gain.gain.linearRampToValueAtTime(1, from + 0.03);
            gain.gain.setValueAtTime(1, from + length - 0.03);
            gain.gain.linearRampToValueAtTime(0, from + length + 0.05);
            gain.connect(bus);
            for (const [harmonic, level] of [[1, 1], [2, 0.6], [3, 0.3], [4, 0.2], [6, 0.08], [8, 0.05]]) {
                const oscillator = context.createOscillator();
                const volume = context.createGain();
                oscillator.frequency.value = frequency * harmonic;
                volume.gain.value = level;
                depth.connect(oscillator.detune);
                oscillator.connect(volume).connect(gain);
                oscillator.start(from);
                oscillator.stop(from + length + 0.05);
            }
        }
        wobble.start(now);
        wobble.stop(end + 0.05);
    }

    /* The value of the voice setting that stands for the own recording. */
    const RECORDING = '@recording';

    const language = (voice) => voice.lang.slice(0, 2).toLowerCase();

    /* macOS joke voices, unusable for an announcement. */
    const NOVELTY = new RegExp('^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|'
        + 'Trinoids|Whisper|Wobble|Zarvox)\\b');

    /* Czech voices first, then English ones. */
    function voices() {
        const installed = root.speechSynthesis ? root.speechSynthesis.getVoices() : [];
        const all = installed.filter((voice) => !NOVELTY.test(voice.name));
        return Object.keys(LAST_MINUTE).flatMap((code) => all.filter((voice) => language(voice) === code));
    }

    /*
     * The chosen voice, otherwise a Czech one installed in the computer: that works offline, a network one may stay
     * silent.
     */
    function pickVoice(name) {
        const czech = voices().filter((voice) => language(voice) === 'cs');
        return voices().find((voice) => voice.name === name)
            || czech.find((voice) => voice.localService) || czech[0] || null;
    }

    /* The list of voices loads lazily, ask early so it is ready for the first announcement. */
    if (root.speechSynthesis) {
        root.speechSynthesis.getVoices();
    }

    function announce(sentences, voiceName) {
        if (root.speechSynthesis) {
            const voice = pickVoice(voiceName);
            const utterance = new SpeechSynthesisUtterance(sentences[voice ? language(voice) : 'cs']);
            utterance.lang = voice ? voice.lang : 'cs-CZ';
            if (voice) {
                utterance.voice = voice;
            }
            root.speechSynthesis.speak(utterance);
        }
    }

    /* A recording that cannot be played is replaced by the synthesized sentence. */
    function lastMinute(voiceName, recording) {
        if (voiceName === RECORDING && recording) {
            new Audio(recording).play().catch(() => announce(LAST_MINUTE, ''));
        } else {
            announce(LAST_MINUTE, voiceName);
        }
    }

    const GOAL_SOUNDS = {
        fanfare: {
            name: 'Fanfára',
            /* G, C, E and a held G with the rest of the chord. */
            play: () => [[196, 0, 0.2], [262, 0.22, 0.2], [330, 0.44, 0.2], [392, 0.66, 1.1], [330, 0.66, 1.1],
                [262, 0.66, 1.1]].forEach(([tone, start, length]) => brass(tone, start, length)),
        },
        arena: {
            name: 'Lodní siréna',
            /* A low chord, every tone doubled slightly off to make it beat. */
            play: () => play('sawtooth', [116, 117, 146, 147, 174, 175].map((tone) => [tone, 0, 3]), 0.15),
        },
        organ: {
            name: 'Varhany',
            /* C, E, G, E, G and a held C major chord. */
            play: () => organ([[262, 0, 0.17], [330, 0.19, 0.17], [392, 0.38, 0.17], [330, 0.57, 0.17],
                [392, 0.76, 0.17], [523, 0.95, 1.3], [330, 0.95, 1.3], [392, 0.95, 1.3], [131, 0.95, 1.3]]),
        },
    };
    let goalPlayer = null;

    function stopGoal() {
        if (goalPlayer) {
            goalPlayer.pause();
            goalPlayer = null;
        }
    }

    /* 'none' is silent, a recording that cannot be played is replaced by the fanfare. */
    function goal(choice, recording) {
        stopGoal();
        if (choice === RECORDING && recording) {
            goalPlayer = new Audio(recording);
            goalPlayer.play().catch((error) => {
                if (error.name !== 'AbortError') {
                    GOAL_SOUNDS.fanfare.play();
                }
            });
        } else if (choice !== 'none') {
            (GOAL_SOUNDS[choice] || GOAL_SOUNDS.fanfare).play();
        }
    }

    root.Sound = {
        RECORDING,
        GOAL_SOUNDS,
        goal,
        stopGoal,
        voices,
        lastMinute,
        horn: () => play('sawtooth', [[220, 0, 1.8], [277, 0, 1.8]]),
        penalty: () => play('triangle', [[880, 0, 0.2], [660, 0.25, 0.35]]),
    };
})(this);
