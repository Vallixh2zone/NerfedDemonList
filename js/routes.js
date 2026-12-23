import Home from './pages/Home.js';
import List from './pages/List.js';
import Leaderboard from './pages/Leaderboard.js';
import Roulette from './pages/Roulette.js';
import Wheel from './pages/Wheel.js';
import Login from './pages/Login.js';
import Submit from './pages/Submit.js';
import Review from './pages/Review.js';
import Account from './pages/Account.js';
import Player from './pages/Player.js';

export default [
    { path: '/', component: Home },
    { path: '/list', component: List },
    { path: '/leaderboard', component: Leaderboard },
    { path: '/roulette', component: Roulette },
    { path: '/wheel', component: Wheel },
    { path: '/login', component: Login },
    { path: '/submit', component: Submit },
    { path: '/mod', component: Review },
    { path: '/review', redirect: '/mod' }, // old address
    { path: '/account', component: Account },
    { path: '/player/:name', name: 'player', component: Player },
];
