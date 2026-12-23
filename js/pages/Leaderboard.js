import { fetchLeaderboard } from '../content.js';
import { localize, flagUrl, countryName } from '../util.js';
import Spinner from '../components/Spinner.js';
import Dropdown from '../components/Dropdown.js';
import PlayerTags from '../components/PlayerTags.js';

export default {
    components: {
        Spinner,
        Dropdown,
        PlayerTags,
    },
    data: () => ({
        playerBoard: [],
        countryBoard: [],
        creatorBoard: [],
        creatorCountryBoard: [],
        playerTags: {},
        loading: true,
        board: 'players', // 'players' or 'creators'
        view: 'individual', // 'individual' or 'countries'
        selected: 0,
        err: [],
    }),
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-leaderboard-container">
            <div class="page-leaderboard">
                <div class="error-container">
                    <p class="error" v-if="err.length > 0">
                        Leaderboard may be incorrect, as the following levels could not be loaded: {{ err.join(', ') }}
                    </p>
                </div>

                <div class="lb-controls">
                    <div class="lb-tabs tabs" role="tablist">
                        <button
                            class="tab type-label-lg"
                            role="tab"
                            :aria-selected="board === 'players'"
                            :class="{ selected: board === 'players' }"
                            @click="setBoard('players')"
                        >Players</button>
                        <button
                            class="tab type-label-lg"
                            role="tab"
                            :aria-selected="board === 'creators'"
                            :class="{ selected: board === 'creators' }"
                            @click="setBoard('creators')"
                        >Creators</button>
                    </div>
                    <Dropdown
                        :model-value="view"
                        @update:model-value="setView"
                        :options="viewOptions"
                        label="Show"
                    />
                </div>

                <!-- Ranking -->
                <div class="board-container">
                    <table class="board">
                        <thead>
                            <tr>
                                <th class="rank">Rank</th>
                                <th class="total">{{ board === 'players' ? 'Points' : 'Levels' }}</th>
                                <th>{{ view === 'countries' ? 'Country' : board === 'players' ? 'Player' : 'Creator' }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(row, i) in rows" :key="board + view + (row.user || row.country)">
                                <td class="rank">
                                    <p class="type-label-lg">#{{ i + 1 }}</p>
                                </td>
                                <td class="total">
                                    <p class="type-label-lg">{{ localize(row.total) }}</p>
                                </td>
                                <td class="user" :class="{ active: selected === i }">
                                    <button @click="select(i)">
                                        <span class="type-label-lg user-with-flag">
                                            <img
                                                v-if="row.country"
                                                class="flag"
                                                :src="flagUrl(row.country)"
                                                :alt="row.country"
                                            />
                                            <template v-if="view === 'countries'">
                                                {{ countryName(row.country) }}
                                                <span class="player-count">({{ board === 'players' ? row.playerCount : row.creatorCount }})</span>
                                            </template>
                                            <template v-else>{{ row.user }}</template>
                                        </span>
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <p v-if="!rows.length" class="muted lb-empty">
                        {{ view === 'countries'
                            ? 'No countries yet. Players set their country on their Account page.'
                            : 'Nobody here yet.' }}
                    </p>
                </div>

                <!-- Selected entry -->
                <transition name="swap" mode="out-in">
                    <!-- A player -->
                    <div class="player-container" v-if="board === 'players' && view === 'individual' && entry" :key="'p' + entry.user">
                        <div class="player panel">
                            <h1 class="user-with-flag">
                                <img v-if="entry.avatar" class="avatar" :src="entry.avatar" alt="" referrerpolicy="no-referrer" />
                                <img v-if="entry.country" class="flag flag-lg" :src="flagUrl(entry.country)" :alt="entry.country" />
                                #{{ selected + 1 }} {{ entry.user }}
                            </h1>
                            <PlayerTags :tags="playerTags[entry.user.toLowerCase()]"></PlayerTags>
                            <p class="player-total">{{ localize(entry.total) }} <span>points</span></p>
                            <p v-if="creatorFor(entry.user)" class="lb-crosslink">
                                Also made {{ plural(creatorFor(entry.user).entry.total, 'level') }} ·
                                <button @click="goTo('creators', entry.user)">#{{ creatorFor(entry.user).rank }} creator</button>
                            </p>
                            <router-link class="btn lb-stats" :to="{ name: 'player', params: { name: entry.user } }">View stats</router-link>

                            <template v-for="group in playerGroups" :key="group.key">
                                <template v-if="entry[group.key].length">
                                    <h2>{{ group.title }} ({{ entry[group.key].length }})</h2>
                                    <table class="table">
                                        <tr v-for="score in entry[group.key]">
                                            <td class="rank"><p>#{{ score.rank }}</p></td>
                                            <td class="level">
                                                <a class="type-label-lg" target="_blank" rel="noopener" :href="score.link">
                                                    <template v-if="group.key === 'progressed'">{{ score.percent }}% </template>{{ score.level }}
                                                </a>
                                            </td>
                                            <td class="score"><p>+{{ localize(score.score) }}</p></td>
                                        </tr>
                                    </table>
                                </template>
                            </template>
                        </div>
                    </div>

                    <!-- A creator -->
                    <div class="player-container" v-else-if="board === 'creators' && view === 'individual' && entry" :key="'cr' + entry.user">
                        <div class="player panel">
                            <h1 class="user-with-flag">
                                <img v-if="entry.avatar" class="avatar" :src="entry.avatar" alt="" referrerpolicy="no-referrer" />
                                <img v-if="entry.country" class="flag flag-lg" :src="flagUrl(entry.country)" :alt="entry.country" />
                                #{{ selected + 1 }} {{ entry.user }}
                            </h1>
                            <PlayerTags :tags="playerTags[entry.user.toLowerCase()]"></PlayerTags>
                            <p class="player-total">{{ entry.total }} <span>{{ entry.total === 1 ? 'level' : 'levels' }} made</span></p>
                            <p v-if="playerFor(entry.user)" class="lb-crosslink">
                                Also a player with {{ localize(playerFor(entry.user).entry.total) }} points ·
                                <button @click="goTo('players', entry.user)">#{{ playerFor(entry.user).rank }} player</button>
                            </p>
                            <router-link class="btn lb-stats" :to="{ name: 'player', params: { name: entry.user } }">View stats</router-link>

                            <h2>Levels made ({{ entry.levels.length }})</h2>
                            <table class="table">
                                <tr v-for="l in entry.levels">
                                    <td class="rank"><p>#{{ l.rank }}</p></td>
                                    <td class="level">
                                        <router-link class="type-label-lg" :to="{ path: '/list', query: { level: l.rank } }">{{ l.level }}</router-link>
                                        <span v-if="l.with.length" class="lb-with">with {{ l.with.join(', ') }}</span>
                                    </td>
                                </tr>
                            </table>
                        </div>
                    </div>

                    <!-- A country (players) -->
                    <div class="player-container" v-else-if="board === 'players' && view === 'countries' && entry" :key="'pc' + entry.country">
                        <div class="player panel">
                            <h1 class="user-with-flag">
                                <img class="flag flag-lg" :src="flagUrl(entry.country)" :alt="entry.country" />
                                #{{ selected + 1 }} {{ countryName(entry.country) }}
                            </h1>
                            <p class="player-total">{{ localize(entry.total) }} <span>points</span></p>
                            <p class="muted">{{ plural(entry.playerCount, 'player') }} from this country</p>

                            <h2>Top players</h2>
                            <table class="table">
                                <tr v-for="(p, i) in entry.players">
                                    <td class="rank"><p>#{{ i + 1 }}</p></td>
                                    <td class="level">
                                        <button class="lb-name" @click="goTo('players', p.user)">{{ p.user }}</button>
                                    </td>
                                    <td class="score"><p>{{ localize(p.total) }}</p></td>
                                </tr>
                            </table>
                        </div>
                    </div>

                    <!-- A country (creators) -->
                    <div class="player-container" v-else-if="board === 'creators' && view === 'countries' && entry" :key="'cc' + entry.country">
                        <div class="player panel">
                            <h1 class="user-with-flag">
                                <img class="flag flag-lg" :src="flagUrl(entry.country)" :alt="entry.country" />
                                #{{ selected + 1 }} {{ countryName(entry.country) }}
                            </h1>
                            <p class="player-total">{{ entry.total }} <span>{{ entry.total === 1 ? 'level' : 'levels' }} made</span></p>
                            <p class="muted">{{ plural(entry.creatorCount, 'creator') }} from this country</p>

                            <h2>Top creators</h2>
                            <table class="table">
                                <tr v-for="(c, i) in entry.creators">
                                    <td class="rank"><p>#{{ i + 1 }}</p></td>
                                    <td class="level">
                                        <button class="lb-name" @click="goTo('creators', c.user)">{{ c.user }}</button>
                                    </td>
                                    <td class="score"><p>{{ plural(c.total, 'level') }}</p></td>
                                </tr>
                            </table>

                            <h2>Levels ({{ entry.levels.length }})</h2>
                            <table class="table">
                                <tr v-for="l in entry.levels">
                                    <td class="rank"><p>#{{ l.rank }}</p></td>
                                    <td class="level">
                                        <router-link class="type-label-lg" :to="{ path: '/list', query: { level: l.rank } }">{{ l.level }}</router-link>
                                    </td>
                                </tr>
                            </table>
                        </div>
                    </div>
                </transition>
            </div>
        </main>
    `,
    computed: {
        viewOptions() {
            return [
                { value: 'individual', label: this.board === 'players' ? 'Individual players' : 'Individual creators' },
                { value: 'countries', label: 'Countries' },
            ];
        },
        rows() {
            if (this.board === 'players') {
                return this.view === 'countries' ? this.countryBoard : this.playerBoard;
            }
            return this.view === 'countries' ? this.creatorCountryBoard : this.creatorBoard;
        },
        entry() {
            return this.rows[this.selected];
        },
        playerGroups: () => [
            { key: 'verified', title: 'Verified' },
            { key: 'completed', title: 'Completed' },
            { key: 'progressed', title: 'Progressed' },
        ],
        // Look up a person on the other board by name (any capitalisation).
        playerIndex() {
            const map = {};
            this.playerBoard.forEach((p, i) => (map[p.user.toLowerCase()] = i));
            return map;
        },
        creatorIndex() {
            const map = {};
            this.creatorBoard.forEach((c, i) => (map[c.user.toLowerCase()] = i));
            return map;
        },
    },
    async mounted() {
        const boards = await fetchLeaderboard();
        this.playerBoard = boards.playerBoard;
        this.countryBoard = boards.countryBoard;
        this.creatorBoard = boards.creatorBoard;
        this.creatorCountryBoard = boards.creatorCountryBoard;
        this.playerTags = boards.playerTags;
        this.err = boards.errs;

        // Links like /leaderboard?board=creators&view=countries open that view.
        const q = this.$route.query;
        if (q.board === 'creators') this.board = 'creators';
        if (q.view === 'countries') this.view = 'countries';
        // Coming back from someone's stats page: select them again.
        if (q.who) {
            const i = this.rows.findIndex((r) => (r.user || r.country) === q.who);
            if (i > 0) {
                this.selected = i;
                this.showSelected('auto');
            }
        }
        this.loading = false;
    },
    methods: {
        localize,
        flagUrl,
        countryName,
        plural(n, word) {
            return `${localize(n)} ${n === 1 ? word : word + 's'}`;
        },
        select(i) {
            this.selected = i;
            this.syncUrl();
        },
        showSelected(behavior) {
            this.$nextTick(() => {
                document.querySelector('.page-leaderboard .board .user.active')?.scrollIntoView({ block: 'center', behavior });
            });
        },
        setBoard(board) {
            this.board = board;
            this.selected = 0;
            this.syncUrl();
        },
        setView(view) {
            this.view = view;
            this.selected = 0;
            this.syncUrl();
        },
        syncUrl() {
            const query = {};
            if (this.board === 'creators') query.board = 'creators';
            if (this.view === 'countries') query.view = 'countries';
            if (this.selected > 0) query.who = this.entry.user || this.entry.country;
            this.$router.replace({ query });
        },
        playerFor(name) {
            const i = this.playerIndex[String(name).toLowerCase()];
            return i === undefined ? null : { rank: i + 1, entry: this.playerBoard[i] };
        },
        creatorFor(name) {
            const i = this.creatorIndex[String(name).toLowerCase()];
            return i === undefined ? null : { rank: i + 1, entry: this.creatorBoard[i] };
        },
        /** Jump to someone on the Players or Creators board. */
        goTo(board, name) {
            const index = (board === 'players' ? this.playerIndex : this.creatorIndex)[String(name).toLowerCase()];
            if (index === undefined) return;
            this.board = board;
            this.view = 'individual';
            this.selected = index;
            this.syncUrl();
            this.showSelected('smooth');
        },
    },
};
