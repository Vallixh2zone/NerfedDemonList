import { fetchLeaderboard, fetchProfiles } from '../content.js';
import { localize, flagUrl, countryName } from '../util.js';
import Spinner from './Spinner.js';
import PlayerTags from './PlayerTags.js';

// A player's public stats. Used by the player page (/player/Name) and the Stats tab
// of the Account page. It only ever shows what's already public on the leaderboards.
//
// Use: <PlayerStats name="Cesium" />
// On your own account, pass own + your current country/picture so changes show right away.

export default {
    components: { Spinner, PlayerTags },
    props: {
        name: { type: String, required: true },
        own: { type: Boolean, default: false },
        ownCountry: { type: String, default: null },
        ownAvatar: { type: String, default: null },
    },
    template: `
        <Spinner v-if="loading"></Spinner>

        <section v-else-if="!found" class="account-card">
            <h1>Player not found</h1>
            <p>Nobody called <strong>{{ name }}</strong> is on the list. They may have changed their name.</p>
            <router-link class="account-btn" to="/leaderboard">Open the leaderboard</router-link>
        </section>

        <div v-else class="profile">
            <p v-if="errs.length" class="account-error">
                Some stats may be missing, because these levels could not be loaded: {{ errs.join(', ') }}
            </p>

            <section class="account-card profile-head">
                <img v-if="avatar" class="account-avatar" :src="avatar" alt="" referrerpolicy="no-referrer" />
                <div v-else class="account-avatar account-avatar--empty" aria-hidden="true">{{ displayName[0] }}</div>
                <div class="profile-head__text">
                    <h1>{{ displayName }}</h1>
                    <p v-if="country" class="user-with-flag">
                        <img class="flag" :src="flagUrl(country)" alt="" />
                        {{ countryName(country) }}
                    </p>
                    <PlayerTags :tags="tags"></PlayerTags>
                </div>
                <div class="profile-points">
                    <p class="profile-points__number">{{ localize(player ? player.total : 0) }}</p>
                    <p class="muted">points</p>
                </div>
            </section>

            <dl class="profile-tiles">
                <div>
                    <dt>Player rank</dt>
                    <dd>{{ playerRank ? '#' + playerRank : '–' }}</dd>
                </div>
                <div v-if="countryRank">
                    <dt>Rank in {{ countryName(country) }}</dt>
                    <dd>#{{ countryRank }}</dd>
                </div>
                <div>
                    <dt>Creator rank</dt>
                    <dd>{{ creatorRank ? '#' + creatorRank : '–' }}</dd>
                </div>
                <div>
                    <dt>Levels beaten</dt>
                    <dd>{{ count('completed') }}</dd>
                </div>
                <div>
                    <dt>Levels verified</dt>
                    <dd>{{ count('verified') }}</dd>
                </div>
                <div>
                    <dt>Levels created</dt>
                    <dd>{{ creator ? creator.total : 0 }}</dd>
                </div>
                <div v-if="hardest" class="profile-tiles__wide">
                    <dt>Hardest level beaten or verified</dt>
                    <dd>
                        <router-link :to="{ path: '/list', query: { level: hardest.rank } }">#{{ hardest.rank }} {{ hardest.level }}</router-link>
                    </dd>
                </div>
            </dl>

            <template v-for="group in groups" :key="group.key">
                <section v-if="count(group.key)" class="account-card">
                    <h2>{{ group.title }} ({{ count(group.key) }})</h2>
                    <table class="profile-table">
                        <tr v-for="s in player[group.key]">
                            <td class="rank">#{{ s.rank }}</td>
                            <td class="level">
                                <a :href="s.link" target="_blank" rel="noopener">{{ s.level }}</a>
                                <small v-if="group.key === 'progressed'">{{ s.percent }}%</small>
                            </td>
                            <td class="score">+{{ localize(s.score) }}</td>
                        </tr>
                    </table>
                </section>
            </template>

            <section v-if="creator" class="account-card">
                <h2>Levels created ({{ creator.total }})</h2>
                <table class="profile-table">
                    <tr v-for="l in creator.levels">
                        <td class="rank">#{{ l.rank }}</td>
                        <td class="level">
                            <router-link :to="{ path: '/list', query: { level: l.rank } }">{{ l.level }}</router-link>
                            <small v-if="l.with.length">with {{ l.with.join(', ') }}</small>
                        </td>
                    </tr>
                </table>
            </section>

            <section v-if="!player && !creator" class="account-card">
                <p v-if="own">You don't have any records yet. <router-link to="/submit">Submit your first one.</router-link></p>
                <p v-else>{{ displayName }} doesn't have any records yet.</p>
            </section>
        </div>
    `,
    data: () => ({
        loading: true,
        errs: [],
        player: null,
        playerRank: 0,
        creator: null,
        creatorRank: 0,
        countryBoard: [],
        profile: null,
        tags: [],
    }),
    computed: {
        groups: () => [
            { key: 'completed', title: 'Levels beaten' },
            { key: 'verified', title: 'Levels verified' },
            { key: 'progressed', title: 'In progress' },
        ],
        found() {
            return this.own || !!(this.player || this.creator || this.profile);
        },
        displayName() {
            if (this.own) return this.name;
            return this.profile?.name || this.player?.user || this.creator?.user || this.name;
        },
        publicCountry() {
            return this.player?.country || this.creator?.country || this.profile?.country || null;
        },
        country() {
            return (this.own && this.ownCountry) || this.publicCountry;
        },
        avatar() {
            return this.own ? this.ownAvatar : this.profile?.avatar || null;
        },
        countryRank() {
            // Skipped for a moment after changing country, until the leaderboard has caught up.
            if (!this.player || this.country !== this.publicCountry) return 0;
            const entry = this.countryBoard.find((c) => c.country === this.country);
            return entry ? entry.players.findIndex((p) => p.user === this.player.user) + 1 : 0;
        },
        hardest() {
            if (!this.player) return null;
            const beaten = [...this.player.completed, ...this.player.verified];
            return beaten.sort((a, b) => a.rank - b.rank)[0] || null;
        },
    },
    async mounted() {
        const [boards, profiles] = await Promise.all([fetchLeaderboard(), fetchProfiles()]);
        const key = this.name.toLowerCase();
        const p = boards.playerBoard.findIndex((x) => x.user.toLowerCase() === key);
        const c = boards.creatorBoard.findIndex((x) => x.user.toLowerCase() === key);
        this.player = boards.playerBoard[p] || null;
        this.playerRank = p + 1;
        this.creator = boards.creatorBoard[c] || null;
        this.creatorRank = c + 1;
        this.countryBoard = boards.countryBoard;
        this.profile = profiles[key] || null;
        this.tags = boards.playerTags[key] || [];
        this.errs = boards.errs;
        this.loading = false;
    },
    methods: {
        localize,
        flagUrl,
        countryName,
        count(key) {
            return this.player ? this.player[key].length : 0;
        },
    },
};
