// forms with data-keep="<id of the error line>" stay as they are when the server refuses them
document.addEventListener('submit', async e => {
  const form = e.target
  if (!form.dataset.keep || e.defaultPrevented) return
  e.preventDefault()
  if (form.dataset.busy) return
  form.dataset.busy = '1'
  const line = document.getElementById(form.dataset.keep)
  const buttons = [...form.elements].filter(b => b.type === 'submit' || b.hasAttribute('data-keep-button'))
  line.hidden = true
  buttons.forEach(b => { b.disabled = true })
  const stay = text => {
    line.textContent = text
    line.hidden = false
    line.scrollIntoView({ block: 'nearest' })
    buttons.forEach(b => { b.disabled = false })
    delete form.dataset.busy
  }
  try {
    // form.action would be the field named action, if there is one
    const res = await fetch(form.getAttribute('action'), { method: 'POST', headers: { 'X-Keep-Form': '1' }, body: new URLSearchParams(new FormData(form)) })
    if (!(res.headers.get('Content-Type') || '').includes('json')) {
      // a plain redirect, or a page that isn't an answer to the form
      if (res.redirected) location.href = res.url
      else stay((await res.text()).slice(0, 200) || res.statusText)
      return
    }
    const out = await res.json()
    if (out.go) location.href = out.go
    else stay(out.error || res.statusText)
  } catch {
    stay(line.dataset.offline)
  }
})
