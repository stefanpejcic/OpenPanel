// https://github.com/stefanpejcic/OpenPanel/issues/900#issuecomment-4177000991
window._serviceCache = {};

window.fetchServiceData = async function(serviceName) {
    if (window._serviceCache[serviceName]) {
        return window._serviceCache[serviceName];
    }

    window._serviceCache[serviceName] = fetch(`/json/services?name=${encodeURIComponent(serviceName)}`)
        .then(r => r.json())
        .then(data => {
            if (data.container_stat) return data.container_stat;
            if (data.container_stats) return data.container_stats.find(c => c.Name === serviceName) || null;
            return null;
        })
        .catch(err => {
            delete window._serviceCache[serviceName];
            throw err;
        });

    return window._serviceCache[serviceName];
};

// progress cursor while working
(function() {
  let activeRequests = 0;

  function updateCursor() {
    document.body.style.cursor = activeRequests > 0 ? "progress" : "default";
  }

  // --- Wrap fetch ---
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    activeRequests++;
    updateCursor();
    try {
      const response = await originalFetch.apply(this, args);
      return response;
    } finally {
      activeRequests--;
      updateCursor();
    }
  };

  // --- Wrap XMLHttpRequest ---
  const OriginalXHR = window.XMLHttpRequest;
  function CustomXHR() {
    const xhr = new OriginalXHR();

    xhr.addEventListener("loadstart", () => {
      activeRequests++;
      updateCursor();
    });

    xhr.addEventListener("loadend", () => {
      activeRequests--;
      updateCursor();
    });

    return xhr;
  }
  window.XMLHttpRequest = CustomXHR;
})();

// forms in a #toAddActive .CrawlerStatusCard get a spinner and a disabled submit while in flight so nobody double-submits
document.addEventListener('submit', (e) => {
  if (e.defaultPrevented) return;
  const card = document.getElementById('toAddActive');
  if (!card || !card.contains(e.target)) return;
  card.classList.add('active');
  const btn = e.target.querySelector('button[type="submit"], input[type="submit"]');
  if (btn) btn.disabled = true;
});
