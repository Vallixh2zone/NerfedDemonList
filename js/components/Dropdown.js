// A dropdown in the site's style. Browsers don't let the open list of a normal <select>
// be restyled, so this draws its own, and still works with the keyboard and screen readers.
//
// Use: <Dropdown v-model="value" :options="[{ value: 'a', label: 'A' }]" label="What this picks" />

let uid = 0;

export default {
    props: {
        modelValue: { required: true },
        options: { type: Array, required: true },
        label: { type: String, default: '' },
    },
    emits: ['update:modelValue'],
    template: `
        <div class="dropdown" ref="root">
            <button
                ref="button"
                type="button"
                class="dropdown__button"
                aria-haspopup="listbox"
                :aria-expanded="open"
                :aria-label="label ? label + ': ' + currentLabel : null"
                @click="open ? close() : show()"
                @keydown="onButtonKey"
            >
                <span>{{ currentLabel }}</span>
                <span class="dropdown__chevron" :class="{ open }" aria-hidden="true"></span>
            </button>
            <transition name="dropdown">
                <ul
                    v-if="open"
                    ref="menu"
                    class="dropdown__menu"
                    role="listbox"
                    tabindex="-1"
                    :aria-label="label || null"
                    :aria-activedescendant="id + '-' + active"
                    @keydown="onMenuKey"
                >
                    <li
                        v-for="(o, i) in options"
                        :key="o.value"
                        :id="id + '-' + i"
                        role="option"
                        class="dropdown__option"
                        :class="{ active: i === active, selected: o.value === modelValue }"
                        :aria-selected="o.value === modelValue"
                        @click="choose(i)"
                        @mousemove="active = i"
                    >
                        <span>{{ o.label }}</span>
                        <span v-if="o.value === modelValue" class="dropdown__check" aria-hidden="true"></span>
                    </li>
                </ul>
            </transition>
        </div>
    `,
    data: () => ({
        open: false,
        active: 0,
        id: 'dropdown-' + ++uid,
    }),
    computed: {
        currentIndex() {
            return Math.max(0, this.options.findIndex((o) => o.value === this.modelValue));
        },
        currentLabel() {
            return this.options[this.currentIndex]?.label ?? '';
        },
    },
    mounted() {
        document.addEventListener('pointerdown', this.onOutside);
    },
    beforeUnmount() {
        document.removeEventListener('pointerdown', this.onOutside);
    },
    methods: {
        show() {
            this.active = this.currentIndex;
            this.open = true;
            this.$nextTick(() => this.$refs.menu?.focus());
        },
        close(refocus = true) {
            this.open = false;
            if (refocus) this.$nextTick(() => this.$refs.button?.focus());
        },
        choose(i) {
            this.$emit('update:modelValue', this.options[i].value);
            this.close();
        },
        onOutside(e) {
            if (this.open && !this.$refs.root.contains(e.target)) this.close(false);
        },
        onButtonKey(e) {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
                e.preventDefault();
                this.show();
            }
        },
        onMenuKey(e) {
            const last = this.options.length - 1;
            if (e.key === 'ArrowDown') this.active = Math.min(last, this.active + 1);
            else if (e.key === 'ArrowUp') this.active = Math.max(0, this.active - 1);
            else if (e.key === 'Home') this.active = 0;
            else if (e.key === 'End') this.active = last;
            else if (e.key === 'Enter' || e.key === ' ') this.choose(this.active);
            else if (e.key === 'Escape') this.close();
            else if (e.key === 'Tab') return this.close(false);
            else return;
            e.preventDefault();
        },
    },
};
