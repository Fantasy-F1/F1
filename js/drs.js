// DRS BOOST: การ์ดคูณ 2 (คะแนน P1-P4 ของ Main Race) คนละ 2 ใบต่อฤดูกาล ครึ่งฤดูกาลละ 1 ใบ
// สถานะการ์ดมาจาก Code.gs (getUserSavedPrediction -> drs) · กด/ยกเลิกผ่าน setDrsBoost จนถึงเวลาปิดรับ
// ยังไม่เคยส่งโพยสนามนั้น: เก็บไว้ในเครื่องก่อน แล้วส่งไปพร้อมปุ่มส่งคำทาย

let pdDrs = { raceId: null, info: null, on: false, mainSaved: false, busy: false };

function pdDrsEl(id) { return document.getElementById(id); }

function pdDrsReset(raceId) {
  pdDrs = { raceId: raceId || null, info: null, on: false, mainSaved: false, busy: false };
  pdDrsRender();
}

function pdDrsSetInfo(raceId, info, mainSaved) {
  if (raceId !== pdDrs.raceId) return;
  pdDrs.info = info || null;
  pdDrs.on = !!(info && info.active);
  pdDrs.mainSaved = !!mainSaved;
  pdDrsRender();
}

function pdDrsAllowed() { return !!(pdDrs.info && pdDrs.info.allowed); }
function pdDrsIsOn() { return pdDrsAllowed() && pdDrs.on; }
// ค่าที่ส่งไปกับ submitPrediction: undefined = ไม่แตะ (สนามที่ใช้ DRS ไม่ได้)
function pdDrsPayload() { return pdDrsAllowed() ? !!pdDrs.on : undefined; }

function pdDrsClosed() { return typeof isPredictDeadlinePassed === 'function' && isPredictDeadlinePassed(); }

function pdDrsRaceLabel(id) {
  const r = typeof getRaceById === 'function' ? getRaceById(id) : null;
  return r && r.name ? String(r.name).replace(/\s*\(.*\)$/, '') : id;
}

function pdDrsRender() {
  const box = pdDrsEl('pdDrs');
  if (!box) return;
  const info = pdDrs.info;
  box.style.display = pdDrsAllowed() ? '' : 'none';
  if (!pdDrsAllowed()) { pdDrsSyncSubmit(); return; }

  const closed = pdDrsClosed();
  const usedElsewhere = !pdDrs.on && !info.available;
  box.classList.toggle('is-on', pdDrs.on);
  box.classList.toggle('is-locked', closed);
  box.classList.toggle('is-used', usedElsewhere);
  box.classList.toggle('is-busy', !!pdDrs.busy);

  const sw = pdDrsEl('pdDrsSw');
  if (sw) {
    sw.setAttribute('aria-checked', pdDrs.on ? 'true' : 'false');
    sw.disabled = closed || usedElsewhere || pdDrs.busy;
    sw.querySelector('span').textContent = pdDrs.on ? 'ON' : 'OFF';
  }

  const cap = pdDrsEl('pdDrsCap');
  if (cap) {
    let t;
    if (pdDrs.on) t = '<b>DRS ENABLED</b>' + (closed ? 'ใช้การ์ดกับสนามนี้แล้ว' : (pdDrs.mainSaved ? 'กดอีกครั้งเพื่อยกเลิก' : 'จะใช้เมื่อกดส่งคำทาย'));
    else if (usedElsewhere) t = '<b>การ์ดครึ่งนี้ใช้แล้ว</b>ใช้กับ ' + escapeHtml(pdDrsRaceLabel(info.usedOn));
    else if (closed) t = '<b>DRS BOOST</b>ปิดรับแล้ว';
    else t = '<b>DRS BOOST</b>คะแนน P1–P4 ×2';
    cap.innerHTML = t;
  }

  const chips = pdDrsEl('pdDrsChips');
  if (chips) {
    const used = info.usedHalves || {};
    const chip = function(h) {
      let cls = 'ok';
      if (used[h]) cls = 'used';
      else if (h === 1 && info.half === 2) cls = 'gone';
      return '<i class="' + cls + (h === info.half ? ' cur' : '') + '" title="ครึ่ง' + (h === 1 ? 'แรก' : 'หลัง') + '"></i>';
    };
    const range = info.from && info.to ? ' R' + info.from + '–' + info.to : '';
    chips.innerHTML = chip(1) + chip(2) + '<span>ครึ่ง' + (info.half === 1 ? 'แรก' : 'หลัง') + range + ' · เหลือ ' + (info.cardsLeft || 0) + '</span>';
  }
  pdDrsSyncSubmit();
}

function pdDrsSyncSubmit() {
  const btn = pdDrsEl('btnPred');
  if (!btn) return;
  btn.classList.toggle('is-drs', pdDrsIsOn());
  if (!btn.disabled && !btn.dataset.busy && typeof pdSubmitLabel === 'function') btn.innerHTML = pdSubmitLabel();
}

async function pdDrsToggle() {
  if (!pdDrsAllowed() || pdDrs.busy) return;
  if (typeof triggerHaptic === 'function') triggerHaptic();
  const info = pdDrs.info;
  if (pdDrsClosed()) { showToast('ปิดรับคำทายแล้ว เปลี่ยน DRS ไม่ได้', 'error'); return; }
  const want = !pdDrs.on;
  if (want && !info.available) {
    showToast('การ์ดครึ่งนี้ใช้กับ ' + pdDrsRaceLabel(info.usedOn) + ' ไปแล้ว', 'error');
    return;
  }
  // ยังไม่เคยส่งโพย Grand Prix สนามนี้: จำไว้ก่อน ส่งพร้อมคำทาย
  if (!pdDrs.mainSaved) {
    pdDrs.on = want;
    pdDrsRender();
    showToast(want ? 'เปิด DRS แล้ว · จะใช้การ์ดเมื่อกดส่งคำทาย' : 'ปิด DRS แล้ว', 'success');
    return;
  }
  const player = localStorage.getItem('f1_player_name') || '';
  const raceId = pdDrs.raceId;
  pdDrs.busy = true;
  pdDrsRender();
  try {
    const res = await callGAS('setDrsBoost', { raceId: raceId, playerName: player, pin: localStorage.getItem('f1_player_pin') || '', on: want });
    if (raceId !== pdDrs.raceId) return;
    if (res && res.drs) pdDrs.info = res.drs;
    if (res && res.success) {
      pdDrs.on = want;
      showToast(res.msg || (want ? 'เปิด DRS แล้ว' : 'ยกเลิก DRS แล้ว'), 'success');
    } else {
      showToast((res && res.msg) || 'เปลี่ยน DRS ไม่สำเร็จ', 'error');
    }
  } catch (e) {
    showToast('เปลี่ยน DRS ไม่สำเร็จ: ' + e.message, 'error');
  } finally {
    if (raceId === pdDrs.raceId) { pdDrs.busy = false; pdDrsRender(); }
  }
}

// หลังส่งคำทายสำเร็จ
function pdDrsAfterSubmit(raceId, drsOn) {
  if (raceId !== pdDrs.raceId || !pdDrsAllowed()) return;
  pdDrs.mainSaved = true;
  pdDrs.on = !!drsOn;
  pdDrs.info.active = pdDrs.on;
  if (pdDrs.on) {
    pdDrs.info.usedHalves = Object.assign({}, pdDrs.info.usedHalves || {});
    if (!pdDrs.info.usedHalves[pdDrs.info.half]) {
      pdDrs.info.usedHalves[pdDrs.info.half] = raceId;
      pdDrs.info.cardsLeft = Math.max(0, (pdDrs.info.cardsLeft || 0) - 1);
    }
  }
  pdDrsRender();
}

// ป้าย DRS สำหรับหน้า Community / การ์ดสรุป
function drsPillHtml() { return '<span class="drs-pill">DRS ×2</span>'; }
