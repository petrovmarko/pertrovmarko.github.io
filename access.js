// Casual preview gate only: static hosting still exposes the source and assets.
(() => {
  const expected = 'ac996ae492f9a987c84f109f2118d3f6632e2259455d30c455a9ecd66c3c4959';
  const key = 'portfolio-preview-access';
  try {
    if (sessionStorage.getItem(key) === expected) return;
  } catch { /* The gate works even when storage is unavailable. */ }

  const style = document.createElement('style');
  style.textContent = `
    html{visibility:hidden!important}
    body > :not(#site-access){display:none!important}
    #site-access{visibility:visible!important;position:fixed;inset:0;z-index:2147483647;
      display:grid;place-items:center;padding:24px;background:#0b0b0b;color:#f3f3f3;
      font:16px/1.6 Arial,sans-serif;overflow:auto}
    #site-access form{width:min(100%,360px)}
    #site-access h1{font-size:30px;line-height:1.2;margin:0 0 12px;letter-spacing:-1px}
    #site-access p{color:#bdbdbd;margin:0 0 24px}
    #site-access label{display:block;margin-bottom:8px}
    #site-access input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #555;
      border-radius:3px;background:#151515;color:#fff;font:inherit}
    #site-access button{width:100%;margin-top:16px;padding:12px;border:0;border-radius:3px;
      background:#eee;color:#111;font:inherit;cursor:pointer}
    #site-access :focus-visible{outline:2px solid white;outline-offset:4px}
    #site-access #access-error{margin:12px 0 0;min-height:26px;color:#e6b4aa}
  `;
  document.head.append(style);
  const mount = () => {
    const gate = document.createElement('section');
    gate.id = 'site-access';
    gate.setAttribute('aria-labelledby', 'access-title');
    gate.innerHTML = '<form><h1 id="access-title">Work in progress.</h1><p>Enter the password to preview this website.</p><label for="access-password">Password</label><input id="access-password" name="password" type="password" autocomplete="current-password" required aria-describedby="access-error"><button type="submit">Open website</button><p id="access-error" role="status" aria-live="polite"></p></form>';
    document.body.append(gate);
    const input = gate.querySelector('input');
    const error = gate.querySelector('#access-error');
    input.focus();
    gate.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      try {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.value));
        const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        if (hash !== expected) {
          error.textContent = 'Incorrect password. Try again.';
          input.setAttribute('aria-invalid', 'true');
          input.select();
          return;
        }
        try { sessionStorage.setItem(key, expected); } catch { /* Unlock this page only. */ }
        gate.remove();
        style.remove();
        const heading = document.querySelector('h1');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
      } catch {
        error.textContent = 'Please open the HTTPS version of this site to unlock it.';
      }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
