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

  // Google Material Icons 헬퍼 (장식용 아이콘은 항상 aria-hidden="true")
  const mi = (name, sizeCls = 'md-18', extraCls = '') =>
    `<span class="material-icons ${sizeCls}${extraCls ? ' ' + extraCls : ''}" aria-hidden="true">${name}</span>`;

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
  // 1. MASTER REDESIGN STYLESHEET (M3 시맨틱 토큰 기반 · !important 최소화)
  //    토큰 단일 진실원: m3-tokens.css (--md-sys-color-*, --nk-*)
  // =========================================================================
  const style = document.createElement('style');
  style.id = 'nk-ui-redesign-css';
  style.textContent = `
    /* ---- Base Surface & Theme (변수 교체만으로 다크/주간 전환) ---- */
    body.nk-redesign {
      background: var(--md-sys-color-background);
      color: var(--md-sys-color-on-surface);
      -webkit-tap-highlight-color: transparent;
    }

    /* ---- Slim Sticky Top Bar ---- */
    body.nk-redesign header {
      position: sticky;
      top: 0;
      z-index: 36;
      padding: 8px 12px;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      background: var(--md-sys-color-header-scrim);
      border-color: var(--md-sys-color-outline-variant);
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign header h1,
    body.nk-redesign header h2 {
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign header > div { gap: 6px; }
    body.nk-redesign #gpsStatusText {
      white-space: normal;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      line-height: 1.35;
      word-break: keep-all;
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    body.nk-redesign #opsSaveStatus { display: none; }
    body.nk-redesign .nk-hdr-quick {
      min-height: 40px;
      min-width: 40px;
      padding: 7px 10px;
      border-radius: var(--md-sys-shape-corner-md, 12px);
      font-size: 12px;
      font-weight: 800;
      border: 1px solid var(--md-sys-color-outline-variant);
      background: var(--md-sys-color-surface-container-highest);
      color: var(--md-sys-color-on-surface);
      white-space: nowrap;
      line-height: 1.2;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }
    body.nk-redesign #headerMenuBtn {
      min-height: 40px;
      min-width: 40px;
      background: var(--md-sys-color-surface-container-highest);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign .nk-hdr-mini {
      background: var(--md-sys-color-tertiary);
      color: var(--md-sys-color-on-tertiary);
      border-color: var(--md-sys-color-tertiary-outline);
      font-weight: 900;
    }
    body.nk-redesign .nk-hdr-quick.is-on {
      background: var(--md-sys-color-primary-container);
      border-color: var(--md-sys-color-primary);
      color: var(--md-sys-color-on-primary-container);
    }
    body.nk-redesign #headerTools {
      background: var(--md-sys-color-surface);
      border-color: var(--md-sys-color-outline-variant);
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign #headerTools button {
      background: var(--md-sys-color-surface-container-high);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }

    /* ---- Top Clutter Diet (no :has() dependency for older WebView) ---- */
    body.nk-redesign #deliveryView > section.nk-legacy-navi { display: none; }
    body.nk-redesign.nk-show-legacy-navi #deliveryView > section.nk-legacy-navi { display: block; }
    body.nk-redesign #deliveryView > section.nk-legacy-area { display: none; }
    body.nk-redesign.nk-show-manual-area #deliveryView > section.nk-legacy-area { display: block; }
    body.nk-redesign #deliveryView > section.nk-legacy-stats > .nk-legacy-stats-grid { display: none; }
    body.nk-redesign.nk-show-step-totals #deliveryView > section.nk-legacy-stats > .nk-legacy-stats-grid { display: grid; }
    body.nk-redesign #deliveryView > section.nk-legacy-stats {
      padding: 10px 12px;
      border-radius: 16px;
      background: var(--md-sys-color-surface-container);
      border-color: var(--md-sys-color-outline-variant);
      color: var(--md-sys-color-on-surface);
      box-shadow: var(--md-sys-elevation-1);
    }
    body.nk-redesign #deliveryView > section.nk-legacy-stats > .nk-legacy-controls-row {
      padding-top: 0;
      border-top: 0;
      gap: 8px;
    }
    body.nk-redesign #deliveryView > section.nk-legacy-stats > .nk-legacy-controls-row > .nk-legacy-extra-controls {
      display: none;
    }
    body.nk-redesign.nk-show-extra-controls #deliveryView > section.nk-legacy-stats > .nk-legacy-controls-row > .nk-legacy-extra-controls {
      display: flex;
      padding-top: 6px;
      border-top: 1px solid var(--md-sys-color-outline-variant);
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
    body.nk-redesign #nkFocusHero {
      background: var(--nk-hero-bg);
      border: 1.5px solid var(--nk-hero-border);
      border-radius: var(--md-sys-shape-corner-lg, 18px);
      padding: 12px 14px;
      box-shadow: var(--md-sys-elevation-2);
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    body.nk-redesign #nkFocusHero .fh-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      font-weight: 800;
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign #nkFocusHero .fh-track {
      width: 100%;
      height: 7px;
      border-radius: var(--md-sys-shape-corner-full, 9999px);
      background: var(--nk-hero-track);
      overflow: hidden;
    }
    body.nk-redesign #nkFocusHero .fh-fill {
      height: 100%;
      border-radius: var(--md-sys-shape-corner-full, 9999px);
      background: linear-gradient(90deg, #34d399, #10b981);
      transition: width 0.25s ease;
    }
    body.nk-redesign #nkFocusHero .fh-main {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    body.nk-redesign #nkFocusHero .fh-info { min-width: 0; flex: 1; }
    body.nk-redesign #nkFocusHero .fh-kicker {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      font-size: 11.5px;
      font-weight: 800;
    }
    body.nk-redesign #nkFocusHero .fh-kicker .nk-kicker-tag {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
    body.nk-redesign #nkFocusHero .fh-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--md-sys-color-tertiary);
      color: var(--md-sys-color-on-tertiary);
      font-weight: 900;
    }
    body.nk-redesign #nkFocusHero .fh-name {
      font-size: 17px;
      font-weight: 900;
      color: var(--md-sys-color-on-surface-strong);
      line-height: 1.25;
      margin-top: 3px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    body.nk-redesign #nkFocusHero .fh-sub {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-subtle);
      margin-top: 2px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    body.nk-redesign #nkFocusHero .fh-actions {
      display: flex;
      gap: 6px;
      flex-shrink: 0;
    }
    body.nk-redesign #nkFocusHero .fh-btn-navi {
      min-height: var(--md-sys-state-min-touch, 48px);
      padding: 0 13px;
      border-radius: var(--md-sys-shape-corner-md, 12px);
      background: var(--nk-brand-naver);
      color: var(--nk-brand-naver-ink);
      font-size: 13px;
      font-weight: 900;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    body.nk-redesign #nkFocusHero .fh-btn-done {
      min-height: var(--md-sys-state-min-touch, 48px);
      padding: 0 12px;
      border-radius: var(--md-sys-shape-corner-md, 12px);
      background: var(--nk-hero-done-bg);
      border: 1px solid var(--nk-hero-done-border);
      color: var(--nk-hero-done-ink);
      font-size: 12.5px;
      font-weight: 900;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    body.nk-redesign #nkFocusHero .fh-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 2px;
    }
    body.nk-redesign #nkFocusHero .fh-chip {
      min-height: 36px;
      padding: 5px 10px;
      border-radius: var(--md-sys-shape-corner-sm, 8px);
      font-size: 12px;
      font-weight: 800;
      background: var(--nk-hero-chip-bg);
      border: 1px solid var(--nk-hero-chip-border);
      color: var(--nk-hero-chip-ink);
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    body.nk-redesign #nkFocusHero .fh-chip.on {
      background: var(--md-sys-color-primary-container);
      border-color: var(--md-sys-color-primary);
      color: var(--md-sys-color-on-primary-container);
    }
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-go {
      background: var(--nk-hero-go-bg);
      border-color: var(--nk-hero-go-border);
      color: var(--nk-hero-go-ink);
    }
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-voice:not(.on) {
      background: var(--nk-hero-voice-bg);
      border-color: var(--nk-hero-voice-border);
      color: var(--nk-hero-voice-ink);
    }
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-voice.on {
      background: var(--nk-hero-voice-on-bg);
      border-color: var(--nk-hero-voice-on-border);
      color: var(--nk-hero-voice-on-ink);
    }
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-unlock {
      background: var(--nk-hero-unlock-bg);
      border-color: var(--nk-hero-unlock-border);
      color: var(--nk-hero-unlock-ink);
    }
    body.nk-redesign #nkFocusHero .fh-chip.fh-chip-restore {
      background: var(--nk-hero-restore-bg);
      border-color: var(--nk-hero-restore-border);
      color: var(--nk-hero-restore-ink);
    }
    body.nk-redesign #nkFocusHero .fh-all-done {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 14px;
      font-weight: 900;
      color: var(--md-sys-color-success);
      padding: 6px 0;
    }

    /* ---- Sleek Single-Row Search & Pro Strip ---- */
    body.nk-redesign #nkDeliverySearchWrap {
      margin-bottom: 6px;
      flex-wrap: nowrap;
    }
    body.nk-redesign #nkOpenReportQuickBtn { display: none !important; }
    body.nk-redesign #nkProToolbar {
      flex-wrap: nowrap;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      margin-bottom: 6px;
      padding-bottom: 2px;
    }
    body.nk-redesign #nkProToolbar::-webkit-scrollbar { display: none; }
    body.nk-redesign #nkProToolbar > * { flex-shrink: 0; }
    body.nk-redesign #nkProToolbar button,
    body.nk-redesign #regionTabs button {
      background: var(--md-sys-color-surface-container-highest);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign #nkProToolbar button.active,
    body.nk-redesign #regionTabs button.bg-amber-500 {
      background: var(--md-sys-color-primary-container);
      color: var(--md-sys-color-on-primary-container);
      border-color: var(--md-sys-color-primary);
    }
    body.nk-redesign #nkProToolbar button.star-on {
      background: var(--nk-badge-course-on-bg);
      color: var(--nk-badge-course-on-ink);
      border-color: var(--nk-badge-course-on-border);
    }
    /* Hide duplicate skill buttons already shown in #nkFocusHero (keep DOM for JS/test compatibility) */
    body.nk-redesign #nkDepartureModeBtn,
    body.nk-redesign #nkLoadSummaryBtn,
    body.nk-redesign #nkVoiceCmdBtn,
    body.nk-redesign #nkRestoreHiddenChipBtn { display: none !important; }
    body.nk-redesign #nkOpenStatsQuickBtn,
    body.nk-redesign #nkOpenAssigneeMgrBtn,
    body.nk-redesign #nkOpenCoursePickerBtn { display: none; }

    /* Toast Position & Theme Token */
    body.nk-redesign #toastBanner {
      top: auto;
      bottom: calc(84px + env(safe-area-inset-bottom));
      left: 50%;
      right: auto;
      transform: translateX(-50%);
      width: min(92vw, 420px);
      max-width: 420px;
      padding: 8px 13px;
      font-size: 12px;
      text-align: center;
      border-color: var(--nk-toast-border);
      background: var(--nk-toast-bg);
      color: var(--nk-toast-ink);
      pointer-events: none;
    }
    @media (min-width: 640px) {
      body.nk-redesign #toastBanner {
        top: 10px;
        bottom: auto;
        left: auto;
        right: 14px;
        transform: none;
        width: auto;
        max-width: min(44vw, 460px);
        text-align: left;
      }
    }

    /* ---- M3 Segmented Pickup / Extra Sub-tab Switcher (Mobile/Tablet) ---- */
    body.nk-redesign #nkPickupModeSwitch {
      display: none;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 4px;
      border-radius: 14px;
      background: var(--md-sys-color-surface);
      border: 1px solid var(--md-sys-color-outline-variant);
      box-shadow: var(--md-sys-elevation-1);
    }
    @media (max-width: 1023px) {
      body.nk-redesign #nkPickupModeSwitch { display: grid; }
    }
    body.nk-redesign #nkPickupModeSwitch button {
      min-height: 44px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 900;
      color: var(--md-sys-color-on-surface-variant);
      background: transparent;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: background 0.15s, color 0.15s;
    }
    body.nk-redesign #nkPickupModeSwitch button.is-active {
      background: var(--md-sys-color-tertiary);
      color: var(--md-sys-color-on-tertiary);
    }

    /* ---- Shared Surface Cards (Pickup/Tools/Panels) ---- */
    body.nk-redesign #pkHeroSection,
    body.nk-redesign #pkFilterPanel,
    body.nk-redesign #pickupActionToolbar,
    body.nk-redesign #viewTabs {
      background: var(--md-sys-color-surface-container);
      border-color: var(--md-sys-color-outline-variant);
      color: var(--md-sys-color-on-surface);
      box-shadow: var(--md-sys-elevation-1);
    }
    body.nk-redesign #pkHeading,
    body.nk-redesign #pkToolbarHeading { color: var(--md-sys-color-on-surface); }
    body.nk-redesign #pkSubText,
    body.nk-redesign #pkWorksInfo { color: var(--md-sys-color-on-surface-variant); }

    /* ---- Delivery & Pickup Card Cleanup: M3 Surface + 2 Primary + More ---- */
    body.nk-redesign #schoolList .dc-card,
    body.nk-redesign #pkList .dc-card {
      padding: 14px 15px;
      border-radius: var(--md-sys-shape-corner-lg, 18px);
      border-width: 1.5px;
      border-color: var(--md-sys-color-outline-variant);
      background: var(--md-sys-color-surface-container);
      color: var(--md-sys-color-on-surface);
      box-shadow: var(--md-sys-elevation-1);
    }
    body.nk-redesign #schoolList .dc-card[data-delivery-state=done],
    body.nk-redesign #pkList .dc-card[data-delivery-state=done] {
      background: var(--md-sys-color-success-container);
      border-color: var(--md-sys-color-success-outline);
    }
    body.nk-redesign #schoolList .dc-card.dc-near,
    body.nk-redesign #pkList .dc-card.dc-near {
      border-color: var(--md-sys-color-warning);
      box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.24), 0 10px 24px -10px rgba(245, 158, 11, 0.35);
    }
    body.nk-redesign #schoolList .dc-state-row,
    body.nk-redesign #pkList .dc-actions {
      padding-bottom: 8px;
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign #schoolList .dc-identity { padding: 9px 0 8px; }
    body.nk-redesign #schoolList .dc-name h3,
    body.nk-redesign #pkList .dc-name h3,
    body.nk-redesign .dc-quantity-heading strong {
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign .dc-meta,
    body.nk-redesign .dc-address,
    body.nk-redesign .dc-product,
    body.nk-redesign .dc-progress {
      color: var(--md-sys-color-on-surface-variant);
    }
    body.nk-redesign .dc-state {
      background: var(--md-sys-color-surface-container-highest);
      color: var(--md-sys-color-on-surface-subtle);
    }
    body.nk-redesign .dc-state-done {
      background: var(--md-sys-color-success-container);
      color: var(--md-sys-color-on-success-container);
    }
    body.nk-redesign.nk-theme-sunlight .dc-step {
      background: var(--md-sys-color-tertiary-container);
      border-color: var(--md-sys-color-tertiary-outline);
    }
    body.nk-redesign.nk-theme-sunlight .dc-step strong,
    body.nk-redesign.nk-theme-sunlight .dc-step span,
    body.nk-redesign.nk-theme-sunlight .dc-step small {
      color: var(--md-sys-color-on-tertiary-container);
    }
    body.nk-redesign.nk-theme-sunlight .dc-step-empty {
      background: var(--md-sys-color-surface-container-low);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign.nk-theme-sunlight .dc-step-empty strong,
    body.nk-redesign.nk-theme-sunlight .dc-step-empty span,
    body.nk-redesign.nk-theme-sunlight .dc-step-empty small {
      color: var(--md-sys-color-outline);
    }
    body.nk-redesign #schoolList .dc-actions { padding-top: 10px; }
    body.nk-redesign #schoolList .dc-primary-actions {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.1fr) 48px;
      gap: 7px;
    }
    body.nk-redesign #schoolList .dc-navigate {
      background: var(--nk-brand-naver);
      color: var(--nk-brand-naver-ink);
      font-weight: 900;
    }
    body.nk-redesign #schoolList .dc-complete {
      background: var(--md-sys-color-success);
      border-color: #34d399;
      color: var(--md-sys-color-on-success);
      font-weight: 900;
    }
    body.nk-redesign #schoolList .dc-card[data-delivery-state=done] .dc-complete {
      background: var(--md-sys-color-surface-container-highest);
      border-color: var(--md-sys-color-outline);
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign .nk-card-more-btn {
      min-height: 46px;
      min-width: 46px;
      border-radius: 10px;
      background: var(--md-sys-color-surface-container-highest);
      border: 1px solid var(--md-sys-color-outline-variant);
      color: var(--md-sys-color-on-surface);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.nk-redesign #schoolList .dc-secondary,
    body.nk-redesign #pkList .dc-secondary,
    body.nk-redesign #schoolList .dc-edit {
      background: var(--md-sys-color-surface-container-high);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign .dc-memo-line {
      background: var(--nk-memo-bg);
      color: var(--nk-memo-ink);
      border-color: var(--nk-memo-border);
    }
    body.nk-redesign .nk-badge-driver {
      background: var(--nk-badge-driver-bg);
      color: var(--nk-badge-driver-ink);
      border-color: var(--nk-badge-driver-border);
    }
    body.nk-redesign .nk-badge-course {
      background: var(--nk-badge-course-bg);
      color: var(--nk-badge-course-ink);
      border-color: var(--nk-badge-course-border);
    }
    body.nk-redesign .nk-badge-course.on {
      background: var(--nk-badge-course-on-bg);
      color: var(--nk-badge-course-on-ink);
      border-color: var(--nk-badge-course-on-border);
    }
    body.nk-redesign .nk-badge-sms {
      background: var(--nk-badge-sms-bg);
      color: var(--nk-badge-sms-ink);
      border-color: var(--nk-badge-sms-border);
    }
    body.nk-redesign .nk-badge-photo {
      background: var(--nk-badge-photo-bg);
      color: var(--nk-badge-photo-ink);
      border-color: var(--nk-badge-photo-border);
    }
    body.nk-redesign .nk-badge-am {
      background: var(--nk-badge-am-bg);
      color: var(--nk-badge-am-ink);
      border-color: var(--nk-badge-am-border);
    }
    body.nk-redesign #nkRevisitBanner {
      background: var(--nk-revisit-bg);
      color: var(--nk-revisit-ink);
      border-color: var(--nk-revisit-border);
    }
    body.nk-redesign #nkRevisitBanner .rv-chip {
      background: var(--nk-revisit-chip-bg);
      color: var(--nk-revisit-chip-ink);
      border-color: var(--nk-revisit-chip-border);
    }
    body.nk-redesign #nkDoneCleanupBar {
      background: var(--nk-cleanup-bg);
      border-color: var(--nk-cleanup-border);
      color: var(--nk-cleanup-ink);
    }
    body.nk-redesign #nkDoneCleanupBar .nk-dc-info small {
      color: var(--nk-cleanup-sub);
    }
    @media (max-width: 767px) {
      body.nk-redesign #schoolList .dc-secondary-actions { display: none; }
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
      border-radius: var(--md-sys-shape-corner-sm, 8px);
      font-size: 12px;
      font-weight: 800;
      background: var(--md-sys-color-tertiary-container);
      color: var(--md-sys-color-on-tertiary-container);
      border: 1px solid var(--md-sys-color-tertiary-outline);
    }
    body.nk-redesign.nk-ui-compact #schoolList .dc-card { padding: 11px 13px; }
    body.nk-redesign.nk-ui-compact #schoolList .dc-state-row { padding-bottom: 6px; }
    body.nk-redesign.nk-ui-compact #schoolList .dc-identity { padding: 6px 0; }
    body.nk-redesign.nk-ui-compact #schoolList .dc-step-grid,
    body.nk-redesign.nk-ui-compact #schoolList .dc-product-table,
    body.nk-redesign.nk-ui-compact #schoolList .dc-address,
    body.nk-redesign.nk-ui-compact #schoolList .dc-product { display: none; }
    body.nk-redesign.nk-ui-compact #schoolList .nk-compact-steps { display: flex; }
    body.nk-redesign.nk-ui-compact #schoolList .dc-name h3 { font-size: 17px; }
    body.nk-redesign.nk-ui-compact #schoolList .dc-button,
    body.nk-redesign.nk-ui-compact .nk-card-more-btn {
      min-height: var(--md-sys-state-min-touch-compact, 40px);
      padding: 7px 6px;
    }

    /* ---- Bottom Sheet Styling for #arrivalModal on Mobile ---- */
    @media (max-width: 639px) {
      body.nk-redesign #arrivalModal {
        align-items: flex-end;
        padding: 0;
      }
      body.nk-redesign #arrivalModal > div {
        border-radius: 26px 26px 0 0;
        max-height: 90dvh;
        margin-bottom: 0;
      }
    }

    /* ---- M3 Navigation Bar (4-Tab Thumb-Zone + Pill Indicator) ---- */
    body.nk-redesign #mobileBottomDelivery,
    body.nk-redesign #mobileBottomPickup { display: none !important; }
    @media (max-width: 1023px) {
      body.nk-redesign #mobileBottomBar {
        display: block;
        padding: 6px 8px max(8px, env(safe-area-inset-bottom));
        background: var(--md-sys-color-nav-scrim);
        border-top: 1px solid var(--md-sys-color-outline-variant);
        box-shadow: 0 -8px 24px rgba(2, 6, 23, 0.28);
      }
      body.nk-redesign { padding-bottom: 88px; }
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
      gap: 3px;
      min-height: 58px;
      padding: 5px 4px;
      border-radius: var(--md-sys-shape-corner-md, 12px);
      font-size: 11.5px;
      font-weight: 800;
      color: var(--md-sys-color-on-surface-variant);
      background: transparent;
      transition: color 0.16s ease;
    }
    /* M3 Pill Active Indicator (아이콘만 감싸는 알약형 강조) */
    #nkBottomNavGrid button .bn-pill {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 60px;
      height: 32px;
      border-radius: var(--md-sys-shape-corner-full, 9999px);
      background: transparent;
      transition: background-color 0.18s ease, transform 0.18s ease;
    }
    #nkBottomNavGrid button.is-active {
      color: var(--md-sys-color-on-secondary-container);
    }
    #nkBottomNavGrid button.is-active .bn-pill {
      background: var(--md-sys-color-secondary-container);
    }
    #nkBottomNavGrid button:active .bn-pill {
      transform: scale(0.95);
    }
    #nkBottomNavGrid .bn-badge {
      position: absolute;
      top: -2px;
      right: 4px;
      min-width: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: var(--md-sys-color-error);
      color: var(--md-sys-color-on-error);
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
      border: 1px solid var(--md-sys-color-outline-variant);
      border-bottom: 0;
      background: var(--md-sys-color-surface-container-low);
      color: var(--md-sys-color-on-surface);
      overflow: auto;
    }
    @media (min-width: 640px) {
      #nkToolsSheet {
        margin: auto;
        border-radius: 22px;
        border-bottom: 1px solid var(--md-sys-color-outline-variant);
      }
    }
    #nkToolsSheet::backdrop { background: var(--md-sys-color-backdrop); backdrop-filter: blur(3px); }
    #nkToolsSheet .ts-handle { width: 42px; height: 4px; border-radius: 99px; background: var(--md-sys-color-outline); margin: 0 auto 12px; }
    #nkToolsSheet .ts-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
    #nkToolsSheet .ts-title { display: inline-flex; align-items: center; gap: 6px; font-size: 17px; font-weight: 900; margin: 0; color: var(--md-sys-color-on-surface); }
    #nkToolsSheet .ts-close {
      width: 40px; height: 40px; border-radius: 9999px;
      background: var(--md-sys-color-surface-container-highest);
      color: var(--md-sys-color-on-surface-subtle);
      border: 1px solid var(--md-sys-color-outline-variant);
      display: inline-flex; align-items: center; justify-content: center;
    }
    #nkToolsSheet .ts-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
    #nkToolsSheet .ts-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: var(--md-sys-state-min-touch, 48px);
      padding: 10px 12px;
      border-radius: 13px;
      background: var(--md-sys-color-surface-container-high);
      border: 1px solid var(--md-sys-color-outline-variant);
      color: var(--md-sys-color-on-surface);
      font-size: 12.5px;
      font-weight: 800;
      text-align: left;
    }
    #nkToolsSheet .ts-btn.primary {
      background: var(--nk-brand-naver);
      border-color: var(--nk-brand-naver);
      color: var(--nk-brand-naver-ink);
      font-weight: 900;
      justify-content: center;
    }
    #nkToolsSheet .ts-btn.accent {
      background: var(--md-sys-color-primary-container);
      border-color: var(--md-sys-color-primary);
      color: var(--md-sys-color-on-primary-container);
      justify-content: center;
    }
    #nkToolsSheet .ts-status {
      padding: 10px 12px;
      border-radius: var(--md-sys-shape-corner-md, 12px);
      background: var(--md-sys-color-surface-container-lowest);
      border: 1px solid var(--md-sys-color-outline-variant);
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
      line-height: 1.5;
      margin-top: 10px;
    }

    /* =====================================================================
       UNIFIED FORM & TEXTBOX SYSTEM (M3 Token Driven)
       ===================================================================== */
    body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="hidden"]):not([type="color"]):not(.sr-only),
    body.nk-redesign textarea,
    body.nk-redesign select {
      box-sizing: border-box;
      background-color: var(--nk-input-bg);
      color: var(--nk-input-text);
      border: 1.5px solid var(--nk-input-border);
      border-radius: var(--md-sys-shape-corner-md, 12px);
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
        font-size: 16px;
      }
      body.nk-redesign #clearNaviLockBtn,
      body.nk-redesign #prevStopBtn,
      body.nk-redesign #nextStopBtn,
      body.nk-redesign #sortByDistanceBtn,
      body.nk-redesign #sortByRouteBtn,
      body.nk-redesign #resetOrderBtn,
      body.nk-redesign #resetAllCompletedBtn,
      body.nk-redesign #pkReviewAllBtn {
        min-height: 44px;
      }
    }
    body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="hidden"]):not([type="color"]):not([type="number"]):not([data-imp]):not(.sr-only),
    body.nk-redesign select {
      height: 46px;
      min-height: 46px;
      padding: 0 13px;
      line-height: normal;
      vertical-align: middle;
    }
    body.nk-redesign select {
      appearance: none;
      -webkit-appearance: none;
      background-image: var(--nk-select-arrow);
      background-repeat: no-repeat;
      background-position: right 10px center;
      background-size: 16px 16px;
      padding: 0 34px 0 13px;
    }
    body.nk-redesign input[type="date"] {
      color-scheme: inherit;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      padding: 0 11px;
    }
    body.nk-redesign input[type="date"]::-webkit-date-and-time-value { text-align: left; }

    body.nk-redesign .grid > * { min-width: 0; }
    body.nk-redesign .grid > label.nk-grid-field {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      gap: 5px;
      min-width: 0;
    }
    body.nk-redesign .grid > label.nk-grid-field > span:first-child { line-height: 1.3; margin: 0; }
    body.nk-redesign .grid > label.nk-grid-field > input,
    body.nk-redesign .grid > label.nk-grid-field > select,
    body.nk-redesign .grid > label.nk-grid-field > textarea {
      margin-top: 0;
      width: 100%;
      min-width: 0;
      max-width: 100%;
    }

    /* Compact toolbar controls */
    body.nk-redesign #nkProToolbar select,
    body.nk-redesign #nkProToolbar button,
    body.nk-redesign #pkFilterPanel select,
    body.nk-redesign #pkFilterPanel #pkClearDoneBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenRouteBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenCourseBtn {
      box-sizing: border-box;
      height: 38px;
      min-height: 38px;
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.nk-redesign #nkProToolbar select,
    body.nk-redesign #pkFilterPanel select {
      display: block;
      padding: 0 30px 0 11px;
    }
    body.nk-redesign #pkFilterPanel select { min-width: 124px; flex: 1 1 132px; }
    body.nk-redesign #pkFilterPanel #pkClearDoneBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenRouteBtn,
    body.nk-redesign #pkFilterPanel #nkPkOpenCourseBtn { padding: 0 11px; }
    body.nk-redesign #radiusSelect {
      height: 36px;
      min-height: 36px;
      padding: 0 28px 0 10px;
      font-size: 12.5px;
    }
    body.nk-redesign #pkReviewList input[data-pkr],
    body.nk-redesign #pkReviewList select[data-pkr],
    body.nk-redesign #pkReviewList button[data-pkr-del] {
      box-sizing: border-box;
      height: 38px;
      min-height: 38px;
      font-size: 13px;
    }
    body.nk-redesign #pkReviewList input[data-pkr] { padding: 0 10px; }
    body.nk-redesign #pkReviewList select[data-pkr] { padding: 0 28px 0 10px; }
    body.nk-redesign #pkReviewList button[data-pkr-del] {
      width: 38px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
    }

    /* Paired modal controls */
    body.nk-redesign #importDriveGoBtn,
    body.nk-redesign #geoSearchBtn {
      box-sizing: border-box;
      height: 46px;
      min-height: 46px;
      padding: 0 16px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      white-space: nowrap;
    }
    body.nk-redesign #itemsModal .items-search input,
    body.nk-redesign #itemsModal .items-search select,
    body.nk-redesign #itemsModal .items-search button {
      box-sizing: border-box;
      height: 44px;
      min-height: 44px;
    }
    body.nk-redesign #itemsModal .items-search button {
      padding: 0 14px; display: inline-flex; align-items: center; justify-content: center; border-radius: 12px;
    }
    body.nk-redesign #nkReportPrevDay,
    body.nk-redesign #nkReportDate,
    body.nk-redesign #nkReportNextDay,
    body.nk-redesign #nkReportToday {
      box-sizing: border-box; height: 44px; min-height: 44px; margin-top: 0;
    }
    body.nk-redesign #nkReportAssigneeFilter {
      height: 36px; min-height: 36px; padding: 0 28px 0 10px; font-size: 12.5px;
    }
    body.nk-redesign #nkReportChannelSelect,
    body.nk-redesign #nkReportSendWorksBtn {
      box-sizing: border-box; height: 42px; min-height: 42px; margin: 0;
    }
    body.nk-redesign #nkReportChannelSelect { padding: 0 30px 0 10px; font-size: 13px; }
    body.nk-redesign #nkPhotoCaptionInput,
    body.nk-redesign label.nk-photo-upload-label {
      box-sizing: border-box; height: 44px; min-height: 44px;
    }
    body.nk-redesign label.nk-photo-upload-label { padding: 0 14px; border-radius: 12px; white-space: nowrap; }
    body.nk-redesign #nkMyDriverInput,
    body.nk-redesign #nkSaveMyDriverBtn,
    body.nk-redesign #nkBulkRegionSel,
    body.nk-redesign #nkBulkDriverInp,
    body.nk-redesign #nkBulkAssignBtn,
    body.nk-redesign #nkMasterSearchInp,
    body.nk-redesign #nkMasterSyncCurrentBtn,
    body.nk-redesign #nkMasterApplyCurrentBtn {
      box-sizing: border-box; height: 42px; min-height: 42px;
    }
    body.nk-redesign #nkSaveMyDriverBtn,
    body.nk-redesign #nkBulkAssignBtn,
    body.nk-redesign #nkMasterSyncCurrentBtn,
    body.nk-redesign #nkMasterApplyCurrentBtn {
      padding: 0 14px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; white-space: nowrap;
    }
    body.nk-redesign #nkAssigneeDialog input[data-as-sid] {
      height: 36px; min-height: 36px; padding: 0 10px; font-size: 13px;
    }
    body.nk-redesign #editSchoolListContainer label.flex > span:first-child { min-width: 74px; display: inline-block; }
    body.nk-redesign #editSchoolListContainer label.flex input[data-edit-id],
    body.nk-redesign #editSchoolListContainer input[type="number"][data-edit-id],
    body.nk-redesign #editSchoolListContainer button[data-delprod-id] {
      box-sizing: border-box; height: 38px; min-height: 38px;
    }
    body.nk-redesign #editSchoolListContainer label.flex input[data-edit-id] { padding: 0 10px; font-size: 13.5px; }
    body.nk-redesign #editSchoolListContainer button[data-delprod-id] { padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; }

    body.nk-redesign textarea { min-height: 84px; padding: 11px 13px; line-height: 1.55; resize: vertical; }
    body.nk-redesign input[type="number"] {
      font-variant-numeric: tabular-nums; font-weight: 800; text-align: center; height: 40px; min-height: 40px; padding: 0 6px;
    }
    body.nk-redesign input[data-imp] { height: 34px; min-height: 34px; padding: 0 7px; font-size: 13px; border-radius: 9px; }
    body.nk-redesign input::placeholder,
    body.nk-redesign textarea::placeholder { color: var(--nk-input-placeholder); opacity: 1; }
    @media (hover: hover) and (pointer: fine) {
      body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not(.sr-only):hover,
      body.nk-redesign textarea:hover,
      body.nk-redesign select:hover {
        border-color: var(--nk-input-border-hover);
        background-color: var(--nk-input-bg-hover);
      }
    }
    body.nk-redesign input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not(.sr-only):focus,
    body.nk-redesign textarea:focus,
    body.nk-redesign select:focus {
      outline: 2px solid transparent;
      outline-offset: 2px;
      border-color: var(--nk-input-focus);
      background-color: var(--nk-input-bg-focus);
      box-shadow: 0 0 0 3.5px var(--nk-input-ring);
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

    /* Search Inputs + Paired Action Buttons (ID 명시도로 delivery-convenience 기본 스타일 오버라이드) */
    body.nk-redesign #nkDeliverySearchInput,
    body.nk-redesign #nkPickupSearchInput {
      background-color: var(--nk-input-bg);
      color: var(--nk-input-text);
      border: 1.5px solid var(--nk-input-border);
      height: 44px; min-height: 44px; padding: 0 42px 0 14px; border-radius: 14px;
      box-shadow: 0 2px 10px rgba(2, 6, 23, 0.14);
    }
    body.nk-redesign #nkDeliverySearchInput::placeholder,
    body.nk-redesign #nkPickupSearchInput::placeholder {
      color: var(--nk-input-placeholder);
    }
    body.nk-redesign.nk-theme-sunlight #openSyncModalBtn,
    body.nk-redesign.nk-theme-sunlight #syncBadge {
      background-color: var(--md-sys-color-secondary-container);
      color: var(--md-sys-color-on-secondary-container);
      border-color: var(--md-sys-color-primary);
    }
    body.nk-redesign.nk-theme-sunlight #schoolList > div:not(.dc-card),
    body.nk-redesign.nk-theme-sunlight #pkList > div:not(.dc-card) {
      background-color: var(--md-sys-color-surface-container);
      color: var(--md-sys-color-on-surface-variant);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign #nkDeliverySearchWrap .nk-report-btn:not(#nkOpenReportQuickBtn),
    body.nk-redesign #nkPickupSearchWrap .nk-report-btn,
    body.nk-redesign #nkDeliverySearchWrap #nkQuickSortCycleBtn,
    body.nk-redesign #nkDeliverySearchWrap #nkToggleExtraControlsBtn {
      box-sizing: border-box;
      height: 44px;
      min-height: 44px;
      padding: 0 12px;
      border-radius: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }
    body.nk-redesign .nk-clear-btn {
      right: 7px; top: 50%; transform: translateY(-50%);
      min-width: 30px; height: 30px; min-height: 30px; border-radius: 9px;
      display: inline-flex; align-items: center; justify-content: center;
    }

    /* Tactile Micro-Interactions & Tabular Numerals */
    body.nk-redesign button,
    body.nk-redesign a.dc-button {
      transition: transform 0.1s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
    }
    body.nk-redesign button:active:not(:disabled),
    body.nk-redesign a.dc-button:active { transform: scale(0.98); }
    body.nk-redesign .dc-step strong,
    body.nk-redesign .dc-distance,
    body.nk-redesign .dc-quantity-heading strong,
    body.nk-redesign .nk-kpi b { font-variant-numeric: tabular-nums; }

    /* Mobile Bottom-Sheet Ergonomics for Main Modals */
    @media (max-width: 639px) {
      body.nk-redesign #pkEditModal,
      body.nk-redesign #pkDetailModal,
      body.nk-redesign #settingsModal,
      body.nk-redesign #syncModal {
        align-items: flex-end;
        padding: 0;
      }
      body.nk-redesign #pkEditModal > form,
      body.nk-redesign #pkEditModal > div,
      body.nk-redesign #pkDetailModal > div,
      body.nk-redesign #settingsModal > div,
      body.nk-redesign #syncModal > div {
        border-radius: 24px 24px 0 0;
        max-height: 92dvh;
        width: 100%;
      }
      body.nk-redesign .nk-dialog,
      body.nk-redesign .nk-pro-dialog,
      body.nk-redesign .nk-skill-dlg,
      body.nk-redesign #nkDoneCleanupDialog {
        width: 100%;
        max-width: 100%;
        margin: auto auto 0 auto;
        border-radius: 24px 24px 0 0;
        max-height: 92dvh;
        padding-bottom: max(18px, env(safe-area-inset-bottom));
      }
    }

    /* Unified Modal Surfaces (M3 Token Driven — 다크/주간 자동 대응) */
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
    body.nk-redesign.nk-theme-sunlight #installModal > div,
    body.nk-redesign.nk-theme-sunlight #nkCourseDialog,
    body.nk-redesign.nk-theme-sunlight #nkAssigneeDialog,
    body.nk-redesign.nk-theme-sunlight #nkDailyReportDialog {
      background: var(--nk-modal-bg);
      color: var(--nk-modal-text);
      border-color: var(--nk-modal-border);
      box-shadow: var(--md-sys-elevation-3);
    }
    body.nk-redesign.nk-theme-sunlight :is(.nk-dialog, .nk-pro-dialog, .nk-skill-dlg, #nkDoneCleanupDialog, #opsPanel, #editModal, #pkEditModal, #pkDetailModal, #settingsModal, #syncModal, #geoModal) :is(h2, h3) {
      color: var(--md-sys-color-on-surface);
    }
    body.nk-redesign.nk-theme-sunlight :is(.nk-dialog, .nk-pro-dialog, #settingsModal, #syncModal, #opsPanel) label,
    body.nk-redesign.nk-theme-sunlight :is(#pkEditModal, #editModal) label span {
      color: var(--md-sys-color-on-surface-subtle);
    }
    body.nk-redesign.nk-theme-sunlight :is(.nk-dialog .nk-sub, .nk-pro-dialog .sub, #nkDoneCleanupDialog .nk-dc-sub, #opsPanel small, .nk-kpi small) {
      color: var(--md-sys-color-on-surface-variant);
    }
    body.nk-redesign.nk-theme-sunlight :is(#syncModal, #settingsModal, #editModal, #pkEditModal, #pkDetailModal, #importModal, #itemsModal, #geoModal, #arrivalModal, #installModal) :is(p, span.text-slate-300, span.text-slate-400, div.text-slate-300, div.text-slate-400) {
      color: var(--md-sys-color-on-surface-subtle);
    }
    body.nk-redesign.nk-theme-sunlight :is(#syncModal, #settingsModal, #editModal, #pkEditModal, #pkDetailModal, #importModal, #itemsModal, #geoModal, #arrivalModal, #installModal) button.bg-slate-800 {
      background-color: var(--md-sys-color-surface-container-high);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign.nk-theme-sunlight :is(#syncModal, #settingsModal) .bg-slate-950,
    body.nk-redesign.nk-theme-sunlight :is(#syncModal, #settingsModal) .bg-slate-900 {
      background-color: var(--md-sys-color-surface-container-high);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign.nk-theme-sunlight :is(.nk-route-item, .nk-kpi, .nk-master-row, .nk-restore-card, .nk-load-card, .nk-sms-tpl, #opsPanel article, #editSchoolListContainer > div, .nk-photo-card, #nkRouteBanner, #nkDetourBanner) {
      background: var(--nk-modal-card);
      border-color: var(--nk-modal-border);
      color: var(--nk-modal-text);
    }
    body.nk-redesign.nk-theme-sunlight .nk-kpi b { color: var(--md-sys-color-on-surface); }
    body.nk-redesign.nk-theme-sunlight :is(.nk-pill-bar button, .nk-status-pills button, .nk-chips button, .nk-pro-close, .nk-btn-cancel, .nk-clear-btn) {
      background: var(--md-sys-color-surface-container-high);
      color: var(--md-sys-color-on-surface);
      border-color: var(--md-sys-color-outline-variant);
    }
    body.nk-redesign.nk-theme-sunlight :is(.nk-pill-bar button[aria-pressed=true], .nk-pill-bar button.on, .nk-status-pills button[aria-pressed=true]) {
      background: var(--md-sys-color-primary-container);
      color: var(--md-sys-color-on-primary-container);
      border-color: var(--md-sys-color-primary);
    }
    body.nk-redesign.nk-theme-sunlight #nkUndoToast {
      background: #0f172a;
      color: #f8fafc;
      border-color: #334155;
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
      tBtn.innerHTML = mi(isSun ? 'dark_mode' : 'light_mode', 'md-18');
      tBtn.title = isSun ? '야간 다크 모드로 전환' : '주간 햇빛 고대비 모드로 전환';
      tBtn.setAttribute('aria-label', tBtn.title);
      tBtn.setAttribute('aria-pressed', String(isSun));
    }
    const cBtn = document.getElementById('nkHdrCompactBtn');
    if (cBtn) {
      cBtn.innerHTML = mi(uiCompact ? 'view_agenda' : 'view_stream', 'md-18');
      cBtn.classList.toggle('is-on', uiCompact);
      cBtn.title = uiCompact ? '표준 카드로 보기' : '컴팩트 1줄 카드로 보기';
      cBtn.setAttribute('aria-label', cBtn.title);
      cBtn.setAttribute('aria-pressed', String(uiCompact));
    }
    const tsTheme = document.getElementById('nkTsThemeBtn');
    if (tsTheme) {
      tsTheme.innerHTML = isSun
        ? `${mi('dark_mode', 'md-18')}<span>야간 다크로 전환</span>`
        : `${mi('light_mode', 'md-18')}<span>주간 햇빛 고대비</span>`;
    }
    const tsCompact = document.getElementById('nkTsCompactBtn');
    if (tsCompact) {
      tsCompact.innerHTML = uiCompact
        ? `${mi('view_agenda', 'md-18')}<span>표준 카드로 보기</span>`
        : `${mi('view_stream', 'md-18')}<span>컴팩트 카드로 보기</span>`;
    }
    if (typeof syncNativeAndDomOverlays === 'function') syncNativeAndDomOverlays();
  }
  function toggleTheme() {
    uiTheme = uiTheme === 'sunlight' ? 'dark' : 'sunlight';
    try { localStorage.setItem(THEME_KEY, uiTheme); } catch (e) {}
    applyUiModes();
    if (typeof showToast === 'function') {
      showToast(uiTheme === 'sunlight' ? '주간 햇빛 고대비 모드를 켰습니다.' : '야간 운전 다크 모드로 전환했습니다.');
    }
  }
  function toggleCompact() {
    uiCompact = !uiCompact;
    try { localStorage.setItem(COMPACT_KEY, uiCompact ? '1' : '0'); } catch (e) {}
    applyUiModes();
    if (typeof showToast === 'function') {
      showToast(uiCompact ? '컴팩트 카드 모드로 전환했습니다.' : '표준 카드 모드로 전환했습니다.');
    }
  }
  window.nkToggleUiTheme = toggleTheme;
  window.nkToggleUiCompact = toggleCompact;

  // =========================================================================
  // 3. HEADER QUICK CONTROLS (Material Icons + 접근성 레이블)
  // =========================================================================
  const menuBtn = document.getElementById('headerMenuBtn');
  if (menuBtn && menuBtn.parentElement && !document.getElementById('nkHdrThemeBtn')) {
    const mkHdrBtn = (id, html, cls, ariaLabel, onClick) => {
      const b = document.createElement('button');
      b.id = id;
      b.type = 'button';
      b.className = 'nk-hdr-quick ' + (cls || '');
      b.innerHTML = html;
      if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
      b.addEventListener('click', onClick);
      return b;
    };
    const themeBtn = mkHdrBtn('nkHdrThemeBtn', mi('light_mode', 'md-18'), '', '주간 햇빛 고대비 모드로 전환', toggleTheme);
    const compactBtn = mkHdrBtn('nkHdrCompactBtn', mi('view_stream', 'md-18'), '', '컴팩트 1줄 카드로 보기', toggleCompact);
    const miniBtn = mkHdrBtn('nkHdrMiniBtn', `${mi('picture_in_picture_alt', 'md-18')}<span>미니창</span>`, 'nk-hdr-mini', '내비 위 미니창 열기', () => {
      const pip = document.getElementById('togglePipHudBtn') || document.getElementById('bannerPipHudBtn');
      if (pip) pip.click();
    });
    const toolsBtn = mkHdrBtn('nkHdrToolsSheetBtn', `${mi('analytics', 'md-18')}<span>보고</span>`, 'hidden lg:inline-flex', '보고 및 현장 도구 열기', () => openToolsSheet());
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
  pkModeSwitch.setAttribute('role', 'tablist');
  pkModeSwitch.setAttribute('aria-label', '회수 및 추가 납품 구분');
  pkModeSwitch.innerHTML = `
    <button type="button" role="tab" data-pksw="pickup">${mi('assignment_return', 'md-18')}<span>회수·반품</span><span id="nkSwPkCnt">0</span></button>
    <button type="button" role="tab" data-pksw="extra">${mi('add_box', 'md-18')}<span>추가 납품</span><span id="nkSwExCnt">0</span></button>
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
    sortBtn.innerHTML = `${mi('swap_vert', 'md-18')}<span>가까운 순</span>`;
    sortBtn.setAttribute('aria-label', '목록 정렬 방식 전환');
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
    optBtn.innerHTML = mi('tune', 'md-18');
    optBtn.title = '반경·정렬·초기화 옵션 펼치기';
    optBtn.setAttribute('aria-label', '반경·정렬·초기화 옵션 펼치기');
    optBtn.setAttribute('aria-expanded', 'false');
    optBtn.addEventListener('click', () => {
      showExtraControls = !showExtraControls;
      document.body.classList.toggle('nk-show-extra-controls', showExtraControls);
      optBtn.classList.toggle('is-on', showExtraControls);
      optBtn.setAttribute('aria-expanded', String(showExtraControls));
    });
    searchWrap.append(sortBtn, optBtn);
  }
  function syncQuickSortLabel() {
    const b = document.getElementById('nkQuickSortCycleBtn');
    if (!b) return;
    const mode = bridge().getSortMode ? bridge().getSortMode() : 'distance';
    if (mode === 'route') {
      b.innerHTML = `${mi('alt_route', 'md-18')}<span>동선순</span>`;
    } else if (mode === 'distance') {
      b.innerHTML = `${mi('swap_vert', 'md-18')}<span>가까운 순</span>`;
    } else {
      b.innerHTML = `${mi('format_list_numbered', 'md-18')}<span>기본순</span>`;
    }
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

    let nextHtml = `<div class="fh-all-done">${mi('task_alt', 'md-24')}<span>모든 정규 납품이 완료되었습니다!</span></div>`;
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
              <span class="fh-pill">${lockedSchool ? `${mi('explore', 'md-18')}<span>길안내 중</span>` : '다음 목적지'}</span>
              ${distTxt ? `<span style="color:var(--md-sys-color-success)">${esc(distTxt)}</span>` : ''}
              ${alerts.isUrgent ? `<span class="nk-kicker-tag" style="color:var(--md-sys-color-on-error-container)">${mi('schedule', 'md-18')}<span>마감임박</span></span>` : ''}
              ${pendingPk ? `<span class="nk-kicker-tag" style="color:#f472b6">${mi('assignment_return', 'md-18')}<span>회수·추가 ${pendingPk}건</span></span>` : ''}
            </div>
            <div class="fh-name">${next.order}. ${esc(next.name)} · 총 ${qty}개</div>
            <div class="fh-sub">${esc(memoTxt)}</div>
          </div>
          <div class="fh-actions">
            <button type="button" class="fh-btn-navi" data-fh-navi="${next.id}" aria-label="${esc(next.name)} 내비 출발">${mi('navigation', 'md-18')}<span>출발</span></button>
            <button type="button" class="fh-btn-done" data-fh-done="${next.id}" aria-label="${esc(next.name)} 납품 완료">${mi('check_circle', 'md-18')}<span>완료</span></button>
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
      <div class="fh-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="오늘 납품 진행률"><div class="fh-fill" style="width:${pct}%"></div></div>
      ${nextHtml}
      <div class="fh-chips">
        <button type="button" class="fh-chip fh-chip-go" data-fh-skill="departure">${mi('rocket_launch', 'md-18')}<span>1탭 출발</span></button>
        <button type="button" class="fh-chip" data-fh-skill="load">${mi('inventory_2', 'md-18')}<span>적재 요약</span></button>
        <button type="button" class="fh-chip fh-chip-voice ${voiceOn ? 'on' : ''}" data-fh-skill="voice" aria-pressed="${voiceOn}">${mi(voiceOn ? 'graphic_eq' : 'mic', 'md-18')}<span>${voiceOn ? '음성 듣는 중' : '음성 명령'}</span></button>
        <button type="button" class="fh-chip fh-chip-restore" data-fh-skill="restore" style="${hiddenCnt > 0 ? '' : 'display:none'}">${mi('visibility', 'md-18')}<span>숨김 ${hiddenCnt}건 복구</span></button>
        <button type="button" class="fh-chip ${showStepTotals ? 'on' : ''}" data-fh-toggle="steps" aria-pressed="${showStepTotals}">${mi('bar_chart', 'md-18')}<span>단계별 합계</span></button>
        <button type="button" class="fh-chip ${showManualArea ? 'on' : ''}" data-fh-toggle="area" aria-pressed="${showManualArea}">${mi('location_on', 'md-18')}<span>수동 동네 선택</span></button>
        <button type="button" class="fh-chip ${showLegacyNavi ? 'on' : ''}" data-fh-toggle="navi" aria-pressed="${showLegacyNavi}">${mi('directions_car', 'md-18')}<span>대형 HUD</span></button>
        ${lockedSchool ? `<button type="button" class="fh-chip fh-chip-unlock" data-fh-unlock="1">${mi('lock_open', 'md-18')}<span>고정 해제</span></button>` : ''}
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
  // 5. CARD COMPACT STRIP + MORE(more_vert) BUTTON + ARRIVAL MODAL COORD BTN
  // =========================================================================
  function enhanceSchoolCards(filtered) {
    const byId = new Map(getSchools().map(s => [String(s.id), s]));
    document.querySelectorAll('#schoolList [data-school-card]').forEach(card => {
      const sid = card.getAttribute('data-school-card');
      const s = byId.get(sid);
      if (!s) return;

      const prim = card.querySelector('.dc-primary-actions');
      if (prim && !prim.querySelector('.nk-card-more-btn')) {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'nk-card-more-btn';
        more.setAttribute('aria-label', `${s.name} 상세·전화·문자·사진·좌표`);
        more.title = '상세·전화·문자·사진·좌표';
        more.innerHTML = mi('more_vert', 'md-24');
        more.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (typeof openArrivalModal === 'function') openArrivalModal(s.id, false);
        });
        prim.appendChild(more);
      }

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
        calBtn.innerHTML = `${mi('add_location_alt', 'md-18')}<span>위치 저장</span>`;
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
  // 6. M3 NAVIGATION BAR (Pill Active Indicator + md-24 Icons + aria-current)
  // =========================================================================
  const mobileBar = document.getElementById('mobileBottomBar');
  if (mobileBar && !document.getElementById('nkBottomNavGrid')) {
    const grid = document.createElement('nav');
    grid.id = 'nkBottomNavGrid';
    grid.setAttribute('aria-label', '주요 화면 이동');
    grid.innerHTML = `
      <button type="button" data-bn="delivery" aria-label="납품 목록"><span class="bn-pill">${mi('local_shipping', 'md-24')}</span><span>납품</span></button>
      <button type="button" data-bn="map" aria-label="동선 지도"><span class="bn-pill">${mi('map', 'md-24')}</span><span>동선지도</span></button>
      <button type="button" data-bn="pickup" aria-label="회수 및 추가 납품"><span class="bn-pill">${mi('assignment_return', 'md-24')}<span id="nkBnPkBadge" class="bn-badge" style="display:none">0</span></span><span>회수·추가</span></button>
      <button type="button" data-bn="tools" aria-label="보고 및 현장 도구"><span class="bn-pill">${mi('analytics', 'md-24')}</span><span>보고·도구</span></button>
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
      btn.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('#nkBottomNavGrid [data-bn]').forEach(btn => {
      const k = btn.getAttribute('data-bn');
      const on = (k === 'delivery' && vs.currentView !== 'pickup') || (k === 'pickup' && vs.currentView === 'pickup');
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }
  window.nkOnViewChanged = function () { syncBottomNavState(); };

  // Unified Report & Tools Bottom Sheet
  const toolsSheet = document.createElement('dialog');
  toolsSheet.id = 'nkToolsSheet';
  toolsSheet.setAttribute('aria-label', '보고 및 현장 도구');
  toolsSheet.innerHTML = `
    <div class="ts-handle" aria-hidden="true"></div>
    <div class="ts-head">
      <h2 class="ts-title">${mi('dashboard_customize', 'md-24')}<span>보고 · 현장 도구</span></h2>
      <button type="button" class="ts-close" data-ts-close aria-label="도구 시트 닫기">${mi('close', 'md-24')}</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button type="button" class="ts-btn primary" data-ts-act="report">${mi('assignment', 'md-18')}<span>오늘 요약·보고</span></button>
      <button type="button" class="ts-btn accent" data-ts-act="stats">${mi('analytics', 'md-18')}<span>실적 통계 (CSV)</span></button>
    </div>
    <div class="ts-grid">
      <button type="button" class="ts-btn" data-ts-act="route">${mi('alt_route', 'md-18')}<span>통합 최단 동선</span></button>
      <button type="button" class="ts-btn" data-ts-act="map">${mi('map', 'md-18')}<span>전체 동선 지도</span></button>
      <button type="button" class="ts-btn" data-ts-act="course">${mi('star', 'md-18')}<span>오늘 방문 코스</span></button>
      <button type="button" class="ts-btn" data-ts-act="assignee">${mi('groups', 'md-18')}<span>담당 기사 배정</span></button>
      <button type="button" class="ts-btn" data-ts-act="items">${mi('inventory_2', 'md-18')}<span>품목별 적재 확인</span></button>
      <button type="button" class="ts-btn" data-ts-act="import">${mi('download', 'md-18')}<span>납품표 불러오기</span></button>
      <button type="button" class="ts-btn" data-ts-act="edit">${mi('edit_note', 'md-18')}<span>원 추가 · 전체 관리</span></button>
      <button type="button" class="ts-btn" data-ts-act="master">${mi('storage', 'md-18')}<span>원 마스터 DB</span></button>
      <button type="button" class="ts-btn" data-ts-act="sync">${mi('cloud_sync', 'md-18')}<span>기기 실시간 공유</span></button>
      <button type="button" class="ts-btn" data-ts-act="settings">${mi('settings', 'md-18')}<span>운행·음성·전체 설정</span></button>
      <button type="button" class="ts-btn" id="nkTsThemeBtn" data-ts-act="theme">${mi('light_mode', 'md-18')}<span>주간 햇빛 고대비</span></button>
      <button type="button" class="ts-btn" id="nkTsCompactBtn" data-ts-act="compact">${mi('view_stream', 'md-18')}<span>컴팩트 카드로 보기</span></button>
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
