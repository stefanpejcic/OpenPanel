// the quota field of a mailbox: #gb with the unit in #format, kept under the plan's limit
window.emailQuota = function (max, maxUnit, creating) {
    const input = document.getElementById('gb');
    const unit = document.getElementById('format');
    const small = document.getElementById('quota_small');
    const size = { B: 1, k: 1024, K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 };
    const limit = () => max === 0 ? Infinity : max * size[maxUnit] / size[unit.value];

    function check() {
        if (parseFloat(input.value) > limit()) input.value = limit();
        const bytes = (parseFloat(input.value) || 0) * size[unit.value];
        if (small) small.hidden = !(bytes > 0 && bytes < 50 * size.M);
    }

    // 0 means unlimited, which a plan with a limit refuses, so start at the limit
    if (creating && max !== 0 && parseFloat(input.value) === 0) {
        unit.value = ['M', 'G'].includes(maxUnit) ? maxUnit : maxUnit === 'T' ? 'G' : 'k';
        input.value = limit();
    }
    for (const o of unit.options) o.disabled = max !== 0 && !o.selected && size[o.value] > size[maxUnit];
    input.addEventListener('input', check);
    unit.addEventListener('change', check);
    // a saved quota is shown as it is, even over the limit: only a change goes out
    if (creating) check();
};
