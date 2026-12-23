import { json } from '../_lib/server.js';

// GET /api/tags → every tag, and which players have it. Public: shown on the leaderboard and stats pages.
export async function onRequestGet({ env }) {
    const [tags, players] = await env.DB.batch([
        env.DB.prepare('SELECT id, name, color FROM tags ORDER BY name_lower'),
        env.DB.prepare('SELECT player_lower AS player, tag_id AS tag FROM player_tags'),
    ]);
    return json({ tags: tags.results, players: players.results }, 200, {
        'Cache-Control': 'public, max-age=60',
    });
}
