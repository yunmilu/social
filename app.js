const $ = id => document.getElementById(id);
const app = $('app');
const path = location.pathname.replace(/\/$/, '');

let offset = 0;

async function api(url, body, key) {
  const r = await fetch('/api/rally/' + url, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: key ? 'Bearer ' + key : ''
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(12000)
      : undefined
  });

  const d = await r.json();

  if (r.status === 401 && path === '/teacher') {
    sessionStorage.removeItem('classUnlock');
    location.reload();
  }

  if (!r.ok) {
    throw Object.assign(
      Error(d.error || '연결을 확인해 주세요.'),
      { status: r.status }
    );
  }

  offset = d.serverNow - Date.now();

  return d;
}

function error(e) {
  if ($('error')) {
    $('error').textContent = e.message || String(e);
  }
}

function submit(fn) {
  $('form').onsubmit = async e => {
    e.preventDefault();

    const b = e.target.querySelector('button');
    b.disabled = true;

    try {
      await fn(Object.fromEntries(new FormData(e.target)));
    } catch (e) {
      error(e);
    } finally {
      b.disabled = false;
    }
  };
}
