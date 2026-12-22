/* Synthesized sound effects, so the app needs no audio files and works offline. */
(function (root) {
    'use strict';

    let context = null;

    /* notes: [frequency, start in seconds, length in seconds] */
    function play(type, notes) {
        context = context || new AudioContext();
        context.resume();
        for (const [frequency, start, length] of notes) {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            const from = context.currentTime + start;
            oscillator.type = type;
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0, from);
            gain.gain.linearRampToValueAtTime(0.3, from + 0.02);
            gain.gain.setValueAtTime(0.3, from + length - 0.05);
            gain.gain.linearRampToValueAtTime(0, from + length);
            oscillator.connect(gain).connect(context.destination);
            oscillator.start(from);
            oscillator.stop(from + length);
        }
    }

    /* The sentence follows the language of the voice. */
    const LAST_MINUTE = { cs: 'Poslední minuta zápasu.', en: 'Last minute of the game.' };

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

    root.Sound = {
        RECORDING,
        voices,
        lastMinute,
        horn: () => play('sawtooth', [[220, 0, 1.8], [277, 0, 1.8]]),
        goal: () => play('square', [[392, 0, 0.18], [523, 0.2, 0.18], [659, 0.4, 0.18], [784, 0.6, 0.7]]),
        penalty: () => play('triangle', [[880, 0, 0.2], [660, 0.25, 0.35]]),
    };
})(this);
