(() => {
  'use strict';
  if (window.__nkUiRedesignInstalled) return;
  window.__nkUiRedesignInstalled = true;

  const THEME_KEY = 'nk_ui_theme_v1';     // 'dark' | 'sunlight'
  const COMPACT_KEY = 'nk_ui_compact_v1'; // '0' | '1'

  const bridge = () => window.__nkBridge || {};
  const esc = (v) => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const getSchools = () => (bridge().getSchools ? bridge().getSchools() : (typeof SCHOOLS !== 'undefined' ? SCHOOLS : []));
  const getPickups = () => (bridge().getPickups ? bridge().getPickups() : (typeof PICKUPS !== 'undefined' && Array.isArray(PICKUPS) ? PICKUPS : []));
  const getCompleted = () => (bridge().getCompletedMap ? bridge().getCompletedMap() : (typeof completedMap !== 'undefined' ? completedMap : {}));

  let uiTheme = 'dark';
  let uiCompact = false;
  let lastFilteredSchools = [];
  let showStepTotals = false;
  let showManualArea = false;
  let showLegacyNavi = false;
  let showExtraControls = false;

  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'sunlight' || savedTheme === 'dark') uiTheme = savedTheme;
    uiCompact = localStorage.getItem(COMPACT_KEY) === '1';
  } catch (e) {}

  // =========================================================================
  // 1. MASTER REDESIGN STYLESHEET (Driving Focus + Compact + Sunlight Light)
  // =========================================================================
  const style = document.createElement('style');
  style.id = 'nk-ui-redesign-css';
  style.textContent = `
    /* ---- Slim Sticky Top Bar ---- */
    body.nk-redesign header {
      position: sticky;
      top: 0;
      z-index: 36;
      padding: 8px 12px !important;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      background: rgba(15, 23, 42, 0.94) !important;
    }
    body.nk-redesign header > div { gap: 6px !important; }
    body.nk-redesign #gpsStatusText {
      white-space: normal;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      line-height: 1.35;
      word-break: keep-all;
      font-size: 12px !important;
    }
    body.nk-redesign #opsSaveStatus { display: none !important; }
    body.nk-redesign .nk-hdr-quick {
      padding: 7px 10px;
      border-radius: 11px;
      font-size: 12px;
      font-weight: 800;
      border: 1px solid #334155;
      background: #1e293b;
      color: #f1f5f9;
      white-space: nowrap;
      line-height: 1.2;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    body.nk-redesign .nk-hdr-mini {
      background: #f59e0b !important;
      color: #020617 !important;
      border-color: #fbbf24 !important;
      font-weight: 900 !important;
    }
    body.nk-redesign .nk-hdr-quick.is-on {
      background: #2563eb;
      border-color: #60a5fa;
      color: #fff;
    }

    /* ---- Top Clutter Diet (-78% scroll to first card, no :has() dependency for older WebView) ---- */
    body.nk-redesign #deliveryView > section.nk-legacy-navi { display: none; }
    body.nk-redesign.nk-show-legacy-navi #deliveryView > section.nk-legacy-navi { display: block; }
    body.nk-redesign #deliveryView > section.nk-legacy-area { display: none; }
    body.nk-redesign.nk-show-manual-area #deliveryView > section.nk-legacy-area { display: block; }
    body.nk-redesign #deliveryView > section.nk-legacy-stats > .nk-legacy-stats-grid { display: none; }
    body.nk-redesign.nk-show-step-totals #deliveryView > section.nk-legacy-stats > .nk-legacy-stats-grid { display: grid; }
    body.nk-redesign #deliveryView > section.nk-legacy-stats {
      padding: 10px 12px !important;
      border-radius: 16px !important;
    }
    body.nk-redesign #deliveryView > section.nk-legacy-stats > .nk-legacy-controls-row {
      padding-top: 0 !important;
      border-top: 0 !important;
      gap: 8px !important;
    }
    body.nk-redesign #deliveryView > section.nk-legacy-stats > .nk-legacy-controls-row > .nk-legacy-extra-controls {
      display: none;
    }
    body.nk-redesign.nk-show-extra-controls #deliveryView > section.nk-legacy-stats > .nk-legacy-controls-row > .nk-legacy-extra-controls {
      display: flex;
      padding-top: 6px;
      border-top: 1px solid rgba(51, 65, 85, 0.55);
    }
    body.nk-redesign #nearestBanner { display: none !important; }
    body.nk-redesign #deliveryActionToolbar { display: none !important; }
    body.nk-redesign #deliveryPersistenceStatus,
    body.nk-redesign #pkPersistenceStatus { display: none !important; }

    /* Hide redundant top tabs on mobile/tablet where bottom 4-tab bar handles navigation */
    @media (max-width: 1023px) {
      body.nk-redesign #viewTabs { display: none !important; }
    }

    /* ---- Focus Hero Card (Progress + Next Stop) ---- */
    #nkFocusHero {
      background: linear-gradient(135deg, rgba(6, 78, 59, 0.88) 0%, rgba(15, 23, 42, 0.96) 100%);
      border: 1.5px solid rgba(16, 185, 129, 0.6);
      border-radius: 18px;
      padding: 12px 14px;
      box-shadow: 0 10px 26px -10px rgba(2, 6, 23, 0.65);
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    #nkFocusHero .fh-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      font-weight: 800;
      color: #e2e8f0;
    }
    #nkFocusHero .fh-track {
      width: 100%;
      height: 7px;
      border-radius: 999px;
      background: rgba(2, 6, 23, 0.45);
      overflow: hidden;
    }
    #nkFocusHero .fh-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #34d399, #10b981);
      transition: width 0.25s ease;
    }
    #nkFocusHero .fh-main {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    #nkFocusHero .fh-info { min-width: 0; flex: 1; }
    #nkFocusHero .fh-kicker {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      font-size: 11px;
      font-weight: 800;
    }
    #nkFocusHero .fh-pill {
      padding: 2px 7px;
      border-radius: 6px;
      background: #f59e0b;
      color: #020617;
      font-weight: 900;
    }
    #nkFocusHero .fh-name {
      font-size: 17px;
      font-weight: 900;
      color: #fff;
      line-height: 1.25;
      margin-top: 3px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    #nkFocusHero .fh-sub {
      font-size: 12px;
      color: #cbd5e1;
      margin-top: 2px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    #nkFocusHero .fh-actions {
      display: flex;
      gap: 6px;
      shrink: 0;
    }
    #nkFocusHero .fh-btn-navi {
      min-height: 44px;
      padding: 0 13px;
      border-radius: 12px;
      background: #03C75A;
      color: #022c22;
      font-size: 13px;
      font-weight: 900;
      white-space: nowrap;
    }
    #nkFocusHero .fh-btn-done {
      min-height: 44px;
      padding: 0 12px;
      border-radius: 12px;
      background: rgba(16, 185, 129, 0.2);
      border: 1px solid rgba(52, 211, 153, 0.55);
      color: #a7f3d0;
      font-size: 12px;
      font-weight: 900;
      white-space: nowrap;
    }
    #nkFocusHero .fh-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 2px;
    }
    #nkFocusHero .fh-chip {
      padding: 4px 9px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 800;
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid rgba(148, 163, 184, 0.3);
      color: #cbd5e1;
    }
    #nkFocusHero .fh-chip.on {
      background: #2563eb;
      border-color: #60a5fa;
      color: #fff;
    }

    /* ---- Sleek Single-Row Search & Pro Strip ---- */
    body.nk-redesign #nkDeliverySearchWrap {
      margin-bottom: 6px !important;
      flex-wrap: nowrap !important;
    }
    body.nk-redesign #nkOpenReportQuickBtn { display: none !important; }
    body.nk-redesign #nkProToolbar {
      flex-wrap: nowrap !important;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      margin-bottom: 6px !important;
      padding-bottom: 2px;
    }
    body.nk-redesign #nkProToolbar::-webkit-scrollbar { display: none; }
    body.nk-redesign #nkProToolbar > * { flex-shrink: 0; }
    /* Hide duplicate skill buttons already shown in #nkFocusHero (keep DOM for JS/test compatibility) */
    body.nk-redesign #nkDepartureModeBtn,
    body.nk-redesign #nkLoadSummaryBtn,
    body.nk-redesign #nkVoiceCmdBtn,
    body.nk-redesign #nkRestoreHiddenChipBtn { display: none !important; }
    /* Calm semantic color hierarchy: keep primary neon emerald only for GPS / 출발 */
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-go {
      background: rgba(16, 185, 129, 0.16) !important;
      border-color: rgba(52, 211, 153, 0.45) !important;
      color: #a7f3d0 !important;
    }
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-voice:not(.on) {
      background: rgba(15, 23, 42, 0.65) !important;
      border-color: rgba(148, 163, 184, 0.35) !important;
      color: #e2e8f0 !important;
    }
    /* Prevent toast from blocking delivery cards OR header buttons */
    body.nk-redesign #toastBanner {
      top: auto !important;
      bottom: calc(82px + env(safe-area-inset-bottom)) !important;
      left: 50% !important;
      right: auto !important;
      transform: translateX(-50%);
      width: min(92vw, 420px);
      max-width: 420px !important;
      padding: 8px 13px !important;
      font-size: 12px !important;
      text-align: center;
      border-color: rgba(245, 158, 11, 0.55) !important;
      background: rgba(15, 23, 42, 0.96) !important;
      pointer-events: none;
    }
    @media (min-width: 640px) {
      body.nk-redesign #toastBanner {
        top: 10px !important;
        bottom: auto !important;
        left: auto !important;
        right: 14px !important;
        transform: none;
        width: auto;
        max-width: min(44vw, 460px) !important;
        text-align: left;
      }
    }
    body.nk-redesign.nk-theme-sunlight #toastBanner {
      background: rgba(255, 255, 255, 0.98) !important;
      color: #0f172a !important;
      border-color: #d97706 !important;
    }
    body.nk-redesign #nkOpenStatsQuickBtn,
    body.nk-redesign #nkOpenAssigneeMgrBtn,
    body.nk-redesign #nkOpenCoursePickerBtn { display: none; }

    /* ---- Pickup / Extra Sub-tab Switcher (Mobile/Tablet) ---- */
    #nkPickupModeSwitch {
      display: none;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 4px;
      border-radius: 14px;
      background: #0f172a;
      border: 1px solid #1e293b;
    }
    @media (max-width: 1023px) {
      body.nk-redesign #nkPickupModeSwitch { display: grid; }
    }
    #nkPickupModeSwitch button {
      min-height: 40px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 900;
      color: #94a3b8;
      background: transparent;
      transition: background 0.15s, color 0.15s;
    }
    #nkPickupModeSwitch button.is-active {
      background: #f59e0b;
      color: #020617;
    }

    /* ---- Card Cleanup: 2 Primary Buttons + ••• Sheet Trigger ---- */
    body.nk-redesign #schoolList .dc-card {
      padding: 14px 15px !important;
      border-radius: 18px !important;
    }
    body.nk-redesign #schoolList .dc-state-row {
      padding-bottom: 8px !important;
    }
    body.nk-redesign #schoolList .dc-identity {
      padding: 9px 0 8px !important;
    }
    body.nk-redesign #schoolList .dc-actions {
      padding-top: 10px !important;
    }
    body.nk-redesign #schoolList .dc-primary-actions {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.1fr) 46px !important;
      gap: 7px !important;
    }
    body.nk-redesign #schoolList .dc-navigate {
      background: #03C75A !important;
      color: #022c22 !important;
      font-weight: 900 !important;
    }
    body.nk-redesign #schoolList .dc-complete {
      background: #10b981 !important;
      border-color: #34d399 !important;
      color: #022c22 !important;
      font-weight: 900 !important;
    }
    body.nk-redesign #schoolList .dc-card[data-delivery-state=done] .dc-complete {
      background: #334155 !important;
      border-color: #475569 !important;
      color: #e2e8f0 !important;
    }
    .nk-card-more-btn {
      min-height: 46px;
      border-radius: 10px;
      background: #1e293b;
      border: 1px solid #3b4f6e;
      color: #e2e8f0;
      font-size: 16px;
      font-weight: 900;
      letter-spacing: 1px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    @media (max-width: 767px) {
      body.nk-redesign #schoolList .dc-secondary-actions { display: none !important; }
    }

    /* ---- C안 Compact Card Mode ---- */
    .nk-compact-steps {
      display: none;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 4px;
    }
    .nk-compact-steps span {
      padding: 3px 8px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 800;
      background: #1e2d45;
      color: #fcd34d;
      border: 1px solid #354b6d;
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-card {
      padding: 11px 13px !important;
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-state-row {
      padding-bottom: 6px !important;
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-identity {
      padding: 6px 0 !important;
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-step-grid,
    body.nk-redesign.nk-ui-compact #schoolList .dc-product-table,
    body.nk-redesign.nk-ui-compact #schoolList .dc-address,
    body.nk-redesign.nk-ui-compact #schoolList .dc-product {
      display: none !important;
    }
    body.nk-redesign.nk-ui-compact #schoolList .nk-compact-steps {
      display: flex !important;
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-name h3 {
      font-size: 17px !important;
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-button,
    body.nk-redesign.nk-ui-compact .nk-card-more-btn {
      min-height: 40px !important;
      padding: 7px 6px !important;
    }

    /* ---- Bottom Sheet Styling for #arrivalModal on Mobile ---- */
    @media (max-width: 639px) {
      body.nk-redesign #arrivalModal {
        align-items: flex-end !important;
        padding: 0 !important;
      }
      body.nk-redesign #arrivalModal > div {
        border-radius: 26px 26px 0 0 !important;
        max-height: 90dvh !important;
        margin-bottom: 0 !important;
      }
    }

    /* ---- Thumb-Zone 4-Tab Bottom Navigation ---- */
    body.nk-redesign #mobileBottomDelivery,
    body.nk-redesign #mobileBottomPickup { display: none !important; }
    @media (max-width: 1023px) {
      body.nk-redesign #mobileBottomBar {
        display: block !important;
        padding: 6px 8px max(8px, env(safe-area-inset-bottom)) !important;
        background: rgba(11, 19, 34, 0.97) !important;
        border-top: 1px solid #263650 !important;
        box-shadow: 0 -8px 24px rgba(2, 6, 23, 0.45);
      }
      body.nk-redesign { padding-bottom: 84px !important; }
    }
    #nkBottomNavGrid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px;
      max-width: 560px;
      margin: 0 auto;
    }
    #nkBottomNavGrid button {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-height: 50px;
      padding: 5px 4px;
      border-radius: 13px;
      font-size: 11px;
      font-weight: 800;
      color: #94a3b8;
      background: transparent;
      transition: background 0.15s, color 0.15s;
    }
    #nkBottomNavGrid button .bn-ico { font-size: 18px; line-height: 1.1; }
    #nkBottomNavGrid button.is-active {
      background: rgba(59, 130, 246, 0.22);
      color: #93c5fd;
    }
    #nkBottomNavGrid .bn-badge {
      position: absolute;
      top: 3px;
      right: calc(50% - 22px);
      min-width: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: #f43f5e;
      color: #fff;
      font-size: 10px;
      font-weight: 900;
      line-height: 17px;
      text-align: center;
    }

    /* ---- Unified Report & Tools Bottom Sheet (#nkToolsSheet) ---- */
    #nkToolsSheet {
      width: min(560px, 100%);
      max-height: 88dvh;
      margin: auto auto 0 auto;
      padding: 18px 16px max(18px, env(safe-area-inset-bottom));
      border-radius: 24px 24px 0 0;
      border: 1px solid #3b5070;
      border-bottom: 0;
      background: #0f1b2e;
      color: #f1f5f9;
      overflow: auto;
    }
    @media (min-width: 640px) {
      #nkToolsSheet {
        margin: auto;
        border-radius: 22px;
        border-bottom: 1px solid #3b5070;
      }
    }
    #nkToolsSheet::backdrop { background: rgba(2, 6, 23, 0.72); backdrop-filter: blur(3px); }
    #nkToolsSheet .ts-handle { width: 42px; height: 4px; border-radius: 99px; background: #475569; margin: 0 auto 12px; }
    #nkToolsSheet .ts-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
    #nkToolsSheet .ts-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 46px;
      padding: 10px 12px;
      border-radius: 13px;
      background: #17263d;
      border: 1px solid #2e4363;
      color: #e2e8f0;
      font-size: 12.5px;
      font-weight: 800;
      text-align: left;
    }
    #nkToolsSheet .ts-btn.primary { background: #03C75A; border-color: #03C75A; color: #022c22; font-weight: 900; justify-content: center; }
    #nkToolsSheet .ts-btn.accent { background: #2563eb; border-color: #60a5fa; color: #fff; justify-content: center; }
    #nkToolsSheet .ts-status {
      padding: 10px 12px;
      border-radius: 12px;
      background: #0b1424;
      border: 1px solid #263854;
      font-size: 11.5px;
      color: #94a3b8;
      line-height: 1.5;
      margin-top: 10px;
    }

    /* =====================================================================
       B안: 주간 햇빛 고대비(라이트) 모드 (body.nk-theme-sunlight)
       ===================================================================== */
    body.nk-redesign.nk-theme-sunlight {
      background: #eef2f7 !important;
      color: #0f172a !important;
    }
    body.nk-redesign.nk-theme-sunlight header {
      background: rgba(255, 255, 255, 0.96) !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    body.nk-redesign.nk-theme-sunlight header h1,
    body.nk-redesign.nk-theme-sunlight header h2 { color: #0f172a !important; }
    body.nk-redesign.nk-theme-sunlight #gpsStatusText { color: #475569 !important; }
    body.nk-redesign.nk-theme-sunlight .nk-hdr-quick,
    body.nk-redesign.nk-theme-sunlight #headerMenuBtn {
      background: #e2e8f0 !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-hdr-quick.is-on {
      background: #2563eb !important;
      color: #fff !important;
      border-color: #1d4ed8 !important;
    }
    body.nk-redesign.nk-theme-sunlight #headerTools {
      background: #ffffff !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    body.nk-redesign.nk-theme-sunlight #headerTools button {
      background: #f1f5f9 !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero {
      background: linear-gradient(135deg, #ecfdf5 0%, #dbeafe 100%) !important;
      border-color: #059669 !important;
      box-shadow: 0 8px 22px -10px rgba(15, 23, 42, 0.18) !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-top,
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-name { color: #0f172a !important; }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-sub { color: #334155 !important; }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-track { background: rgba(15, 23, 42, 0.14) !important; }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-btn-done {
      background: #059669 !important;
      border-color: #047857 !important;
      color: #ffffff !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-chip {
      background: #ffffff !important;
      border-color: #cbd5e1 !important;
      color: #1e293b !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-chip.on {
      background: #2563eb !important;
      color: #fff !important;
      border-color: #1d4ed8 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-chip-unlock {
      background: #fff1f2 !important;
      border-color: #fb7185 !important;
      color: #be123c !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-chip-restore {
      background: #fef3c7 !important;
      border-color: #f59e0b !important;
      color: #92400e !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkFocusHero .fh-chip-voice.on {
      background: #dc2626 !important;
      border-color: #b91c1c !important;
      color: #ffffff !important;
    }
    body.nk-redesign.nk-theme-sunlight #deliveryView > section.nk-legacy-stats,
    body.nk-redesign.nk-theme-sunlight #pkHeroSection,
    body.nk-redesign.nk-theme-sunlight #pkFilterPanel,
    body.nk-redesign.nk-theme-sunlight #pickupActionToolbar,
    body.nk-redesign.nk-theme-sunlight #viewTabs,
    body.nk-redesign.nk-theme-sunlight #nkPickupModeSwitch {
      background: #ffffff !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06) !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkCourseDialog,
    body.nk-redesign.nk-theme-sunlight #nkAssigneeDialog,
    body.nk-redesign.nk-theme-sunlight #nkDailyReportDialog {
      background: #ffffff !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-photo-card,
    body.nk-redesign.nk-theme-sunlight #nkRouteBanner,
    body.nk-redesign.nk-theme-sunlight #nkDetourBanner {
      background: #f8fafc !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkUndoToast {
      background: #0f172a !important;
      color: #f8fafc !important;
      border-color: #334155 !important;
    }
    body.nk-redesign.nk-theme-sunlight #pkHeading,
    body.nk-redesign.nk-theme-sunlight #pkToolbarHeading { color: #0f172a !important; }
    body.nk-redesign.nk-theme-sunlight #pkSubText,
    body.nk-redesign.nk-theme-sunlight #pkWorksInfo { color: #475569 !important; }
    body.nk-redesign.nk-theme-sunlight #nkDeliverySearchInput,
    body.nk-redesign.nk-theme-sunlight #nkPickupSearchInput,
    body.nk-redesign.nk-theme-sunlight #nkProToolbar select,
    body.nk-redesign.nk-theme-sunlight #pkFilterPanel select {
      background: #ffffff !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkProToolbar button,
    body.nk-redesign.nk-theme-sunlight #regionTabs button {
      background: #ffffff !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkProToolbar button.active,
    body.nk-redesign.nk-theme-sunlight #regionTabs button.bg-amber-500 {
      background: #2563eb !important;
      color: #ffffff !important;
      border-color: #1d4ed8 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkProToolbar button.star-on {
      background: #fef08a !important;
      color: #713f12 !important;
      border-color: #eab308 !important;
    }
    body.nk-redesign.nk-theme-sunlight #schoolList .dc-card,
    body.nk-redesign.nk-theme-sunlight #pkList .dc-card {
      background: #ffffff !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
      box-shadow: 0 3px 12px rgba(15, 23, 42, 0.08) !important;
    }
    body.nk-redesign.nk-theme-sunlight #schoolList .dc-card[data-delivery-state=done],
    body.nk-redesign.nk-theme-sunlight #pkList .dc-card[data-delivery-state=done] {
      background: #f0fdf4 !important;
      border-color: #86efac !important;
    }
    body.nk-redesign.nk-theme-sunlight #schoolList .dc-name h3,
    body.nk-redesign.nk-theme-sunlight #pkList .dc-name h3,
    body.nk-redesign.nk-theme-sunlight .dc-quantity-heading strong { color: #0f172a !important; }
    body.nk-redesign.nk-theme-sunlight .dc-meta,
    body.nk-redesign.nk-theme-sunlight .dc-address,
    body.nk-redesign.nk-theme-sunlight .dc-product,
    body.nk-redesign.nk-theme-sunlight .dc-progress { color: #475569 !important; }
    body.nk-redesign.nk-theme-sunlight .dc-state-row,
    body.nk-redesign.nk-theme-sunlight #pkList .dc-actions { border-color: #e2e8f0 !important; }
    body.nk-redesign.nk-theme-sunlight .dc-state {
      background: #e2e8f0 !important;
      color: #1e293b !important;
    }
    body.nk-redesign.nk-theme-sunlight .dc-state-done {
      background: #dcfce7 !important;
      color: #166534 !important;
    }
    body.nk-redesign.nk-theme-sunlight .dc-step {
      background: #fef3c7 !important;
      border-color: #f59e0b !important;
    }
    body.nk-redesign.nk-theme-sunlight .dc-step strong { color: #92400e !important; }
    body.nk-redesign.nk-theme-sunlight .dc-step span,
    body.nk-redesign.nk-theme-sunlight .dc-step small { color: #78350f !important; }
    body.nk-redesign.nk-theme-sunlight .dc-step-empty {
      background: #f8fafc !important;
      border-color: #e2e8f0 !important;
    }
    body.nk-redesign.nk-theme-sunlight .dc-step-empty strong,
    body.nk-redesign.nk-theme-sunlight .dc-step-empty span,
    body.nk-redesign.nk-theme-sunlight .dc-step-empty small { color: #94a3b8 !important; }
    body.nk-redesign.nk-theme-sunlight .nk-compact-steps span {
      background: #fef3c7 !important;
      color: #92400e !important;
      border-color: #f59e0b !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-card-more-btn,
    body.nk-redesign.nk-theme-sunlight #schoolList .dc-secondary,
    body.nk-redesign.nk-theme-sunlight #pkList .dc-secondary,
    body.nk-redesign.nk-theme-sunlight #schoolList .dc-edit {
      background: #f1f5f9 !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight .dc-memo-line {
      background: #eff6ff !important;
      color: #1e40af !important;
      border-color: #93c5fd !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-badge-driver {
      background: #e2e8f0 !important;
      color: #1e293b !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-badge-course {
      background: #eff6ff !important;
      color: #1d4ed8 !important;
      border-color: #93c5fd !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-badge-course.on {
      background: #fef08a !important;
      color: #713f12 !important;
      border-color: #eab308 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-badge-sms {
      background: #dcfce7 !important;
      color: #166534 !important;
      border-color: #86efac !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-badge-photo {
      background: #e0e7ff !important;
      color: #3730a3 !important;
      border-color: #818cf8 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-badge-am {
      background: #fef3c7 !important;
      color: #92400e !important;
      border-color: #f59e0b !important;
    }
    body.nk-redesign.nk-theme-sunlight #mobileBottomBar {
      background: rgba(255, 255, 255, 0.98) !important;
      border-top-color: #cbd5e1 !important;
      box-shadow: 0 -6px 20px rgba(15, 23, 42, 0.1) !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkBottomNavGrid button { color: #475569 !important; }
    body.nk-redesign.nk-theme-sunlight #nkBottomNavGrid button.is-active {
      background: #dbeafe !important;
      color: #1d4ed8 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkToolsSheet {
      background: #ffffff !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkToolsSheet .ts-btn {
      background: #f8fafc !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkToolsSheet .ts-btn.primary {
      background: #03C75A !important;
      color: #022c22 !important;
      border-color: #03C75A !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkToolsSheet .ts-btn.accent {
      background: #2563eb !important;
      color: #fff !important;
      border-color: #1d4ed8 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkToolsSheet .ts-status {
      background: #f1f5f9 !important;
      border-color: #cbd5e1 !important;
      color: #334155 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkRevisitBanner {
      background: #fff1f2 !important;
      color: #881337 !important;
      border-color: #fb7185 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkRevisitBanner .rv-chip {
      background: #ffe4e6 !important;
      color: #9f1239 !important;
      border-color: #fda4af !important;
    }

    /* =====================================================================
       UI/UX POLISH & UNIFIED TEXTBOX SYSTEM (v2026-12-03.3)
       - 16px mobile font-size (prevents iOS/WebView focus zoom)
       - Consistent 44px touch targets, clear focus ring, auto-grow textareas
       - Native date icon visibility via color-scheme + custom select chevron
       - Complete Dark & Sunlight High-Contrast parity for all modals/inputs
       ===================================================================== */
    body.nk-redesign {
      --nk-input-bg: #0b1526;
      --nk-input-bg-hover: #0f1d34;
      --nk-input-bg-focus: #091324;
      --nk-input-border: #334a6b;
      --nk-input-border-hover: #4e6d99;
      --nk-input-focus: #f59e0b;
      --nk-input-ring: rgba(245, 158, 11, 0.26);
      --nk-input-text: #f8fafc;
      --nk-input-placeholder: #7f97b8;
      --nk-modal-bg: #101c30;
      --nk-modal-card: #16253d;
      --nk-modal-border: #314766;
      --nk-modal-text: #f1f5f9;
      --nk-modal-muted: #94a3b8;
      --nk-select-arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
      color-scheme: dark;
      -webkit-tap-highlight-color: transparent;
    }
    body.nk-redesign.nk-theme-sunlight {
      --nk-input-bg: #ffffff;
      --nk-input-bg-hover: #f8fafc;
      --nk-input-bg-focus: #ffffff;
      --nk-input-border: #94a3b8;
      --nk-input-border-hover: #64748b;
      --nk-input-focus: #2563eb;
      --nk-input-ring: rgba(37, 99, 235, 0.2);
      --nk-input-text: #0f172a;
      --nk-input-placeholder: #64748b;
      --nk-modal-bg: #ffffff;
      --nk-modal-card: #f8fafc;
      --nk-modal-border: #cbd5e1;
      --nk-modal-text: #0f172a;
      --nk-modal-muted: #475569;
      --nk-select-arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
      color-scheme: light;
    }

    /* Global Unified Textboxes, Textareas, Selects (Zero-Step Height & Baseline Alignment) */
    body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="hidden"]):not([type="color"]):not(.sr-only),
    body.nk-redesign textarea,
    body.nk-redesign select {
      box-sizing: border-box !important;
      background-color: var(--nk-input-bg) !important;
      color: var(--nk-input-text) !important;
      border: 1.5px solid var(--nk-input-border) !important;
      border-radius: 12px !important;
      font-size: 15px;
      line-height: 1.45;
      caret-color: var(--nk-input-focus);
      min-width: 0;
      max-width: 100%;
      transition: border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
    }
    @media (pointer: coarse), (max-width: 639px) {
      body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="hidden"]):not([type="color"]):not([data-imp]):not(.sr-only),
      body.nk-redesign textarea,
      body.nk-redesign select {
        font-size: 16px !important;
      }
      body.nk-redesign #clearNaviLockBtn,
      body.nk-redesign #prevStopBtn,
      body.nk-redesign #nextStopBtn,
      body.nk-redesign #sortByDistanceBtn,
      body.nk-redesign #sortByRouteBtn,
      body.nk-redesign #resetOrderBtn,
      body.nk-redesign #resetAllCompletedBtn,
      body.nk-redesign #pkReviewAllBtn {
        min-height: 44px !important;
      }
    }
    /* Tier A: Standard single-line inputs, dates & selects — pixel-identical 46px height */
    body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="hidden"]):not([type="color"]):not([type="number"]):not([data-imp]):not(.sr-only),
    body.nk-redesign select {
      height: 46px !important;
      min-height: 46px !important;
      padding: 0 13px !important;
      line-height: normal !important;
      vertical-align: middle;
    }
    body.nk-redesign select {
      appearance: none;
      -webkit-appearance: none;
      background-image: var(--nk-select-arrow) !important;
      background-repeat: no-repeat !important;
      background-position: right 10px center !important;
      background-size: 16px 16px !important;
      padding: 0 34px 0 13px !important;
    }
    body.nk-redesign input[type="date"] {
      color-scheme: inherit;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      padding: 0 11px !important;
    }
    body.nk-redesign input[type="date"]::-webkit-date-and-time-value {
      text-align: left;
    }

    /* Multi-column grid form rows: keep adjacent inputs flush even if a label wraps */
    body.nk-redesign .grid > * {
      min-width: 0;
    }
    body.nk-redesign .grid > label.nk-grid-field {
      display: flex !important;
      flex-direction: column;
      justify-content: flex-end;
      gap: 5px;
      min-width: 0;
    }
    body.nk-redesign .grid > label.nk-grid-field > span:first-child {
      line-height: 1.3;
      margin: 0 !important;
    }
    body.nk-redesign .grid > label.nk-grid-field > input,
    body.nk-redesign .grid > label.nk-grid-field > select,
    body.nk-redesign .grid > label.nk-grid-field > textarea {
      margin-top: 0 !important;
      width: 100% !important;
      min-width: 0 !important;
      max-width: 100% !important;
    }

    /* Tier B: Compact toolbar controls (zero step between selects & adjacent buttons) */
    body.nk-redesign #nkProToolbar select,
    body.nk-redesign #nkProToolbar button,
    body.nk-redesign #pkFilterPanel select,
    body.nk-redesign #pkFilterPanel #pkClearDoneBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenRouteBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenCourseBtn {
      box-sizing: border-box !important;
      height: 38px !important;
      min-height: 38px !important;
      font-size: 13px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.nk-redesign #nkProToolbar select,
    body.nk-redesign #pkFilterPanel select {
      display: block;
      padding: 0 30px 0 11px !important;
    }
    body.nk-redesign #pkFilterPanel select {
      min-width: 124px !important;
      flex: 1 1 132px !important;
    }
    body.nk-redesign #pkFilterPanel #pkClearDoneBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenRouteBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenCourseBtn {
      padding: 0 11px !important;
    }
    body.nk-redesign #radiusSelect {
      height: 36px !important;
      min-height: 36px !important;
      padding: 0 28px 0 10px !important;
      font-size: 12.5px !important;
    }
    /* Pickup scan review inline row: input + select + delete button aligned */
    body.nk-redesign #pkReviewList input[data-pkr],
    body.nk-redesign #pkReviewList select[data-pkr],
    body.nk-redesign #pkReviewList button[data-pkr-del] {
      box-sizing: border-box !important;
      height: 38px !important;
      min-height: 38px !important;
      font-size: 13px !important;
    }
    body.nk-redesign #pkReviewList input[data-pkr] {
      padding: 0 10px !important;
    }
    body.nk-redesign #pkReviewList select[data-pkr] {
      padding: 0 28px 0 10px !important;
    }
    body.nk-redesign #pkReviewList button[data-pkr-del] {
      width: 38px !important;
      padding: 0 !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    /* Tier C: Paired input/select + button rows across all modals & dialogs */
    body.nk-redesign #importDriveGoBtn,
    body.nk-redesign #geoSearchBtn {
      box-sizing: border-box !important;
      height: 46px !important;
      min-height: 46px !important;
      padding: 0 16px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      white-space: nowrap;
    }
    body.nk-redesign #itemsModal .items-search input,
    body.nk-redesign #itemsModal .items-search select,
    body.nk-redesign #itemsModal .items-search button {
      box-sizing: border-box !important;
      height: 44px !important;
      min-height: 44px !important;
    }
    body.nk-redesign #itemsModal .items-search button {
      padding: 0 14px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px !important;
    }
    body.nk-redesign #nkReportPrevDay,
    body.nk-redesign #nkReportDate,
    body.nk-redesign #nkReportNextDay,
    body.nk-redesign #nkReportToday {
      box-sizing: border-box !important;
      height: 44px !important;
      min-height: 44px !important;
      margin-top: 0 !important;
    }
    body.nk-redesign #nkReportAssigneeFilter {
      height: 36px !important;
      min-height: 36px !important;
      padding: 0 28px 0 10px !important;
      font-size: 12.5px !important;
    }
    body.nk-redesign #nkReportChannelSelect,
    body.nk-redesign #nkReportSendWorksBtn {
      box-sizing: border-box !important;
      height: 42px !important;
      min-height: 42px !important;
      margin: 0 !important;
    }
    body.nk-redesign #nkReportChannelSelect {
      padding: 0 30px 0 10px !important;
      font-size: 13px !important;
    }
    body.nk-redesign #nkPhotoCaptionInput,
    body.nk-redesign label.nk-photo-upload-label {
      box-sizing: border-box !important;
      height: 44px !important;
      min-height: 44px !important;
    }
    body.nk-redesign label.nk-photo-upload-label {
      padding: 0 14px !important;
      border-radius: 12px !important;
      white-space: nowrap;
    }
    body.nk-redesign #nkMyDriverInput,
    body.nk-redesign #nkSaveMyDriverBtn,
    body.nk-redesign #nkBulkRegionSel,
    body.nk-redesign #nkBulkDriverInp,
    body.nk-redesign #nkBulkAssignBtn,
    body.nk-redesign #nkMasterSearchInp,
    body.nk-redesign #nkMasterSyncCurrentBtn,
    body.nk-redesign #nkMasterApplyCurrentBtn {
      box-sizing: border-box !important;
      height: 42px !important;
      min-height: 42px !important;
    }
    body.nk-redesign #nkSaveMyDriverBtn,
    body.nk-redesign #nkBulkAssignBtn,
    body.nk-redesign #nkMasterSyncCurrentBtn,
    body.nk-redesign #nkMasterApplyCurrentBtn {
      padding: 0 14px !important;
      border-radius: 12px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      white-space: nowrap;
    }
    body.nk-redesign #nkAssigneeDialog input[data-as-sid] {
      height: 36px !important;
      min-height: 36px !important;
      padding: 0 10px !important;
      font-size: 13px !important;
    }

    /* School edit modal: align inline label left edges + uniform compact row height */
    body.nk-redesign #editSchoolListContainer label.flex > span:first-child {
      min-width: 74px;
      display: inline-block;
    }
    body.nk-redesign #editSchoolListContainer label.flex input[data-edit-id],
    body.nk-redesign #editSchoolListContainer input[type="number"][data-edit-id],
    body.nk-redesign #editSchoolListContainer button[data-delprod-id] {
      box-sizing: border-box !important;
      height: 38px !important;
      min-height: 38px !important;
    }
    body.nk-redesign #editSchoolListContainer label.flex input[data-edit-id] {
      padding: 0 10px !important;
      font-size: 13.5px !important;
    }
    body.nk-redesign #editSchoolListContainer button[data-delprod-id] {
      padding: 0 10px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    body.nk-redesign textarea {
      min-height: 84px;
      padding: 11px 13px !important;
      line-height: 1.55 !important;
      resize: vertical;
    }
    body.nk-redesign input[type="number"] {
      font-variant-numeric: tabular-nums;
      font-weight: 800;
      text-align: center;
      height: 40px !important;
      min-height: 40px !important;
      padding: 0 6px !important;
    }
    body.nk-redesign input[data-imp] {
      height: 34px !important;
      min-height: 34px !important;
      padding: 0 7px !important;
      font-size: 13px !important;
      border-radius: 9px !important;
    }
    body.nk-redesign input::placeholder,
    body.nk-redesign textarea::placeholder {
      color: var(--nk-input-placeholder) !important;
      opacity: 1 !important;
    }
    @media (hover: hover) and (pointer: fine) {
      body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not(.sr-only):hover,
      body.nk-redesign textarea:hover,
      body.nk-redesign select:hover {
        border-color: var(--nk-input-border-hover) !important;
        background-color: var(--nk-input-bg-hover) !important;
      }
    }
    body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not(.sr-only):focus,
    body.nk-redesign textarea:focus,
    body.nk-redesign select:focus {
      outline: 2px solid transparent !important;
      outline-offset: 2px;
      border-color: var(--nk-input-focus) !important;
      background-color: var(--nk-input-bg-focus) !important;
      box-shadow: 0 0 0 3.5px var(--nk-input-ring) !important;
    }
    @media (prefers-reduced-motion: reduce) {
      body.nk-redesign *, body.nk-redesign *::before, body.nk-redesign *::after {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
      }
    }
    body.nk-redesign input[type="checkbox"],
    body.nk-redesign input[type="radio"] {
      accent-color: var(--nk-input-focus);
      cursor: pointer;
    }

    /* Search Inputs + Paired Report Button Polish (zero vertical step) */
    body.nk-redesign #nkDeliverySearchInput,
    body.nk-redesign #nkPickupSearchInput {
      height: 44px !important;
      min-height: 44px !important;
      padding: 0 42px 0 14px !important;
      border-radius: 14px !important;
      box-shadow: 0 2px 10px rgba(2, 6, 23, 0.14);
    }
    body.nk-redesign #nkDeliverySearchWrap .nk-report-btn:not(#nkOpenReportQuickBtn),
    body.nk-redesign #nkPickupSearchWrap .nk-report-btn,
    body.nk-redesign #nkDeliverySearchWrap #nkQuickSortCycleBtn,
    body.nk-redesign #nkDeliverySearchWrap #nkToggleExtraControlsBtn {
      box-sizing: border-box !important;
      height: 44px !important;
      min-height: 44px !important;
      padding: 0 13px !important;
      border-radius: 14px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.nk-redesign .nk-clear-btn {
      right: 7px !important;
      top: 50%;
      transform: translateY(-50%);
      min-width: 30px !important;
      height: 30px !important;
      min-height: 30px !important;
      border-radius: 9px !important;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    /* Tactile Micro-Interactions & Card Typography Polish */
    body.nk-redesign button,
    body.nk-redesign a.dc-button {
      transition: transform 0.1s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
    }
    body.nk-redesign button:active:not(:disabled),
    body.nk-redesign a.dc-button:active {
      transform: scale(0.98);
    }
    body.nk-redesign #schoolList .dc-card,
    body.nk-redesign #pkList .dc-card {
      border-width: 1.5px !important;
      box-shadow: 0 6px 20px -10px rgba(2, 6, 23, 0.65);
    }
    body.nk-redesign #schoolList .dc-card.dc-near,
    body.nk-redesign #pkList .dc-card.dc-near {
      border-color: #f59e0b !important;
      box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.24), 0 10px 24px -10px rgba(245, 158, 11, 0.35) !important;
    }
    body.nk-redesign .dc-step strong,
    body.nk-redesign .dc-distance,
    body.nk-redesign .dc-quantity-heading strong,
    body.nk-redesign .nk-kpi b {
      font-variant-numeric: tabular-nums;
    }
    body.nk-redesign .nk-dialog label,
    body.nk-redesign .nk-pro-dialog label,
    body.nk-redesign #pkEditModal label,
    body.nk-redesign #editModal label,
    body.nk-redesign #settingsModal label,
    body.nk-redesign #syncModal label {
      letter-spacing: -0.01em;
    }

    /* Mobile Bottom-Sheet Ergonomics for Main Modals */
    @media (max-width: 639px) {
      body.nk-redesign #pkEditModal,
      body.nk-redesign #pkDetailModal,
      body.nk-redesign #settingsModal,
      body.nk-redesign #syncModal {
        align-items: flex-end !important;
        padding: 0 !important;
      }
      body.nk-redesign #pkEditModal > form,
      body.nk-redesign #pkEditModal > div,
      body.nk-redesign #pkDetailModal > div,
      body.nk-redesign #settingsModal > div,
      body.nk-redesign #syncModal > div {
        border-radius: 24px 24px 0 0 !important;
        max-height: 92dvh !important;
        width: 100% !important;
      }
      body.nk-redesign .nk-dialog,
      body.nk-redesign .nk-pro-dialog,
      body.nk-redesign .nk-skill-dlg,
      body.nk-redesign #nkDoneCleanupDialog {
        width: 100% !important;
        max-width: 100% !important;
        margin: auto auto 0 auto !important;
        border-radius: 24px 24px 0 0 !important;
        max-height: 92dvh !important;
        padding-bottom: max(18px, env(safe-area-inset-bottom)) !important;
      }
    }

    /* Complete Sunlight High-Contrast Parity for ALL Modals, Dialogs & Controls */
    body.nk-redesign.nk-theme-sunlight .nk-dialog,
    body.nk-redesign.nk-theme-sunlight .nk-pro-dialog,
    body.nk-redesign.nk-theme-sunlight .nk-skill-dlg,
    body.nk-redesign.nk-theme-sunlight #nkDoneCleanupDialog,
    body.nk-redesign.nk-theme-sunlight #opsPanel,
    body.nk-redesign.nk-theme-sunlight #arrivalModal > div,
    body.nk-redesign.nk-theme-sunlight #editModal > div,
    body.nk-redesign.nk-theme-sunlight #pkEditModal > form,
    body.nk-redesign.nk-theme-sunlight #pkEditModal > div,
    body.nk-redesign.nk-theme-sunlight #pkDetailModal > div,
    body.nk-redesign.nk-theme-sunlight #pkAlertModal > div,
    body.nk-redesign.nk-theme-sunlight #importModal > div,
    body.nk-redesign.nk-theme-sunlight #itemsModal > div,
    body.nk-redesign.nk-theme-sunlight #geoModal > div,
    body.nk-redesign.nk-theme-sunlight #settingsModal > div,
    body.nk-redesign.nk-theme-sunlight #syncModal > div,
    body.nk-redesign.nk-theme-sunlight #installModal > div {
      background: var(--nk-modal-bg) !important;
      color: var(--nk-modal-text) !important;
      border-color: var(--nk-modal-border) !important;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.22) !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-dialog h2,
    body.nk-redesign.nk-theme-sunlight .nk-pro-dialog h2,
    body.nk-redesign.nk-theme-sunlight .nk-skill-dlg h3,
    body.nk-redesign.nk-theme-sunlight #nkDoneCleanupDialog h2,
    body.nk-redesign.nk-theme-sunlight #opsPanel h2,
    body.nk-redesign.nk-theme-sunlight #opsPanel h3,
    body.nk-redesign.nk-theme-sunlight #editModal h3,
    body.nk-redesign.nk-theme-sunlight #pkEditModal h3,
    body.nk-redesign.nk-theme-sunlight #pkDetailModal h3,
    body.nk-redesign.nk-theme-sunlight #settingsModal h3,
    body.nk-redesign.nk-theme-sunlight #syncModal h3,
    body.nk-redesign.nk-theme-sunlight #geoModal h3 {
      color: #0f172a !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-dialog label,
    body.nk-redesign.nk-theme-sunlight .nk-pro-dialog label,
    body.nk-redesign.nk-theme-sunlight #pkEditModal label span,
    body.nk-redesign.nk-theme-sunlight #editModal label span,
    body.nk-redesign.nk-theme-sunlight #settingsModal label,
    body.nk-redesign.nk-theme-sunlight #syncModal label,
    body.nk-redesign.nk-theme-sunlight #opsPanel label {
      color: #1e293b !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-dialog .nk-sub,
    body.nk-redesign.nk-theme-sunlight .nk-pro-dialog .sub,
    body.nk-redesign.nk-theme-sunlight #nkDoneCleanupDialog .nk-dc-sub,
    body.nk-redesign.nk-theme-sunlight #opsPanel small {
      color: #475569 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-route-item,
    body.nk-redesign.nk-theme-sunlight .nk-kpi,
    body.nk-redesign.nk-theme-sunlight .nk-master-row,
    body.nk-redesign.nk-theme-sunlight .nk-restore-card,
    body.nk-redesign.nk-theme-sunlight .nk-load-card,
    body.nk-redesign.nk-theme-sunlight .nk-sms-tpl,
    body.nk-redesign.nk-theme-sunlight #opsPanel article,
    body.nk-redesign.nk-theme-sunlight #editSchoolListContainer > div {
      background: #f8fafc !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-kpi b { color: #0f172a !important; }
    body.nk-redesign.nk-theme-sunlight .nk-kpi small { color: #475569 !important; }
    body.nk-redesign.nk-theme-sunlight .nk-pill-bar button,
    body.nk-redesign.nk-theme-sunlight .nk-status-pills button,
    body.nk-redesign.nk-theme-sunlight .nk-chips button,
    body.nk-redesign.nk-theme-sunlight .nk-pro-close,
    body.nk-redesign.nk-theme-sunlight .nk-btn-cancel,
    body.nk-redesign.nk-theme-sunlight .nk-clear-btn {
      background: #f1f5f9 !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body.nk-redesign.nk-theme-sunlight .nk-pill-bar button[aria-pressed=true],
    body.nk-redesign.nk-theme-sunlight .nk-pill-bar button.on,
    body.nk-redesign.nk-theme-sunlight .nk-status-pills button[aria-pressed=true] {
      background: #2563eb !important;
      color: #ffffff !important;
      border-color: #1d4ed8 !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkDoneCleanupBar {
      background: #ecfdf5 !important;
      border-color: #10b981 !important;
      color: #064e3b !important;
    }
    body.nk-redesign.nk-theme-sunlight #nkDoneCleanupBar .nk-dc-info small {
      color: #047857 !important;
    }
  `;
  document.head.appendChild(style);
  document.body.classList.add('nk-redesign');

  // =========================================================================
  // 2. THEME & COMPACT MODE ENGINE (Sunlight High-Contrast + Compact Cards)
  // =========================================================================
  function applyUiModes() {
    const isSun = uiTheme === 'sunlight';
    document.body.classList.toggle('nk-theme-sunlight', isSun);
    document.body.classList.toggle('nk-ui-compact', uiCompact);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isSun ? '#ffffff' : '#0f172a');
    document.documentElement.style.colorScheme = isSun ? 'light' : 'dark';

    // Sync floating overlays with main app theme when auto-sync is enabled
    let ovThemeSync = true;
    try { ovThemeSync = localStorage.getItem('nk_overlay_theme_sync') !== '0'; } catch (e) {}
    if (ovThemeSync) {
      const domOv = document.getElementById('domFloatingOverlay');
      if (domOv) domOv.classList.toggle('nk-dom-light', isSun);
    }

    const tBtn = document.getElementById('nkHdrThemeBtn');
    if (tBtn) {
      tBtn.textContent = isSun ? '🌙' : '☀️';
      tBtn.title = isSun ? '야간 다크 모드로 전환' : '주간 햇빛 고대비 모드로 전환';
    }
    const cBtn = document.getElementById('nkHdrCompactBtn');
    if (cBtn) {
      cBtn.classList.toggle('is-on', uiCompact);
      cBtn.title = uiCompact ? '표준 카드로 보기' : '컴팩트 1줄 카드로 보기';
    }
    const tsTheme = document.getElementById('nkTsThemeBtn');
    if (tsTheme) tsTheme.textContent = isSun ? '🌙 야간 다크로 전환' : '☀️ 주간 햇빛 고대비';
    const tsCompact = document.getElementById('nkTsCompactBtn');
    if (tsCompact) tsCompact.textContent = uiCompact ? '📋 표준 카드로 보기' : '▦ 컴팩트 카드로 보기';
    if (typeof syncNativeAndDomOverlays === 'function') syncNativeAndDomOverlays();
  }
  function toggleTheme() {
    uiTheme = uiTheme === 'sunlight' ? 'dark' : 'sunlight';
    try { localStorage.setItem(THEME_KEY, uiTheme); } catch (e) {}
    applyUiModes();
    if (typeof showToast === 'function') {
      showToast(uiTheme === 'sunlight' ? '☀️ 주간 햇빛 고대비 모드를 켰습니다.' : '🌙 야간 운전 다크 모드로 전환했습니다.');
    }
  }
  function toggleCompact() {
    uiCompact = !uiCompact;
    try { localStorage.setItem(COMPACT_KEY, uiCompact ? '1' : '0'); } catch (e) {}
    applyUiModes();
    if (typeof showToast === 'function') {
      showToast(uiCompact ? '▦ 컴팩트 카드 모드로 전환했습니다.' : '📋 표준 카드 모드로 전환했습니다.');
    }
  }
  window.nkToggleUiTheme = toggleTheme;
  window.nkToggleUiCompact = toggleCompact;

  // =========================================================================
  // 3. HEADER QUICK CONTROLS (☀️ 주간모드 · ▦ 컴팩트 · 🪟 미니창 · 📊 도구)
  // =========================================================================
  const menuBtn = document.getElementById('headerMenuBtn');
  if (menuBtn && menuBtn.parentElement && !document.getElementById('nkHdrThemeBtn')) {
    const mkHdrBtn = (id, text, cls, onClick) => {
      const b = document.createElement('button');
      b.id = id;
      b.type = 'button';
      b.className = 'nk-hdr-quick ' + (cls || '');
      b.textContent = text;
      b.addEventListener('click', onClick);
      return b;
    };
    const themeBtn = mkHdrBtn('nkHdrThemeBtn', '☀️', '', toggleTheme);
    const compactBtn = mkHdrBtn('nkHdrCompactBtn', '▦', '', toggleCompact);
    const miniBtn = mkHdrBtn('nkHdrMiniBtn', '🪟 미니창', 'nk-hdr-mini', () => {
      const pip = document.getElementById('togglePipHudBtn') || document.getElementById('bannerPipHudBtn');
      if (pip) pip.click();
    });
    const toolsBtn = mkHdrBtn('nkHdrToolsSheetBtn', '📊 보고', 'hidden lg:inline-flex', () => openToolsSheet());
    menuBtn.before(themeBtn, compactBtn, miniBtn, toolsBtn);
  }

  // =========================================================================
  // 4. FOCUS HERO CARD (#nkFocusHero) + PICKUP SUB-TAB SWITCHER
  // =========================================================================
  const deliveryView = document.getElementById('deliveryView');
  const focusHero = document.createElement('section');
  focusHero.id = 'nkFocusHero';
  focusHero.setAttribute('aria-label', '오늘 납품 진행률 및 다음 목적지');
  if (deliveryView) deliveryView.prepend(focusHero);

  const pickupView = document.getElementById('pickupView');
  const pkModeSwitch = document.createElement('div');
  pkModeSwitch.id = 'nkPickupModeSwitch';
  pkModeSwitch.innerHTML = `
    <button type="button" data-pksw="pickup">↩️ 회수·반품 <span id="nkSwPkCnt">0</span></button>
    <button type="button" data-pksw="extra">➕ 추가 납품 <span id="nkSwExCnt">0</span></button>
  `;
  if (pickupView) pickupView.prepend(pkModeSwitch);
  pkModeSwitch.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pksw]');
    if (!b) return;
    bridge().setView?.(b.getAttribute('data-pksw'));
  });

  // Search bar compact quick sort + options button
  const searchWrap = document.getElementById('nkDeliverySearchWrap');
  if (searchWrap && !document.getElementById('nkQuickSortCycleBtn')) {
    const sortBtn = document.createElement('button');
    sortBtn.id = 'nkQuickSortCycleBtn';
    sortBtn.type = 'button';
    sortBtn.className = 'nk-hdr-quick';
    sortBtn.textContent = '↕ 가까운 순';
    sortBtn.addEventListener('click', () => {
      const cur = bridge().getSortMode ? bridge().getSortMode() : 'distance';
      if (cur === 'route') document.getElementById('sortByDistanceBtn')?.click();
      else if (cur === 'distance') document.getElementById('resetOrderBtn')?.click();
      else document.getElementById('sortByRouteBtn')?.click();
      syncQuickSortLabel();
    });
    const optBtn = document.createElement('button');
    optBtn.id = 'nkToggleExtraControlsBtn';
    optBtn.type = 'button';
    optBtn.className = 'nk-hdr-quick';
    optBtn.textContent = '⚙️';
    optBtn.title = '반경·정렬·초기화 옵션 펼치기';
    optBtn.addEventListener('click', () => {
      showExtraControls = !showExtraControls;
      document.body.classList.toggle('nk-show-extra-controls', showExtraControls);
      optBtn.classList.toggle('is-on', showExtraControls);
    });
    searchWrap.append(sortBtn, optBtn);
  }
  function syncQuickSortLabel() {
    const b = document.getElementById('nkQuickSortCycleBtn');
    if (!b) return;
    const mode = bridge().getSortMode ? bridge().getSortMode() : 'distance';
    b.textContent = mode === 'route' ? '🧭 동선순' : mode === 'distance' ? '↕ 가까운 순' : '📋 기본순';
    b.classList.toggle('is-on', mode === 'route' || mode === 'distance');
  }

  function renderFocusHero(filtered) {
    if (!focusHero) return;
    const schools = getSchools();
    const comp = getCompleted();
    const totalCount = schools.length;
    const doneCount = schools.filter(s => !!comp[s.id]).length;
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
    const remainQty = schools.filter(s => !comp[s.id]).reduce((acc, s) => acc + (bridge().grandTotal ? bridge().grandTotal(s) : 0), 0);

    const lock = bridge().getNaviLock ? bridge().getNaviLock() : {};
    const isHid = (s) => typeof window.isSchoolHiddenInPopupToday === 'function' && window.isSchoolHiddenInPopupToday(s);
    const lockedSchool = lock.schoolId != null ? schools.find(s => s.id === Number(lock.schoolId) && !comp[s.id] && !isHid(s)) : null;
    const pool = (Array.isArray(filtered) && filtered.length ? filtered : schools).filter(s => !comp[s.id]);
    const activePool = pool.filter(s => !isHid(s));
    const next = lockedSchool || activePool[0] || schools.find(s => !comp[s.id] && !isHid(s)) || pool[0] || schools.find(s => !comp[s.id]) || null;

    let nextHtml = '<div style="font-size:14px;font-weight:900;color:#34d399;text-align:center;padding:4px 0">🎉 모든 정규 납품이 완료되었습니다!</div>';
    if (next) {
      const distVal = bridge().distanceToSchool ? bridge().distanceToSchool(next) : null;
      const distTxt = distVal !== null && bridge().formatDistance ? bridge().formatDistance(distVal) : (next.subRegion || '');
      const qty = bridge().grandTotal ? bridge().grandTotal(next) : 0;
      const pendingPk = typeof pendingPickupsForSchool === 'function' ? pendingPickupsForSchool(next).length : 0;
      const alerts = typeof window.nkEvaluateTimeAlerts === 'function' ? window.nkEvaluateTimeAlerts(next) : {};
      const memoTxt = (next.fieldOps && next.fieldOps.memo) ? next.fieldOps.memo : (next.address || '');
      nextHtml = `
        <div class="fh-main">
          <div class="fh-info" data-fh-open="${next.id}" style="cursor:pointer">
            <div class="fh-kicker">
              <span class="fh-pill">${lockedSchool ? '🧭 길안내 중' : '다음 목적지'}</span>
              ${distTxt ? `<span style="color:#34d399">${esc(distTxt)}</span>` : ''}
              ${alerts.isUrgent ? '<span style="color:#fda4af">⏰ 마감임박</span>' : ''}
              ${pendingPk ? `<span style="color:#f472b6">↩️ 회수·추가 ${pendingPk}건</span>` : ''}
            </div>
            <div class="fh-name">${next.order}. ${esc(next.name)} · 총 ${qty}개</div>
            <div class="fh-sub">${esc(memoTxt)}</div>
          </div>
          <div class="fh-actions">
            <button type="button" class="fh-btn-navi" data-fh-navi="${next.id}">🟢 출발</button>
            <button type="button" class="fh-btn-done" data-fh-done="${next.id}">✓ 완료</button>
          </div>
        </div>
      `;
    }

    const hiddenCnt = typeof window.nkCountHiddenInPopupToday === 'function' ? window.nkCountHiddenInPopupToday('auto') : 0;
    const voiceOn = !!(window.nkFieldSkills && window.nkFieldSkills.isVoiceCommandActive && window.nkFieldSkills.isVoiceCommandActive());
    focusHero.innerHTML = `
      <div class="fh-top">
        <span>오늘 진행 <strong>${doneCount}/${totalCount}곳</strong> (${pct}%)</span>
        <span>남은 교재 <strong>${remainQty.toLocaleString()}개</strong></span>
      </div>
      <div class="fh-track"><div class="fh-fill" style="width:${pct}%"></div></div>
      ${nextHtml}
      <div class="fh-chips">
        <button type="button" class="fh-chip fh-chip-go" data-fh-skill="departure">🚀 1탭 출발</button>
        <button type="button" class="fh-chip" data-fh-skill="load">📦 적재 요약</button>
        <button type="button" class="fh-chip fh-chip-voice ${voiceOn ? 'on' : ''}" data-fh-skill="voice">${voiceOn ? '🔴 음성 듣는 중' : '🎙️ 음성 명령'}</button>
        <button type="button" class="fh-chip fh-chip-restore" data-fh-skill="restore" style="${hiddenCnt > 0 ? '' : 'display:none'}">🔓 숨김 ${hiddenCnt}건 복구</button>
        <button type="button" class="fh-chip ${showStepTotals ? 'on' : ''}" data-fh-toggle="steps">📊 단계별 합계</button>
        <button type="button" class="fh-chip ${showManualArea ? 'on' : ''}" data-fh-toggle="area">📍 수동 동네 선택</button>
        <button type="button" class="fh-chip ${showLegacyNavi ? 'on' : ''}" data-fh-toggle="navi">🚗 대형 HUD</button>
        ${lockedSchool ? '<button type="button" class="fh-chip fh-chip-unlock" data-fh-unlock="1">🔓 고정 해제</button>' : ''}
      </div>
    `;
  }

  focusHero.addEventListener('click', (e) => {
    const skillBtn = e.target.closest('[data-fh-skill]');
    if (skillBtn && window.nkFieldSkills) {
      const sk = skillBtn.getAttribute('data-fh-skill');
      if (sk === 'departure') window.nkFieldSkills.startDepartureMode();
      else if (sk === 'load') window.nkFieldSkills.openLoadSummaryDialog();
      else if (sk === 'voice') window.nkFieldSkills.toggleVoiceCommandMode();
      else if (sk === 'restore') window.nkFieldSkills.openRestoreHiddenDialog();
      return;
    }
    const openEl = e.target.closest('[data-fh-open]');
    if (openEl && typeof openArrivalModal === 'function') {
      openArrivalModal(Number(openEl.getAttribute('data-fh-open')), false);
      return;
    }
    const navBtn = e.target.closest('[data-fh-navi]');
    if (navBtn) {
      const s = getSchools().find(x => x.id === Number(navBtn.getAttribute('data-fh-navi')));
      if (s && bridge().launchNaviFlowForSchool) bridge().launchNaviFlowForSchool(s);
      else if (s && bridge().openNaviToSchool) bridge().openNaviToSchool(s);
      return;
    }
    const doneBtn = e.target.closest('[data-fh-done]');
    if (doneBtn) {
      const id = Number(doneBtn.getAttribute('data-fh-done'));
      const s = getSchools().find(x => x.id === id);
      if (s && bridge().completeSchoolWithGuard) {
        bridge().completeSchoolWithGuard(s, { btnEl: doneBtn, forceDone: true });
        return;
      }
      if (typeof confirmCompleteWithUnchecked === 'function' && !confirmCompleteWithUnchecked(id, doneBtn)) return;
      if (typeof confirmCompleteWithPendingPickups === 'function' && !confirmCompleteWithPendingPickups(id, doneBtn)) return;
      if (typeof markSchoolCompletion === 'function') {
        markSchoolCompletion(id, true);
        if (typeof renderList === 'function') renderList();
      }
      return;
    }
    if (e.target.closest('[data-fh-unlock]')) {
      bridge().clearNaviLock?.(false);
      renderFocusHero(lastFilteredSchools);
      return;
    }
    const tgl = e.target.closest('[data-fh-toggle]')?.getAttribute('data-fh-toggle');
    if (tgl === 'steps') {
      showStepTotals = !showStepTotals;
      document.body.classList.toggle('nk-show-step-totals', showStepTotals);
      renderFocusHero(lastFilteredSchools);
    } else if (tgl === 'area') {
      showManualArea = !showManualArea;
      document.body.classList.toggle('nk-show-manual-area', showManualArea);
      renderFocusHero(lastFilteredSchools);
    } else if (tgl === 'navi') {
      showLegacyNavi = !showLegacyNavi;
      document.body.classList.toggle('nk-show-legacy-navi', showLegacyNavi);
      renderFocusHero(lastFilteredSchools);
    }
  });

  // =========================================================================
  // 5. CARD COMPACT STRIP + ••• DETAIL SHEET BUTTON + ARRIVAL MODAL COORD BTN
  // =========================================================================
  function enhanceSchoolCards(filtered) {
    const byId = new Map(getSchools().map(s => [String(s.id), s]));
    document.querySelectorAll('#schoolList [data-school-card]').forEach(card => {
      const sid = card.getAttribute('data-school-card');
      const s = byId.get(sid);
      if (!s) return;

      // Add ••• button right next to Navigate & Complete buttons
      const prim = card.querySelector('.dc-primary-actions');
      if (prim && !prim.querySelector('.nk-card-more-btn')) {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'nk-card-more-btn';
        more.setAttribute('aria-label', `${s.name} 상세·전화·문자·사진·좌표`);
        more.title = '상세·전화·문자·사진·좌표';
        more.textContent = '•••';
        more.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (typeof openArrivalModal === 'function') openArrivalModal(s.id, false);
        });
        prim.appendChild(more);
      }

      // Add compact 1-line step pills for C안 compact mode
      const qtyBox = card.querySelector('.dc-quantities');
      if (qtyBox && !qtyBox.querySelector('.nk-compact-steps')) {
        const parts = bridge().stepLabelParts ? bridge().stepLabelParts(s) : [];
        const strip = document.createElement('div');
        strip.className = 'nk-compact-steps';
        strip.innerHTML = (parts.length ? parts : ['수량 확인']).map(p => `<span>${esc(p)}</span>`).join('');
        qtyBox.appendChild(strip);
      }
    });
    lastFilteredSchools = Array.isArray(filtered) ? filtered : getSchools();
    renderFocusHero(lastFilteredSchools);
    syncQuickSortLabel();
    syncBottomNavState();
  }

  // Chain cleanly onto nkDecorateDeliveryUi & nkOnArrivalModalOpen
  const prevDecorate = window.nkDecorateDeliveryUi;
  window.nkDecorateDeliveryUi = function (filtered) {
    if (typeof prevDecorate === 'function') prevDecorate(filtered);
    enhanceSchoolCards(filtered);
  };

  const prevArrivalOpen = window.nkOnArrivalModalOpen;
  window.nkOnArrivalModalOpen = function (school) {
    if (typeof prevArrivalOpen === 'function') prevArrivalOpen(school);
    if (!school) return;
    const memoBtn = document.getElementById('modalMemoEditBtn');
    const bar = memoBtn && memoBtn.parentElement;
    if (bar) {
      let calBtn = document.getElementById('nkModalCalibBtn');
      if (!calBtn) {
        calBtn = document.createElement('button');
        calBtn.id = 'nkModalCalibBtn';
        calBtn.type = 'button';
        calBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-amber-200 border border-slate-700';
        calBtn.textContent = '📍 위치 저장';
        calBtn.addEventListener('click', () => {
          const targetId = calBtn.dataset.schoolId;
          if (!targetId) return;
          const cardBtn = document.querySelector(`#schoolList [data-action="calibrate"][data-id="${targetId}"]`);
          if (cardBtn) cardBtn.click();
          else if (typeof openGeoModal === 'function') openGeoModal(Number(targetId), { autoSearch: true });
        });
        bar.appendChild(calBtn);
      }
      calBtn.dataset.schoolId = String(school.id);
    }
  };

  // =========================================================================
  // 6. THUMB-ZONE 4-TAB BOTTOM NAVIGATION + TOOLS HUB SHEET (#nkToolsSheet)
  // =========================================================================
  const mobileBar = document.getElementById('mobileBottomBar');
  if (mobileBar && !document.getElementById('nkBottomNavGrid')) {
    const grid = document.createElement('div');
    grid.id = 'nkBottomNavGrid';
    grid.innerHTML = `
      <button type="button" data-bn="delivery"><span class="bn-ico">📦</span><span>납품</span></button>
      <button type="button" data-bn="map"><span class="bn-ico">🗺️</span><span>동선지도</span></button>
      <button type="button" data-bn="pickup"><span class="bn-ico">↩️</span><span>회수·추가</span><span id="nkBnPkBadge" class="bn-badge" style="display:none">0</span></button>
      <button type="button" data-bn="tools"><span class="bn-ico">📊</span><span>보고·도구</span></button>
    `;
    mobileBar.appendChild(grid);
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bn]');
      if (!b) return;
      const tab = b.getAttribute('data-bn');
      if (tab === 'delivery') bridge().setView?.('delivery');
      else if (tab === 'map') window.nkOpenOverviewMap?.();
      else if (tab === 'pickup') {
        const vs = bridge().getViewState ? bridge().getViewState() : {};
        bridge().setView?.(vs.pkMode === 'extra' ? 'extra' : 'pickup');
      } else if (tab === 'tools') openToolsSheet();
      syncBottomNavState();
    });
  }

  function syncBottomNavState() {
    const vs = bridge().getViewState ? bridge().getViewState() : { currentView: 'delivery', pkMode: 'return' };
    const pickups = getPickups();
    let pkPending = 0, exPending = 0;
    pickups.forEach(p => {
      if (!p || p.done || (typeof pkIsHiddenDup === 'function' && pkIsHiddenDup(p))) return;
      if (typeof pkGroupOf === 'function' && pkGroupOf(p) === 'extra') exPending++;
      else pkPending++;
    });
    const totalPending = pkPending + exPending;
    const badge = document.getElementById('nkBnPkBadge');
    if (badge) {
      badge.textContent = String(totalPending);
      badge.style.display = totalPending > 0 ? '' : 'none';
    }
    const swPk = document.getElementById('nkSwPkCnt');
    const swEx = document.getElementById('nkSwExCnt');
    if (swPk) swPk.textContent = `(${pkPending})`;
    if (swEx) swEx.textContent = `(${exPending})`;
    pkModeSwitch.querySelectorAll('[data-pksw]').forEach(btn => {
      const k = btn.getAttribute('data-pksw');
      const on = (k === 'extra' && vs.pkMode === 'extra') || (k === 'pickup' && vs.pkMode !== 'extra');
      btn.classList.toggle('is-active', on);
    });
    document.querySelectorAll('#nkBottomNavGrid [data-bn]').forEach(btn => {
      const k = btn.getAttribute('data-bn');
      const on = (k === 'delivery' && vs.currentView !== 'pickup') || (k === 'pickup' && vs.currentView === 'pickup');
      btn.classList.toggle('is-active', on);
    });
  }
  window.nkOnViewChanged = function () { syncBottomNavState(); };

  // Unified Report & Tools Bottom Sheet
  const toolsSheet = document.createElement('dialog');
  toolsSheet.id = 'nkToolsSheet';
  toolsSheet.setAttribute('aria-label', '보고 및 현장 도구');
  toolsSheet.innerHTML = `
    <div class="ts-handle"></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
      <h2 style="font-size:17px;font-weight:900;margin:0">📊 보고 · 현장 도구</h2>
      <button type="button" data-ts-close style="width:34px;height:34px;border-radius:99px;background:#1e293b;color:#cbd5e1;border:1px solid #334155;font-weight:900">✕</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button type="button" class="ts-btn primary" data-ts-act="report">📋 오늘 결과 요약 · 웍스 보고</button>
      <button type="button" class="ts-btn accent" data-ts-act="stats">📊 주간·월간 실적 (CSV)</button>
    </div>
    <div class="ts-grid">
      <button type="button" class="ts-btn" data-ts-act="route">🧭 통합 최단 동선</button>
      <button type="button" class="ts-btn" data-ts-act="map">🗺️ 전체 동선 지도</button>
      <button type="button" class="ts-btn" data-ts-act="course">⭐ 오늘 방문 코스</button>
      <button type="button" class="ts-btn" data-ts-act="assignee">👥 담당 기사 배정</button>
      <button type="button" class="ts-btn" data-ts-act="items">📦 품목별 적재 확인</button>
      <button type="button" class="ts-btn" data-ts-act="import">📥 납품표 불러오기</button>
      <button type="button" class="ts-btn" data-ts-act="edit">✏️ 원 추가 · 전체 관리</button>
      <button type="button" class="ts-btn" data-ts-act="master">📚 원 마스터 DB</button>
      <button type="button" class="ts-btn" data-ts-act="sync">☁️ 기기 실시간 공유</button>
      <button type="button" class="ts-btn" data-ts-act="settings">⚙️ 운행·음성·전체 설정</button>
      <button type="button" class="ts-btn" id="nkTsThemeBtn" data-ts-act="theme">☀️ 주간 햇빛 고대비</button>
      <button type="button" class="ts-btn" id="nkTsCompactBtn" data-ts-act="compact">▦ 컴팩트 카드로 보기</button>
    </div>
    <div id="nkTsSaveMirror" class="ts-status">저장 · 동기화 상태 확인 중...</div>
  `;
  document.body.appendChild(toolsSheet);

  function openToolsSheet() {
    applyUiModes();
    const loc = document.getElementById('psLocal')?.textContent || '';
    const cld = document.getElementById('psCloud')?.textContent || '';
    const mir = document.getElementById('nkTsSaveMirror');
    if (mir) mir.textContent = `기기 저장: ${loc || '확인됨'}  |  서버 동기화: ${cld || '대기 중'}`;
    if (!toolsSheet.open) toolsSheet.showModal();
  }
  window.nkOpenToolsSheet = openToolsSheet;

  toolsSheet.addEventListener('click', (e) => {
    if (e.target === toolsSheet || e.target.closest('[data-ts-close]')) { toolsSheet.close(); return; }
    const act = e.target.closest('[data-ts-act]')?.getAttribute('data-ts-act');
    if (!act) return;
    if (act === 'theme') { toggleTheme(); return; }
    if (act === 'compact') { toggleCompact(); return; }
    toolsSheet.close();
    if (act === 'report') window.nkOpenDailyReport?.();
    else if (act === 'stats') window.nkOpenStatsDialog?.();
    else if (act === 'route') document.getElementById('nkOpenUnifiedRouteBtn')?.click();
    else if (act === 'map') window.nkOpenOverviewMap?.();
    else if (act === 'course') document.getElementById('nkOpenCoursePickerBtn')?.click();
    else if (act === 'assignee') document.getElementById('nkOpenAssigneeMgrBtn')?.click();
    else if (act === 'items') document.getElementById('openItemsModalBtn')?.click();
    else if (act === 'import') document.getElementById('openImportModalBtn')?.click();
    else if (act === 'edit') document.getElementById('openEditModalBtn')?.click();
    else if (act === 'master') document.getElementById('nkHeaderMasterBtn')?.click();
    else if (act === 'sync') document.getElementById('openSyncModalBtn')?.click();
    else if (act === 'settings') {
      const hb = document.getElementById('headerMenuBtn');
      const ht = document.getElementById('headerTools');
      if (hb && ht && ht.classList.contains('hidden')) hb.click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  // =========================================================================
  // 8. GLOBAL TEXTBOX ERGONOMICS (Auto-grow, Numeric Select, Wheel Guard)
  // =========================================================================
  function nkAutoGrowTextarea(el) {
    if (!el || el.tagName !== 'TEXTAREA' || el.hasAttribute('data-no-autogrow')) return;
    const maxH = Number(el.getAttribute('data-max-height')) || 280;
    el.style.height = 'auto';
    const nextH = Math.min(Math.max(el.scrollHeight + 2, 84), maxH);
    el.style.height = nextH + 'px';
  }

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t && t.tagName === 'TEXTAREA') nkAutoGrowTextarea(t);
  }, true);

  function tagGridFormLabels() {
    document.querySelectorAll('.grid > label').forEach(lbl => {
      if (lbl.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea')) {
        lbl.classList.add('nk-grid-field');
      }
    });
    const fileInp = document.getElementById('nkPhotoFileInput');
    if (fileInp && fileInp.closest('label')) fileInp.closest('label').classList.add('nk-photo-upload-label');
  }

  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (!t || !t.tagName) return;
    if (t.tagName === 'TEXTAREA') {
      if (!t.matches('textarea[data-field="extras"], #newExtras')) nkAutoGrowTextarea(t);
    } else if (t.tagName === 'INPUT' && t.type === 'number') {
      setTimeout(() => {
        try { if (document.activeElement === t && typeof t.select === 'function') t.select(); } catch (err) {}
      }, 0);
    }
    if ((t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && window.innerWidth <= 640) {
      if (t.type !== 'checkbox' && t.type !== 'radio' && t.type !== 'file') {
        const inModal = t.closest('dialog, #editModal, #pkEditModal, #importModal, #geoModal, #settingsModal, #syncModal, #opsPanel');
        if (inModal) {
          setTimeout(() => {
            try { if (document.activeElement === t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) {}
          }, 220);
        }
      }
    }
  }, true);

  document.addEventListener('wheel', (e) => {
    const active = document.activeElement;
    if (active && active.tagName === 'INPUT' && active.type === 'number' && active === e.target) {
      active.blur();
    }
  }, { passive: true });

  // Refresh pickup badges via event bus (no duplicate MutationObserver)
  if (window.nkHooks && typeof window.nkHooks.on === 'function') {
    window.nkHooks.on('pickupsRendered', () => syncBottomNavState());
  } else {
    const pkBox = document.getElementById('pkList');
    if (pkBox && typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => syncBottomNavState()).observe(pkBox, { childList: true });
    }
  }

  // Initial render
  applyUiModes();
  tagGridFormLabels();
  try { enhanceSchoolCards(getSchools()); } catch (e) {}
})();
