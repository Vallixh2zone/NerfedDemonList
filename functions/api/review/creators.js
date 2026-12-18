import {
    checkWriteRequest,
    error,
    getLevel,
    getUser,
    json,
    now,
    readJson,
} from '../../_lib/server.js';

// POST /api/review/creators { level, creator, counted } → mods only.
// counted: false takes that creator off the creator leaderboard for that level; true puts them back.
// Only names in the level's creator listing can be changed.
export async function onRequestPost({ request, env }) {
    const bad = checkWriteRequest(request);
    if (bad) return bad;
    const user = await getUser(request, env);
    if (!user) return error('Not logged in', 401);
    if (!user.staff) return error('Mods only', 403);

    let body;
    try {
        body = await readJson(request);
    } catch {
        return error('Invalid JSON');
    }

    const level = await getLevel(env, request, body.level);
    if (!level) return error('That level is not on the list.');

    // Same rule as the leaderboard: the creator list, or the publisher if no creators are listed.
    const listed = level.data.creators && level.data.creators.length ? level.data.creators : [level.data.author];
    const creator = String(body.creator || '').trim().toLowerCase();
    if (!listed.some((n) => String(n).trim().toLowerCase() === creator)) {
        return error("That name isn't in this level's creator list.");
    }

    if (body.counted) {
        await env.DB.prepare('DELETE FROM creator_exclusions WHERE level = ? AND creator_lower = ?')
            .bind(body.level, creator)
            .run();
    } else {
        await env.DB.prepare(
            `INSERT INTO creator_exclusions (level, creator_lower, excluded_by, excluded_at) VALUES (?, ?, ?, ?)
             ON CONFLICT(level, creator_lower) DO NOTHING`,
        )
            .bind(body.level, creator, user.id, now())
            .run();
    }
    return json({ ok: true });
}
