import { api } from '../auth.js';
import { fetchList } from '../content.js';

// Your own submitted records and what happened to them.
// The same list is shown on the Submit page and in Account → Settings.
//
// Emits "loaded" with how many there are. Call load() on it to refresh.

export default {
    emits: ['loaded'],
    template: `
        <section class="account-card my-records">
            <h2>Your records</h2>

            <p v-if="err" class="account-error">{{ err }}</p>
            <p v-else-if="!records" class="muted">Loading…</p>
            <p v-else-if="!records.length">
                You haven't submitted any records yet.
                <router-link v-if="$route.path !== '/submit'" to="/submit">Submit one</router-link>
            </p>

            <template v-else>
                <div class="tabs" role="tablist" aria-label="Which records to show">
                    <button
                        v-for="f in filters"
                        :key="f.value"
                        class="tab"
                        role="tab"
                        :aria-selected="filter === f.value"
                        :class="{ selected: filter === f.value }"
                        @click="filter = f.value"
                    >{{ f.label }} ({{ f.count }})</button>
                </div>

                <ul v-if="shown.length" class="my-records__list">
                    <li v-for="r in shown" :key="r.id">
                        <div class="my-records__main">
                            <p class="my-records__level">
                                <a :href="r.link" target="_blank" rel="noopener" title="Watch the video">{{ levelName(r.level) }}</a>
                                {{ r.percent }}%
                            </p>
                            <p class="my-records__meta">Sent {{ date(r.created_at) }}<template v-if="r.reviewed_at && r.status !== 'pending'">, checked {{ date(r.reviewed_at) }}</template></p>
                            <p v-if="r.reason" class="my-records__note"><strong>Mod note:</strong> {{ r.reason }}</p>
                        </div>
                        <span class="status" :class="'status--' + r.status">{{ r.status }}</span>
                    </li>
                </ul>
                <p v-else class="muted">No {{ filter }} records.</p>
            </template>
        </section>
    `,
    data: () => ({
        records: null,
        filter: 'all',
        names: {},
        err: '',
    }),
    computed: {
        filters() {
            const count = (s) => this.records.filter((r) => r.status === s).length;
            return [
                { value: 'all', label: 'All', count: this.records.length },
                { value: 'pending', label: 'Pending', count: count('pending') },
                { value: 'accepted', label: 'Accepted', count: count('accepted') },
                { value: 'rejected', label: 'Rejected', count: count('rejected') },
            ];
        },
        shown() {
            return this.filter === 'all' ? this.records : this.records.filter((r) => r.status === this.filter);
        },
    },
    async mounted() {
        this.load();
        const names = {};
        for (const [level] of (await fetchList()) || []) if (level) names[level.path] = level.name;
        this.names = names;
    },
    methods: {
        async load() {
            try {
                this.records = (await api('/api/submissions')).submissions;
                this.err = '';
                this.$emit('loaded', this.records.length);
            } catch {
                this.err = "Couldn't load your records. Refresh the page to try again.";
            }
        },
        levelName(path) {
            return this.names[path] || path;
        },
        date(t) {
            return new Date(t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        },
    },
};
