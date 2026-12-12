const drawForm = document.getElementById('draw-form');
const drawButton = drawForm.querySelector('button');
const drawCard = drawForm.closest('.draw-card');
const drawStatus = document.getElementById('draw-status');
const drawResult = document.getElementById('draw-result');
let pending;

const privateToken = new URLSearchParams(location.hash.slice(1)).get('token') || '';
if (/^[a-f0-9]{64}$/.test(privateToken)) {
  drawForm.elements.token.value = privateToken;
  drawForm.hidden = false;
  drawButton.disabled = false;
  document.getElementById('draw-intro').textContent = '这是你的专属抽签链接，请勿转发。';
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
  drawStatus.textContent = '正在确认专属链接…';
  pending = { nonce, timeout: setTimeout(() => {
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
  if (data.status !== 'ok' || typeof data.recipient !== 'string' || !Array.isArray(data.wishes)) {
    clearPending();
    const messages = {
      closed: '抽签尚未开放，请稍后再试。',
      invalid: '这个抽签链接无效，请向主办方索取你的专属链接。'
    };
    drawStatus.textContent = messages[data.status] || '暂时无法打开抽签结果，请再试一次。';
    return;
  }

  const board = drawCard.querySelector('.draw-board');
  const reel = board.querySelector('.draw-reel');
  const names = Array.isArray(data.names) ? data.names.filter(name => typeof name === 'string' && name) : [];
  if (names.length) {
    reel.replaceChildren(...[...names, names[0]].map(name => {
      const entry = document.createElement('span');
      entry.textContent = name;
      return entry;
    }));
    reel.style.setProperty('--reel-travel', `-${names.length * 100 / (names.length + 1)}%`);
    reel.style.setProperty('--reel-duration', `${names.length * 120}ms`);
  }

  drawForm.reset();
  drawForm.hidden = true;
  document.getElementById('draw-intro').hidden = true;
  board.hidden = false;
  drawCard.classList.add('is-drawing');
  drawStatus.textContent = '正在抽签…';
  revealDrawResult(data, board);
});

async function revealDrawResult(data, board) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pause = ms => reducedMotion.matches ? Promise.resolve() :
    new Promise(resolve => setTimeout(resolve, ms));

  await pause(3000);
  clearPending();
  board.hidden = true;
  drawStatus.textContent = '';
  drawResult.hidden = false;
  drawCard.classList.add('is-revealed');
  document.getElementById('recipient-label').focus();

  await pause(1100);
  document.getElementById('recipient-name').textContent = data.recipient;
  drawResult.classList.add('has-recipient');

  await pause(1050);
  document.getElementById('draw-wishes-stage').hidden = false;
  const wishList = data.wishes.filter(wish => typeof wish === 'string' && wish.trim());
  const wishes = document.getElementById('recipient-wishes');
  wishes.hidden = wishList.length === 0;
  document.getElementById('draw-no-wishes').hidden = wishList.length > 0;

  for (const wish of wishList) {
    await pause(2000);
    const item = document.createElement('li');
    item.textContent = wish;
    wishes.append(item);
  }
  if (wishList.length) await pause(450);
  document.getElementById('draw-gift-notes').hidden = false;
}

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
