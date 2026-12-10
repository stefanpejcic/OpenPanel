// runs one of the plugin's actions, the panel checks the user, the plan and every param before anything runs
async function runPluginAction(url, params) {
  const body = new URLSearchParams(params || {});
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrf_token, 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await resp.json().catch(() => ({ ok: false, error: 'Unexpected response (' + resp.status + ')' }));
  if (!resp.ok && !data.error) data.error = 'Request failed (' + resp.status + ')';
  return data;
}

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-plugin-action]');
  if (!form) return;
  e.preventDefault();
  const out = document.getElementById(form.dataset.output);
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  out.textContent = 'Running…';
  const data = await runPluginAction(form.action, new FormData(form));
  button.disabled = false;
  out.textContent = data.error ? data.error + (data.output ? '\n\n' + data.output : '') : (data.output || '(no output)');
  out.dataset.ok = data.ok ? '1' : '0';
});
