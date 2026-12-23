import { store } from '../main.js';
import PlayerStats from '../components/PlayerStats.js';

// Public stats page for any player: /player/Name
export default {
    components: { PlayerStats },
    template: `
        <main class="page-account" :class="{ dark: store.dark }">
            <div class="account-container">
                <PlayerStats :name="name" :key="name"></PlayerStats>
            </div>
        </main>
    `,
    data: () => ({ store }),
    computed: {
        name() {
            return String(this.$route.params.name || '');
        },
    },
};
