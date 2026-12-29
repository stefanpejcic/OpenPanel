// GitHub repository + branch picker shared by the Git page and the Site Manager Git tab, mix it into an Alpine object that has `account`
window.gitRepoPicker = function (t) {
  const fullNameRE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}\/[A-Za-z0-9._-]{1,100}$/;
  const shownMax = 200;
  let rtf = null;
  try { rtf = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, { numeric: 'auto' }); } catch (e) {}
  return {
    ghRepos: [], ghRepo: '', ghLoading: false, ghError: '', ghTruncated: false,
    ghQuery: '', ghFilter: 'all', ghActive: 0, ghTried: false,
    ghBranches: [], ghDefault: '', ghBranch: '', ghBranchOther: false, ghBranchTruncated: false, ghBranchLoading: false,
    ghReset() {
      this.ghRepo = ''; this.ghQuery = ''; this.ghActive = 0; this.ghError = '';
      this.ghBranches = []; this.ghDefault = ''; this.ghBranch = ''; this.ghBranchOther = false; this.ghBranchTruncated = false;
    },
    async loadRepos(refresh) {
      this.ghReset();
      this.ghRepos = []; this.ghTruncated = false;
      if (!this.account) return;
      this.ghLoading = true;
      try {
        const res = await fetch('/git/github/repos.json?account=' + encodeURIComponent(this.account) + (refresh ? '&refresh=1' : ''));
        const data = await res.json();
        if (data.error) { this.ghError = data.error; return; }
        this.ghRepos = data.repos || []; this.ghTruncated = !!data.truncated;
      } catch (e) { this.ghError = String(e); } finally { this.ghLoading = false; }
    },
    ghCount(filter) { return filter === 'all' ? this.ghRepos.length : this.ghRepos.filter(r => r.private === (filter === 'private')).length; },
    ghMatching() {
      const q = this.ghQuery.trim().toLowerCase();
      return this.ghRepos.filter(r => (this.ghFilter === 'all' || r.private === (this.ghFilter === 'private')) &&
        (q === '' || r.full_name.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)));
    },
    ghShown() { return this.ghMatching().slice(0, shownMax); },
    ghHidden() { return Math.max(0, this.ghMatching().length - shownMax); },
    // a full owner/repo that isn't listed can still be used, the server checks the token can read it
    ghTyped() {
      const q = this.ghQuery.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
      return fullNameRE.test(q) && !this.ghRepos.some(r => r.full_name.toLowerCase() === q.toLowerCase()) ? q : '';
    },
    ghPicked() { return this.ghRepos.find(r => r.full_name === this.ghRepo) || (this.ghRepo ? { full_name: this.ghRepo } : null); },
    ghPick(r) {
      this.ghRepo = r.full_name; this.ghQuery = ''; this.ghActive = 0; this.ghError = '';
      this.loadBranches();
    },
    ghChange() {
      this.ghReset();
      this.$nextTick(() => { const el = this.$root.querySelector('[data-gh-search]'); if (el) el.focus(); });
    },
    ghKey(e) {
      const rows = this.ghShown();
      const n = rows.length + (this.ghTyped() ? 1 : 0);
      if (e.key === 'ArrowDown') { e.preventDefault(); this.ghActive = Math.min(n - 1, this.ghActive + 1); this.ghScroll(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.ghActive = Math.max(0, this.ghActive - 1); this.ghScroll(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (this.ghActive < rows.length) this.ghPick(rows[this.ghActive]);
        else if (this.ghTyped()) this.ghPick({ full_name: this.ghTyped() });
      } else if (e.key === 'Escape' && this.ghQuery) { e.preventDefault(); this.ghQuery = ''; this.ghActive = 0; }
    },
    ghScroll() { this.$nextTick(() => { const el = this.$root.querySelector('[data-gh-option="' + this.ghActive + '"]'); if (el) el.scrollIntoView({ block: 'nearest' }); }); },
    ghAgo(iso) {
      const at = Date.parse(iso || '');
      if (!at || !rtf) return '';
      const s = (at - Date.now()) / 1000;
      const steps = [[60, 'second'], [3600, 'minute'], [86400, 'hour'], [604800, 'day'], [2629800, 'week'], [31557600, 'month'], [Infinity, 'year']];
      const div = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 };
      for (const [lim, unit] of steps) if (Math.abs(s) < lim) return rtf.format(Math.round(s / div[unit]), unit);
      return '';
    },
    async loadBranches() {
      this.ghBranches = []; this.ghDefault = ''; this.ghBranch = ''; this.ghBranchOther = false; this.ghBranchTruncated = false;
      const repo = this.ghRepo;
      if (!fullNameRE.test(repo)) return;
      this.ghBranchLoading = true;
      try {
        const res = await fetch('/git/github/branches.json?account=' + encodeURIComponent(this.account) + '&repo=' + encodeURIComponent(repo));
        const data = await res.json();
        if (repo !== this.ghRepo) return;
        if (data.error) { this.ghError = data.error; return; }
        this.ghDefault = data.default_branch || '';
        const list = data.branches || [];
        // default branch first, the rest as GitHub sorts them
        this.ghBranches = this.ghDefault && list.includes(this.ghDefault) ? [this.ghDefault, ...list.filter(b => b !== this.ghDefault)] : list;
        this.ghBranchTruncated = !!data.truncated;
        this.ghBranch = this.ghDefault || this.ghBranches[0] || '';
        this.ghBranchOther = this.ghBranches.length === 0;
        this.$nextTick(() => this.$root.querySelectorAll('select[data-gh-branch]').forEach(s => { s.value = this.ghBranch; }));
      } catch (e) { this.ghError = String(e); } finally { if (repo === this.ghRepo) this.ghBranchLoading = false; }
    },
    ghBranchPicked(v) {
      if (v === '__other__') { this.ghBranchOther = true; this.ghBranch = ''; this.$nextTick(() => { const el = this.$root.querySelector('[data-gh-branch-input]'); if (el) el.focus(); }); return; }
      this.ghBranch = v;
    },
    ghBranchList() { this.ghBranchOther = false; this.ghBranch = this.ghDefault || this.ghBranches[0] || ''; this.$nextTick(() => this.$root.querySelectorAll('select[data-gh-branch]').forEach(s => { s.value = this.ghBranch; })); },
    // stops the form when nothing was picked, the list has no native required
    ghCheck(e) {
      this.ghTried = true;
      if (this.ghRepo) return true;
      e.preventDefault();
      this.$nextTick(() => { const el = this.$root.querySelector('[data-gh-search]'); if (el) el.focus(); });
      return false;
    },
    ghMissing() { return this.ghTried && !this.ghRepo ? t.noRepo : ''; },
  };
};
