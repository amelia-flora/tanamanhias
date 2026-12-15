/**
 * PlantCare – Main JS (main.js)
 * Shared utilities: sidebar toggle, active nav, topbar date, auth guard, and logout.
 * Loaded on every authenticated page.
 */

(function () {
  'use strict';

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

    // Close on nav item click on mobile
    sidebar.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        if (window.innerWidth <= 768) close();
      });
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 768) close();
    });
  }

  // ── Render user info & tombol Logout di sidebar + topbar ──────────────────
  function initUserAndLogout(user) {
    if (!user) return;

    // Perbarui label peran/email di sidebar footer
    const roleEl = document.querySelector('.sidebar-user .user-role');
    if (roleEl && user.email) {
      roleEl.textContent = user.email;
    }

    // Tambahkan tombol Keluar di sidebar footer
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

    // Tambahkan tombol Keluar di topbar kanan
    const topbarRight = document.querySelector('.topbar-right');
    if (topbarRight && !document.getElementById('btn-logout-topbar')) {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'btn-logout-topbar';
      topBtn.className = 'topbar-logout-btn';
      topBtn.title = 'Keluar dari akun';
      topBtn.setAttribute('aria-label', 'Keluar dari akun');
      topBtn.innerHTML = '<i class="bi bi-box-arrow-right"></i><span>Keluar</span>';
      topBtn.addEventListener('click', logoutUser);
      topbarRight.appendChild(topBtn);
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
    initUserAndLogout(currentUser);
  });
})();
