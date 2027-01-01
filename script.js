/* ==========================================================
   The Curious Mind - behavior
   ========================================================== */
const $ = id => document.getElementById(id);

/* ---------- Supabase client ---------- */
const isSupabaseReady =
  typeof supabase !== 'undefined' &&
  typeof SUPABASE_URL !== 'undefined' &&
  !SUPABASE_URL.includes('YOUR-PROJECT-ID');

const db = isSupabaseReady ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

/* ---------- Navigation ---------- */
const nav = $('nav');
window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 20));
const menuBtn = $('menuToggle');
const navLinks = $('navLinks');
menuBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
navLinks.querySelectorAll('a').forEach(a =>
  a.addEventListener('click', () => navLinks.classList.remove('open'))
);

/* ---------- Booking form ---------- */
const form = $('bookingForm');
const submitBtn = $('submitBtn');

// Slider shows its current number
const intensity = $('intensity');
intensity.addEventListener('input', () => { $('intensityOut').textContent = intensity.value; });

// Validation rules: field id -> [validator, wrapper id]
const checks = [
  ['name',     v => v.trim().length >= 2,                  'f-name'],
  ['email',    v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()), 'f-email'],
  ['whatsapp', v => /^\+?[0-9\s-]{7,20}$/.test(v.trim()),  'f-wa'],
  ['topic',    v => v !== '',                              'f-topic'],
  ['date',     v => v !== '',                              'f-date'],
  ['time',     v => v !== '',                              'f-time'],
  ['details',  v => v.trim().length >= 10,                 'f-details'],
];

function checkedValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);
}

function validate() {
  let firstBad = null;
  for (const [id, rule, wrapId] of checks) {
    const valid = rule($(id).value);
    $(wrapId).classList.toggle('invalid', !valid);
    if (!valid && !firstBad) firstBad = $(id);
  }
  // Feelings are required
  const feelings = checkedValues('feelings');
  $('f-feelings').classList.toggle('invalid', feelings.length === 0);
  if (feelings.length === 0 && !firstBad) firstBad = $('feelingsGroup');

  if (firstBad) {
    firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
    firstBad.focus && firstBad.focus();
    return false;
  }
  return true;
}

function collectBooking() {
  return {
    full_name: $('name').value.trim(),
    email: $('email').value.trim(),
    whatsapp: $('whatsapp').value.trim(),
    session_topic: $('topic').value,
    preferred_date: $('date').value,
    preferred_time: $('time').value,
    problem_details: $('details').value.trim(),
    feelings: checkedValues('feelings'),
    body_sensations: checkedValues('body'),
    feeling_intensity: Number(intensity.value),
    duration: $('duration').value || null,
    feeling_note: $('note').value.trim() || null,
    status: 'new',
  };
}

function buildMessage(b) {
  const lines = [
    'NEW BOOKING REQUEST - The Curious Mind',
    '',
    `Full Name: ${b.full_name}`,
    `Email: ${b.email}`,
    `WhatsApp: ${b.whatsapp}`,
    `Session Topic: ${b.session_topic}`,
    `Preferred Date: ${b.preferred_date}`,
    `Preferred Time: ${b.preferred_time}`,
    '',
    'HOW THE PATIENT FEELS',
    `Feelings: ${b.feelings.join(', ')}`,
    `Intensity (1-10): ${b.feeling_intensity}`,
    `Body sensations: ${b.body_sensations.length ? b.body_sensations.join(', ') : 'None selected'}`,
    `Duration: ${b.duration || 'Not given'}`,
    '',
    'Details about the problem:',
    b.problem_details,
    '',
    'Anything else:',
    b.feeling_note || 'Nothing added',
    '',
    'Sent from The Curious Mind website.',
  ];
  return lines.join('\n');
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showError(msg) {
  let box = $('formError');
  box.textContent = msg;
  box.classList.add('show');
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function clearError() {
  $('formError').classList.remove('show');
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  clearError();
  if (!validate()) return;

  const booking = collectBooking();
  const message = buildMessage(booking);

  submitBtn.disabled = true;
  submitBtn.textContent = 'Saving your request...';

  let saved = false;
  let saveError = null;

  if (db) {
    // Note: no .select() here, so the anonymous user only needs INSERT permission.
    const { error } = await db.from('bookings').insert(booking);
    if (error) saveError = error;
    else saved = true;
  } else {
    saveError = new Error('Database not configured yet.');
  }

  submitBtn.disabled = false;
  submitBtn.textContent = 'Submit Booking Request';

  // Prepare the email and WhatsApp buttons, even if saving failed
  const subject = `Booking Request: ${booking.session_topic} session - ${booking.full_name}`;
  $('mailBtn').href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  $('waBtn').href = `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(message)}`;

  $('cName').textContent = booking.full_name.split(' ')[0];
  $('cSummary').innerHTML = `
    <div><b>Topic:</b> ${esc(booking.session_topic)}</div>
    <div><b>Date:</b> ${esc(booking.preferred_date)} &nbsp; <b>Time:</b> ${esc(booking.preferred_time)}</div>
    <div><b>Feeling:</b> ${esc(booking.feelings.join(', '))} (intensity ${booking.feeling_intensity}/10)</div>
    <div><b>Contact:</b> ${esc(booking.email)} · ${esc(booking.whatsapp)}</div>`;

  if (saved) {
    $('cMessage').textContent =
      'Your booking request has been saved securely. Mahnoor will read it and confirm your session. You can also send it directly by email or WhatsApp below.';
  } else {
    $('cMessage').textContent =
      'Your request is ready, but we could not save it online right now. Please send it directly by email or WhatsApp below so Mahnoor receives it.';
    console.warn('Supabase save failed:', saveError);
  }

  form.style.display = 'none';
  $('confirmBox').classList.add('show');
  $('confirmBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

$('resetBtn').addEventListener('click', e => {
  e.preventDefault();
  form.reset();
  intensity.value = 5;
  $('intensityOut').textContent = '5';
  form.style.display = 'block';
  $('confirmBox').classList.remove('show');
  document.querySelectorAll('.field.invalid').forEach(f => f.classList.remove('invalid'));
  clearError();
  $('book').scrollIntoView({ behavior: 'smooth' });
});

/* ---------- Calm Corner: breathing guide ---------- */
const circle = $('breathCircle');
const breathText = $('breathText');
const breathBtn = $('breathBtn');
let breathTimer = null;

breathBtn.addEventListener('click', () => {
  if (breathTimer) {
    clearInterval(breathTimer);
    breathTimer = null;
    circle.classList.remove('grow');
    circle.textContent = 'Start';
    breathBtn.textContent = 'Begin';
    breathText.textContent = 'Paused. Press Begin to continue.';
    return;
  }
  breathBtn.textContent = 'Stop';
  let inhale = true;
  const cycle = () => {
    if (inhale) {
      circle.classList.add('grow');
      circle.textContent = 'Breathe in';
      breathText.textContent = 'Breathe in slowly... 4 seconds';
    } else {
      circle.classList.remove('grow');
      circle.textContent = 'Breathe out';
      breathText.textContent = 'Breathe out gently... 4 seconds';
    }
    inhale = !inhale;
  };
  cycle();
  breathTimer = setInterval(cycle, 4000);
});

/* ---------- Calm Corner: endless bubble pop ---------- */
const popArea = $('popArea');
let popped = 0;

function spawnBubble() {
  const b = document.createElement('div');
  b.className = 'bubble';
  const size = 30 + Math.random() * 40;
  b.style.width = b.style.height = size + 'px';
  b.style.left = Math.random() * (popArea.clientWidth - size) + 'px';
  b.style.bottom = '-' + size + 'px';
  b.style.animationDuration = (6 + Math.random() * 5) + 's';

  b.addEventListener('click', () => {
    if (b.classList.contains('popped')) return;
    b.classList.add('popped');
    popped++;
    $('popCount').textContent = popped;
    setTimeout(() => b.remove(), 260);
  });
  b.addEventListener('animationend', () => {
    if (!b.classList.contains('popped')) b.remove();
  });
  popArea.appendChild(b);
}

setInterval(() => {
  if (popArea.querySelectorAll('.bubble').length < 14) spawnBubble();
}, 700);

$('popReset').addEventListener('click', () => {
  popped = 0;
  $('popCount').textContent = '0';
});
