// When the date is fixed, type it here, e.g. 'Sun, 17 January, 11 AM'. The whole page updates.
const WHEN = 'Sunday, 27 December';

const $ = s => document.querySelector(s);
const form = $('#form'), names = ['name', 'phone', 'email', 'goal'];
if (WHEN) document.querySelectorAll('[data-when]').forEach(e => { e.textContent = WHEN; });

// The story line fills in as people type.
const blank = {};
document.querySelectorAll('[data-s]').forEach(e => { blank[e.dataset.s] = e.textContent; });
function story() {
  for (const k in blank) {
    const el = $(`[data-s=${k}]`), f = form[k];
    const v = k === 'goal' ? f.selectedOptions[0]?.dataset.line : f.value.trim().slice(0, 40);
    el.textContent = v || blank[k];
    el.classList.toggle('set', !!v);
  }
}
form.addEventListener('input', story);
story(); // browsers may refill the form on reload

const digits = v => v.replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, '');
const MSG = {
  name: 'Enter your name.', phone: 'Enter a 10-digit Indian mobile number.',
  email: 'Enter an email like name@example.com.', goal: 'Choose one option.',
};
const valid = {
  name: v => v.trim().length > 1, phone: v => /^[6-9]\d{9}$/.test(digits(v)),
  email: v => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v.trim()), goal: v => !!v,
};
function mark(k, bad) {
  form[k].setAttribute('aria-invalid', bad);
  $('#e-' + k).textContent = bad ? MSG[k] : '';
}
names.forEach(k => form[k].addEventListener('input', () => {
  if (form[k].getAttribute('aria-invalid') === 'true' && valid[k](form[k].value)) mark(k, false);
}));

function finish(already, group) {
  form.hidden = true;
  $('#done-h').textContent = already ? 'You’re already registered.' : 'You’re registered.';
  const go = /^https:\/\/chat\.whatsapp\.com\//.test(group || '');
  $('#done-p').textContent = go
    ? `Taking you to our WhatsApp group, where we’ll share the ${WHEN ? '' : 'date and '}joining link. If it doesn’t open, use the button below.`
    : `We’ll send the ${WHEN ? '' : 'date and '}joining link to your WhatsApp or email.`;
  if (go) {
    $('#group').href = group; $('#group').hidden = false;
    setTimeout(() => { location.href = group; }, 3000); // long enough to see that it worked
  }
  $('#done').hidden = false;
  $('#sticky').remove();
  document.querySelectorAll('.jump,.host .btn').forEach(e => e.remove());
  $('#done').focus({ preventScroll: true });
  $('#register').scrollIntoView({ block: 'start' });
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  $('#fail').textContent = '';
  const bad = names.filter(k => { const b = !valid[k](form[k].value); mark(k, b); return b; });
  if (bad.length) return form[bad[0]].focus();
  const btn = form.querySelector('button');
  btn.disabled = true; btn.textContent = 'Registering…';
  try {
    const r = await fetch('/api/storytelling', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const out = await r.json();
    if (r.ok && out.ok) return finish(false, out.group);
    if (out.error === 'duplicate') return finish(true, out.group);
    if (out.error === 'fields') { out.fields.forEach(k => mark(k, true)); form[out.fields[0]].focus(); return; }
    throw new Error(out.error);
  } catch {
    $('#fail').textContent = 'We couldn’t save your registration. Your details are still here, so please try again in a minute.';
  } finally {
    btn.disabled = false; btn.textContent = 'Register free';
  }
});

// On phones, show the bottom button only while the form is off screen.
new IntersectionObserver(([x]) => $('#sticky')?.classList.toggle('on', !x.isIntersecting)).observe($('#register'));
