/* Keeps the match in browser storage: the current one, an archive of earlier ones and damaged data. */
(function (root) {
    'use strict';

    const KEY = 'hokej-casomira-2';
    const ARCHIVE_KEY = `${KEY}-archive`;
    const BROKEN_KEY = `${KEY}-broken`;
    const ARCHIVE_SIZE = 30;
    /* The announcement keeps the key without a suffix, so that an uploaded one is not lost. */
    const recordingKey = (name) => `${KEY}-recording${name === 'announcement' ? '' : `-${name}`}`;

    function create(storage) {
        function read(key, fallback) {
            let raw = null;
            try {
                raw = storage.getItem(key);
                return JSON.parse(raw) || fallback;
            } catch {
                /* Keep what cannot be read, the next save would overwrite it. */
                if (raw) {
                    write(`${BROKEN_KEY}-${key}`, raw);
                }
                return fallback;
            }
        }

        function write(key, text) {
            try {
                storage.setItem(key, text);
                return true;
            } catch {
                return false;
            }
        }

        const archived = () => read(ARCHIVE_KEY, []);

        return {
            load: () => read(KEY, {}),
            save: (data) => write(KEY, JSON.stringify(data)),
            archived,
            /* Own sounds as data URLs, apart from the match, which is saved every second. */
            recording: (name) => storage.getItem(recordingKey(name)) || '',
            saveRecording: (name, dataUrl) => write(recordingKey(name), dataUrl),
            /* Newest first; a match that is archived again replaces its older copy. */
            archive(game, savedAt = Date.now()) {
                const others = archived().filter((entry) => entry.game.id !== game.id);
                const list = [{ savedAt, game: { ...game, running: false } }, ...others];
                return write(ARCHIVE_KEY, JSON.stringify(list.slice(0, ARCHIVE_SIZE)));
            },
        };
    }

    if (typeof module !== 'undefined') {
        module.exports = { create };
    } else {
        root.Store = { create };
    }
})(this);
