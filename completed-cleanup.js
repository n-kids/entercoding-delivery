// 정기 납품: 완료된 원 일괄 숨김 / 일괄 삭제(되돌리기 가능)
(function () {
  'use strict';
  if (window.__nkCompletedCleanupLoaded) return;
  window.__nkCompletedCleanupLoaded = true;
  if (typeof SCHOOLS === 'undefined' || typeof completedMap === 'undefined') return;

  const HIDE_KEY = 'nk_hide_completed_schools_v1';
  const BACKUP_KEY = 'nk_removed_completed_backup_v1';
  const BACKUP_KEEP_MS = 3 * 24 * 60 * 60 * 1000; // 삭제 후 3일 동안 되돌리기 가능

  let hideDone = false;
  try { hideDone = localStorage.getItem(HIDE_KEY) === '1'; } catch (e) {}

  const toast = (msg) => { if (typeof showToast === 'function') showToast(msg); };
  const esc = (v) => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const qtyOf = (s) => (typeof grandTotal === 'function' ? grandTotal(s) : 0);
  const doneSchools = () => SCHOOLS.filter(s => !!completedMap[s.id]);
  const viewingDoneTab = () => typeof currentFilter !== 'undefined' && currentFilter === 'done';
  const fmtTime = (ms) => {
    try { return new Date(ms).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  };

  // ---- 스타일 ----
  const style = document.createElement('style');
  style.textContent = `
    #nkDoneCleanupBar{display:flex;align-items:center;gap:8px;margin:0 0 10px;padding:8px 10px;border-radius:14px;background:#0f2a22;border:1px solid rgba(16,185,129,.35);color:#d1fae5}
    #nkDoneCleanupBar[hidden]{display:none}
    #nkDoneCleanupBar .nk-dc-info{flex:1;min-width:0;font-size:13px;font-weight:800;line-height:1.3}
    #nkDoneCleanupBar .nk-dc-info small{display:block;font-size:11px;font-weight:600;color:#86efac;opacity:.85}
    #nkDoneCleanupBar button{min-height:40px;padding:0 12px;border-radius:11px;font-size:13px;font-weight:800;white-space:nowrap}
    #nkDoneCleanupBar .nk-dc-hide{background:#065f46;color:#ecfdf5;border:1px solid #10b981}
    #nkDoneCleanupBar .nk-dc-hide[aria-pressed="true"]{background:#10b981;color:#022c22}
    #nkDoneCleanupBar .nk-dc-del{background:#3f1d24;color:#fecdd3;border:1px solid rgba(244,63,94,.5)}
    #nkDoneCleanupDialog{width:min(480px,calc(100% - 24px));max-height:88dvh;overflow:auto;padding:18px;border-radius:20px;border:1px solid #445874;background:#132136;color:#eef2ff}
    #nkDoneCleanupDialog::backdrop{background:rgba(2,6,23,.75)}
    #nkDoneCleanupDialog h2{font-size:18px;font-weight:800;margin:0 0 4px}
    #nkDoneCleanupDialog .nk-dc-sub{font-size:12px;color:#9fb0c8;margin-bottom:10px;line-height:1.5}
    #nkDoneCleanupDialog .nk-dc-tools{display:flex;gap:6px;margin-bottom:8px}
    #nkDoneCleanupDialog .nk-dc-tools button{flex:1;min-height:36px;border-radius:9px;background:#22324b;color:#e2e8f0;font-size:12px;font-weight:800}
    #nkDoneCleanupDialog ul{list-style:none;margin:0;padding:0;max-height:42dvh;overflow:auto;border:1px solid #2b3f5c;border-radius:12px}
    #nkDoneCleanupDialog li label{display:flex;align-items:center;gap:10px;padding:11px 12px;border-bottom:1px solid #22324b;font-size:14px;cursor:pointer}
    #nkDoneCleanupDialog li:last-child label{border-bottom:0}
    #nkDoneCleanupDialog li input{width:20px;height:20px;flex:none;accent-color:#f43f5e}
    #nkDoneCleanupDialog li .nk-dc-name{flex:1;min-width:0;font-weight:700}
    #nkDoneCleanupDialog li .nk-dc-meta{font-size:11px;color:#9fb0c8;white-space:nowrap}
    #nkDoneCleanupDialog .nk-dc-actions{display:flex;gap:8px;margin-top:14px}
    #nkDoneCleanupDialog .nk-dc-actions button{flex:1;min-height:46px;border-radius:12px;font-size:14px;font-weight:800}
    #nkDoneCleanupDialog .nk-dc-cancel{background:#22324b;color:#e2e8f0}
    #nkDoneCleanupDialog .nk-dc-confirm{background:#e11d48;color:#fff}
    #nkDoneCleanupDialog .nk-dc-confirm:disabled{opacity:.45}
    #nkDoneCleanupDialog .nk-dc-restore{width:100%;margin-top:10px;min-height:42px;border-radius:12px;background:#1e3a5f;color:#bae6fd;border:1px solid #38bdf8;font-size:13px;font-weight:800}
    #nkDoneUndoToast{position:fixed;left:12px;right:12px;bottom:calc(138px + env(safe-area-inset-bottom));z-index:2147483000;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:#111827;border:1px solid #475569;color:#f8fafc;font-size:13px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.45)}
    #nkDoneUndoToast[hidden]{display:none}
    #nkDoneUndoToast span{flex:1}
    #nkDoneUndoToast button{min-height:38px;padding:0 14px;border-radius:10px;background:#f59e0b;color:#111827;font-weight:900}
    body.nk-theme-sunlight #nkDoneCleanupBar{background:#ecfdf5;border-color:#6ee7b7;color:#065f46}
    body.nk-theme-sunlight #nkDoneCleanupBar .nk-dc-info small{color:#047857}
    body.nk-theme-sunlight #nkDoneCleanupDialog{background:#ffffff;color:#0f172a;border-color:#cbd5e1}
    body.nk-theme-sunlight #nkDoneCleanupDialog .nk-dc-sub,body.nk-theme-sunlight #nkDoneCleanupDialog li .nk-dc-meta{color:#475569}
    body.nk-theme-sunlight #nkDoneCleanupDialog ul{border-color:#cbd5e1}
    body.nk-theme-sunlight #nkDoneCleanupDialog li label{border-bottom-color:#e2e8f0}
    body.nk-theme-sunlight #nkDoneCleanupDialog .nk-dc-tools button,body.nk-theme-sunlight #nkDoneCleanupDialog .nk-dc-cancel{background:#e2e8f0;color:#1e293b}
    body.nk-theme-sunlight #nkDoneUndoToast{background:#0f172a;color:#f8fafc;border-color:#334155}
  `;
  document.head.appendChild(style);

  // ---- 목록 위 막대 ----
  const list = document.getElementById('schoolList');
  if (!list) return;
  const bar = document.createElement('div');
  bar.id = 'nkDoneCleanupBar';
  bar.hidden = true;
  bar.innerHTML = `
    <div class="nk-dc-info"><span id="nkDoneCleanupCount"></span><small id="nkDoneCleanupHint"></small></div>
    <button type="button" class="nk-dc-hide" id="nkDoneHideToggle" aria-pressed="false">완료 숨기기</button>
    <button type="button" class="nk-dc-del" id="nkDoneDeleteOpen">일괄 삭제</button>
  `;
  list.before(bar);

  function updateBar() {
    const done = doneSchools();
    const backup = loadBackup();
    const btn = document.getElementById('nkDoneHideToggle');
    btn.setAttribute('aria-pressed', hideDone ? 'true' : 'false');
    btn.textContent = hideDone ? '완료 보이기' : '완료 숨기기';
    document.getElementById('nkDoneDeleteOpen').hidden = !done.length && !backup;
    document.getElementById('nkDoneDeleteOpen').textContent = done.length ? '일괄 삭제' : '되돌리기';
    document.getElementById('nkDoneCleanupCount').textContent = done.length
      ? `납품 완료 ${done.length}곳 / 전체 ${SCHOOLS.length}곳`
      : '납품 완료된 원 없음';
    document.getElementById('nkDoneCleanupHint').textContent = hideDone && done.length && !viewingDoneTab()
      ? `완료 ${done.length}곳을 목록에서 숨기는 중`
      : (backup ? `최근 삭제 ${backup.schools.length}곳 되돌리기 가능` : '');
    bar.hidden = !done.length && !backup && !hideDone;
  }

  // ---- 숨김 필터 ----
  // 검색 필터(window.nkFilterSchool)가 있으면 그대로 유지하면서 완료 숨김을 덧붙입니다.
  // '완료' 필터 탭을 보고 있을 때는 숨기지 않습니다.
  const prevFilter = window.nkFilterSchool;
  window.nkFilterSchool = function (s) {
    if (typeof prevFilter === 'function' && !prevFilter(s)) return false;
    if (hideDone && completedMap[s.id] && !viewingDoneTab()) return false;
    return true;
  };

  function rerender() {
    if (typeof renderList === 'function') renderList();
    if (typeof renderEditModalList === 'function') { try { renderEditModalList(); } catch (e) {} }
    if (typeof syncNativeAndDomOverlays === 'function') { try { syncNativeAndDomOverlays(); } catch (e) {} }
    updateBar();
  }

  document.getElementById('nkDoneHideToggle').addEventListener('click', () => {
    hideDone = !hideDone;
    try { localStorage.setItem(HIDE_KEY, hideDone ? '1' : '0'); } catch (e) {}
    rerender();
    const n = doneSchools().length;
    toast(hideDone ? `납품 완료된 ${n}곳을 목록에서 숨겼습니다. (삭제되지 않음)` : '완료된 원을 다시 목록에 표시합니다.');
  });

  // ---- 삭제 백업 (최근 5회 보관) ----
  const MAX_BACKUPS = 5;
  function loadBackups() {
    try {
      const raw = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null');
      if (!raw) return [];
      const arr = Array.isArray(raw) ? raw : [raw];
      const valid = arr.filter(b => b && Array.isArray(b.schools) && b.schools.length && Date.now() - (b.at || 0) <= BACKUP_KEEP_MS);
      if (valid.length !== arr.length) {
        if (valid.length) localStorage.setItem(BACKUP_KEY, JSON.stringify(valid));
        else localStorage.removeItem(BACKUP_KEY);
      }
      return valid;
    } catch (e) { return []; }
  }
  function loadBackup() {
    const arr = loadBackups();
    return arr.length ? arr[arr.length - 1] : null;
  }
  function pushBackup(b) {
    try {
      const arr = loadBackups();
      arr.push(b);
      while (arr.length > MAX_BACKUPS) arr.shift();
      localStorage.setItem(BACKUP_KEY, JSON.stringify(arr));
      return true;
    } catch (e) { return false; }
  }
  function popBackup() {
    const arr = loadBackups();
    const last = arr.pop() || null;
    try {
      if (arr.length) localStorage.setItem(BACKUP_KEY, JSON.stringify(arr));
      else localStorage.removeItem(BACKUP_KEY);
    } catch (e) {}
    return last;
  }

  // ---- 일괄 삭제 대화상자 ----
  const dlg = document.createElement('dialog');
  dlg.id = 'nkDoneCleanupDialog';
  dlg.innerHTML = `
    <h2>🗑 완료된 원 일괄 삭제</h2>
    <p class="nk-dc-sub">체크한 원을 정기 납품 목록에서 지웁니다. 하루 결과 요약에 남은 완료 기록은 그대로 유지되며, 삭제 후 3일 동안 되돌릴 수 있습니다.</p>
    <div class="nk-dc-tools">
      <button type="button" id="nkDcAll">모두 선택</button>
      <button type="button" id="nkDcPrev">오늘 이전 완료만</button>
      <button type="button" id="nkDcNone">선택 해제</button>
    </div>
    <ul id="nkDcList"></ul>
    <div class="nk-dc-actions">
      <button type="button" class="nk-dc-cancel" id="nkDcCancel">닫기</button>
      <button type="button" class="nk-dc-confirm" id="nkDcConfirm">삭제</button>
    </div>
    <button type="button" class="nk-dc-restore" id="nkDcRestore" hidden></button>
  `;
  document.body.appendChild(dlg);

  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const dayKeyOf = (ms) => {
    if (!ms) return '';
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  function selectedIds() {
    return [...dlg.querySelectorAll('input[data-dc-id]:checked')].map(x => Number(x.getAttribute('data-dc-id')));
  }
  function refreshConfirm() {
    const n = selectedIds().length;
    const btn = document.getElementById('nkDcConfirm');
    btn.disabled = !n;
    btn.textContent = n ? `${n}곳 삭제` : '삭제';
  }
  function renderDialog() {
    const done = doneSchools();
    const ul = document.getElementById('nkDcList');
    ul.innerHTML = done.length
      ? done.map(s => {
          const at = s.fieldOps && s.fieldOps.completedAt;
          const meta = [`${qtyOf(s)}개`, at ? fmtTime(at) : ''].filter(Boolean).join(' · ');
          return `<li><label><input type="checkbox" data-dc-id="${Number(s.id)}" data-dc-day="${esc(dayKeyOf(at))}"><span class="nk-dc-name">${esc(s.name)}</span><span class="nk-dc-meta">${esc(meta)}</span></label></li>`;
        }).join('')
      : '<li><label style="justify-content:center;color:#9fb0c8">납품 완료된 원이 없습니다.</label></li>';
    document.getElementById('nkDcConfirm').hidden = !done.length;
    dlg.querySelector('.nk-dc-tools').hidden = !done.length;
    const b = loadBackup();
    const r = document.getElementById('nkDcRestore');
    r.hidden = !b;
    if (b) r.textContent = `↩ 최근 삭제한 ${b.schools.length}곳 되돌리기 (${fmtTime(b.at)})`;
    refreshConfirm();
  }

  document.getElementById('nkDoneDeleteOpen').addEventListener('click', () => { renderDialog(); if (!dlg.open) dlg.showModal(); });
  document.getElementById('nkDcCancel').addEventListener('click', () => dlg.close());
  dlg.addEventListener('change', (e) => { if (e.target.matches('input[data-dc-id]')) refreshConfirm(); });
  document.getElementById('nkDcAll').addEventListener('click', () => { dlg.querySelectorAll('input[data-dc-id]').forEach(x => { x.checked = true; }); refreshConfirm(); });
  document.getElementById('nkDcNone').addEventListener('click', () => { dlg.querySelectorAll('input[data-dc-id]').forEach(x => { x.checked = false; }); refreshConfirm(); });
  document.getElementById('nkDcPrev').addEventListener('click', () => {
    const t = todayKey();
    dlg.querySelectorAll('input[data-dc-id]').forEach(x => { const d = x.getAttribute('data-dc-day'); x.checked = !!d && d < t; });
    refreshConfirm();
  });

  function deleteSchools(ids) {
    const idSet = new Set(ids.map(Number));
    const targets = SCHOOLS.filter(s => idSet.has(Number(s.id)) && completedMap[s.id]);
    if (!targets.length) return 0;
    // 오늘 결과 요약 기록을 먼저 확정해 두어야 삭제 후에도 보고서에 남습니다.
    if (typeof window.nkSyncTodayLog === 'function') { try { window.nkSyncTodayLog(); } catch (e) {} }
    const prevOrder = SCHOOLS.map(s => s.id);
    const backup = {
      at: Date.now(),
      order: prevOrder,
      schools: JSON.parse(JSON.stringify(targets)),
      completed: Object.fromEntries(targets.map(s => [s.id, completedMap[s.id]])),
      coords: Object.fromEntries(targets.filter(s => typeof customCoords !== 'undefined' && customCoords[s.id]).map(s => [s.id, customCoords[s.id]]))
    };
    const prevSchools = SCHOOLS;
    const prevCompleted = { ...completedMap };
    const prevCoords = typeof customCoords !== 'undefined' ? { ...customCoords } : null;
    SCHOOLS = SCHOOLS.filter(s => !idSet.has(Number(s.id)) || !completedMap[s.id]);
    targets.forEach(s => {
      delete completedMap[s.id];
      if (typeof customCoords !== 'undefined') delete customCoords[s.id];
      if (typeof autoShownSet !== 'undefined') delete autoShownSet[s.id];
      if (typeof itemChecks !== 'undefined') delete itemChecks[s.id];
      if (typeof activeNaviSchoolId !== 'undefined' && Number(activeNaviSchoolId) === Number(s.id) && typeof setNaviLockedSchool === 'function') {
        try { setNaviLockedSchool(null, { skipRender: true }); } catch (e) {}
      }
    });
    // 오늘 코스(nk_today_course_v1) 내 유령 ID 정리
    try {
      const ck = 'nk_today_course_v1';
      const raw = localStorage.getItem(ck);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          let changed = false;
          Object.keys(parsed).forEach(k => {
            if (Array.isArray(parsed[k]) && !k.endsWith(':pickups')) {
              const next = parsed[k].filter(id => !idSet.has(Number(id)));
              if (next.length !== parsed[k].length) { parsed[k] = next; changed = true; }
            }
          });
          if (changed) localStorage.setItem(ck, JSON.stringify(parsed));
        }
      }
    } catch (e) {}
    if (typeof itemChecks !== 'undefined' && typeof saveItemChecks === 'function') { try { saveItemChecks(); } catch (e) {} }
    if (typeof activeModalSchoolId !== 'undefined' && idSet.has(Number(activeModalSchoolId)) && typeof closeArrivalModal === 'function') {
      try { closeArrivalModal(); } catch (e) {}
    }
    if (typeof currentCursorIndex !== 'undefined' && currentCursorIndex >= SCHOOLS.length) currentCursorIndex = 0;
    const ok = typeof saveState === 'function' ? saveState() : true;
    if (ok === false) {
      SCHOOLS = prevSchools;
      completedMap = prevCompleted;
      if (prevCoords) customCoords = prevCoords;
      toast('기기에 저장하지 못해 삭제를 취소했습니다.');
      rerender();
      return 0;
    }
    pushBackup(backup);
    rerender();
    return targets.length;
  }

  function restoreBackup() {
    const b = loadBackup();
    if (!b) { toast('되돌릴 삭제 기록이 없습니다.'); return 0; }
    const existing = new Set(SCHOOLS.map(s => Number(s.id)));
    const back = b.schools.filter(s => !existing.has(Number(s.id)));
    if (!back.length) { popBackup(); toast('이미 모두 목록에 있습니다.'); rerender(); return 0; }
    const rank = new Map((b.order || []).map((id, i) => [Number(id), i]));
    const merged = SCHOOLS.concat(back);
    merged.sort((a, c) => (rank.has(Number(a.id)) ? rank.get(Number(a.id)) : 1e9) - (rank.has(Number(c.id)) ? rank.get(Number(c.id)) : 1e9));
    SCHOOLS = merged;
    back.forEach(s => {
      if (b.completed && b.completed[s.id] !== undefined) completedMap[s.id] = b.completed[s.id];
      if (b.coords && b.coords[s.id] && typeof customCoords !== 'undefined') customCoords[s.id] = b.coords[s.id];
    });
    if (typeof saveState === 'function') saveState();
    popBackup();
    rerender();
    return back.length;
  }

  // ---- 되돌리기 알림 ----
  const undo = document.createElement('div');
  undo.id = 'nkDoneUndoToast';
  undo.hidden = true;
  undo.setAttribute('role', 'status');
  undo.innerHTML = '<span id="nkDoneUndoText"></span><button type="button" id="nkDoneUndoBtn">되돌리기</button>';
  document.body.appendChild(undo);
  let undoTimer = null;
  function showUndo(n) {
    document.getElementById('nkDoneUndoText').textContent = `완료된 원 ${n}곳을 삭제했습니다.`;
    undo.hidden = false;
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { undo.hidden = true; }, 10000);
  }
  document.getElementById('nkDoneUndoBtn').addEventListener('click', () => {
    undo.hidden = true;
    const n = restoreBackup();
    if (n) toast(`삭제한 ${n}곳을 되돌렸습니다.`);
  });

  document.getElementById('nkDcConfirm').addEventListener('click', () => {
    const ids = selectedIds();
    if (!ids.length) return;
    const n = deleteSchools(ids);
    dlg.close();
    if (n) showUndo(n);
  });
  document.getElementById('nkDcRestore').addEventListener('click', () => {
    const n = restoreBackup();
    dlg.close();
    if (n) toast(`삭제한 ${n}곳을 되돌렸습니다.`);
  });

  if (window.nkHooks && typeof window.nkHooks.on === 'function') {
    window.nkHooks.on('stateChanged', () => updateBar());
  } else {
    new MutationObserver(() => updateBar()).observe(list, { childList: true });
  }
  window.nkUpdateDoneCleanupBar = updateBar;
  window.nkDeleteCompletedSchools = deleteSchools;
  window.nkRestoreDeletedSchools = restoreBackup;
  updateBar();
})();
