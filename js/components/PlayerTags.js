import { tagLook } from '../util.js';

// The tags a mod has given to a player. Shows nothing if there are none.
// Use: <PlayerTags :tags="[{ id: 1, name: 'Veteran', color: 'gold' }]" />
export default {
    props: { tags: { type: Array, default: () => [] } },
    template: `
        <ul v-if="tags && tags.length" class="player-tags" aria-label="Tags">
            <li v-for="t in tags" :key="t.id" class="tag" v-bind="tagLook(t.color)">{{ t.name }}</li>
        </ul>
    `,
    methods: { tagLook },
};
