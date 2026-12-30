// Fills what the dashboard and links already know: ?domain=, ?subdirectory= and ?version= on the install forms, ?domain= on the new domain page
document.addEventListener('DOMContentLoaded', () => {
  const q = new URLSearchParams(location.search), domain = q.get('domain'), version = q.get('version');
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  const url = document.getElementById('domain_url'), select = document.getElementById('domain_id'), sub = document.getElementById('subdirectory');
  if (url) { if (domain) { url.value = domain; fire(url, 'input'); } return; }
  const option = domain && select && Array.from(select.options).find(o => o.value && o.textContent.trim() === domain);
  if (!option) return;
  // after the page's own onload, that one writes the folder of the first option
  const fill = () => {
    select.value = option.value; fire(select, 'change');
    if (sub && q.get('subdirectory')) { sub.value = q.get('subdirectory'); fire(sub, 'input'); }
  };
  if (document.readyState === 'complete') fill(); else window.addEventListener('load', () => setTimeout(fill));
  const field = version && document.querySelector('#installForm select[name$="version"], form select[name$="version"]');
  if (!field) return;
  // the list comes from another request
  fire(field, 'mouseover'); fire(field, 'focus');
  let tries = 40;
  const pick = () => {
    if (!field.isConnected) return;
    if (Array.from(field.options).some(o => o.value === version)) { field.value = version; fire(field, 'change'); } else if (tries--) setTimeout(pick, 250);
  };
  pick();
});
