(() => {
'use strict';
const KEY = 'discipline-system-v1';
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);

const DEFAULTS = () => ({
  title: 'My Discipline System',
  reminder: 'Your energy is expensive, spend it wisely',
  habits: [
    { id: uid(), group: 'daily', name: 'Move / stretch' },
    { id: uid(), group: 'daily', name: 'x2 deep work blocks' },
    { id: uid(), group: 'daily', name: 'No social media from 7 PM' },
    { id: uid(), group: 'daily', name: 'Sleep by 10:30 PM' },
    { id: uid(), group: 'daily', name: 'Water before caffeine' },
    { id: uid(), group: 'non',   name: 'Wake up without phone' },
    { id: uid(), group: 'non',   name: 'Phone off 8 PM' },
  ],
  log: {},    // { 'YYYY-MM-DD': { habitId: 1 (done) | 2 (missed) } }
  notes: {},  // { 'YYYY-MM-DD': { will: '', reflect: '' } }
});

let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || DEFAULTS(); } catch { state = DEFAULTS(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const TODAY = () => iso(new Date());
let sel = TODAY();
let view = { y: parse(sel).getFullYear(), m: parse(sel).getMonth() };
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const dayKey = (y, m, d) => iso(new Date(y, m, d));
const val = (date, id) => (state.log[date] || {})[id] || 0;
function setVal(date, id, v) {
  const day = (state.log[date] ||= {});
  if (v) day[id] = v; else delete day[id];
  if (!Object.keys(day).length) delete state.log[date];
  save();
}
const editing = () => document.body.classList.contains('editing');

function renderLists() {
  for (const [group, el] of [['daily', $('#dailyList')], ['non', $('#nonList')]]) {
    el.innerHTML = '';
    const items = state.habits.filter(h => h.group === group);
    if (!items.length) el.innerHTML = '<li class="empty">Nothing here yet</li>';
    for (const h of items) {
      const li = document.createElement('li');
      if (editing()) {
        li.innerHTML = '<input class="name" maxlength="60"><button class="del" aria-label="Delete">×</button>';
        const inp = li.querySelector('input'); inp.value = h.name;
        inp.onchange = () => { h.name = inp.value.trim() || h.name; save(); renderGrid(); };
        li.querySelector('.del').onclick = () => {
          if (!confirm(`Delete "${h.name}" and its history?`)) return;
          state.habits = state.habits.filter(x => x !== h);
          for (const d of Object.values(state.log)) delete d[h.id];
          save(); renderAll();
        };
      } else {
        li.innerHTML = '<label><input type="checkbox"><span></span></label>';
        const cb = li.querySelector('input'); cb.checked = val(sel, h.id) === 1;
        li.querySelector('span').textContent = h.name;
        cb.onchange = () => { setVal(sel, h.id, cb.checked ? 1 : 0); renderGrid(); renderProgress(); };
      }
      el.append(li);
    }
  }
}

function renderGrid() {
  const { y, m } = view, n = daysIn(y, m), t = TODAY();
  $('#monthLabel').textContent = new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const g = $('#grid'); g.innerHTML = '';
  const head = g.createTHead().insertRow();
  head.insertCell().outerHTML = '<th class="h">Habits</th>';
  for (let d = 1; d <= n; d++) {
    const k = dayKey(y, m, d), th = document.createElement('th');
    th.className = 'd' + (k === t ? ' today' : '') + (k === sel ? ' sel' : '');
    th.textContent = d; th.onclick = () => selectDate(k);
    head.append(th);
  }
  const body = g.createTBody();
  for (const h of state.habits) {
    const tr = body.insertRow();
    const th = document.createElement('td'); th.className = 'h'; th.textContent = h.name; tr.append(th);
    for (let d = 1; d <= n; d++) {
      const k = dayKey(y, m, d), td = tr.insertCell();
      td.className = 'c' + (k === sel ? ' sel' : '') + (k > t ? ' future' : '');
      const v = val(k, h.id); if (v) td.dataset.v = v;
      td.onclick = () => {
        const next = (val(k, h.id) + 1) % 3;
        setVal(k, h.id, next);
        if (next) td.dataset.v = next; else delete td.dataset.v;
        if (k === sel) renderLists();
        renderProgress();
      };
    }
  }
}

function renderProgress() {
  const { y, m } = view, t = TODAY();
  const n = daysIn(y, m);
  const elapsed = iso(new Date(y, m, 1)) > t ? 0 : (iso(new Date(y, m, n)) <= t ? n : parse(t).getDate());
  let done = 0, missed = 0;
  for (let d = 1; d <= elapsed; d++)
    for (const h of state.habits) { const v = val(dayKey(y, m, d), h.id); if (v === 1) done++; else if (v === 2) missed++; }
  const total = elapsed * state.habits.length;
  $('#pct').textContent = (total ? Math.round(done / total * 100) : 0) + '%';
  $('#pctDetail').textContent = total ? `${done} done · ${missed} missed · ${total - done - missed} unmarked (days 1–${elapsed})` : 'No days to score yet';
}

function renderNotes() {
  const n = state.notes[sel] || {};
  $('#will').value = n.will || ''; $('#reflect').value = n.reflect || '';
}
function saveNote(field, v) {
  const n = (state.notes[sel] ||= {}); n[field] = v;
  if (!n.will && !n.reflect) delete state.notes[sel];
  save();
}

function selectDate(k) {
  sel = k; const d = parse(k);
  view = { y: d.getFullYear(), m: d.getMonth() };
  $('#date').value = k; renderAll();
}
function renderAll() { renderLists(); renderGrid(); renderProgress(); renderNotes(); }

// events
$('#date').onchange = e => e.target.value && selectDate(e.target.value);
const shiftDay = n => { const d = parse(sel); d.setDate(d.getDate() + n); selectDate(iso(d)); };
$('#prevDay').onclick = () => shiftDay(-1);
$('#nextDay').onclick = () => shiftDay(1);
const shiftMonth = n => { const d = new Date(view.y, view.m + n, 1); view = { y: d.getFullYear(), m: d.getMonth() }; renderGrid(); renderProgress(); };
$('#prevMonth').onclick = () => shiftMonth(-1);
$('#nextMonth').onclick = () => shiftMonth(1);
$('#will').oninput = e => saveNote('will', e.target.value);
$('#reflect').oninput = e => saveNote('reflect', e.target.value);

const rem = $('#reminder'); rem.textContent = state.reminder;
rem.oninput = () => { state.reminder = rem.textContent; save(); };
const title = $('#title'); title.textContent = state.title || 'My Discipline System';
title.ondblclick = () => { title.contentEditable = 'true'; title.focus(); };
title.onblur = () => { title.contentEditable = 'false'; state.title = title.textContent.trim() || 'My Discipline System'; title.textContent = state.title; save(); };

document.querySelectorAll('form.add').forEach(f => f.onsubmit = e => {
  e.preventDefault();
  const inp = f.querySelector('input'), name = inp.value.trim();
  if (!name) return;
  state.habits.push({ id: uid(), group: f.dataset.group, name });
  inp.value = ''; save(); renderAll();
});
$('#editToggle').onclick = () => {
  document.body.classList.toggle('editing');
  $('#editToggle').textContent = editing() ? 'Done' : 'Edit habits';
  renderLists();
};

$('#export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  a.download = `discipline-system-${TODAY()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('#import').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.habits) || typeof d.log !== 'object') throw 0;
    if (!confirm('Replace all current data with this file?')) return;
    state = { ...DEFAULTS(), ...d }; save(); location.reload();
  } catch { alert('That file is not a valid export.'); }
};

// roll over to the new day when the app is reopened
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !editing() && sel !== TODAY() && !document.activeElement?.matches('textarea,input')) {
    // keep the user's selection; only refresh "today" markers
    renderGrid();
  }
});

$('#date').value = sel;
renderAll();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
