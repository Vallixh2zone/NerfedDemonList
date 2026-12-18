import { json } from '../_lib/server.js';

// GET /api/creator-exclusions → creators a mod has taken off the creator leaderboard for a level.
// Public, because the leaderboard page needs it to count levels.
export async function onRequestGet({ env }) {
    const { results } = await env.DB.prepare(
        'SELECT level, creator_lower AS creator FROM creator_exclusions',
    ).all();
    return json({ excluded: results }, 200, { 'Cache-Control': 'public, max-age=60' });
}
