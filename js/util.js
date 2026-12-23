// https://stackoverflow.com/questions/3452546/how-do-i-get-the-youtube-video-id-from-a-url
export function getYoutubeIdFromUrl(url) {
    return url.match(
        /.*(?:youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=)([^#\&\?]*).*/,
    )?.[1] ?? '';
}

export function embed(video) {
    return `https://www.youtube.com/embed/${getYoutubeIdFromUrl(video)}`;
}

export function localize(num) {
    // Points are whole numbers, so don't pad them with ".000".
    return num.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function getThumbnailFromId(id) {
    return `https://img.youtube.com/vi/${id}/mqdefault.jpg`;
}

// https://stackoverflow.com/questions/2450954/how-to-randomize-shuffle-a-javascript-array
export function shuffle(array) {
    let currentIndex = array.length, randomIndex;

    while (currentIndex != 0) {
        randomIndex = Math.floor(Math.random() * currentIndex);
        currentIndex--;
        [array[currentIndex], array[randomIndex]] = [
            array[randomIndex],
            array[currentIndex],
        ];
    }

    return array;
}

export function flagUrl(code) {
    if (!code) return null;
    // Vector flags stay sharp at any size (the old 20x15 pictures looked blurry).
    return `https://cdnjs.cloudflare.com/ajax/libs/flag-icons/7.3.2/flags/4x3/${code.toLowerCase()}.svg`;
}

export function countryName(code) {
    if (!code) return '';
    try {
        return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase());
    } catch {
        return code.toUpperCase();
    }
}

/** Turns "#1F7AE0", "1f7ae0" or "#17e" into "#1f7ae0". Returns null if it isn't a hex color. */
export function cleanHex(text) {
    let hex = String(text || '').trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(hex)) hex = [...hex].map((c) => c + c).join('');
    return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : null;
}

/** Look of a tag: a named color uses its css class, a hex color is set directly. */
export function tagLook(color) {
    const hex = String(color).startsWith('#') && cleanHex(color);
    return hex ? { style: { '--tag': hex } } : { class: `tag--${color}` };
}
