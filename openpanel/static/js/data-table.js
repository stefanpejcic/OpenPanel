// Shared Alpine.js controller for the search/column-visibility/pagination
// tables used across domains, containers, filemanager and trash pages.
// Each page passes its own storage key + column defaults; everything else
// (persisting column visibility, live row count) is identical between pages.
function createTableController({ storageKey, storage = 'local', columns = {}, trackCount = false, initialCount = 0 } = {}) {
    const store = storage === 'session' ? sessionStorage : localStorage;

    return {
        searchQuery: '',
        columns: { ...columns },
        ...(trackCount ? { count: initialCount } : {}),

        init() {
            this.loadColumns();

            if (trackCount) {
                // the rows themselves say when they are shown, hidden or removed: right after a search x-show may not have hidden them yet
                let later;
                this.$nextTick(() => new MutationObserver(list => {
                    if (!list.some(m => m.type === 'childList' || m.target.matches('tr.user-row'))) return;
                    clearTimeout(later);
                    later = setTimeout(() => this.updateCount());
                }).observe(this.rowsBody(), { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] }));
            }

            this.$watch('columns', () => {
                this.saveColumns();
            }, { deep: true });
        },

        rowsBody() {
            // the bulk wrapper is its own x-data, so a tbody inside it isn't in our $refs
            return this.$refs.tbody || this.$root.querySelector('[x-ref="tbody"]');
        },

        updateCount() {
            this.count = [...this.rowsBody().querySelectorAll('tr.user-row')]
                .filter(row => row.offsetParent !== null).length;
        },

        saveColumns() {
            store.setItem(storageKey, JSON.stringify(this.columns));
        },

        loadColumns() {
            const saved = store.getItem(storageKey);
            if (saved) {
                try {
                    // merge so columns added after the user saved their prefs still get their default
                    this.columns = { ...this.columns, ...JSON.parse(saved) };
                } catch (e) {
                    console.warn(`Failed to parse ${storageKey} from ${storage}Storage`, e);
                }
            }
        }
    };
}
