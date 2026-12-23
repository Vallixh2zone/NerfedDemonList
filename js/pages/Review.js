// The Mod panel (/mod). Every action is checked again on the server, so hiding it here is only for looks.
import { store } from '../main.js';
import { fetchList, fetchCreatorExclusions, fetchLeaderboard, fetchProfiles, fetchTags } from '../content.js';
import { session, api } from '../auth.js';
import { getYoutubeIdFromUrl, cleanHex, tagLook } from '../util.js';
import Spinner from '../components/Spinner.js';

function youtubeEmbed(link) {
    try {
        const host = new URL(link).hostname.replace(/^www\.|^m\./, '');
        if (host !== 'youtube.com' && host !== 'youtu.be') return null;
    } catch {
        return null;
    }
    const id = getYoutubeIdFromUrl(link);
    return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

export default {
    components: { Spinner },
    template: `
        <main class="page-account" :class="{ dark: store.dark }">
            <div class="account-container account-container--wide">
                <Spinner v-if="!session.loaded || (loading && session.user && session.user.staff)"></Spinner>
                <section v-else-if="!session.user || !session.user.staff" class="account-card">
                    <h1>Mods only</h1>
                    <p>Log in with a mod's Discord account to open the mod panel.</p>
                </section>
                <template v-else>
                    <h1>Mod panel</h1>
                    <p class="account-error" v-if="error">{{ error }}</p>
                    <div class="tabs mod-tabs">
                        <button class="tab type-label-lg" :class="{ selected: tab === 'pending' }" @click="tab = 'pending'">Pending ({{ pending.length }})</button>
                        <button class="tab type-label-lg" :class="{ selected: tab === 'claims' }" @click="tab = 'claims'">Names ({{ claims.length + renames.length }})</button>
                        <button class="tab type-label-lg" :class="{ selected: tab === 'recent' }" @click="tab = 'recent'">Recently reviewed</button>
                        <button class="tab type-label-lg" :class="{ selected: tab === 'creators' }" @click="tab = 'creators'">Creators</button>
                        <button class="tab type-label-lg" :class="{ selected: tab === 'tags' }" @click="tab = 'tags'">Tags</button>
                    </div>

                    <template v-if="tab === 'pending'">
                        <p v-if="!pending.length" class="account-card">Nothing to review. 🎉</p>
                        <section v-for="s in pending" :key="s.id" class="account-card review-card">
                            <div class="review-video">
                                <iframe v-if="embed(s.link)" :src="embed(s.link)" frameborder="0" allowfullscreen></iframe>
                                <a v-else :href="s.link" target="_blank" rel="noopener noreferrer" class="account-btn">Open video ↗</a>
                            </div>
                            <div class="review-info">
                                <h2>{{ s.user }} — {{ s.percent }}% on {{ levelLabel(s.level) }}</h2>
                                <p class="type-label-md">{{ who(s) }} · {{ s.hz }}Hz{{ s.mobile ? ' · Mobile' : '' }} · {{ ago(s.created_at) }}</p>
                                <p class="type-label-md">Needs {{ minFor(s.level) }}%+ · Current best on this level: {{ currentBest(s.level, s.user) }}</p>
                                <p><a :href="s.link" target="_blank" rel="noopener noreferrer">Video link ↗</a>
                                   <template v-if="s.raw_footage"> · <a :href="s.raw_footage" target="_blank" rel="noopener noreferrer">Raw footage ↗</a></template></p>
                                <p v-if="s.notes" class="review-notes">“{{ s.notes }}”</p>
                                <input v-model="reasons[s.id]" maxlength="300" placeholder="Reason (required to reject, optional to accept)" />
                                <div class="account-row">
                                    <button class="account-btn" :disabled="busy" @click="decide(s, 'accept')">Accept</button>
                                    <button class="account-btn account-btn--danger" :disabled="busy" @click="decide(s, 'reject')">Reject</button>
                                    <button class="account-btn account-btn--ghost" :disabled="busy" @click="userAction(s.user_id, 'ban', s.user)">Ban player</button>
                                </div>
                            </div>
                        </section>
                    </template>

                    <template v-if="tab === 'claims'">
                        <h2 v-if="renames.length">Name change requests</h2>
                        <section v-for="u in renames" :key="'r' + u.id" class="account-card">
                            <h2>{{ u.name }} → {{ u.pending_name }}</h2>
                            <p class="type-label-md">{{ who(u) }} · {{ u.accepted }} accepted record(s) on the site · asked {{ ago(u.pending_name_at) }}</p>
                            <p v-if="u.newNameOnList" class="account-error">⚠ "{{ u.pending_name }}" already has records in the list files. Only approve if this account really is that player.</p>
                            <p v-if="u.oldNameOnList" class="account-error">⚠ "{{ u.name }}" has records in the list files (data/*.json). Those won't move automatically. Rename them in the files too if you approve.</p>
                            <div class="account-row">
                                <button class="account-btn" :disabled="busy" @click="userAction(u.id, 'approve-rename')">Approve</button>
                                <button class="account-btn account-btn--danger" :disabled="busy" @click="userAction(u.id, 'deny-rename')">Deny</button>
                            </div>
                        </section>

                        <h2>New accounts claiming a name</h2>
                        <p class="account-card">These accounts picked a name that already has records on the list. Only confirm if you know the Discord account belongs to that player.</p>
                        <section v-for="u in claims" :key="u.id" class="account-card">
                            <h2>{{ u.name }}</h2>
                            <p class="type-label-md">{{ who(u) }}</p>
                            <div class="account-row">
                                <button class="account-btn" :disabled="busy" @click="userAction(u.id, 'verify-name')">Confirm it's them</button>
                                <button class="account-btn account-btn--ghost" :disabled="busy" @click="userAction(u.id, 'reset-name')">Make them pick another name</button>
                            </div>
                        </section>
                    </template>

                    <template v-if="tab === 'creators'">
                        <section class="account-card">
                            <h2>Creator leaderboard</h2>
                            <p>Turn a creator off to stop that level counting for them on the Creators leaderboard. The level page still lists them as a creator. Changes show on the leaderboard within a minute.</p>
                            <div class="account-row creator-filters">
                                <label>
                                    <span class="type-label-md">Find a level or creator</span>
                                    <input v-model="creatorSearch" type="search" placeholder="e.g. Flamewall or Cesium" />
                                </label>
                                <label class="account-check account-check--inline">
                                    <input type="checkbox" v-model="onlyOff" />
                                    <span>Only levels with someone turned off ({{ offCount }})</span>
                                </label>
                            </div>
                        </section>
                        <section class="account-card">
                            <ul class="creator-levels">
                                <li v-for="l in creatorLevels" :key="l.path" class="creator-level">
                                    <p class="creator-level__name"><span class="muted">#{{ l.rank }}</span> {{ l.name }}</p>
                                    <div class="creator-level__chips">
                                        <button
                                            v-for="c in l.creators"
                                            :key="c"
                                            class="creator-chip"
                                            :class="{ off: isOff(l.path, c) }"
                                            :aria-pressed="!isOff(l.path, c)"
                                            :disabled="creatorBusy === l.path + ':' + c.toLowerCase()"
                                            :title="isOff(l.path, c) ? 'Not counted. Click to count this level for ' + c : 'Counted. Click to stop counting this level for ' + c"
                                            @click="toggleCreator(l, c)"
                                        >
                                            <span class="creator-chip__dot" aria-hidden="true"></span>
                                            {{ c }}
                                            <span class="creator-chip__state">{{ isOff(l.path, c) ? 'Off' : 'On' }}</span>
                                        </button>
                                    </div>
                                </li>
                                <li v-if="!creatorLevels.length" class="muted">No levels match.</li>
                            </ul>
                        </section>
                    </template>

                    <template v-if="tab === 'tags'">
                        <section class="account-card">
                            <h2>Tags</h2>
                            <p>Tags show on a player's stats page and on the leaderboard, within a minute.</p>
                            <form class="account-form tag-form" @submit.prevent="createTag">
                                <div class="account-row">
                                    <label>
                                        <span class="type-label-md">New tag</span>
                                        <input v-model="newTag.name" maxlength="24" required placeholder="e.g. Veteran" />
                                    </label>
                                    <fieldset class="tag-colors">
                                        <legend class="type-label-md">Color</legend>
                                        <label v-for="c in tagColors" :key="c" class="tag-color" :class="['tag--' + c, { selected: newTag.color === c }]" :title="c">
                                            <input type="radio" name="tag-color" class="visually-hidden" :value="c" v-model="newTag.color" @change="hexText = ''" :aria-label="c" />
                                        </label>
                                    </fieldset>
                                    <div class="tag-hex">
                                        <label for="tag-hex" class="type-label-md">Custom</label>
                                        <div class="tag-hex__row">
                                            <input type="color" :value="pickerHex" @input="setHex($event.target.value)" :class="{ selected: isHex }" aria-label="Color picker" title="Open the color picker" />
                                            <input id="tag-hex" type="text" v-model="hexText" @input="setHex(hexText, true)" maxlength="7" spellcheck="false" autocomplete="off" placeholder="#1f7ae0" />
                                        </div>
                                    </div>
                                </div>
                                <div class="account-row tag-form__end">
                                    <button class="account-btn" :disabled="busy || hexBad">Create tag</button>
                                    <span v-if="newTag.name.trim()" class="tag" v-bind="tagLook(newTag.color)">{{ newTag.name }}</span>
                                    <span v-if="hexBad" class="muted">Hex codes look like #1f7ae0.</span>
                                </div>
                            </form>
                            <ul v-if="tags.length" class="tag-list">
                                <li v-for="t in tags" :key="t.id">
                                    <span class="tag" v-bind="tagLook(t.color)">{{ t.name }}</span>
                                    <span class="muted">{{ tagCount(t) }} {{ tagCount(t) === 1 ? 'player' : 'players' }}</span>
                                    <button class="account-link" :disabled="busy" @click="deleteTag(t)">Delete</button>
                                </li>
                            </ul>
                        </section>

                        <section class="account-card">
                            <h2>Players</h2>
                            <p v-if="!tags.length">Create a tag first, then you can give it to players here.</p>
                            <template v-else>
                                <p>Click a tag to give it to a player. Click it again to take it off.</p>
                                <div class="account-row creator-filters">
                                    <label>
                                        <span class="type-label-md">Find a player</span>
                                        <input v-model="tagSearch" type="search" placeholder="e.g. Cesium" />
                                    </label>
                                    <label class="account-check account-check--inline">
                                        <input type="checkbox" v-model="onlyTagged" />
                                        <span>Only players with tags</span>
                                    </label>
                                </div>
                                <ul class="creator-levels">
                                    <li v-for="p in taggablePlayers" :key="p" class="creator-level">
                                        <p class="creator-level__name"><router-link :to="{ name: 'player', params: { name: p } }">{{ p }}</router-link></p>
                                        <div class="creator-level__chips">
                                            <button
                                                v-for="t in tags"
                                                :key="t.id"
                                                class="tag tag-toggle"
                                                v-bind="tagLook(t.color)"
                                                :class="{ off: !hasTag(p, t) }"
                                                :aria-pressed="hasTag(p, t)"
                                                :disabled="tagBusy === p + ':' + t.id"
                                                @click="toggleTag(p, t)"
                                            >{{ hasTag(p, t) ? '✓' : '+' }} {{ t.name }}</button>
                                        </div>
                                    </li>
                                    <li v-if="!taggablePlayers.length" class="muted">No players match.</li>
                                </ul>
                            </template>
                        </section>
                    </template>

                    <template v-if="tab === 'recent'">
                        <section class="account-card">
                            <table class="account-table">
                                <tr><th>Player</th><th>Level</th><th>%</th><th>Status</th><th>By</th><th>Note</th><th></th></tr>
                                <tr v-for="s in recent" :key="s.id">
                                    <td>{{ s.user }}</td>
                                    <td><a :href="s.link" target="_blank" rel="noopener noreferrer">{{ levelLabel(s.level) }}</a></td>
                                    <td>{{ s.percent }}%</td>
                                    <td><span class="status" :class="'status--' + s.status">{{ s.status }}</span></td>
                                    <td>{{ s.reviewer || s.reviewer_username || s.reviewer_discord }}</td>
                                    <td>{{ s.reason || '' }}</td>
                                    <td><button class="account-link" :disabled="busy" @click="decide(s, 'reopen')">undo</button></td>
                                </tr>
                            </table>
                        </section>
                    </template>
                </template>
            </div>
        </main>
    `,
    data: () => ({
        store,
        session,
        loading: true,
        busy: false,
        error: '',
        tab: 'pending',
        pending: [],
        claims: [],
        renames: [],
        recent: [],
        reasons: {},
        levels: {},
        creatorsOff: new Set(), // "levelpath:creatorname" pairs that don't count
        creatorSearch: '',
        onlyOff: false,
        creatorBusy: '',
        tagColors: ['blue', 'teal', 'green', 'gold', 'orange', 'red', 'pink', 'purple', 'grey'],
        tags: [],
        tagged: new Set(), // "lowercase player:tag id" pairs
        players: [], // every name on the leaderboards, plus every account
        newTag: { name: '', color: 'blue' },
        hexText: '', // what's typed in the hex box
        tagSearch: '',
        onlyTagged: false,
        tagBusy: '',
    }),
    computed: {
        creatorLevels() {
            const q = this.creatorSearch.trim().toLowerCase();
            return Object.values(this.levels)
                .sort((a, b) => a.rank - b.rank)
                .map((l) => ({
                    path: l.path,
                    rank: l.rank,
                    name: l.name,
                    creators: l.creators && l.creators.length ? l.creators : [l.author],
                }))
                .filter((l) => !q || l.name.toLowerCase().includes(q) || l.creators.some((c) => c.toLowerCase().includes(q)))
                .filter((l) => !this.onlyOff || l.creators.some((c) => this.isOff(l.path, c)));
        },
        isHex() {
            return this.newTag.color.startsWith('#');
        },
        hexBad() {
            return !!this.hexText && !cleanHex(this.hexText);
        },
        pickerHex() {
            return this.isHex ? this.newTag.color : '#1f7ae0';
        },
        taggablePlayers() {
            const q = this.tagSearch.trim().toLowerCase();
            return this.players
                .filter((p) => !q || p.toLowerCase().includes(q))
                .filter((p) => !this.onlyTagged || this.tags.some((t) => this.hasTag(p, t)));
        },
        offCount() {
            return this.creatorsOff.size;
        },
    },
    watch: {
        'session.user': {
            handler(user) {
                if (user && user.staff) this.load();
            },
            immediate: true,
        },
    },
    methods: {
        embed: youtubeEmbed,
        // How to identify the player: Discord if linked, otherwise their NDL username.
        who(u) {
            const discord = u.discord_id && !String(u.discord_id).startsWith('local:');
            const parts = [];
            if (discord) parts.push(`Discord: ${u.discord_username} (ID ${u.discord_id})`);
            if (u.username) parts.push(`Username: ${u.username}`);
            if (!discord) parts.push('No Discord linked');
            return parts.join(' · ');
        },
        async load() {
            this.loading = true;
            try {
                const [data, list, off] = await Promise.all([
                    api('/api/review'),
                    fetchList(),
                    fetchCreatorExclusions(),
                    this.loadTags(),
                ]);
                Object.assign(this, data);
                this.creatorsOff = off;
                const levels = {};
                (list || []).forEach(([level], i) => {
                    if (level) levels[level.path] = { ...level, rank: i + 1 };
                });
                this.levels = levels;
            } catch (e) {
                this.error = e.message;
            }
            this.loading = false;
        },
        async loadTags() {
            const [{ tags, byPlayer }, boards, profiles] = await Promise.all([
                fetchTags(true),
                fetchLeaderboard(),
                fetchProfiles(),
            ]);
            this.tags = tags;
            const tagged = new Set();
            for (const [player, list] of Object.entries(byPlayer)) {
                for (const t of list) tagged.add(`${player}:${t.id}`);
            }
            this.tagged = tagged;

            const names = {};
            const all = [...boards.creatorBoard, ...boards.playerBoard].map((p) => p.user);
            for (const n of [...all, ...Object.values(profiles).map((p) => p.name)]) names[n.toLowerCase()] = n;
            // Someone with tags who isn't on the list any more still needs to show, so they can be taken off.
            for (const n of Object.keys(byPlayer)) names[n] ??= n;
            this.players = Object.values(names).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        },
        tagLook,
        /** From the color picker, or typed in the box (then leave the text alone while they type). */
        setHex(text, typing = false) {
            const hex = cleanHex(text);
            if (hex) this.newTag.color = hex;
            else if (!text) this.newTag.color = 'blue';
            if (!typing) this.hexText = hex;
        },
        hasTag(player, tag) {
            return this.tagged.has(`${player.toLowerCase()}:${tag.id}`);
        },
        tagCount(tag) {
            return [...this.tagged].filter((k) => k.endsWith(`:${tag.id}`)).length;
        },
        async createTag() {
            this.busy = true;
            this.error = '';
            try {
                const { tag } = await api('/api/review/tags', {
                    method: 'POST',
                    body: { action: 'create', name: this.newTag.name, color: this.newTag.color },
                });
                this.tags = [...this.tags, tag].sort((a, b) => a.name.localeCompare(b.name));
                this.newTag.name = '';
            } catch (e) {
                this.error = e.message;
            }
            this.busy = false;
        },
        async deleteTag(tag) {
            const n = this.tagCount(tag);
            const who = n ? ` It will be taken off ${n} ${n === 1 ? 'player' : 'players'}.` : '';
            if (!window.confirm(`Delete the tag "${tag.name}"?${who}`)) return;
            this.busy = true;
            this.error = '';
            try {
                await api('/api/review/tags', { method: 'POST', body: { action: 'delete', tag: tag.id } });
                this.tags = this.tags.filter((t) => t.id !== tag.id);
                this.tagged = new Set([...this.tagged].filter((k) => !k.endsWith(`:${tag.id}`)));
            } catch (e) {
                this.error = e.message;
            }
            this.busy = false;
        },
        async toggleTag(player, tag) {
            const key = `${player.toLowerCase()}:${tag.id}`;
            const adding = !this.tagged.has(key);
            // Update straight away, undo if the server says no.
            const set = (on) => {
                const next = new Set(this.tagged);
                on ? next.add(key) : next.delete(key);
                this.tagged = next;
            };
            set(adding);
            this.tagBusy = `${player}:${tag.id}`;
            this.error = '';
            try {
                await api('/api/review/tags', {
                    method: 'POST',
                    body: { action: adding ? 'add' : 'remove', tag: tag.id, player },
                });
            } catch (e) {
                set(!adding);
                this.error = e.message;
            }
            this.tagBusy = '';
        },
        isOff(path, creator) {
            return this.creatorsOff.has(`${path}:${String(creator).toLowerCase()}`);
        },
        async toggleCreator(level, creator) {
            const key = `${level.path}:${creator.toLowerCase()}`;
            const counted = this.isOff(level.path, creator); // currently off → turn on
            // Update straight away, undo if the server says no.
            const next = new Set(this.creatorsOff);
            counted ? next.delete(key) : next.add(key);
            this.creatorsOff = next;
            this.creatorBusy = key;
            this.error = '';
            try {
                await api('/api/review/creators', {
                    method: 'POST',
                    body: { level: level.path, creator, counted },
                });
            } catch (e) {
                const undo = new Set(this.creatorsOff);
                counted ? undo.add(key) : undo.delete(key);
                this.creatorsOff = undo;
                this.error = e.message;
            }
            this.creatorBusy = '';
        },
        levelLabel(path) {
            const l = this.levels[path];
            return l ? `#${l.rank} ${l.name}` : path;
        },
        minFor(path) {
            const l = this.levels[path];
            if (!l) return '?';
            return l.rank > 75 ? 100 : l.percentToQualify;
        },
        currentBest(path, user) {
            const r = this.levels[path]?.records.find(
                (r) => r.user.toLowerCase() === String(user).toLowerCase(),
            );
            return r ? `${r.percent}%` : 'none';
        },
        ago(t) {
            const mins = Math.round((Date.now() / 1000 - t) / 60);
            if (mins < 60) return `${mins}m ago`;
            if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
            return `${Math.round(mins / 1440)}d ago`;
        },
        async decide(s, action) {
            this.busy = true;
            this.error = '';
            try {
                await api(`/api/review/${s.id}`, {
                    method: 'POST',
                    body: { action, reason: this.reasons[s.id] || '' },
                });
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
            this.busy = false;
        },
        async userAction(id, action, name) {
            if (action === 'ban' && !window.confirm(`Ban ${name}? Their pending records will be hidden.`)) return;
            this.busy = true;
            this.error = '';
            try {
                await api(`/api/review/users/${id}`, { method: 'POST', body: { action } });
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
            this.busy = false;
        },
    },
};
