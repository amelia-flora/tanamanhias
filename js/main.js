/**
 * PlantCare – Main JS (main.js)
 * Shared utilities: sidebar toggle, active nav, topbar date, auth guard,
 * logout button, dan notifikasi pengingat otomatis berbasis localStorage.
 * Loaded on every authenticated page.
 */

(function () {
  'use strict';

  const NOTIF_READ_KEY = 'plantcare_notifications_read';
  const NOTIF_BROWSER_PREF_KEY = 'plantcare_notif_browser_pref';
  const NOTIF_BROWSER_SENT_KEY = 'plantcare_notif_browser_sent';

  // ── Safe Storage Helpers (tahan terhadap error file:// atau JSON rusak) ───
  function getStoredUser() {
    try {
      const raw = localStorage.getItem('plantcare_user') || sessionStorage.getItem('plantcare_user');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.email ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function clearStoredUser() {
    try { localStorage.removeItem('plantcare_user'); } catch (e) {}
    try { sessionStorage.removeItem('plantcare_user'); } catch (e) {}
  }

  function logoutUser() {
    clearStoredUser();
    window.location.replace('login.html?logout=1');
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTodayLocalIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function diffDaysFromToday(isoStr) {
    if (!isoStr) return 999;
    const parts = String(isoStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return 999;
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  // ── Auto-set current date in topbar ──────────────────────────────────────
  function setTopbarDate() {
    const el = document.getElementById('topbar-date');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleDateString('id-ID', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  // ── Set active nav item based on current page ─────────────────────────────
  function setActiveNav() {
    const path = window.location.pathname;
    const filename = path.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.remove('active');
      const href = item.getAttribute('href') || '';
      const hrefFile = href.split('/').pop();
      if (
        hrefFile === filename ||
        (filename === '' && hrefFile === 'index.html') ||
        (filename === 'index.html' && hrefFile === 'index.html')
      ) {
        item.classList.add('active');
      }
    });
  }

  // ── Mobile sidebar toggle ─────────────────────────────────────────────────
  function initSidebar() {
    const sidebar   = document.getElementById('sidebar');
    const overlay   = document.getElementById('sidebar-overlay');
    const hamburger = document.getElementById('hamburger-btn');
    if (!sidebar) return;

    function open()  { sidebar.classList.add('open');  overlay && overlay.classList.add('open'); }
    function close() { sidebar.classList.remove('open'); overlay && overlay.classList.remove('open'); }

    hamburger && hamburger.addEventListener('click', () => {
      sidebar.classList.contains('open') ? close() : open();
    });

    overlay && overlay.addEventListener('click', close);

    sidebar.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        if (window.innerWidth <= 768) close();
      });
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 768) close();
    });
  }

  // ── Notifikasi Otomatis (localStorage + deduplication key) ────────────────
  function generateNotifications(user) {
    const plantList = typeof plants !== 'undefined' && Array.isArray(plants) ? plants : [];
    const wateringOverrides = readJsonStorage('plantcare_schedules_watering_v1', {});
    const fertilizingOverrides = readJsonStorage('plantcare_schedules_fertilizing_v1', {});
    const readMap = readJsonStorage(NOTIF_READ_KEY, {});
    const todayIso = getTodayLocalIso();
    const userId = (user && (user.username || user.email)) || 'guest';
    const items = [];

    const checkSchedule = (plant, mode, overrides) => {
      const ov = overrides && overrides[plant.id] ? overrides[plant.id] : null;
      // Lewati bila jadwal sudah ditandai selesai hari ini
      if (ov && ov.completedDate === todayIso) return;

      const nextDate = ov && ov.nextDate
        ? ov.nextDate
        : (mode === 'watering' ? plant.nextWateringDate : plant.nextFertilizingDate);

      const diff = diffDaysFromToday(nextDate);
      if (diff > 0) return;

      const triggerType = diff < 0 ? 'overdue' : 'due-today';
      const dedupKey = `${userId}|${plant.id}|${mode}|${triggerType}|${todayIso}`;
      const isWatering = mode === 'watering';
      const actionLabel = isWatering ? 'disiram' : 'dipupuk';
      const modeLabel = isWatering ? 'Penyiraman' : 'Pemupukan';
      const message = diff < 0
        ? `${plant.name} terlambat ${actionLabel} ${Math.abs(diff)} hari (jadwal ${nextDate}).`
        : `${plant.name} dijadwalkan untuk ${actionLabel} hari ini.`;

      items.push({
        dedupKey,
        plantId: plant.id,
        plantName: plant.name,
        plantImage: plant.image || 'assets/images/monstera.jpg',
        mode,
        modeLabel,
        triggerType,
        diff,
        href: isWatering ? 'watering.html' : 'fertilizing.html',
        title: isWatering ? `Waktunya Menyiram` : `Waktunya Memupuk`,
        message,
        isRead: Boolean(readMap[dedupKey]),
      });
    };

    plantList.forEach(p => {
      checkSchedule(p, 'watering', wateringOverrides);
      checkSchedule(p, 'fertilizing', fertilizingOverrides);
    });

    // Urutkan: belum dibaca dulu -> terlambat paling lama -> jatuh hari ini
    items.sort((a, b) => {
      if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
      if (a.diff !== b.diff) return a.diff - b.diff;
      return a.plantName.localeCompare(b.plantName, 'id');
    });

    return items;
  }

  function markNotificationsRead(keys) {
    const readMap = readJsonStorage(NOTIF_READ_KEY, {});
    const now = Date.now();
    keys.forEach(k => { readMap[k] = now; });

    // Bersihkan kunci lama (> 14 hari) agar localStorage tetap ringan
    const cutoff = now - (14 * 86400000);
    Object.keys(readMap).forEach(k => {
      if (typeof readMap[k] === 'number' && readMap[k] < cutoff) {
        delete readMap[k];
      }
    });
    writeJsonStorage(NOTIF_READ_KEY, readMap);
  }

  function maybeShowBrowserNotification(items) {
    if (!('Notification' in window)) return;
    if (localStorage.getItem(NOTIF_BROWSER_PREF_KEY) !== '1') return;
    if (Notification.permission !== 'granted') return;

    const unread = items.filter(i => !i.isRead);
    if (!unread.length) return;

    const sentMap = readJsonStorage(NOTIF_BROWSER_SENT_KEY, {});
    const fresh = unread.filter(i => !sentMap[i.dedupKey]);
    if (!fresh.length) return;

    const first = fresh[0];
    const body = fresh.length === 1
      ? first.message
      : `Ada ${fresh.length} pengingat perawatan tanaman (${first.plantName}, dll).`;

    try {
      const notif = new Notification('PlantCare · Pengingat Perawatan', {
        body,
        icon: 'assets/images/logo.svg',
      });
      notif.onclick = () => {
        window.focus();
        window.location.href = first.href;
      };
      fresh.forEach(i => { sentMap[i.dedupKey] = Date.now(); });
      writeJsonStorage(NOTIF_BROWSER_SENT_KEY, sentMap);
    } catch (e) {}
  }

  function initNotifications(user) {
    const topbarRight = document.querySelector('.topbar-right');
    if (!topbarRight || document.getElementById('notif-wrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'notif-wrap';
    wrap.className = 'notif-wrap';
    wrap.innerHTML = `
      <button type="button" class="notif-bell-btn" id="notif-bell-btn" aria-label="Notifikasi perawatan" title="Notifikasi perawatan">
        <i class="bi bi-bell-fill"></i>
        <span class="notif-badge" id="notif-badge">0</span>
      </button>
      <div class="notif-panel" id="notif-panel" role="dialog" aria-label="Daftar notifikasi">
        <div class="notif-panel-header">
          <div class="notif-panel-title">
            <i class="bi bi-bell-fill" style="color:var(--primary-green)"></i>
            Notifikasi Perawatan
          </div>
          <button type="button" class="notif-read-all-btn" id="notif-read-all-btn">Tandai semua dibaca</button>
        </div>
        <div class="notif-browser-bar" id="notif-browser-bar" style="display:none;">
          <span id="notif-browser-label">Pop-up browser</span>
          <button type="button" class="notif-browser-btn" id="notif-browser-btn">Aktifkan</button>
        </div>
        <div class="notif-list" id="notif-list"></div>
        <div class="notif-panel-footer">
          <a href="watering.html"><i class="bi bi-droplet-fill"></i> Jadwal Siram</a>
          <a href="fertilizing.html"><i class="bi bi-moisture"></i> Jadwal Pupuk</a>
        </div>
      </div>
    `;

    // Sisipkan sebelum profil user di topbar
    const topbarUser = topbarRight.querySelector('.topbar-user');
    if (topbarUser) {
      topbarRight.insertBefore(wrap, topbarUser);
    } else {
      topbarRight.appendChild(wrap);
    }

    const bellBtn = document.getElementById('notif-bell-btn');
    const badgeEl = document.getElementById('notif-badge');
    const panelEl = document.getElementById('notif-panel');
    const listEl = document.getElementById('notif-list');
    const readAllBtn = document.getElementById('notif-read-all-btn');
    const browserBar = document.getElementById('notif-browser-bar');
    const browserLabel = document.getElementById('notif-browser-label');
    const browserBtn = document.getElementById('notif-browser-btn');

    let currentItems = [];

    function updateBrowserBar() {
      if (!('Notification' in window) || !browserBar) return;
      browserBar.style.display = 'flex';
      const enabled = localStorage.getItem(NOTIF_BROWSER_PREF_KEY) === '1' && Notification.permission === 'granted';
      if (enabled) {
        browserLabel.textContent = 'Pop-up browser aktif';
        browserBtn.textContent = 'Nonaktifkan';
        browserBtn.classList.add('enabled');
      } else if (Notification.permission === 'denied') {
        browserLabel.textContent = 'Izin notifikasi diblokir browser';
        browserBtn.textContent = 'Diblokir';
        browserBtn.disabled = true;
      } else {
        browserLabel.textContent = 'Tampilkan pop-up di browser';
        browserBtn.textContent = 'Aktifkan';
        browserBtn.classList.remove('enabled');
      }
    }

    function renderNotifications(allowPopup) {
      currentItems = generateNotifications(user);
      const unreadCount = currentItems.filter(i => !i.isRead).length;

      badgeEl.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badgeEl.classList.toggle('show', unreadCount > 0);
      readAllBtn.style.visibility = unreadCount > 0 ? 'visible' : 'hidden';

      if (!currentItems.length) {
        listEl.innerHTML = `
          <div class="notif-empty">
            <i class="bi bi-check-circle-fill"></i>
            <strong>Semua perawatan beres!</strong><br>
            Tidak ada tanaman yang terlambat atau jatuh tempo hari ini.
          </div>
        `;
      } else {
        listEl.innerHTML = currentItems.map(item => `
          <a href="${item.href}" class="notif-item ${item.isRead ? '' : 'unread'}" data-dedup-key="${escapeHtml(item.dedupKey)}">
            <img class="notif-thumb" src="${escapeHtml(item.plantImage)}" alt="${escapeHtml(item.plantName)}" onerror="this.src='assets/images/monstera.jpg'">
            <div class="notif-body">
              <div class="notif-title-row">
                <span class="notif-item-title">${escapeHtml(item.plantName)}</span>
                ${item.isRead ? '' : '<span class="notif-dot" title="Belum dibaca"></span>'}
              </div>
              <div class="notif-item-msg">${escapeHtml(item.message)}</div>
              <div class="notif-meta">
                <span class="notif-tag ${item.triggerType}">
                  <i class="bi ${item.triggerType === 'overdue' ? 'bi-exclamation-circle-fill' : 'bi-clock-fill'}"></i>
                  ${item.triggerType === 'overdue' ? 'Terlambat' : 'Jatuh Hari Ini'}
                </span>
                <span class="notif-tag mode">
                  <i class="bi ${item.mode === 'watering' ? 'bi-droplet-fill' : 'bi-moisture'}"></i>
                  ${item.modeLabel}
                </span>
              </div>
            </div>
          </a>
        `).join('');
      }

      updateBrowserBar();
      if (allowPopup) {
        maybeShowBrowserNotification(currentItems);
      }
    }

    bellBtn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = !panelEl.classList.contains('open');
      panelEl.classList.toggle('open', willOpen);
      bellBtn.classList.toggle('active', willOpen);
      if (willOpen) renderNotifications(false);
    });

    panelEl.addEventListener('click', e => {
      const itemEl = e.target.closest('.notif-item');
      if (itemEl && itemEl.dataset.dedupKey) {
        markNotificationsRead([itemEl.dataset.dedupKey]);
      }
    });

    readAllBtn.addEventListener('click', e => {
      e.stopPropagation();
      const unreadKeys = currentItems.filter(i => !i.isRead).map(i => i.dedupKey);
      if (unreadKeys.length) {
        markNotificationsRead(unreadKeys);
        renderNotifications(false);
      }
    });

    browserBtn.addEventListener('click', async e => {
      e.stopPropagation();
      if (!('Notification' in window)) return;
      if (localStorage.getItem(NOTIF_BROWSER_PREF_KEY) === '1') {
        localStorage.setItem(NOTIF_BROWSER_PREF_KEY, '0');
        updateBrowserBar();
        return;
      }
      const perm = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (perm === 'granted') {
        localStorage.setItem(NOTIF_BROWSER_PREF_KEY, '1');
        updateBrowserBar();
        maybeShowBrowserNotification(currentItems);
      } else {
        updateBrowserBar();
      }
    });

    document.addEventListener('click', e => {
      if (!wrap.contains(e.target)) {
        panelEl.classList.remove('open');
        bellBtn.classList.remove('active');
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        panelEl.classList.remove('open');
        bellBtn.classList.remove('active');
      }
    });

    // Segarkan otomatis jika data berubah di tab lain atau setelah aksi selesai jadwal
    window.addEventListener('storage', () => renderNotifications(false));
    document.addEventListener('click', e => {
      if (e.target.closest('[data-action="toggle-complete"], #btn-hapus-confirm, #btn-simpan, .sc-btn-save')) {
        setTimeout(() => renderNotifications(false), 150);
      }
    });

    window.PlantCareNotif = {
      refresh: () => renderNotifications(false),
    };

    renderNotifications(true);
  }

  // ── Render user info & tombol Logout di sidebar + topbar ──────────────────
  function initUserAndLogout(user) {
    if (!user) return;

    const roleEl = document.querySelector('.sidebar-user .user-role');
    if (roleEl && user.email) {
      roleEl.textContent = user.email;
    }

    const sidebarFooter = document.querySelector('.sidebar-footer');
    if (sidebarFooter && !document.getElementById('btn-logout-sidebar')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-logout-sidebar';
      btn.className = 'btn-logout';
      btn.innerHTML = '<i class="bi bi-box-arrow-right"></i><span>Keluar</span>';
      btn.addEventListener('click', logoutUser);
      sidebarFooter.appendChild(btn);
    }
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    const currentUser = getStoredUser();
    const isLoginPage = window.location.pathname.endsWith('login.html');

    if (!currentUser && !isLoginPage) {
      window.location.replace('login.html');
      return;
    }

    setTopbarDate();
    setActiveNav();
    initSidebar();
    initNotifications(currentUser);
    initUserAndLogout(currentUser);
  });
})();
