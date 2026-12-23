import { checkWriteRequest, cleanText, error, getUser, json, now, readJson } from '../../_lib/server.js';

const COLORS = ['blue', 'teal', 'green', 'gold', 'orange', 'red', 'pink', 'purple', 'grey'];
// A tag's color is one of the names above, or any hex code like #1f7ae0.
const HEX = /^#[0-9a-f]{6}$/;
const MAX_TAGS = 50;

// POST /api/review/tags → mods only.
//   { action: "create", name, color }   make a new tag
//   { action: "delete", tag }           delete a tag, and take it off everyone
//   { action: "add" | "remove", tag, player }
// Tags belong to a player's list name, so players without an account can have them too.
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

    if (body.action === 'create') {
        const name = cleanText(body.name, 100).replace(/\s+/g, ' ');
        if (!name || name.length > 24) return error('Tag names are 1–24 characters.');
        const color = String(body.color || '').toLowerCase();
        if (!COLORS.includes(color) && !HEX.test(color)) return error('Pick a color, or enter a hex code like #1f7ae0.');
        const lower = name.toLowerCase();
        const taken = await env.DB.prepare('SELECT id FROM tags WHERE name_lower = ?').bind(lower).first();
        if (taken) return error('There is already a tag with that name.');
        const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM tags').first();
        if (count.n >= MAX_TAGS) return error(`You can have at most ${MAX_TAGS} tags. Delete one first.`);
        const tag = await env.DB.prepare(
            'INSERT INTO tags (name, name_lower, color, created_at) VALUES (?, ?, ?, ?) RETURNING id, name, color',
        )
            .bind(name, lower, color, now())
            .first();
        return json({ tag }, 201);
    }

    const id = Number(body.tag);
    if (!Number.isInteger(id) || id < 1) return error('Bad tag');
    const tag = await env.DB.prepare('SELECT id FROM tags WHERE id = ?').bind(id).first();
    if (!tag) return error('That tag no longer exists. Refresh the page.', 404);

    if (body.action === 'delete') {
        await env.DB.batch([
            env.DB.prepare('DELETE FROM player_tags WHERE tag_id = ?').bind(id),
            env.DB.prepare('DELETE FROM tags WHERE id = ?').bind(id),
        ]);
        return json({ ok: true });
    }

    const player = cleanText(body.player, 65).toLowerCase();
    if (!player || player.length > 64) return error('Pick a player.');
    if (body.action === 'add') {
        await env.DB.prepare(
            `INSERT INTO player_tags (player_lower, tag_id, added_by, added_at) VALUES (?, ?, ?, ?)
             ON CONFLICT(player_lower, tag_id) DO NOTHING`,
        )
            .bind(player, id, user.id, now())
            .run();
    } else if (body.action === 'remove') {
        await env.DB.prepare('DELETE FROM player_tags WHERE player_lower = ? AND tag_id = ?').bind(player, id).run();
    } else {
        return error('Unknown action');
    }
    return json({ ok: true });
}
