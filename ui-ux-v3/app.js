// ── PITLANE PROTOTYPE V3 ────────────────────────────────
// 4 mobile roles: manager | frontdesk | technician | owner
// Entry point: signin → role home screen

const app             = document.querySelector('#app');
const reviewTitle     = document.querySelector('#reviewTitle');
const roleSwitch      = document.querySelector('#roleSwitch');
const roleSwitchLabel = document.querySelector('#roleSwitchLabel');

let role = 'none';

// ── NAV FUNCTIONS ─────────────────────────────────────────

// Manager — 3 tabs, red accent
const nav = (active) => `
  <nav class="bottom-nav">
    <button class="nav-btn ${active==='today'?'on':''}" data-screen="today">
      <span class="nav-btn__icon">⌂</span>TODAY
    </button>
    <button class="nav-btn ${active==='jobs'?'on':''}" data-screen="jobs">
      <span class="nav-btn__icon">▦</span>JOBS
    </button>
    <button class="nav-btn ${active==='more'?'on':''}" data-screen="more">
      <span class="nav-btn__icon">≡</span>MORE
    </button>
  </nav>`;

// Technician — 3 tabs, green accent
// DONE tab goes to tech_done (step/job completion) — not quality (manager screen)
const tnav = (active) => `
  <nav class="bottom-nav tech">
    <button class="nav-btn ${active==='home'?'on':''}" data-screen="tech_home">
      <span class="nav-btn__icon">🔧</span>MY JOB
    </button>
    <button class="nav-btn ${active==='photo'?'on':''}" data-screen="cameraEvidence">
      <span class="nav-btn__icon">📷</span>PHOTO
    </button>
    <button class="nav-btn ${active==='done'?'on':''}" data-screen="tech_done">
      <span class="nav-btn__icon">✓</span>DONE
    </button>
  </nav>`;

// Front desk — 4 tabs, blue accent
const fdnav = (active) => `
  <nav class="bottom-nav fd">
    <button class="nav-btn ${active==='queue'?'on':''}" data-screen="fd_queue">
      <span class="nav-btn__icon">≡</span>QUEUE
    </button>
    <button class="nav-btn ${active==='intake'?'on':''}" data-screen="capture">
      <span class="nav-btn__icon">⊕</span>INTAKE
    </button>
    <button class="nav-btn ${active==='customers'?'on':''}" data-screen="fd_customers">
      <span class="nav-btn__icon">👥</span>CUSTOMERS
    </button>
    <button class="nav-btn ${active==='more'?'on':''}" data-screen="more">
      <span class="nav-btn__icon">≡</span>MORE
    </button>
  </nav>`;

// Owner — 3 tabs, gold accent
// MORE goes to owner_more (separate from manager's more)
const onav = (active) => `
  <nav class="bottom-nav owner">
    <button class="nav-btn ${active==='today'?'on':''}" data-screen="owner_pulse">
      <span class="nav-btn__icon">◈</span>TODAY
    </button>
    <button class="nav-btn ${active==='alerts'?'on':''}" data-screen="owner_alerts">
      <span class="nav-btn__icon">⚑</span>ALERTS
    </button>
    <button class="nav-btn ${active==='more'?'on':''}" data-screen="owner_more">
      <span class="nav-btn__icon">≡</span>MORE
    </button>
  </nav>`;

// ── VIEWS ──────────────────────────────────────────────────
const views = {

  // ══════════════════════════════════════════════════════
  // SIGN-IN — entry point, role selection
  // ══════════════════════════════════════════════════════
  signin: {
    title: 'Sign in',
    html: `<div class="signin-screen">
      <div class="signin-logo">
        <div class="signin-logo__mark">P</div>
        <div class="signin-logo__wordmark">PITLANE</div>
      </div>
      <div class="signin-shop">Apex Auto Studio</div>
      <div class="signin-title">Who's signing in?</div>
      <div class="role-cards">
        <div class="role-card r-manager" data-role="manager">
          <div class="role-card__icon">⚑</div>
          <div class="role-card__body">
            <div class="role-card__name">Manager</div>
            <div class="role-card__desc">Floor oversight · Bay assignment · Quality sign-off</div>
          </div>
          <div class="role-card__arrow">›</div>
        </div>
        <div class="role-card r-frontdesk" data-role="frontdesk">
          <div class="role-card__icon">☏</div>
          <div class="role-card__body">
            <div class="role-card__name">Front desk</div>
            <div class="role-card__desc">Intake · Quotes · Customer communication</div>
          </div>
          <div class="role-card__arrow">›</div>
        </div>
        <div class="role-card r-technician" data-role="technician">
          <div class="role-card__icon">⚙</div>
          <div class="role-card__body">
            <div class="role-card__name">Technician</div>
            <div class="role-card__desc">My jobs · Checklist · Photo evidence</div>
          </div>
          <div class="role-card__arrow">›</div>
        </div>
        <div class="role-card r-owner" data-role="owner">
          <div class="role-card__icon">◈</div>
          <div class="role-card__body">
            <div class="role-card__name">Owner / Admin</div>
            <div class="role-card__desc">Revenue · Floor pulse · Exceptions</div>
          </div>
          <div class="role-card__arrow">›</div>
        </div>
      </div>
      <div class="signin-note">Prototype — select a role to explore that experience</div>
    </div>`
  },

  // ══════════════════════════════════════════════════════
  // MANAGER SCREENS
  // Dark commander header · Red accent · 3-tab nav
  // ══════════════════════════════════════════════════════
  today: {
    title: 'Today',
    html: `<div class="screen">
      <div class="commander">
        <div class="commander__eyebrow">APEX AUTO STUDIO · TUE 16 DEC · SHIFT A</div>
        <div class="commander__title">Good morning,<br><span class="accent">Arjun.</span></div>
        <div class="stats-row">
          <div class="stat-chip">
            <div class="stat-chip__num c-red">03</div>
            <div class="stat-chip__label">Active</div>
          </div>
          <div class="stat-chip">
            <div class="stat-chip__num c-amber">02</div>
            <div class="stat-chip__label">At risk</div>
          </div>
          <div class="stat-chip">
            <div class="stat-chip__num c-green">01</div>
            <div class="stat-chip__label">Ready</div>
          </div>
        </div>
        <div class="quick-actions">
          <button class="quick-action" data-screen="capture">
            <span class="quick-action__icon">⊕</span>
            <span class="quick-action__label">New intake</span>
          </button>
          <button class="quick-action" data-screen="fd_customers">
            <span class="quick-action__icon">👤</span>
            <span class="quick-action__label">Customer</span>
          </button>
          <button class="quick-action" data-screen="capture">
            <span class="quick-action__icon">🔍</span>
            <span class="quick-action__label">Find vehicle</span>
          </button>
          <button class="quick-action" data-screen="pickup">
            <span class="quick-action__icon">₹</span>
            <span class="quick-action__label">Payment</span>
          </button>
        </div>
      </div>
      <div class="content">
        <div class="section-hd" style="margin-top:16px">
          <span class="section-hd__title">Needs attention</span>
          <span class="section-hd__meta">4 ALERTS</span>
        </div>
        <div class="alert-card" data-screen="manager_assign">
          <div class="alert-icon">🚗</div>
          <div class="alert-body">
            <strong>2 vehicles waiting for bay assignment</strong>
            <p>Both customers approved. Assign bays to start work.</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-amber" data-screen="quality">
          <div class="alert-icon">⚑</div>
          <div class="alert-body">
            <strong>Quality check pending sign-off — Bay 03</strong>
            <p>NK 1170 · Neha Kapoor · Full detailing done</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-green" data-screen="pickup">
          <div class="alert-icon">✓</div>
          <div class="alert-body">
            <strong>Vehicle ready for pickup — Bay 01</strong>
            <p>AB 9088 · Vikram Shah · PPF inspection · ₹8,000 due</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-amber" data-screen="job">
          <div class="alert-icon">⏱</div>
          <div class="alert-body">
            <strong>1 job overdue — Bay 04 past ETA by 40 min</strong>
            <p>PR 7742 · Windshield tint · Ravi Nair</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="section-hd">
          <span class="section-hd__title">Floor — 6 bays</span>
          <span class="section-hd__meta">4 OCCUPIED</span>
        </div>
        <div class="bay-grid">
          <div class="bay-cell s-ready" data-screen="pickup">
            <div class="bay-cell__id">Bay 01</div>
            <div class="bay-cell__plate">AB 9088</div>
            <div class="bay-cell__service">PPF inspection</div>
            <div class="bay-cell__customer">Vikram Shah</div>
            <div class="bay-cell__tech">Priya R.</div>
            <div class="bay-cell__time c-green">Ready ✓</div>
          </div>
          <div class="bay-cell s-active" data-screen="job">
            <div class="bay-cell__id">Bay 02</div>
            <div class="bay-cell__plate">MX 4821</div>
            <div class="bay-cell__service">Ceramic coating</div>
            <div class="bay-cell__customer">Rahul Menon</div>
            <div class="bay-cell__tech">Priya R.</div>
            <div class="bay-cell__time">2h 15m</div>
          </div>
          <div class="bay-cell s-waiting" data-screen="quality">
            <div class="bay-cell__id">Bay 03</div>
            <div class="bay-cell__plate">NK 1170</div>
            <div class="bay-cell__service">Full detailing</div>
            <div class="bay-cell__customer">Neha Kapoor</div>
            <div class="bay-cell__tech">Raju K.</div>
            <div class="bay-cell__time" style="color:var(--amber)">Quality check</div>
          </div>
          <div class="bay-cell s-waiting" data-screen="job">
            <div class="bay-cell__id">Bay 04</div>
            <div class="bay-cell__plate">PR 7742</div>
            <div class="bay-cell__service">Windshield tint</div>
            <div class="bay-cell__customer">Ravi Nair</div>
            <div class="bay-cell__tech">Dev S.</div>
            <div class="bay-cell__time" style="color:var(--red)">+40m over</div>
          </div>
          <div class="bay-cell s-empty">
            <div class="bay-cell__id">Bay 05</div>
            <div class="bay-cell__plate">—</div>
            <div class="bay-cell__service">Available</div>
            <div class="bay-cell__time"></div>
          </div>
          <div class="bay-cell s-empty">
            <div class="bay-cell__id">Bay 06</div>
            <div class="bay-cell__plate">—</div>
            <div class="bay-cell__service">Available</div>
            <div class="bay-cell__time"></div>
          </div>
        </div>
      </div>
      ${nav('today')}
    </div>`
  },

  jobs: {
    title: 'Jobs',
    html: `<div class="screen">
      <div class="content" style="padding-top:22px">
        <div class="section-hd" style="margin-top:0;margin-bottom:16px">
          <span class="section-hd__title">Workshop queue</span>
          <span class="section-hd__meta">8 JOBS</span>
        </div>
        <div class="search-bar">
          <span class="search-bar__icon">⌕</span>
          <input placeholder="Plate, customer or job ID…">
        </div>
        <div class="filter-bar">
          <span class="filter-pill on">All <span class="fp-count">8</span></span>
          <span class="filter-pill">Active <span class="fp-count">4</span></span>
          <span class="filter-pill">At risk <span class="fp-count">2</span></span>
          <span class="filter-pill">Ready <span class="fp-count">1</span></span>
        </div>
        <div class="job-card" data-screen="job">
          <div class="job-card__dot c-red">●</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1048 · BAY 02</div>
            <div class="job-card__plate">KA 03 MX 4821</div>
            <div class="job-card__service">Rahul Menon · Ceramic coating</div>
          </div>
          <div class="job-card__right">
            <div class="job-card__time">2h 15m</div>
            <span class="status-pill s-active">Active</span>
          </div>
        </div>
        <div class="job-card" data-screen="pickup">
          <div class="job-card__dot c-green">✓</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1044 · BAY 01</div>
            <div class="job-card__plate">KA 01 AB 9088</div>
            <div class="job-card__service">Vikram Shah · PPF inspection</div>
          </div>
          <div class="job-card__right">
            <div class="job-card__time">Done</div>
            <span class="status-pill s-ready">Ready</span>
          </div>
        </div>
        <div class="job-card" data-screen="job">
          <div class="job-card__dot c-amber">⏱</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1051 · BAY 04 · +40m OVER</div>
            <div class="job-card__plate">KA 09 PR 7742</div>
            <div class="job-card__service">Ravi Nair · Windshield tint</div>
          </div>
          <div class="job-card__right">
            <div class="job-card__time" style="color:var(--red)">Overdue</div>
            <span class="status-pill s-active">Active</span>
          </div>
        </div>
        <div class="job-card" data-screen="manager_assign">
          <div class="job-card__dot c-amber">⚑</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1052 · QUEUED</div>
            <div class="job-card__plate">KA 05 NK 1170</div>
            <div class="job-card__service">Neha Kapoor · Full detailing</div>
          </div>
          <div class="job-card__right">
            <div class="job-card__time">Waiting</div>
            <span class="status-pill s-queued">Assign</span>
          </div>
        </div>
      </div>
      ${nav('jobs')}
    </div>`
  },

  manager_assign: {
    title: 'Assign bay',
    html: `<div class="screen">
      <div class="assign-header">
        <button class="ws-header__back" data-screen="today">← Back to today</button>
        <div class="assign-header__eyebrow">ASSIGN BAY — 2 QUEUED JOBS</div>
        <div class="assign-header__job">KA 05 NK 1170</div>
        <div class="assign-header__sub">Neha Kapoor · Full detailing · PL-1052</div>
      </div>
      <div class="content">
        <div class="assign-section">Select bay</div>
        <div class="bay-select-grid">
          <div class="bay-option occupied">
            <div class="bay-option__id">Bay 01</div>
            <div class="bay-option__label">In use</div>
          </div>
          <div class="bay-option occupied">
            <div class="bay-option__id">Bay 02</div>
            <div class="bay-option__label">In use</div>
          </div>
          <div class="bay-option occupied">
            <div class="bay-option__id">Bay 03</div>
            <div class="bay-option__label">In use</div>
          </div>
          <div class="bay-option occupied">
            <div class="bay-option__id">Bay 04</div>
            <div class="bay-option__label">In use</div>
          </div>
          <div class="bay-option selected">
            <div class="bay-option__id">Bay 05</div>
            <div class="bay-option__label">Free ✓</div>
          </div>
          <div class="bay-option">
            <div class="bay-option__id">Bay 06</div>
            <div class="bay-option__label">Free</div>
          </div>
        </div>
        <div class="assign-section">Assign technician</div>
        <div class="tech-option selected">
          <div class="tech-option__avatar">PR</div>
          <div class="tech-option__body">
            <div class="tech-option__name">Priya R.</div>
            <div class="tech-option__status">Free · 1 job done today</div>
          </div>
          <span class="tech-option__check">✓</span>
        </div>
        <div class="tech-option">
          <div class="tech-option__avatar">AK</div>
          <div class="tech-option__body">
            <div class="tech-option__name">Arjun K.</div>
            <div class="tech-option__status">On Bay 02 · Ceramic coating</div>
          </div>
        </div>
        <div class="assign-section">Expected completion</div>
        <div class="field">
          <label class="field-label">ETA (auto-suggested from service duration)</label>
          <input class="field-input" value="17:00" type="time">
        </div>
        <button class="btn-primary" style="margin-bottom:10px" data-screen="today">
          Assign bay &amp; notify technician →
        </button>
        <button class="btn-secondary" data-screen="today">Skip — assign later</button>
      </div>
      ${nav('today')}
    </div>`
  },

  job: {
    title: 'Job workspace',
    html: `<div class="screen">
      <div class="ws-header">
        <button class="ws-header__back" data-screen="jobs">← All jobs</button>
        <div class="ws-header__eyebrow">PL-1048 · BAY 02</div>
        <div class="ws-header__title">KA 03 MX 4821</div>
        <div class="ws-header__sub">Rahul Menon · Toyota Camry</div>
        <div class="ws-tags">
          <span class="ws-tag t-active">● Active</span>
          <span class="ws-tag">2h 15m elapsed</span>
          <span class="ws-tag">ETA 15:30</span>
        </div>
      </div>
      <div class="content">
        <div class="alert-card" style="margin-top:0">
          <div class="alert-icon">▶</div>
          <div class="alert-body">
            <strong>In progress — Apply ceramic coating</strong>
            <p>Priya R. is on step 3 of 4. Surface preparation confirmed complete.</p>
          </div>
        </div>
        <div class="section-hd">
          <span class="section-hd__title">Job checklist</span>
          <span class="section-hd__meta">2 OF 4 DONE</span>
        </div>
        <div class="check-row">
          <div class="check-box done">✓</div>
          <div><div class="check-text">Vehicle received and inspected</div></div>
        </div>
        <div class="check-row">
          <div class="check-box done">✓</div>
          <div><div class="check-text">Surface preparation complete</div></div>
        </div>
        <div class="check-row">
          <div class="check-box"></div>
          <div>
            <div class="check-text"><strong>Apply ceramic coating</strong></div>
            <div class="check-sub">Technician in progress · Required before quality check</div>
          </div>
        </div>
        <div class="check-row">
          <div class="check-box"></div>
          <div class="check-text">Final quality photos</div>
        </div>
        <button class="btn-primary" style="margin-top:18px;margin-bottom:10px" data-screen="quality">
          Open quality check →
        </button>
        <button class="btn-secondary" data-screen="manager_assign">Reassign bay or technician</button>
      </div>
      ${nav('jobs')}
    </div>`
  },

  quality: {
    title: 'Quality check',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="job">← Job workspace</button>
        <div class="page-eyebrow">Final handoff check</div>
        <div class="page-title">Make it<br>handoff-ready.</div>
        <p class="page-sub">Customer is notified <strong>only after</strong> every required check is complete.</p>
        <div class="check-row">
          <div class="check-box done">✓</div>
          <div class="check-text">Exterior finish inspected</div>
        </div>
        <div class="check-row">
          <div class="check-box done">✓</div>
          <div class="check-text">Interior cleaned</div>
        </div>
        <div class="check-row">
          <div class="check-box done">✓</div>
          <div class="check-text">Before / after photos attached</div>
        </div>
        <button class="btn-primary g" style="margin-top:22px" data-screen="pickup">
          Mark ready &amp; notify customer →
        </button>
      </div>
      ${nav('today')}
    </div>`
  },

  pickup: {
    title: 'Pickup & payment',
    html: `<div class="screen">
      <div class="ws-header">
        <button class="ws-header__back" data-screen="today">← Back to today</button>
        <div class="ws-header__eyebrow">READY FOR PICKUP · PL-1048</div>
        <div class="ws-header__title">Rahul is<br>on his way.</div>
        <div class="ws-header__sub">Notified at 11:20 via WhatsApp</div>
        <div class="ws-tags">
          <span class="ws-tag t-ready">✓ Notified</span>
          <span class="ws-tag">Pickup: 12:00–13:00</span>
        </div>
      </div>
      <div class="content">
        <div class="info-box i-green" style="margin-top:0">
          <span class="info-box__icon">✓</span>
          <div class="info-box__body">
            <strong>Customer confirmed en route.</strong><br>
            WhatsApp delivered · Rahul replied at 11:28.
          </div>
        </div>
        <div class="section-hd">
          <span class="section-hd__title">Payment</span>
          <span class="section-hd__meta" style="color:var(--amber)">UNPAID</span>
        </div>
        <div class="line-item">
          <span class="line-item__name">Premium ceramic coating</span>
          <span class="line-item__price">₹12,500</span>
        </div>
        <div class="total-row">
          <span class="total-row__label">Total due</span>
          <span class="total-row__amount">₹12,500</span>
        </div>
        <button class="btn-primary g" style="margin-bottom:10px" data-screen="closed">
          Record payment &amp; close visit →
        </button>
        <button class="btn-secondary" data-screen="closed">Send invoice &amp; close</button>
      </div>
      ${nav('today')}
    </div>`
  },

  closed: {
    title: 'Visit closed',
    html: `<div class="screen">
      <div class="success-wrap">
        <div class="success-icon">✓</div>
        <div class="page-eyebrow" style="text-align:center;margin-bottom:10px">Visit closed · INV-1048</div>
        <div class="success-title">Ready for<br>the next one.</div>
        <p class="success-sub">₹12,500 recorded from Rahul Menon.<br>Invoice sent to +91 98765 43210.</p>
        <button class="btn-primary" style="margin-bottom:12px" data-screen="today">Back to today</button>
      </div>
      ${nav('today')}
    </div>`
  },

  more: {
    title: 'Workspace',
    html: `<div class="screen">
      <div class="content" style="padding-top:22px">
        <div class="page-eyebrow">Apex Auto Studio</div>
        <div class="page-title" style="font-size:28px;letter-spacing:-.06em;margin-bottom:20px">Workspace</div>
        <div class="list-row" data-screen="fd_customers">
          <div class="list-row__icon">👥</div>
          <div class="list-row__body">
            <div class="list-row__title">Customers</div>
            <div class="list-row__sub">History, vehicles, communication</div>
          </div>
          <span class="list-row__arrow">›</span>
        </div>
        <div class="list-row" data-screen="inventory">
          <div class="list-row__icon">📦</div>
          <div class="list-row__body">
            <div class="list-row__title">Inventory</div>
            <div class="list-row__sub">12 low-stock items need attention</div>
          </div>
          <span class="list-row__badge">12</span>
          <span class="list-row__arrow">›</span>
        </div>
        <div class="list-row" data-screen="staff">
          <div class="list-row__icon">👷</div>
          <div class="list-row__body">
            <div class="list-row__title">Staff &amp; bays</div>
            <div class="list-row__sub">6 of 8 team members on shift</div>
          </div>
          <span class="list-row__arrow">›</span>
        </div>
        <div class="list-row" data-screen="notifications">
          <div class="list-row__icon">🔔</div>
          <div class="list-row__body">
            <div class="list-row__title">Notifications</div>
            <div class="list-row__sub">3 unread updates</div>
          </div>
          <span class="list-row__badge">3</span>
          <span class="list-row__arrow">›</span>
        </div>
        <div class="list-row" data-screen="reports">
          <div class="list-row__icon">📊</div>
          <div class="list-row__body">
            <div class="list-row__title">Reports</div>
            <div class="list-row__sub">Today's revenue, throughput</div>
          </div>
          <span class="list-row__arrow">›</span>
        </div>
      </div>
      ${nav('more')}
    </div>`
  },

  // ── MANAGER: MORE STUB SCREENS ─────────────────────────
  inventory: {
    title: 'Inventory',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="more">← Workspace</button>
        <div class="page-eyebrow">Workshop</div>
        <div class="page-title">Inventory.</div>
        <div class="info-box i-blue" style="margin-top:4px">
          <span class="info-box__icon">ℹ</span>
          <div class="info-box__body">
            <strong>Full inventory is on the web console</strong><br>
            Manage stock, raise purchase orders, and track consumption from the Pitlane web app. Mobile alerts are planned for the next iteration.
          </div>
        </div>
        <div class="section-hd" style="margin-top:20px">
          <span class="section-hd__title">Low stock alerts</span>
          <span class="section-hd__meta">12 ITEMS</span>
        </div>
        <div class="alert-card c-amber">
          <div class="alert-icon">📦</div>
          <div class="alert-body">
            <strong>Ceramic Pro 9H — 2 units left</strong>
            <p>Minimum threshold: 5 units. Reorder recommended.</p>
          </div>
        </div>
        <div class="alert-card c-amber">
          <div class="alert-icon">📦</div>
          <div class="alert-body">
            <strong>PPF film (clear) — 1 roll left</strong>
            <p>Minimum threshold: 3 rolls. Order pending.</p>
          </div>
        </div>
      </div>
      ${nav('more')}
    </div>`
  },

  staff: {
    title: 'Staff & bays',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="more">← Workspace</button>
        <div class="page-eyebrow">Workshop</div>
        <div class="page-title">Staff &amp; bays.</div>
        <div class="info-box i-blue" style="margin-top:4px">
          <span class="info-box__icon">ℹ</span>
          <div class="info-box__body">
            <strong>Full staff management is on the web console</strong><br>
            Shift scheduling, permissions, and pay rates are managed from the Pitlane web app.
          </div>
        </div>
        <div class="section-hd" style="margin-top:20px">
          <span class="section-hd__title">On shift today</span>
          <span class="section-hd__meta">6 OF 8</span>
        </div>
        <div class="list-row">
          <div class="list-row__icon" style="background:var(--green-bg);color:var(--green);font-weight:800;font-size:14px">PR</div>
          <div class="list-row__body">
            <div class="list-row__title">Priya R.</div>
            <div class="list-row__sub">Technician · Bay 02 · Active</div>
          </div>
          <span class="status-pill s-active">Active</span>
        </div>
        <div class="list-row">
          <div class="list-row__icon" style="background:var(--red-bg);color:var(--red);font-weight:800;font-size:14px">AK</div>
          <div class="list-row__body">
            <div class="list-row__title">Arjun K.</div>
            <div class="list-row__sub">Technician · Bay 02 · Active</div>
          </div>
          <span class="status-pill s-active">Active</span>
        </div>
        <div class="list-row">
          <div class="list-row__icon" style="background:var(--blue-bg);color:var(--blue);font-weight:800;font-size:14px">MS</div>
          <div class="list-row__body">
            <div class="list-row__title">Meera S.</div>
            <div class="list-row__sub">Front desk · Reception</div>
          </div>
          <span class="status-pill s-ready">On duty</span>
        </div>
      </div>
      ${nav('more')}
    </div>`
  },

  notifications: {
    title: 'Notifications',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="more">← Workspace</button>
        <div class="page-eyebrow">Updates</div>
        <div class="page-title">Notifications.</div>
        <div class="section-hd" style="margin-top:16px">
          <span class="section-hd__title">Unread</span>
          <span class="section-hd__meta">3 NEW</span>
        </div>
        <div class="alert-card" data-screen="job">
          <div class="alert-icon">✓</div>
          <div class="alert-body">
            <strong>Priya marked step 2 complete</strong>
            <p>Bay 02 · KA 03 MX 4821 · 2 min ago</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-green" data-screen="pickup">
          <div class="alert-icon">🚗</div>
          <div class="alert-body">
            <strong>Vikram Shah confirmed arriving</strong>
            <p>Bay 01 · PPF inspection · 8 min ago</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-amber" data-screen="job">
          <div class="alert-icon">⏱</div>
          <div class="alert-body">
            <strong>Bay 04 past ETA by 40 min</strong>
            <p>PR 7742 · Windshield tint · Auto-generated</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
      </div>
      ${nav('more')}
    </div>`
  },

  reports: {
    title: 'Reports',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="more">← Workspace</button>
        <div class="page-eyebrow">Workshop</div>
        <div class="page-title">Reports.</div>
        <div class="info-box i-blue" style="margin-top:4px">
          <span class="info-box__icon">ℹ</span>
          <div class="info-box__body">
            <strong>Full reports are on the web console</strong><br>
            Revenue trends, staff performance, and throughput analysis are available in the Pitlane web app.
          </div>
        </div>
        <div class="section-hd" style="margin-top:20px">
          <span class="section-hd__title">Today at a glance</span>
        </div>
        <div class="stat-row-light">
          <div class="stat-light-chip">
            <div class="stat-light-chip__num">₹47,500</div>
            <div class="stat-light-chip__label">Revenue today</div>
          </div>
          <div class="stat-light-chip">
            <div class="stat-light-chip__num">06</div>
            <div class="stat-light-chip__label">Jobs done</div>
          </div>
          <div class="stat-light-chip">
            <div class="stat-light-chip__num">3h 10m</div>
            <div class="stat-light-chip__label">Avg duration</div>
          </div>
        </div>
      </div>
      ${nav('more')}
    </div>`
  },

  // ══════════════════════════════════════════════════════
  // FRONT DESK SCREENS
  // Light desk-header · Blue accent · 4-tab nav
  // ══════════════════════════════════════════════════════
  fd_queue: {
    title: 'Queue',
    html: `<div class="screen">
      <div class="desk-header">
        <div class="desk-header__eyebrow">FRONT DESK · TUE 16 DEC</div>
        <div class="desk-header__name">Good morning, Meera.</div>
        <div class="desk-stats">
          <div class="desk-stat">
            <div class="desk-stat__num c-amber">03</div>
            <div class="desk-stat__label">Needs action</div>
          </div>
          <div class="desk-stat">
            <div class="desk-stat__num c-green">01</div>
            <div class="desk-stat__label">Ready pickup</div>
          </div>
          <div class="desk-stat">
            <div class="desk-stat__num">06</div>
            <div class="desk-stat__label">Active jobs</div>
          </div>
        </div>
      </div>
      <div class="content">
        <div class="section-hd" style="margin-top:16px">
          <span class="section-hd__title">Needs your action</span>
          <span class="section-hd__meta">4 ITEMS</span>
        </div>
        <div class="queue-item q-intake" data-screen="capture">
          <div class="queue-item__dot">🚗</div>
          <div class="queue-item__body">
            <div class="queue-item__plate">Walk-in</div>
            <div class="queue-item__service">Customer at reception — no intake yet</div>
            <div class="queue-item__meta">Arrived 2 min ago</div>
          </div>
          <div class="queue-item__right">
            <span class="status-pill s-queued">Intake</span>
          </div>
        </div>
        <div class="queue-item q-approval" data-screen="approval">
          <div class="queue-item__dot">⏱</div>
          <div class="queue-item__body">
            <div class="queue-item__plate">KA 03 MX 4821</div>
            <div class="queue-item__service">Ceramic coating · ₹12,500</div>
            <div class="queue-item__meta">Rahul Menon · Quote sent 22 min ago</div>
          </div>
          <div class="queue-item__right">
            <div class="queue-item__time">22 min</div>
            <span class="status-pill s-waiting">Approval</span>
          </div>
        </div>
        <div class="queue-item q-approval" data-screen="approval">
          <div class="queue-item__dot">⏱</div>
          <div class="queue-item__body">
            <div class="queue-item__plate">KA 07 RA 5566</div>
            <div class="queue-item__service">Engine detailing · ₹7,500</div>
            <div class="queue-item__meta">Deepak Rao · Quote sent 48 min ago</div>
          </div>
          <div class="queue-item__right">
            <div class="queue-item__time" style="color:var(--amber);font-weight:700">48 min</div>
            <span class="status-pill s-waiting">Approval</span>
            <div class="q-escalate-badge">Follow up</div>
          </div>
        </div>
        <div class="queue-item q-collect" data-screen="fd_pickup">
          <div class="queue-item__dot">✓</div>
          <div class="queue-item__body">
            <div class="queue-item__plate">KA 01 AB 9088</div>
            <div class="queue-item__service">PPF inspection · ₹8,000</div>
            <div class="queue-item__meta">Vikram Shah · Ready since 11:30</div>
          </div>
          <div class="queue-item__right">
            <span class="status-pill s-ready">Collect</span>
          </div>
        </div>
        <div class="section-hd" style="margin-top:20px">
          <span class="section-hd__title">In progress</span>
          <span class="section-hd__meta">4 ACTIVE</span>
        </div>
        <div class="job-card">
          <div class="job-card__dot c-red">●</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1048 · BAY 02</div>
            <div class="job-card__plate">KA 03 MX 4821</div>
            <div class="job-card__service">Rahul Menon · Ceramic coating</div>
          </div>
          <div class="job-card__right">
            <div class="job-card__time">2h 15m</div>
            <span class="status-pill s-active">Active</span>
          </div>
        </div>
        <div class="job-card">
          <div class="job-card__dot c-red">●</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1050 · BAY 03</div>
            <div class="job-card__plate">KA 05 NK 1170</div>
            <div class="job-card__service">Neha Kapoor · Full detailing</div>
          </div>
          <div class="job-card__right">
            <div class="job-card__time">1h 05m</div>
            <span class="status-pill s-active">Active</span>
          </div>
        </div>
        <button class="btn-primary" style="margin-top:16px" data-screen="capture">
          + New intake
        </button>
      </div>
      ${fdnav('queue')}
    </div>`
  },

  capture: {
    title: 'Vehicle intake',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="fd_queue">← Queue</button>
        <div class="step-track">
          <div class="step-seg active"></div>
          <div class="step-seg"></div>
          <div class="step-seg"></div>
        </div>
        <div class="step-labels">
          <div class="step-lbl active">01 Intake</div>
          <div class="step-lbl">02 Quote</div>
          <div class="step-lbl">03 Confirm</div>
        </div>
        <div class="page-eyebrow">New work order</div>
        <div class="page-title">Start with<br>the vehicle.</div>
        <p class="page-sub">Scan the plate to instantly pull customer history, prior service notes, and open balances.</p>
        <button class="btn-primary" style="margin-bottom:12px" data-screen="scan">
          <span>◉</span> Scan number plate
        </button>
        <div style="text-align:center;font:500 11px var(--mono);color:var(--ink-3);letter-spacing:.08em;margin:14px 0 10px">OR ENTER MANUALLY</div>
        <div class="field">
          <label class="field-label">Number plate</label>
          <input class="field-input" placeholder="KA 01 XX 0000">
        </div>
        <button class="btn-secondary" style="margin-bottom:12px" data-screen="match">Look up vehicle</button>
        <p style="font-size:12px;color:var(--ink-3);text-align:center">No plate? Search by customer phone instead.</p>
      </div>
      ${fdnav('intake')}
    </div>`
  },

  scan: {
    title: 'Scan plate',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="capture">← Cancel scan</button>
        <div class="page-eyebrow">Plate scan</div>
        <div class="page-title">Point at<br>the plate.</div>
        <div class="camera-view">
          <div class="cam-frame"></div>
          <span class="cam-label">Position plate in frame</span>
        </div>
        <p class="page-sub">Keep the plate level and well-lit. All characters must be readable before capturing.</p>
        <button class="btn-primary" data-screen="match">Capture &amp; find vehicle →</button>
      </div>
      ${fdnav('intake')}
    </div>`
  },

  match: {
    title: 'Vehicle match',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="capture">← Edit intake</button>
        <div class="page-eyebrow">Match found — confirm before continuing</div>
        <div class="page-title">We found<br>this vehicle.</div>
        <div class="match-card">
          <div class="match-vehicle">
            <div>
              <div class="match-plate">KA 03 MX 4821</div>
              <div class="match-vehicle-name">Toyota Camry · Grey · 2021</div>
            </div>
            <span class="match-badge">98% match</span>
          </div>
          <div class="history-row">
            <div class="history-row__label">Owner</div>
            <div class="history-row__val">Rahul Menon · +91 98765 43210</div>
          </div>
          <div class="history-row">
            <div class="history-row__label">Last visit</div>
            <div class="history-row__val">22 Nov 2026 · Ceramic protection</div>
          </div>
          <div class="history-row">
            <div class="history-row__label">Note</div>
            <div class="history-row__val">Prefers WhatsApp updates only</div>
          </div>
        </div>
        <button class="btn-primary" style="margin-bottom:10px" data-screen="quote">Yes, this is the vehicle →</button>
        <button class="btn-secondary" data-screen="newCustomer">No — create new customer record</button>
      </div>
      ${fdnav('intake')}
    </div>`
  },

  quote: {
    title: 'Build quote',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="match">← Vehicle match</button>
        <div class="step-track">
          <div class="step-seg done"></div>
          <div class="step-seg active"></div>
          <div class="step-seg"></div>
        </div>
        <div class="step-labels">
          <div class="step-lbl done">01 Intake</div>
          <div class="step-lbl active">02 Quote</div>
          <div class="step-lbl">03 Confirm</div>
        </div>
        <div class="page-eyebrow">Build quote — Rahul Menon</div>
        <div class="page-title">What does<br>he need?</div>
        <div class="service-row">
          <div class="service-row__check on">✓</div>
          <div class="service-row__body">
            <div class="service-row__name">Premium ceramic coating</div>
            <div class="service-row__sub">2-day service · Exterior full</div>
          </div>
          <div class="service-row__price">₹12,500</div>
        </div>
        <div class="service-row" style="opacity:.6">
          <div class="service-row__check off">+</div>
          <div class="service-row__body">
            <div class="service-row__name">Interior deep clean</div>
            <div class="service-row__sub">Optional add-on</div>
          </div>
          <div class="service-row__price">₹2,500</div>
        </div>
        <div class="total-row">
          <span class="total-row__label">Estimate total<br>before tax</span>
          <span class="total-row__amount">₹12,500</span>
        </div>
        <button class="btn-primary" style="margin-bottom:10px" data-screen="approval">Send for customer approval →</button>
        <button class="btn-link" data-screen="fd_queue">Save as draft</button>
      </div>
      ${fdnav('intake')}
    </div>`
  },

  approval: {
    title: 'Awaiting approval',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="quote">← Edit quote</button>
        <div class="step-track">
          <div class="step-seg done"></div>
          <div class="step-seg done"></div>
          <div class="step-seg active"></div>
        </div>
        <div class="step-labels">
          <div class="step-lbl done">01 Intake</div>
          <div class="step-lbl done">02 Quote</div>
          <div class="step-lbl active">03 Confirm</div>
        </div>
        <div class="page-eyebrow">Customer decision</div>
        <div class="page-title">Waiting on<br>Rahul.</div>
        <div class="info-box i-green">
          <span class="info-box__icon">✓</span>
          <div class="info-box__body">
            <strong>Quote sent via WhatsApp</strong><br>
            Sent at 09:42 · 22 minutes ago · No response yet.
          </div>
        </div>
        <div class="info-box i-amber">
          <span class="info-box__icon">⚠</span>
          <div class="info-box__body">
            <strong>Do not start paid work</strong> until customer approval is recorded.
          </div>
        </div>
        <div class="line-item">
          <span class="line-item__name">Premium ceramic coating</span>
          <span class="line-item__price">₹12,500</span>
        </div>
        <button class="btn-primary" style="margin-top:18px;margin-bottom:10px" data-screen="fd_queue">Record approval →</button>
        <button class="btn-secondary" data-screen="fd_queue">Mark as verbal approval</button>
      </div>
      ${fdnav('intake')}
    </div>`
  },

  newCustomer: {
    title: 'New customer',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="match">← Back to match</button>
        <div class="page-eyebrow">New customer record</div>
        <div class="page-title">Who owns<br>the vehicle?</div>
        <div class="field">
          <label class="field-label">Customer full name</label>
          <input class="field-input" placeholder="Enter full name">
        </div>
        <div class="field">
          <label class="field-label">Mobile number</label>
          <input class="field-input" placeholder="+91 00000 00000" type="tel">
        </div>
        <button class="btn-primary" data-screen="quote">Create record &amp; continue →</button>
      </div>
      ${fdnav('intake')}
    </div>`
  },

  fd_customers: {
    title: 'Customers',
    html: `<div class="screen">
      <div class="content" style="padding-top:22px">
        <div class="section-hd" style="margin-top:0;margin-bottom:16px">
          <span class="section-hd__title">Customers</span>
          <span class="section-hd__meta">247 TOTAL</span>
        </div>
        <div class="search-bar">
          <span class="search-bar__icon">⌕</span>
          <input placeholder="Name, phone or plate…">
        </div>
        <div class="list-row" data-screen="match">
          <div class="list-row__icon" style="background:var(--red-bg);color:var(--red);font-weight:800;font-size:14px">RM</div>
          <div class="list-row__body">
            <div class="list-row__title">Rahul Menon</div>
            <div class="list-row__sub">+91 98765 43210 · KA 03 MX 4821</div>
          </div>
          <span class="status-pill s-active" style="margin-right:6px">Active</span>
          <span class="list-row__arrow">›</span>
        </div>
        <div class="list-row" data-screen="match">
          <div class="list-row__icon" style="background:var(--green-bg);color:var(--green);font-weight:800;font-size:14px">VS</div>
          <div class="list-row__body">
            <div class="list-row__title">Vikram Shah</div>
            <div class="list-row__sub">+91 98001 12345 · KA 01 AB 9088</div>
          </div>
          <span class="status-pill s-ready" style="margin-right:6px">Ready</span>
          <span class="list-row__arrow">›</span>
        </div>
        <div class="list-row" data-screen="match">
          <div class="list-row__icon" style="background:var(--blue-bg);color:var(--blue);font-weight:800;font-size:14px">NK</div>
          <div class="list-row__body">
            <div class="list-row__title">Neha Kapoor</div>
            <div class="list-row__sub">+91 97654 00321 · KA 05 NK 1170</div>
          </div>
          <span class="list-row__arrow">›</span>
        </div>
        <button class="btn-primary" style="margin-top:16px" data-screen="newCustomer">+ Add new customer</button>
      </div>
      ${fdnav('customers')}
    </div>`
  },

  // FD PICKUP — front desk collects payment when customer arrives
  fd_pickup: {
    title: 'Collect payment',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="fd_queue">← Queue</button>
        <div class="page-eyebrow">Customer has arrived</div>
        <div class="page-title">Collect from<br>Vikram.</div>
        <div class="info-box i-green">
          <span class="info-box__icon">✓</span>
          <div class="info-box__body">
            <strong>Vehicle passed quality check</strong><br>
            Manager signed off at 11:20. Before/after photos attached and ready to share.
          </div>
        </div>
        <div class="match-card" style="margin:0 0 18px">
          <div class="match-vehicle">
            <div>
              <div class="match-plate">KA 01 AB 9088</div>
              <div class="match-vehicle-name">Honda City · Silver · 2022</div>
            </div>
            <span class="match-badge">PPF Inspection</span>
          </div>
          <div class="history-row">
            <div class="history-row__label">Customer</div>
            <div class="history-row__val">Vikram Shah · +91 98001 12345</div>
          </div>
          <div class="history-row">
            <div class="history-row__label">Service time</div>
            <div class="history-row__val">3h 40m · Bay 01 · Priya R.</div>
          </div>
        </div>
        <div class="section-hd" style="margin-top:0;margin-bottom:10px">
          <span class="section-hd__title">Payment</span>
          <span class="section-hd__meta" style="color:var(--amber)">UNPAID</span>
        </div>
        <div class="line-item">
          <span class="line-item__name">PPF inspection — full hood</span>
          <span class="line-item__price">₹8,000</span>
        </div>
        <div class="total-row">
          <span class="total-row__label">Total due</span>
          <span class="total-row__amount">₹8,000</span>
        </div>
        <button class="btn-primary g" style="margin-bottom:10px" data-screen="fd_closed">Record payment &amp; close visit →</button>
        <button class="btn-secondary" data-screen="fd_closed">Send invoice via WhatsApp</button>
      </div>
      ${fdnav('queue')}
    </div>`
  },

  // FD CLOSED — front desk success state, routes back to queue
  fd_closed: {
    title: 'Visit closed',
    html: `<div class="screen">
      <div class="success-wrap">
        <div class="success-icon">✓</div>
        <div class="page-eyebrow" style="text-align:center;margin-bottom:10px">Visit closed · INV-1044</div>
        <div class="success-title">Done.<br>Next customer.</div>
        <p class="success-sub">₹8,000 recorded from Vikram Shah.<br>Receipt sent to +91 98001 12345.</p>
        <button class="btn-primary" style="margin-bottom:12px" data-screen="fd_queue">Back to queue</button>
      </div>
      ${fdnav('queue')}
    </div>`
  },

  // ══════════════════════════════════════════════════════
  // TECHNICIAN SCREENS
  // Dark green header · Green accent · 3-tab nav
  // ══════════════════════════════════════════════════════
  tech_home: {
    title: 'My shift',
    html: `<div class="screen">
      <div class="shift-header">
        <div class="shift-header__eyebrow">MY SHIFT · TUE 16 DEC · BAY 02</div>
        <div class="shift-header__name">Priya R.</div>
        <div class="shift-stats">
          <div class="shift-stat">
            <div class="shift-stat__dot s-red"></div>
            <span class="shift-stat__text"><strong>1</strong> active job</span>
          </div>
          <div class="shift-stat">
            <div class="shift-stat__dot s-green"></div>
            <span class="shift-stat__text"><strong>1</strong> done today</span>
          </div>
        </div>
      </div>
      <div class="content">
        <div class="section-hd" style="margin-top:16px">
          <span class="section-hd__title">Active job</span>
        </div>
        <div class="tech-job-card" data-screen="technician">
          <div class="tech-job-card__step">Step 3 of 4 — in progress</div>
          <div class="tech-job-card__task">Apply ceramic<br>coating.</div>
          <div class="tech-job-card__vehicle">
            <span>KA 03 MX 4821</span>
            <span>Bay 02 · PL-1048</span>
          </div>
          <div class="tech-progress">
            <div class="tech-progress__bar">
              <div class="tech-progress__fill" style="width:50%"></div>
            </div>
            <div class="tech-progress__label">2 OF 4 STEPS DONE</div>
          </div>
          <button class="btn-primary g" data-screen="technician">Continue job →</button>
        </div>
        <div class="section-hd" style="margin-top:20px">
          <span class="section-hd__title">Done today</span>
        </div>
        <div class="job-card" style="opacity:.7">
          <div class="job-card__dot c-green">✓</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1044 · BAY 01</div>
            <div class="job-card__plate">KA 01 AB 9088</div>
            <div class="job-card__service">Vikram Shah · PPF inspection</div>
          </div>
          <div class="job-card__right">
            <span class="status-pill s-ready">Done</span>
          </div>
        </div>
      </div>
      ${tnav('home')}
    </div>`
  },

  technician: {
    title: 'Apply coating',
    html: `<div class="screen">
      <div class="task-top">
        <button class="page-back" data-screen="tech_home">← My shift</button>
        <div class="step-bubbles">
          <div class="step-bubble done">✓</div>
          <div class="step-connector done"></div>
          <div class="step-bubble done">✓</div>
          <div class="step-connector done"></div>
          <div class="step-bubble active">3</div>
          <div class="step-connector"></div>
          <div class="step-bubble">4</div>
        </div>
        <div class="task-top__label">Step 3 of 4 — do this now</div>
      </div>
      <div class="task-focus">
        <div class="task-focus__eyebrow">Current task</div>
        <div class="task-focus__title">Apply ceramic<br>coating.</div>
        <div class="task-vehicle-chip">
          <strong>KA 03 MX 4821</strong> · Bay 02 · Rahul Menon
        </div>
        <div class="info-box i-amber" style="margin-top:0">
          <span class="info-box__icon">⚠</span>
          <div class="info-box__body">
            Confirm vehicle is <strong>dry, masked, and dust-free</strong> before starting application.
          </div>
        </div>
        <div class="task-step-row t-done">
          <div class="task-step-row__icon">✓</div>
          <div class="task-step-row__text">Vehicle washed and dried</div>
        </div>
        <div class="task-step-row t-done">
          <div class="task-step-row__icon">✓</div>
          <div class="task-step-row__text">Surface preparation complete</div>
        </div>
        <div class="task-step-row t-active">
          <div class="task-step-row__icon">3</div>
          <div class="task-step-row__text">Apply ceramic coating</div>
          <span class="task-now-badge">NOW</span>
        </div>
        <div class="task-step-row t-pending">
          <div class="task-step-row__icon">4</div>
          <div class="task-step-row__text">Final quality photos</div>
        </div>
        <button class="btn-primary g" style="margin-top:22px;margin-bottom:10px" data-screen="tech_done">
          Mark step done →
        </button>
        <button class="btn-secondary" data-screen="cameraEvidence">
          <span>📷</span> Add photo evidence first
        </button>
      </div>
      ${tnav('home')}
    </div>`
  },

  cameraEvidence: {
    title: 'Photo evidence',
    html: `<div class="screen">
      <div class="task-top">
        <div class="step-bubbles">
          <div class="step-bubble done">✓</div>
          <div class="step-connector done"></div>
          <div class="step-bubble done">✓</div>
          <div class="step-connector done"></div>
          <div class="step-bubble active">3</div>
          <div class="step-connector"></div>
          <div class="step-bubble">4</div>
        </div>
        <div class="task-top__label">Step 3 of 4 — photo evidence required</div>
      </div>
      <div class="task-focus">
        <div class="task-focus__eyebrow">Required evidence</div>
        <div class="task-focus__title">Capture the<br>finish.</div>
        <div class="camera-view">
          <div class="cam-frame"></div>
          <span class="cam-label">Tap to capture</span>
        </div>
        <p class="page-sub">Take a clear photo of the completed panel. This is shared with the customer at pickup.</p>
        <button class="btn-primary g" data-screen="tech_done">Capture &amp; mark done →</button>
        <button class="btn-link" data-screen="technician">Back to task</button>
      </div>
      ${tnav('photo')}
    </div>`
  },

  // TECH DONE — step completion confirmation, routes to next step or home
  tech_done: {
    title: 'Step complete',
    html: `<div class="screen">
      <div class="task-top">
        <div class="step-bubbles">
          <div class="step-bubble done">✓</div>
          <div class="step-connector done"></div>
          <div class="step-bubble done">✓</div>
          <div class="step-connector done"></div>
          <div class="step-bubble done">✓</div>
          <div class="step-connector"></div>
          <div class="step-bubble active">4</div>
        </div>
        <div class="task-top__label">Step 3 complete — 1 step remaining</div>
      </div>
      <div class="task-focus">
        <div class="task-focus__eyebrow">Step marked done</div>
        <div class="task-focus__title">Step 3<br>complete.</div>
        <div class="info-box i-green">
          <span class="info-box__icon">✓</span>
          <div class="info-box__body">
            <strong>Apply ceramic coating — marked done</strong><br>
            Photo evidence saved. 09:58 · Priya R.
          </div>
        </div>
        <div class="assign-section" style="margin-top:0">Up next</div>
        <div class="task-step-row t-active" style="border:1.5px solid var(--divider);border-radius:var(--r-md);padding:13px">
          <div class="task-step-row__icon">4</div>
          <div class="task-step-row__text">Final quality photos</div>
          <span class="task-now-badge">NEXT</span>
        </div>
        <button class="btn-primary g" style="margin-top:22px;margin-bottom:10px" data-screen="technician">
          Start step 4 →
        </button>
        <button class="btn-secondary" data-screen="tech_home">Back to my shift</button>
      </div>
      ${tnav('done')}
    </div>`
  },

  // ══════════════════════════════════════════════════════
  // OWNER / ADMIN SCREENS
  // Near-black pulse header · Gold accent · 3-tab nav
  // ══════════════════════════════════════════════════════
  owner_pulse: {
    title: 'Today',
    html: `<div class="screen">
      <div class="pulse-header">
        <div class="pulse-header__eyebrow">APEX AUTO STUDIO · TUE 16 DEC</div>
        <div class="pulse-revenue-label">Revenue today</div>
        <div class="pulse-revenue"><span class="currency">₹</span>47,500</div>
        <div class="pulse-stats">
          <div class="pulse-chip">
            <div class="pulse-chip__num c-green">06</div>
            <div class="pulse-chip__label">Completed</div>
          </div>
          <div class="pulse-chip">
            <div class="pulse-chip__num c-red">04</div>
            <div class="pulse-chip__label">Active</div>
          </div>
          <div class="pulse-chip">
            <div class="pulse-chip__num c-amber">02</div>
            <div class="pulse-chip__label">At risk</div>
          </div>
        </div>
      </div>
      <div class="content">
        <div class="section-hd" style="margin-top:16px">
          <span class="section-hd__title">Exceptions</span>
          <span class="section-hd__meta">4 ITEMS</span>
        </div>
        <div class="alert-card c-amber" data-screen="owner_alerts">
          <div class="alert-icon">⏱</div>
          <div class="alert-body">
            <strong>1 job running past ETA — Bay 04</strong>
            <p>PR 7742 · Ravi Nair · Windshield tint · +40 min over</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-amber" data-screen="owner_alerts">
          <div class="alert-icon">₹</div>
          <div class="alert-body">
            <strong>₹8,000 payment outstanding</strong>
            <p>Vikram Shah · PPF inspection · Vehicle ready, awaiting collection</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card c-green" data-screen="owner_alerts">
          <div class="alert-icon">✓</div>
          <div class="alert-body">
            <strong>1 vehicle ready for pickup — Bay 01</strong>
            <p>Vikram Shah · AB 9088 · Customer not yet notified</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="alert-card" data-screen="owner_more">
          <div class="alert-icon">📦</div>
          <div class="alert-body">
            <strong>3 inventory items low stock</strong>
            <p>Ceramic Pro 9H, PPF film, Microfibre pads</p>
          </div>
          <div class="alert-arrow">›</div>
        </div>
        <div class="section-hd" style="margin-top:20px">
          <span class="section-hd__title">Floor at a glance</span>
          <span class="section-hd__meta" style="color:var(--gold);cursor:pointer;font-weight:700" data-screen="owner_alerts">SEE DETAIL →</span>
        </div>
        <div class="floor-summary-row">
          <div class="floor-pill fp-active">
            <span class="floor-pill__dot"></span>
            <span>2 active</span>
          </div>
          <div class="floor-pill fp-quality">
            <span class="floor-pill__dot"></span>
            <span>1 quality check</span>
          </div>
          <div class="floor-pill fp-ready">
            <span class="floor-pill__dot"></span>
            <span>1 ready</span>
          </div>
          <div class="floor-pill fp-free">
            <span class="floor-pill__dot"></span>
            <span>2 free</span>
          </div>
        </div>
      </div>
      ${onav('today')}
    </div>`
  },

  owner_alerts: {
    title: 'Alerts',
    html: `<div class="screen">
      <div class="page-top">
        <button class="page-back" data-screen="owner_pulse">← Back</button>
        <div class="page-eyebrow">Floor exceptions</div>
        <div class="page-title">2 jobs<br>overdue.</div>
        <p class="page-sub">Manager has been alerted. These jobs may push into the next shift window.</p>
        <div class="job-card">
          <div class="job-card__dot c-red">⏱</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1050 · BAY 03 · +45 min over ETA</div>
            <div class="job-card__plate">KA 05 NK 1170</div>
            <div class="job-card__service">Neha Kapoor · Full detailing</div>
          </div>
          <div class="job-card__right">
            <span class="status-pill s-active">Active</span>
          </div>
        </div>
        <div class="job-card">
          <div class="job-card__dot c-amber">⏱</div>
          <div class="job-card__body">
            <div class="job-card__meta">PL-1051 · BAY 04 · +20 min over ETA</div>
            <div class="job-card__plate">KA 09 PR 7742</div>
            <div class="job-card__service">Ravi Nair · Windshield tint</div>
          </div>
          <div class="job-card__right">
            <span class="status-pill s-active">Active</span>
          </div>
        </div>
        <div class="info-box i-amber" style="margin-top:4px">
          <span class="info-box__icon">⚠</span>
          <div class="info-box__body">
            Customers for both jobs have <strong>not yet been notified</strong> of the delay.
          </div>
        </div>
        <button class="btn-primary" style="margin-top:4px;margin-bottom:10px" data-screen="owner_pulse">
          Notify both customers →
        </button>
        <button class="btn-secondary" data-screen="owner_pulse">Dismiss</button>
      </div>
      ${onav('alerts')}
    </div>`
  },

  // OWNER MORE — dark, minimal; different content from manager's more
  owner_more: {
    title: 'More',
    html: `<div class="owner-more-screen">
      <div class="owner-more-content">
        <div class="owner-more-eyebrow">APEX AUTO STUDIO</div>
        <div class="owner-more-title">More</div>
        <div class="owner-dark-row">
          <div class="owner-dark-row__icon">⚙</div>
          <div>
            <div class="owner-dark-row__title">Settings</div>
            <div class="owner-dark-row__sub">Shop config, bays, service packages</div>
          </div>
          <span class="owner-dark-row__arrow">›</span>
        </div>
        <div class="owner-dark-row">
          <div class="owner-dark-row__icon">📊</div>
          <div>
            <div class="owner-dark-row__title">Reports</div>
            <div class="owner-dark-row__sub">Revenue, throughput, staff performance</div>
          </div>
          <span class="owner-dark-row__arrow">›</span>
        </div>
        <div class="owner-dark-row">
          <div class="owner-dark-row__icon">👥</div>
          <div>
            <div class="owner-dark-row__title">Team</div>
            <div class="owner-dark-row__sub">Staff, roles, permissions</div>
          </div>
          <span class="owner-dark-row__arrow">›</span>
        </div>
        <div class="owner-dark-row">
          <div class="owner-dark-row__icon">📦</div>
          <div>
            <div class="owner-dark-row__title">Inventory alerts</div>
            <div class="owner-dark-row__sub">3 items low stock</div>
          </div>
          <span style="background:var(--amber-bg);color:var(--amber);font:700 10px var(--mono);padding:3px 8px;border-radius:999px;margin-left:auto;margin-right:12px">3</span>
          <span class="owner-dark-row__arrow">›</span>
        </div>
        <div class="info-box i-blue" style="margin-top:20px">
          <span class="info-box__icon">ℹ</span>
          <div class="info-box__body">
            <strong>Full console on web</strong><br>
            Finance, full reports, staff management, and settings are available in the Pitlane web app.
          </div>
        </div>
      </div>
      ${onav('more')}
    </div>`
  }

};

// ── SHOW + ROUTING ──────────────────────────────────────────
function show(name) {
  const v = views[name] || views.signin;
  app.innerHTML = v.html;
  app.scrollTop = 0;
  if (reviewTitle) reviewTitle.textContent = v.title;

  app.querySelectorAll('[data-screen]').forEach(el =>
    el.addEventListener('click', () => show(el.dataset.screen))
  );

  app.querySelectorAll('[data-role]').forEach(el =>
    el.addEventListener('click', () => setRole(el.dataset.role))
  );
}

function setRole(r) {
  role = r;
  if (roleSwitchLabel) {
    const labels = {
      manager: 'Manager', frontdesk: 'Front desk',
      technician: 'Technician', owner: 'Owner / Admin'
    };
    roleSwitchLabel.textContent = (labels[r] || r) + ' · Change';
  }
  const homeScreens = {
    manager:    'today',
    frontdesk:  'fd_queue',
    technician: 'tech_home',
    owner:      'owner_pulse'
  };
  show(homeScreens[r] || 'signin');
}

// Role switch button always returns to sign-in
roleSwitch.addEventListener('click', () => show('signin'));

// Start at sign-in
show('signin');
