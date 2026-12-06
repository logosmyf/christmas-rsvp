const drawForm = document.getElementById('draw-form');
const drawButton = drawForm.querySelector('button');
const drawCard = drawForm.closest('.draw-card');
const drawStatus = document.getElementById('draw-status');
const drawResult = document.getElementById('draw-result');
const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
let pending;

if (/^[a-f0-9]{64}$/.test(token)) {
  drawForm.elements.token.value = token;
  drawButton.disabled = false;
  drawStatus.textContent = '点一下，打开你的专属圣诞抽签。';
}

drawForm.addEventListener('submit', event => {
  if (pending || drawButton.disabled) {
    event.preventDefault();
    return;
  }

  // Apps Script can relay through a nested iframe. A fresh nonce ties the
  // response to this request even when its Window is not the outer iframe.
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  drawForm.elements.nonce.value = nonce;
  drawButton.disabled = true;
  drawCard.classList.add('is-drawing');
  drawStatus.textContent = '正在打开你的抽签结果…';
  pending = { nonce, started: performance.now(), timeout: setTimeout(() => {
    clearPending();
    drawStatus.textContent = '暂时无法打开抽签结果，请再试一次。';
  }, 20000) };
});

function clearPending() {
  clearTimeout(pending.timeout);
  pending = undefined;
  drawButton.disabled = false;
  drawCard.classList.remove('is-drawing');
}

window.addEventListener('message', event => {
  const allowedOrigin = /^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+-)?script\.googleusercontent\.com)$/;
  const data = event.data;
  if (!pending || !allowedOrigin.test(event.origin) ||
      data?.type !== 'logosmyf-gift-draw' || data.nonce !== pending.nonce || pending.received) return;

  pending.received = true;
  clearTimeout(pending.timeout);
  const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 :
    Math.max(0, 850 - (performance.now() - pending.started));
  setTimeout(() => {
    clearPending();
    if (data.status !== 'ok' || typeof data.recipient !== 'string' || !Array.isArray(data.wishes)) {
      drawStatus.textContent = data.status === 'closed' ? '抽签尚未开放，请稍后再试。' :
        data.status === 'invalid' ? '这个抽签链接无效，请向主办方确认。' :
          '暂时无法打开抽签结果，请再试一次。';
      return;
    }

    document.getElementById('recipient-name').textContent = data.recipient;
    const wishes = document.getElementById('recipient-wishes');
    wishes.replaceChildren();
    for (const wish of data.wishes) {
      const item = document.createElement('li');
      item.textContent = wish;
      wishes.append(item);
    }
    drawResult.hidden = false;
    drawForm.hidden = true;
    drawStatus.textContent = '抽签结果已揭晓。';
  }, delay);
});

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const snow = document.querySelector('.draw-snow');
  for (let index = 0; index < 36; index++) {
    const dot = document.createElement('span');
    dot.style.setProperty('--left', `${(index * 37) % 100}%`);
    dot.style.setProperty('--size', `${2 + index % 4}px`);
    dot.style.setProperty('--duration', `${6 + index % 7}s`);
    dot.style.setProperty('--delay', `-${index % 10}s`);
    dot.style.setProperty('--opacity', '.75');
    snow.append(dot);
  }
}
