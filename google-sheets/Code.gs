const RSVP_TAB = 'Registrations 2026';
const WEBSITE_URL = 'https://logosmyf.github.io/christmas-rsvp/';
const HEADERS = [
  'Submitted at', 'Full Name', 'Contact Number', 'Food Name', 'Food Category',
  'Wish 1', 'Wish 2', 'Wish 3', 'Additional Notes', 'Submission ID'
];
const FOOD_CATEGORIES = {
  main: '主食',
  snack: '小吃',
  dessert: '甜点',
  drink: '饮料',
  other: '其他'
};
const REGISTRATION_CONFIG = {
  deadline: '2026-12-12T23:59:59+08:00',
  enforceDeadline: false
};
const FIELD_LIMITS = {
  fullName: 100, contactNumber: 30, foodName: 200,
  wish1: 300, wish2: 300, wish3: 300, notes: 1000
};

function setupRsvp() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Open this script from the private registration spreadsheet.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = spreadsheet.getSheetByName(RSVP_TAB) || spreadsheet.insertSheet(RSVP_TAB);
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
    assertHeaders(sheet);

    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setBackground('#710f1c').setFontColor('#fff8eb').setFontWeight('bold');
    sheet.setColumnWidth(1, 170);
    sheet.setColumnWidths(2, 4, 155);
    sheet.setColumnWidths(6, 4, 250);
    sheet.getRange('A2:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sheet.getRange('C2:C').setNumberFormat('@');
    sheet.getRange('F2:I').setWrap(true);
    sheet.hideColumns(HEADERS.length);
    SpreadsheetApp.flush();
    PropertiesService.getScriptProperties().setProperty('RSVP_SPREADSHEET_ID', spreadsheet.getId());
  } finally {
    lock.releaseLock();
  }
}

function assertHeaders(sheet) {
  if (!sheet || sheet.getLastColumn() !== HEADERS.length) {
    throw new Error('Registrations 2026 has a missing or unexpected schema.');
  }
  const headers = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  if (HEADERS.some((header, index) => header !== headers[index])) {
    throw new Error('The columns in Registrations 2026 do not match the expected headers.');
  }
}

function doGet() {
  return responsePage('LOGOSMYF 圣诞派对', '请在圣诞邀请函填写报名表。');
}

function doPost(event) {
  const values = event?.parameter ?? {};
  if (values.action === 'lookupGiftDraw' || values.action === 'revealGiftDraw') return giftDraw_(values);

  const rsvp = parseRsvp(values);
  if (!rsvp) {
    console.info('RSVP rejected: invalid fields');
    return responsePage('请检查报名资料', '请返回上一页，检查必填项目和联系号码后再试。');
  }

  const lock = LockService.getScriptLock();
  let stage = 'acquiring lock';
  try {
    lock.waitLock(10000);
    stage = 'opening spreadsheet';
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty('RSVP_SPREADSHEET_ID');
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(RSVP_TAB);
    assertHeaders(sheet);
    stage = 'checking submission ID';
    const lastRow = sheet.getLastRow();
    const alreadySaved = lastRow > 1 && sheet.getRange(2, HEADERS.length, lastRow - 1, 1)
      .createTextFinder(rsvp.id).matchEntireCell(true).findNext();

    if (alreadySaved) {
      console.info('RSVP already recorded: ' + rsvp.id);
      return responsePage('已收到这次报名', '此报名编号已保存。如要为另一位参加者报名，请返回邀请函并重新填写。', true);
    }

    if (giftDrawAccessColumn_(spreadsheet.getSheetByName(GIFT_DRAW_TAB)) ||
        (REGISTRATION_CONFIG.enforceDeadline && Date.now() > Date.parse(REGISTRATION_CONFIG.deadline))) {
      return responsePage('报名已截止', '感谢你的关注！你仍可返回圣诞邀请函查看活动详情。');
    }
    stage = 'writing row';
    sheet.appendRow([
      new Date(),
      safeSheetText(rsvp.fullName),
      rsvp.contactNumber ? "'" + rsvp.contactNumber : '',
      safeSheetText(rsvp.foodName),
      rsvp.foodCategory,
      safeSheetText(rsvp.wish1),
      safeSheetText(rsvp.wish2),
      safeSheetText(rsvp.wish3),
      safeSheetText(rsvp.notes),
      rsvp.id
    ]);
    SpreadsheetApp.flush();
    console.info('RSVP row saved: ' + rsvp.id);
  } catch (error) {
    console.error('RSVP could not be confirmed while ' + stage + ': ' + rsvp.id);
    return responsePage('暂时无法确认报名', '请使用浏览器的返回按钮，稍后再次提交。');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }

  return responsePage('🎉 报名成功！', '谢谢你的报名！我们已经收到你的资料啦！', true);
}

function parseRsvp(values = {}) {
  const id = String(values.submissionId ?? '').trim().toLowerCase();
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) return null;

  const registration = { id };
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    const value = String(values[field] ?? '').trim();
    if (value.length > limit) return null;
    registration[field] = value;
  }

  const category = String(values.foodCategory ?? '').trim();
  if (!Object.prototype.hasOwnProperty.call(FOOD_CATEGORIES, category)) return null;
  registration.foodCategory = FOOD_CATEGORIES[category];

  const phone = registration.contactNumber;
  if (!registration.fullName || !registration.foodName || !registration.wish1 ||
      !/^\+?[\d(). -]+$/.test(phone) || !/\d/.test(phone)) return null;

  return registration;
}

function safeSheetText(value) {
  // Preserve literal text for both formulas and values beginning with an apostrophe.
  return /^[=+@\-']/.test(value) ? "'" + value : value;
}

function responsePage(title, message, success = false) {
  // All strings interpolated into this page are fixed by this script.
  const details = success ? `
    <p>🎄 期待与你一起度过一个充满爱、欢乐与祝福的圣诞节！</p>
    <p>📅 2026年12月20日（星期日）<br>⏰ 请于 <strong>5:45pm</strong> 抵达</p>
    <p>我们圣诞派对见！❤️</p>` : '';
  return HtmlService.createHtmlOutput(`<!doctype html>
    <html lang="zh-CN"><head><meta charset="utf-8"><base target="_top"><style>
      body { margin: 0; background: #710f1c; color: #382a26; font: 1rem/1.8 system-ui, sans-serif; }
      main { max-width: 32rem; margin: 8vh auto; padding: clamp(1rem, 5vw, 3rem);
        width: min(100% - 2rem, 32rem); box-sizing: border-box; text-align: center;
        background: #fff8eb; border: 5px double #d9b66f; }
      h1 { color: #710f1c; font: 400 clamp(1.8rem, 7vw, 3rem) Georgia, serif; }
      a { display: inline-flex; align-items: center; min-height: 44px; color: #710f1c; font-weight: 700; }
      .illustration { font-size: 3rem; }
      @media (prefers-reduced-motion: no-preference) {
        .illustration { animation: appear .55s ease-out both; }
        @keyframes appear { from { transform: translateY(.4rem); opacity: .3; } }
      }
    </style></head><body><main>
      <div class="illustration" aria-hidden="true">${success ? '🎄 🎁' : '✦'}</div>
      <h1>${title}</h1><p>${message}</p>${details}
      <a href="${WEBSITE_URL}">返回圣诞邀请函</a>
    </main></body></html>`)
    .setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

const GIFT_DRAW_TAB = 'Gift Exchange 2026';
const GIFT_DRAW_LINK_PREFIX = WEBSITE_URL + 'draw/#token=';
const GIFT_DRAW_LINK_COLUMN = 8;
const GIFT_DRAW_LINK_HEADER = 'Private Draw Link';
const GIFT_DRAW_HEADERS = [
  'Giver', 'Giver Submission ID', 'Recipient', 'Recipient Submission ID',
  'Wish 1', 'Wish 2', 'Wish 3', GIFT_DRAW_LINK_HEADER, 'Revealed at'
];

// Organiser action. Run only after reviewing the final registration roster.
// Saving the draw also closes registration. Rerunning does not reshuffle it.
function openGiftDraw() {
  const activeEmail = Session.getActiveUser().getEmail();
  if (!activeEmail || activeEmail !== Session.getEffectiveUser().getEmail()) {
    throw new Error('The organiser must open the draw from the Apps Script editor.');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty('RSVP_SPREADSHEET_ID');
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet || spreadsheet.getId() !== spreadsheetId) {
      throw new Error('Open the Apps Script editor from the registration spreadsheet.');
    }
    let draw = spreadsheet.getSheetByName(GIFT_DRAW_TAB);
    const accessColumn = giftDrawAccessColumn_(draw);
    if (accessColumn === GIFT_DRAW_LINK_HEADER) return;

    if (accessColumn === 'Giver Phone') {
      const lastRow = draw.getLastRow();
      if (lastRow < 3) throw new Error('Check the existing gift exchange tab before creating links.');
      const links = Array.from({ length: lastRow - 1 }, () => [createGiftDrawLink_()]);
      // Replace only the access column. Keep assignments and reveal timestamps.
      draw.getRange(1, GIFT_DRAW_LINK_COLUMN, lastRow, 1).setValues([[GIFT_DRAW_LINK_HEADER], ...links]);
      SpreadsheetApp.flush();
      return;
    }

    if (draw?.getLastRow()) throw new Error('The gift exchange tab already contains data. Review it before opening the draw.');

    const registrations = spreadsheet.getSheetByName(RSVP_TAB);
    assertHeaders(registrations);
    const lastRow = registrations.getLastRow();
    if (lastRow < 3) throw new Error('The draw needs at least two registrations.');

    const guests = registrations.getRange(2, 1, lastRow - 1, HEADERS.length).getDisplayValues()
      .filter(row => row.some(value => value.trim()))
      .map(row => ({ name: row[1].trim(), id: row[9].trim().toLowerCase(), wishes: row.slice(5, 8) }));
    if (guests.length < 2 ||
        guests.some(guest => !guest.name || !/^[a-f0-9-]{36}$/.test(guest.id)) ||
        new Set(guests.map(guest => guest.id)).size !== guests.length) {
      throw new Error('Check that the final roster contains at least two complete, unique registrations.');
    }

    const recipients = shuffleGiftRecipients_(guests);
    const rows = guests.map((giver, index) => {
      const recipient = recipients[index];
      return [
        safeSheetText(giver.name), giver.id, safeSheetText(recipient.name), recipient.id,
        ...recipient.wishes.map(safeSheetText), createGiftDrawLink_(), ''
      ];
    });

    if (!draw) {
      draw = spreadsheet.insertSheet(GIFT_DRAW_TAB);
    }
    draw.getRange(1, 1, rows.length + 1, GIFT_DRAW_HEADERS.length).setValues([GIFT_DRAW_HEADERS, ...rows]);
    draw.setFrozenRows(1);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function giftDrawAccessColumn_(draw) {
  if (!draw || draw.getLastRow() === 0) return '';
  const headers = draw.getRange(1, 1, 1, GIFT_DRAW_HEADERS.length).getValues()[0];
  const matches = headers.every((value, index) => value === GIFT_DRAW_HEADERS[index] ||
    (index === GIFT_DRAW_LINK_COLUMN - 1 && value === 'Giver Phone'));
  return matches ? headers[GIFT_DRAW_LINK_COLUMN - 1] : '';
}

function createGiftDrawLink_() {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return GIFT_DRAW_LINK_PREFIX + token;
}

function shuffleGiftRecipients_(guests) {
  const recipients = guests.slice();
  // Rejection sampling gives every valid permutation the same chance.
  do {
    for (let index = recipients.length - 1; index > 0; index--) {
      const swap = Math.floor(Math.random() * (index + 1));
      [recipients[index], recipients[swap]] = [recipients[swap], recipients[index]];
    }
  } while (recipients.some((recipient, index) => recipient.id === guests[index].id));
  return recipients;
}

function giftDraw_(values) {
  const nonce = String(values.nonce ?? '');
  if (!/^[a-f0-9]{32}$/.test(nonce)) return HtmlService.createHtmlOutput('Invalid request.');

  const token = String(values.token ?? '');
  if (!/^[a-f0-9]{64}$/.test(token)) return drawResponse_(nonce, { status: 'invalid' });

  const isLookup = values.action === 'lookupGiftDraw';
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty('RSVP_SPREADSHEET_ID');
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(GIFT_DRAW_TAB);
    if (giftDrawAccessColumn_(sheet) !== GIFT_DRAW_LINK_HEADER || sheet.getLastRow() < 3) {
      return drawResponse_(nonce, { status: 'closed' });
    }

    const count = sheet.getLastRow() - 1;
    const links = sheet.getRange(2, GIFT_DRAW_LINK_COLUMN, count, 1)
      .createTextFinder(GIFT_DRAW_LINK_PREFIX + token).matchEntireCell(true).matchCase(true).findAll();
    if (links.length !== 1) return drawResponse_(nonce, { status: 'invalid' });

    const row = links[0].getRow();
    if (isLookup) {
      const [[giver]] = sheet.getRange(row, 1, 1, 1).getDisplayValues();
      return drawResponse_(nonce, { status: 'ok', giver });
    }

    const [recipient, , ...wishes] = sheet.getRange(row, 3, 1, 5).getDisplayValues()[0];
    const names = sheet.getRange(2, 1, count, 1).getDisplayValues()
      .filter((_, index) => index + 2 !== row).map(([name]) => name);
    const revealedAt = sheet.getRange(row, 9);
    if (!revealedAt.getValue()) {
      revealedAt.setValue(new Date());
      SpreadsheetApp.flush();
    }

    return drawResponse_(nonce, {
      status: 'ok',
      recipient,
      names,
      wishes: wishes.map(wish => wish.trim()).filter(Boolean)
    });
  } catch {
    console.error('Gift draw request could not be completed: ' + values.action);
    return drawResponse_(nonce, { status: 'error' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function drawResponse_(nonce, result) {
  const message = JSON.stringify({ type: 'logosmyf-gift-draw', nonce, ...result })
    .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return HtmlService.createHtmlOutput(
    `<script>window.top.postMessage(${message}, 'https://logosmyf.github.io');</script>`
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
