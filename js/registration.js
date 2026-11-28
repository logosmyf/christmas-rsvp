const registration = document.getElementById('registration-form');
const statusMessage = document.getElementById('registration-status');
const submitButton = registration.querySelector('button[type="submit"]');
const { fullName, wish1, contactNumber, foodName, foodCategory, submissionId } = registration.elements;
const endpoint = registration.dataset.endpoint.trim();
const configured = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint);
const phonePattern = /^\+?[\d(). -]+$/;

if (configured) {
  registration.action = endpoint;
  registration.noValidate = true;
  submitButton.disabled = false;
  statusMessage.textContent = '';
}

function validateRegistration() {
  const checks = [
    [fullName, !fullName.value.trim(), '请输入你的中文全名。'],
    [contactNumber, !phonePattern.test(contactNumber.value.trim()) || !/\d/.test(contactNumber.value), '请输入有效的联系号码。'],
    [foodName, !foodName.value.trim(), '请输入你会带来的食物。'],
    [foodCategory[0], !foodCategory.value, '请选择食物类别。'],
    [wish1, !wish1.value.trim(), '请至少填写一个圣诞愿望。']
  ];
  let firstInvalid;

  for (const [field, invalid, message] of checks) {
    if (!invalid) continue;
    field.setAttribute('aria-invalid', 'true');
    firstInvalid ??= { field, message };
  }

  for (const field of registration.querySelectorAll('[maxlength]')) {
    if (field.value.trim().length > field.maxLength && !firstInvalid) {
      field.setAttribute('aria-invalid', 'true');
      firstInvalid = { field, message: `请输入不超过 ${field.maxLength} 个字符的内容。` };
    }
  }

  return firstInvalid;
}

registration.addEventListener('input', (event) => {
  const field = event.target.name === 'foodCategory' ? foodCategory[0] : event.target;
  field.removeAttribute('aria-invalid');
});

let lastAttempt;

function createSubmissionId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

registration.addEventListener('submit', (event) => {
  if (!configured || submitButton.disabled) {
    event.preventDefault();
    return;
  }

  const invalid = validateRegistration();
  if (invalid) {
    event.preventDefault();
    statusMessage.textContent = invalid.message;
    invalid.field.focus();
    return;
  }

  // Reuse the ID only for the same form data in this page's lifetime.
  const answers = new FormData(registration);
  answers.delete('submissionId');
  const snapshot = JSON.stringify(Array.from(answers, ([name, value]) => [name, value.trim()]));
  try {
    if (lastAttempt?.snapshot !== snapshot) lastAttempt = { snapshot, id: createSubmissionId() };
    submissionId.value = lastAttempt.id;
  } catch {
    event.preventDefault();
    statusMessage.textContent = '无法开始报名。请用浏览器打开邀请函后再试。';
    return;
  }
  submitButton.disabled = true;
  statusMessage.textContent = '正在提交报名，请稍候…';
});

addEventListener('pageshow', (event) => {
  if (configured) {
    submitButton.disabled = false;
    statusMessage.textContent = event.persisted && lastAttempt
      ? '如未收到报名确认，可使用原报名编号再次提交。'
      : '';
  }
});
