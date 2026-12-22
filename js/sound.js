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

    function czechVoices() {
        const voices = root.speechSynthesis ? root.speechSynthesis.getVoices() : [];
        return voices.filter((voice) => /^cs\b/i.test(voice.lang));
    }

    /*
     * The chosen voice, otherwise one installed in the computer: that works offline, a network one may stay silent.
     */
    function czechVoice(name) {
        const czech = czechVoices();
        return czech.find((voice) => voice.name === name)
            || czech.find((voice) => voice.localService) || czech[0] || null;
    }

    /* The list of voices loads lazily, ask early so it is ready for the first announcement. */
    if (root.speechSynthesis) {
        root.speechSynthesis.getVoices();
    }

    function say(text, voiceName) {
        if (root.speechSynthesis) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'cs-CZ';
            const voice = czechVoice(voiceName);
            if (voice) {
                utterance.voice = voice;
            }
            root.speechSynthesis.speak(utterance);
        }
    }

    root.Sound = {
        czechVoices,
        lastMinute: (voiceName) => say('Poslední minuta zápasu.', voiceName),
        horn: () => play('sawtooth', [[220, 0, 1.8], [277, 0, 1.8]]),
        goal: () => play('square', [[392, 0, 0.18], [523, 0.2, 0.18], [659, 0.4, 0.18], [784, 0.6, 0.7]]),
        penalty: () => play('triangle', [[880, 0, 0.2], [660, 0.25, 0.35]]),
    };
})(this);
