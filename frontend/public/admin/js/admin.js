/**
 * Enterprise Admin Application Coordinator
 * Connects AdminService with AdminUIManager and manages event delegation
 */

function loadAdminScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.head.appendChild(script);
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    if (!window.adminService) await loadAdminScript('js/admin.service.js');
    if (!window.adminUI) await loadAdminScript('js/admin.ui.js');
    await initializeAdminApp();
  } catch (err) {
    console.error('Failed to initialize admin app:', err);
  }
});

async function initializeAdminApp() {
  window.adminUI.setupTabNavigation();
  window.adminUI.setupUploadHandlers();
  setupAuthHandlers();
  setupFormSubmissions();
  setupTableEventDelegation();
  setupQrGenerator();
  setupGalleryPreviewModal();
  setupGalleryTableDragDrop();

  // Check login state
  const authRes = await window.adminService.checkAuth();
  if (authRes.success && authRes.data && authRes.data.admin) {
    window.adminUI.showAdminApp(authRes.data.admin);
    await refreshAdminData();
  } else {
    if (window.adminService) window.adminService.removeToken();
    window.adminUI.showLoginScreen();
  }
}

async function refreshAdminData() {
  const res = await window.adminService.getContent();
  if (res.success && res.data) {
    window.adminUI.populateForms(res.data);
    window.adminUI.populateTables(res.data);

    // Update stats
    const setStat = (id, count) => {
      const el = document.getElementById(id);
      if (el) el.innerText = count;
    };
    const blogSectorSet = new Set(['education', 'health', 'sports', 'leadership', 'politics', 'initiatives']);
    const blogTopicsCount = (res.data.sectorInitiatives || []).filter(s => blogSectorSet.has(window.adminUI.normalizeSectorKey(s.sector))).length;
    setStat('statSectorTopics', blogTopicsCount);
    setStat('statInitiatives', (res.data.initiativePillars || []).filter(p => p && p.active !== false).length);
    setStat('statGallery', res.data.gallery ? res.data.gallery.length : 0);
  }

  // Load Contact Messages
  const msgRes = await window.adminService.getMessages();
  if (msgRes.success && msgRes.data) {
    const el = document.getElementById('statMessages');
    if (el) el.innerText = msgRes.data.length;
    window.adminUI.renderMessagesTable(msgRes.data);
  }
}

// 1. Auth & Security Handlers
function setupAuthHandlers() {
  const loginForm = document.getElementById('adminLoginForm') || document.getElementById('loginForm');
  const loginUserEl = document.getElementById('loginUsername');
  const loginPassEl = document.getElementById('loginPassword');
  const loginPwToggleBtn = loginForm ? loginForm.querySelector('.pwToggleBtn[data-pw-toggle="loginPassword"]') : null;
  const loginSubmitBtn = document.getElementById('loginSubmitBtn') || (loginForm ? loginForm.querySelector('button[type="submit"]') : null);
  const loginBanner = document.getElementById('loginFeedbackBanner');
  const loginIconEl = document.getElementById('loginFeedbackIcon');
  const loginTextEl = document.getElementById('loginFeedbackText');
  const watchEl = document.getElementById('loginCountdownWatch');
  const watchMinEl = document.getElementById('loginCountdownMin');
  const watchSecEl = document.getElementById('loginCountdownSec');

  const LOGIN_LOCKOUT_STORAGE_KEY = 'kt_admin_login_lockout_until';
  let lockoutTimerId = null;
  let lastRenderedSec = -1;

  function setLoginBanner(state, text, showTimer = false) {
    if (!loginBanner) return;
    loginBanner.classList.remove('is-warning', 'is-locked', 'is-ready');
    if (!text) {
      loginBanner.style.display = 'none';
      if (watchEl) watchEl.style.display = 'none';
      return;
    }
    if (state) loginBanner.classList.add(state);
    if (loginIconEl) loginIconEl.textContent = state === 'is-ready' ? '✓' : '!';
    if (loginTextEl) loginTextEl.textContent = text;
    if (watchEl) watchEl.style.display = showTimer ? 'inline-flex' : 'none';
    loginBanner.style.display = 'block';
  }

  function setLoginInputsLocked(locked) {
    if (loginForm) loginForm.classList.toggle('is-login-locked', locked);
    if (loginUserEl) loginUserEl.disabled = locked;
    if (loginPassEl) loginPassEl.disabled = locked;
    if (loginPwToggleBtn) loginPwToggleBtn.disabled = locked;
    if (loginSubmitBtn) {
      loginSubmitBtn.disabled = locked;
      loginSubmitBtn.innerHTML = locked ? 'Login Temporarily Locked' : 'Login to Dashboard &rarr;';
    }
  }

  function clearLoginLockoutState(showUnlockedBanner = false) {
    if (lockoutTimerId) {
      clearInterval(lockoutTimerId);
      lockoutTimerId = null;
    }
    lastRenderedSec = -1;
    try { localStorage.removeItem(LOGIN_LOCKOUT_STORAGE_KEY); } catch (e) {}
    setLoginInputsLocked(false);
    if (showUnlockedBanner) {
      setLoginBanner('is-ready', 'Cooldown over — you can try again.', false);
      if (loginPassEl) {
        loginPassEl.value = '';
        loginPassEl.focus();
      }
    }
  }

  function startLoginLockoutCountdown(retryAfterSeconds = 60) {
    const durationSec = Math.max(1, Number(retryAfterSeconds) || 60);
    const lockedUntilMs = Date.now() + durationSec * 1000;

    try { localStorage.setItem(LOGIN_LOCKOUT_STORAGE_KEY, String(lockedUntilMs)); } catch (e) {}
    if (lockoutTimerId) {
      clearInterval(lockoutTimerId);
      lockoutTimerId = null;
    }
    lastRenderedSec = -1;

    setLoginInputsLocked(true);
    setLoginBanner('is-locked', 'Too many failed attempts. Try after', true);

    const renderTick = () => {
      const remainingMs = Math.max(0, lockedUntilMs - Date.now());
      // Display 00:59 .. 00:01 .. 00:00 reverse watch cleanly
      const displaySecs = remainingMs <= 0 ? 0 : Math.min(durationSec, Math.floor(Math.max(0, remainingMs - 1) / 1000));
      const minsStr = String(Math.floor(displaySecs / 60)).padStart(2, '0');
      const secsStr = String(displaySecs % 60).padStart(2, '0');

      if (displaySecs !== lastRenderedSec) {
        lastRenderedSec = displaySecs;
        if (watchMinEl) watchMinEl.textContent = minsStr;
        if (watchSecEl) {
          watchSecEl.classList.remove('is-tick');
          void watchSecEl.offsetWidth;
          watchSecEl.textContent = secsStr;
          watchSecEl.classList.add('is-tick');
        }
      }

      if (remainingMs <= 0) {
        clearLoginLockoutState(true);
      }
    };

    renderTick();
    lockoutTimerId = setInterval(renderTick, 150);
  }

  // Restore active lockout cleanly across refreshes
  (async function syncInitialLockoutStatus() {
    try {
      const statusRes = await window.adminService.getLoginStatus();
      if (statusRes && statusRes.success && statusRes.data) {
        if (statusRes.data.locked && statusRes.data.retryAfterSeconds > 0) {
          startLoginLockoutCountdown(statusRes.data.retryAfterSeconds);
          return;
        }
        try { localStorage.removeItem(LOGIN_LOCKOUT_STORAGE_KEY); } catch (e) {}
      }
    } catch (e) {}

    try {
      const storedUntil = Number(localStorage.getItem(LOGIN_LOCKOUT_STORAGE_KEY) || '0');
      if (storedUntil > Date.now()) {
        const remSec = Math.ceil((storedUntil - Date.now()) / 1000);
        startLoginLockoutCountdown(remSec);
      } else {
        localStorage.removeItem(LOGIN_LOCKOUT_STORAGE_KEY);
      }
    } catch (e) {}
  })();

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (loginForm.classList.contains('is-login-locked')) return;

      const username = window.adminUI.getVal('loginUsername');
      const password = window.adminUI.getVal('loginPassword');

      setLoginBanner('', '', false);
      if (loginSubmitBtn) {
        loginSubmitBtn.disabled = true;
        loginSubmitBtn.textContent = 'Verifying...';
      }

      const res = await window.adminService.login(username, password);

      if (res && res.success && res.data && res.data.admin) {
        clearLoginLockoutState(false);
        setLoginBanner('', '', false);
        window.adminUI.showAdminApp(res.data.admin);
        await refreshAdminData();
        return;
      }

      const lockData = res && res.data ? res.data : {};
      const errMsg = (res && res.message) || 'Invalid username or password.';

      if (lockData.locked === true || (res && res.statusCode === 429)) {
        const waitSecs = Number(lockData.retryAfterSeconds) || 60;
        startLoginLockoutCountdown(waitSecs);
      } else {
        setLoginInputsLocked(false);
        const rem = typeof lockData.remainingAttempts === 'number' ? lockData.remainingAttempts : null;
        const shortMsg = rem !== null
          ? `Invalid password — ${rem} ${rem === 1 ? 'attempt' : 'attempts'} left`
          : errMsg;
        setLoginBanner('is-warning', shortMsg, false);
        if (loginPassEl) loginPassEl.focus();
      }
    });
  }

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await window.adminService.logout();
      window.adminUI.showLoginScreen();
    });
  }

  // Reusable Password Visibility Toggle Controls (Login & Change Password Modal)
  const EYE_SHOW_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  const EYE_HIDE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

  function syncPwToggleBtn(btn, isVisible) {
    const targetId = btn.getAttribute('data-pw-toggle');
    const input = targetId ? document.getElementById(targetId) : null;
    if (input) input.type = isVisible ? 'text' : 'password';
    btn.innerHTML = isVisible ? EYE_HIDE_SVG : EYE_SHOW_SVG;
    btn.setAttribute('aria-pressed', String(isVisible));
    btn.setAttribute('aria-label', isVisible ? 'Hide password' : 'Show password');
    btn.setAttribute('title', isVisible ? 'Hide password' : 'Show password');
  }

  function resetModalPasswordVisibility() {
    document.querySelectorAll('#changePasswordModal [data-pw-toggle]').forEach(btn => syncPwToggleBtn(btn, false));
  }

  document.querySelectorAll('[data-pw-toggle]').forEach(btn => {
    syncPwToggleBtn(btn, false);
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-pw-toggle');
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      syncPwToggleBtn(btn, input.type === 'password');
    });
  });

  // Change Password Modal Controls
  const pwdModal = document.getElementById('changePasswordModal');
  const openPwdBtn = document.getElementById('btnOpenChangePassword');
  const closePwdBtn = document.getElementById('btnCloseChangePasswordModal');
  const cancelPwdBtn = document.getElementById('btnCancelChangePassword');
  const pwdForm = document.getElementById('changePasswordForm');

  const openModal = () => {
    if (pwdModal) pwdModal.style.display = 'flex';
    if (pwdForm) pwdForm.reset();
    resetModalPasswordVisibility();
  };

  const closeModal = () => {
    if (pwdModal) pwdModal.style.display = 'none';
    resetModalPasswordVisibility();
  };

  if (openPwdBtn) openPwdBtn.addEventListener('click', openModal);
  if (closePwdBtn) closePwdBtn.addEventListener('click', closeModal);
  if (cancelPwdBtn) cancelPwdBtn.addEventListener('click', closeModal);

  if (pwdModal) {
    pwdModal.addEventListener('click', (e) => {
      if (e.target === pwdModal) closeModal();
    });
  }

  if (pwdForm) {
    pwdForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = window.adminUI.getVal('currentAdminPassword');
      const newPassword = window.adminUI.getVal('newAdminPassword');
      const confirmPassword = window.adminUI.getVal('confirmAdminPassword');

      if (newPassword !== confirmPassword) {
        window.adminUI.showToast('New passwords do not match. Please verify and try again.');
        return;
      }

      if (newPassword.length < 8) {
        window.adminUI.showToast('New password must be at least 8 characters long.');
        return;
      }

      const res = await window.adminService.changePassword(currentPassword, newPassword);
      if (res.success) {
        window.adminUI.showToast('Password changed successfully!');
        closeModal();
        pwdForm.reset();
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error updating password.');
      }
    });
  }
}

// 2. Settings & Entity Form Submissions
function setupFormSubmissions() {
  // Visibility Form
  const saveVisHandler = async () => {
    const sectionVisibility = {
      hero: window.adminUI.getCheckbox('visHero'),
      keyHighlights: window.adminUI.getCheckbox('visKeyHighlights'),
      meetKunal: window.adminUI.getCheckbox('visMeetKunal'),
      initiatives: window.adminUI.getCheckbox('visInitiatives'),
      bjym: window.adminUI.getCheckbox('visBjym'),
      gallery: window.adminUI.getCheckbox('visGallery'),
      sectorLinks: window.adminUI.getCheckbox('visSectorLinks'),
      reportCard: window.adminUI.getCheckbox('visReportCard'),
      contact: window.adminUI.getCheckbox('visContact'),
      footer: window.adminUI.getCheckbox('visFooter')
    };

    const res = await window.adminService.updateSettings({ sectionVisibility });
    if (res.success) {
      window.adminUI.showToast('Section visibility updated! Deactivated sections are now hidden on the live website.');
      await refreshAdminData();
    } else {
      window.adminUI.showToast(res.message || 'Failed to update section visibility');
    }
  };

  const btnSaveVis = document.getElementById('btnSaveVisibility');
  if (btnSaveVis) btnSaveVis.addEventListener('click', saveVisHandler);

  const visForm = document.getElementById('visibilityForm');
  if (visForm) visForm.addEventListener('submit', (e) => { e.preventDefault(); saveVisHandler(); });

  // Settings Form
  const settingsForm = document.getElementById('settingsForm');
  if (settingsForm) {
    settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailEl = document.getElementById('settingContactEmail');
      const phoneEl = document.getElementById('settingContactPhone');

      // Validate required fields cleanly
      const requiredIds = ['settingCandidateName', 'settingDesignation', 'settingVotesCount', 'settingVotesDescription', 'settingShortBio'];
      let firstInvalid = null;
      requiredIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          if (!el.value.trim()) {
            window.adminUI.showUploadFieldError(el, 'This field is required.');
            if (!firstInvalid) firstInvalid = el;
          } else {
            window.adminUI.clearUploadFieldError(el);
          }
        }
      });

      const emailErr = window.adminUI.validateContactEmail(emailEl ? emailEl.value : '');
      if (emailEl) {
        emailEl.dataset.touchedValidation = '1';
        if (emailErr) {
          window.adminUI.showUploadFieldError(emailEl, emailErr);
          if (!firstInvalid) firstInvalid = emailEl;
        } else {
          window.adminUI.clearUploadFieldError(emailEl);
        }
      }

      const phoneErr = window.adminUI.validateContactPhone(phoneEl ? phoneEl.value : '');
      if (phoneEl) {
        phoneEl.dataset.touchedValidation = '1';
        if (phoneErr) {
          window.adminUI.showUploadFieldError(phoneEl, phoneErr);
          if (!firstInvalid) firstInvalid = phoneEl;
        } else {
          window.adminUI.clearUploadFieldError(phoneEl);
        }
      }

      if (firstInvalid) {
        firstInvalid.focus();
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const payload = {
        candidateName: window.adminUI.getVal('settingCandidateName'),
        designation: window.adminUI.getVal('settingDesignation'),
        votesCount: window.adminUI.getVal('settingVotesCount'),
        votesDescription: window.adminUI.getVal('settingVotesDescription'),
        shortBio: window.adminUI.getVal('settingShortBio'),
        contactEmail: window.adminUI.getVal('settingContactEmail'),
        contactPhone: window.adminUI.getVal('settingContactPhone'),
        officeAddress: window.adminUI.getVal('settingOfficeAddress'),
        whatsappChannel: window.adminUI.getVal('settingWhatsappChannel'),
        bjpLogo: window.adminUI.getVal('settingBjpLogoPath'),
        candidateLogo: window.adminUI.getVal('settingCandLogoPath'),
        whatsappQrCode: window.adminUI.getVal('settingWhatsappQrPath'),
        subpageHeaderBanner: window.adminUI.getVal('settingSubpageBannerPath'),
        instagramUrl: window.adminUI.getVal('settingInstagramUrl'),
        facebookUrl: window.adminUI.getVal('settingFacebookUrl'),
        youtubeUrl: window.adminUI.getVal('settingYoutubeUrl'),
        linkedinUrl: window.adminUI.getVal('settingLinkedinUrl'),
        twitterUrl: window.adminUI.getVal('settingTwitterUrl')
      };

      const res = await window.adminService.updateSettings(payload);
      if (res.success) {
        window.adminUI.showToast('Header & Branding settings updated successfully!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Failed to update settings');
      }
    });
  }

  // Hero Form
  const heroForm = document.getElementById('heroForm');
  if (heroForm) {
    heroForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const headlineEl = document.getElementById('heroHeadlineInput');
      const bioEl = document.getElementById('heroBioInput');
      const headlineErr = window.adminUI.validateHeroHeadline(headlineEl ? headlineEl.value : '');
      const bioErr = window.adminUI.validateHeroBio(bioEl ? bioEl.value : '');
      if (headlineErr || bioErr) {
        if (headlineEl) headlineEl.dataset.touchedValidation = '1';
        if (bioEl) bioEl.dataset.touchedValidation = '1';
        window.adminUI.updateHeroValidationState({ showInvalid: true });
        window.adminUI.showToast(headlineErr || bioErr, 'error');
        const firstBad = headlineErr ? headlineEl : bioEl;
        if (firstBad) firstBad.focus();
        return;
      }

      const payload = {
        headline: window.adminUI.getVal('heroHeadlineInput'),
        heroBio: window.adminUI.getVal('heroBioInput'),
        heroPortrait: window.adminUI.getVal('heroPortraitPath'),
        heroBackground: window.adminUI.getVal('heroBgPath'),
        reportCardPdf: window.adminUI.getVal('reportCardPdfPath')
      };

      const res = await window.adminService.updateHero(payload);
      if (res.success) {
        window.adminUI.showToast('Hero banner saved successfully!', 'success');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Failed to update hero section', 'error');
      }
    });
  }

  // Highlights Section Header Form
  const hlSecForm = document.getElementById('highlightSectionForm');
  if (hlSecForm) {
    hlSecForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        keyHighlightsHeading: window.adminUI.getVal('hlSectionHeadingInput'),
        keyHighlightsImage: window.adminUI.getVal('hlSectionImgPath')
      };
      const res = await window.adminService.updateSettings(payload);
      if (res.success) {
        window.adminUI.showToast('Key Highlights Section header updated!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving highlights section header');
      }
    });
  }

  // Highlights Card Form
  const hlForm = document.getElementById('highlightForm');
  if (hlForm) {
    hlForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleEl = document.getElementById('highlightTitle');
      const descEl = document.getElementById('highlightDesc');
      const donateEl = document.getElementById('highlightDonateUrl');
      const rawTitle = titleEl ? titleEl.value : '';
      const rawDesc = descEl ? descEl.value : '';
      const rawDonate = donateEl ? donateEl.value : '';

      const titleErr = window.adminUI.validateHighlightTitle(rawTitle);
      const descErr = window.adminUI.validateHighlightDesc(rawDesc);
      const donateErr = window.adminUI.validateHighlightDonateUrl(rawDonate);
      if (titleErr || descErr || donateErr) {
        if (titleEl) titleEl.dataset.touchedValidation = '1';
        if (descEl) descEl.dataset.touchedValidation = '1';
        if (donateEl && donateErr) donateEl.dataset.touchedValidation = '1';
        window.adminUI.updateHighlightValidationState({ showInvalid: true });
        window.adminUI.showToast(titleErr || descErr || donateErr, 'error');
        const firstBad = titleErr ? titleEl : (descErr ? descEl : donateEl);
        if (firstBad) firstBad.focus();
        return;
      }

      const payload = {
        id: window.adminUI.getVal('highlightId'),
        title: window.adminUI.getVal('highlightTitle'),
        issue: window.adminUI.getVal('highlightIssue'),
        description: window.adminUI.getVal('highlightDesc'),
        donateUrl: rawDonate.trim()
      };
      const res = await window.adminService.saveKeyHighlight(payload);
      if (res.success) {
        window.adminUI.showToast('Highlight card saved!', 'success');
        hlForm.reset();
        window.adminUI.setVal('highlightId', '');
        window.adminUI.updateHighlightValidationState({ resetTouched: true });
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving highlight card', 'error');
      }
    });
  }

  // Meet Kunal Section Header Form
  const meetSecForm = document.getElementById('meetSectionForm');
  if (meetSecForm) {
    meetSecForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        meetKunalSectionTitle: window.adminUI.getVal('meetSectionTitleInput'),
        meetKunalImage: window.adminUI.getVal('meetLeaderImgPath')
      };
      const res = await window.adminService.updateSettings(payload);
      if (res.success) {
        window.adminUI.showToast('Meet Kunal section header updated!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving meet section header');
      }
    });
  }

  // Meet Kunal Slide Form
  const meetForm = document.getElementById('meetForm');
  if (meetForm) {
    meetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleEl = document.getElementById('meetTitle');
      const contentEl = document.getElementById('meetContent');
      const rawTitle = titleEl ? titleEl.value : '';
      const rawContent = contentEl ? contentEl.value : '';

      const titleErr = window.adminUI.validateMeetSlideTitle(rawTitle);
      const contentErr = window.adminUI.validateMeetSlideContent(rawContent);
      if (titleErr || contentErr) {
        if (titleEl) titleEl.dataset.touchedValidation = '1';
        if (contentEl) contentEl.dataset.touchedValidation = '1';
        window.adminUI.updateMeetSlideValidationState({ showInvalid: true });
        window.adminUI.showToast(titleErr || contentErr, 'error');
        const firstBad = titleErr ? titleEl : contentEl;
        if (firstBad) firstBad.focus();
        return;
      }

      const payload = {
        id: window.adminUI.getVal('meetId'),
        title: window.adminUI.getVal('meetTitle'),
        content: window.adminUI.getVal('meetContent')
      };
      const res = await window.adminService.saveMeetKunal(payload);
      if (res.success) {
        window.adminUI.showToast('Meet slide saved!', 'success');
        meetForm.reset();
        window.adminUI.setVal('meetId', '');
        window.adminUI.updateMeetSlideValidationState({ resetTouched: true });
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving meet slide', 'error');
      }
    });
  }

  // Initiatives Section Header Form
  const initSecForm = document.getElementById('initiativesSectionForm');
  if (initSecForm) {
    initSecForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        initiativesSectionTitle: window.adminUI.getVal('initSectionTitleInput'),
        initiativesSectionDesc: window.adminUI.getVal('initSectionDescInput')
      };
      const res = await window.adminService.updateSettings(payload);
      if (res.success) {
        window.adminUI.showToast('Initiatives section header updated!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving initiatives header');
      }
    });
  }


  // URL helper: auto-generates clean /initiatives/:slug route from Title every time
  function computePillarUrl(title) {
    const t = (title || '').trim().toLowerCase();
    if (!t) return '/initiatives/...';

    // Standard canonical routes for primary sectors
    if (t === 'education' || t.startsWith('edu') || t.includes('school') || t.includes('student')) {
      return '/initiatives/education';
    }
    if (t === 'health' || t.startsWith('health') || t.includes('medic') || t.includes('doctor') || t.includes('hospital')) {
      return '/initiatives/health';
    }
    if (t.includes('infra') || t.includes('transport') || t.includes('mobility')) {
      return '/initiatives/infrastructure-transport-mobility';
    }
    if (t === 'sports' || t.startsWith('sport') || t.includes('game') || t.includes('fit')) {
      return '/initiatives/sports';
    }
    if (t.includes('parliament') || t.includes('policy')) {
      return '/initiatives/policy-and-parliamentary-work';
    }
    if (t.includes('constituency') || t.includes('project')) {
      return '/initiatives/constituency-projects';
    }
    if (t.includes('secur') || t.includes('police')) {
      return '/initiatives/security';
    }
    if (t.includes('labour') || t.includes('labor') || t.includes('worker') || t.includes('gig')) {
      return '/initiatives/labour';
    }

    // Dynamic clean slug for any custom title
    const slug = t.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return `/initiatives/${slug || 'initiative'}`;
  }

  // Primary Sector Initiatives Form
  const pillarForm = document.getElementById('initiativePillarForm');
  const btnCancelPillar = document.getElementById('btnCancelPillar');
  const pillarTitleInput = document.getElementById('pillarTitle');
  const pillarAutoUrlBadge = document.getElementById('pillarAutoUrlBadge');
  const pillarActiveInput = document.getElementById('pillarActive');
  const pillarActiveLabel = document.getElementById('pillarActiveLabel');

  const syncPillarActiveLabel = (isActive) => {
    if (!pillarActiveLabel) return;
    pillarActiveLabel.innerText = isActive
      ? 'Active (Visible on Live Website)'
      : 'Inactive (Hidden from Live Website)';
    pillarActiveLabel.style.color = isActive ? '#15803d' : '#64748b';
  };

  if (pillarActiveInput) {
    pillarActiveInput.addEventListener('change', () => {
      syncPillarActiveLabel(pillarActiveInput.checked);
    });
  }

  if (pillarTitleInput && pillarAutoUrlBadge) {
    pillarTitleInput.addEventListener('input', () => {
      const url = computePillarUrl(pillarTitleInput.value);
      pillarAutoUrlBadge.innerText = url;
      window.adminUI.setVal('pillarLink', url);
    });
  }

  if (pillarForm) {
    pillarForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = window.adminUI.getVal('pillarTitle');
      const targetUrl = computePillarUrl(title);

      const payload = {
        id: window.adminUI.getVal('pillarId'),
        title: title,
        link: targetUrl,
        intro: window.adminUI.getVal('pillarIntro'),
        active: pillarActiveInput ? pillarActiveInput.checked : true
      };

      const res = await window.adminService.saveInitiativePillar(payload);
      if (res.success) {
        window.adminUI.showToast(`Initiative saved successfully! Route: ${targetUrl}`);
        pillarForm.reset();
        window.adminUI.setVal('pillarId', '');
        window.adminUI.setVal('pillarLink', '');
        window.adminUI.setCheckbox('pillarActive', true);
        syncPillarActiveLabel(true);
        if (pillarAutoUrlBadge) pillarAutoUrlBadge.innerText = '/initiatives/...';
        if (btnCancelPillar) btnCancelPillar.style.display = 'none';
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving initiative');
      }
    });
  }

  if (btnCancelPillar) {
    btnCancelPillar.addEventListener('click', () => {
      if (pillarForm) pillarForm.reset();
      window.adminUI.setVal('pillarId', '');
      window.adminUI.setVal('pillarLink', '');
      window.adminUI.setCheckbox('pillarActive', true);
      syncPillarActiveLabel(true);
      if (pillarAutoUrlBadge) pillarAutoUrlBadge.innerText = '/initiatives/...';
      btnCancelPillar.style.display = 'none';
    });
  }

  // Organization / BJYM Form
  const orgForm = document.getElementById('orgForm');
  if (orgForm) {
    orgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        sectionTitle: window.adminUI.getVal('orgSectionTitle'),
        mainDesc: window.adminUI.getVal('orgMainDesc'),
        mainImage: window.adminUI.getVal('orgMainImgPath'),
        card1Title: window.adminUI.getVal('orgCard1Title'),
        card1Desc: window.adminUI.getVal('orgCard1Desc'),
        card2Title: window.adminUI.getVal('orgCard2Title'),
        card2Desc: window.adminUI.getVal('orgCard2Desc'),
        card3Title: window.adminUI.getVal('orgCard3Title'),
        card3Desc: window.adminUI.getVal('orgCard3Desc')
      };

      const res = await window.adminService.updateOrganization(payload);
      if (res.success) {
        window.adminUI.showToast('BJYM section saved successfully!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Failed to save BJYM section');
      }
    });
  }

  // Gallery Form
  const galleryForm = document.getElementById('galleryForm');
  if (galleryForm) {
    galleryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (typeof window.adminUI.clearGalleryFormError === 'function') {
        window.adminUI.clearGalleryFormError();
      }

      const currentGalleryId = window.adminUI.getVal('galleryId') || '';
      const rawTitle = window.adminUI.getVal('galleryTitle') || '';
      const title = rawTitle.trim().replace(/\s+/g, ' ');
      const titleErr = typeof window.adminUI.validateGalleryTitle === 'function'
        ? window.adminUI.validateGalleryTitle(title, currentGalleryId)
        : (!title ? 'Please enter a title or caption.' : '');
      if (titleErr) {
        const titleEl = document.getElementById('galleryTitle');
        if (titleEl) {
          titleEl.dataset.touchedValidation = '1';
          if (typeof window.adminUI.updateGalleryTitleValidationState === 'function') {
            window.adminUI.updateGalleryTitleValidationState({ showInvalid: true });
          }
          titleEl.focus();
        }
        if (typeof window.adminUI.showGalleryFormError === 'function') {
          window.adminUI.showGalleryFormError(titleErr);
        }
        window.adminUI.showToast(titleErr, 'error');
        return;
      }

      const type = window.adminUI.getVal('galleryType') || 'image';
      let mediaUrl = '';
      let vidPath = '';
      let vidUrl = '';
      if (type === 'video') {
        vidPath = (window.adminUI.getVal('galleryVideoPath') || '').trim();
        vidUrl = (window.adminUI.getVal('galleryVideoUrl') || '').trim();
        const vidFileEl = document.getElementById('galleryVideoFile');
        const hasSelectedFile = !!(vidFileEl && vidFileEl.files && vidFileEl.files.length > 0);
        const hasFile = vidPath.length > 0 || hasSelectedFile;
        const hasUrl = vidUrl.length > 0;

        if (typeof window.adminUI.validateGalleryVideoInputs === 'function') {
          window.adminUI.validateGalleryVideoInputs();
        }

        if (hasSelectedFile && typeof window.adminUI.isValidVideoFile === 'function' && !window.adminUI.isValidVideoFile(vidFileEl.files[0])) {
          const fmtMsg = 'Invalid file format. Please upload a valid video file (.mp4, .webm, .mov, or .ogg) only — photos and non-video files are not allowed.';
          vidFileEl.value = '';
          if (typeof window.adminUI.showGalleryVideoError === 'function') {
            window.adminUI.showGalleryVideoError(fmtMsg, 'file');
          }
          return;
        }

        if (vidPath && typeof window.adminUI.isValidVideoExtension === 'function' && !window.adminUI.isValidVideoExtension(vidPath)) {
          const fmtMsg = 'Invalid file format. Only video files (.mp4, .webm, .mov, or .ogg) are allowed.';
          if (typeof window.adminUI.showGalleryVideoError === 'function') {
            window.adminUI.showGalleryVideoError(fmtMsg, 'file');
          }
          return;
        }

        if (hasFile && hasUrl) {
          const bothMsg = 'Only one type of media input can be provided. Please provide either a video file upload or a video URL, not both.';
          if (typeof window.adminUI.showGalleryVideoError === 'function') {
            window.adminUI.showGalleryVideoError(bothMsg, 'both');
          }
          const vidUrlEl = document.getElementById('galleryVideoUrl');
          if (vidUrlEl) {
            vidUrlEl.focus();
            vidUrlEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }

        if (!hasFile && !hasUrl) {
          const emptyMsg = 'Please provide either a video file upload or a valid video URL.';
          if (typeof window.adminUI.showGalleryVideoError === 'function') {
            window.adminUI.showGalleryVideoError(emptyMsg, 'both');
          }
          const vidUrlEl = document.getElementById('galleryVideoUrl');
          if (vidUrlEl) {
            vidUrlEl.focus();
            vidUrlEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }

        if (hasSelectedFile && !vidPath) {
          if (typeof window.adminUI.showGalleryVideoError === 'function') {
            window.adminUI.showGalleryVideoError('The selected video file is still uploading or failed to upload. Please wait or re-upload.', 'file');
          }
          return;
        }

        if (hasUrl) {
          try {
            const parsed = new URL(vidUrl);
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
              if (typeof window.adminUI.showGalleryVideoError === 'function') {
                window.adminUI.showGalleryVideoError('Please enter a valid video URL starting with http:// or https://.', 'url');
              }
              const vidUrlEl = document.getElementById('galleryVideoUrl');
              if (vidUrlEl) vidUrlEl.focus();
              return;
            }
          } catch (e) {
            if (typeof window.adminUI.showGalleryVideoError === 'function') {
              window.adminUI.showGalleryVideoError('Please enter a valid video URL.', 'url');
            }
            const vidUrlEl = document.getElementById('galleryVideoUrl');
            if (vidUrlEl) vidUrlEl.focus();
            return;
          }
        }

        mediaUrl = vidPath || vidUrl;
      } else {
        const imgPath = (window.adminUI.getVal('galleryImagePath') || '').trim();
        mediaUrl = imgPath;
        if (!mediaUrl) {
          if (typeof window.adminUI.showGalleryFormError === 'function') {
            window.adminUI.showGalleryFormError('Please upload an image.');
          }
          const fileInput = document.getElementById('galleryImageFile');
          if (fileInput) {
            fileInput.focus();
            fileInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
      }

      const payload = {
        id: window.adminUI.getVal('galleryId'),
        title: title,
        type: type,
        url: mediaUrl
      };
      if (type === 'video') {
        payload.videoPath = vidPath;
        payload.videoUrl = vidUrl;
      }

      const res = await window.adminService.saveGallery(payload);
      if (res.success) {
        window.adminUI.showToast('Gallery item saved!');
        const keptType = type;

        // Reset field contents only, while preserving the chosen media type
        window.adminUI.setVal('galleryId', '');
        window.adminUI.setVal('galleryTitle', '');
        if (typeof window.adminUI.updateGalleryTitleValidationState === 'function') {
          window.adminUI.updateGalleryTitleValidationState({ resetTouched: true });
        }
        window.removeUploadedImage('galleryImagePath', 'galleryImagePreview', 'galleryImageFile');
        if (typeof window.removeUploadedVideo === 'function') {
          window.removeUploadedVideo();
        }
        window.adminUI.setVal('galleryVideoUrl', '');

        // Maintain the current media type and its corresponding section
        window.adminUI.syncGalleryTypeUI(keptType);

        await refreshAdminData();
      } else {
        const errMsg = res.message || 'Error saving gallery item';
        if (type === 'video' && typeof window.adminUI.showGalleryVideoError === 'function') {
          window.adminUI.showGalleryVideoError(errMsg, 'both');
        } else if (typeof window.adminUI.showGalleryFormError === 'function') {
          window.adminUI.showGalleryFormError(errMsg);
        }
      }
    });
  }

  // Parliament Settings Form
  const parlSetForm = document.getElementById('parliamentSettingsForm');
  if (parlSetForm) {
    parlSetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        parliamentPageTitle: window.adminUI.getVal('parliamentPageTitleInput'),
        parliamentIntroText: window.adminUI.getVal('parliamentIntroTextInput'),
        parliamentAttendance: window.adminUI.getVal('parliamentAttendanceInput'),
        parliamentDebates: window.adminUI.getVal('parliamentDebatesInput'),
        parliamentQuestions: window.adminUI.getVal('parliamentQuestionsInput'),
        parliamentZeroHour: window.adminUI.getVal('parliamentZeroHourInput')
      };

      const res = await window.adminService.updateSettings(payload);
      if (res.success) {
        window.adminUI.showToast('In Parliament settings saved!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving parliament settings');
      }
    });
  }

  // Parliament Item Form
  const parlItemForm = document.getElementById('parliamentItemForm');
  if (parlItemForm) {
    parlItemForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: window.adminUI.getVal('parliamentItemId'),
        title: window.adminUI.getVal('parliamentItemTitle'),
        description: window.adminUI.getVal('parliamentItemDesc')
      };

      const res = await window.adminService.saveParliamentItem(payload);
      if (res.success) {
        window.adminUI.showToast('Parliamentary item saved!');
        parlItemForm.reset();
        window.adminUI.setVal('parliamentItemId', '');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving parliament item');
      }
    });
  }

  // Projects Settings Form
  const projSetForm = document.getElementById('projectsSettingsForm');
  if (projSetForm) {
    projSetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        projectsPageTitle: window.adminUI.getVal('projectsPageTitleInput'),
        projectsIntroText: window.adminUI.getVal('projectsIntroTextInput')
      };

      const res = await window.adminService.updateSettings(payload);
      if (res.success) {
        window.adminUI.showToast('Projects page settings saved!');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving project settings');
      }
    });
  }

  // Project Item Form
  const projForm = document.getElementById('constituencyProjectForm');
  if (projForm) {
    projForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: window.adminUI.getVal('constituencyProjectId'),
        title: window.adminUI.getVal('constituencyProjectTitle'),
        category: window.adminUI.getVal('constituencyProjectCategory'),
        description: window.adminUI.getVal('constituencyProjectDesc')
      };

      const res = await window.adminService.saveProject(payload);
      if (res.success) {
        window.adminUI.showToast('Constituency Project saved!');
        projForm.reset();
        window.adminUI.setVal('constituencyProjectId', '');
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving project');
      }
    });
  }

  // Category Pages & Topics Manager (#tab-sectors)
  const sectorForm = document.getElementById('sectorInitiativeForm');
  const btnSaveSector = document.getElementById('btnSaveSectorItem');
  const btnCancelSector = document.getElementById('btnCancelSectorItem');
  const btnResetSectorNew = document.getElementById('btnResetSectorToNew');
  const sectorFormHeading = document.getElementById('sectorFormHeading');
  const sectorFilterBar = document.getElementById('sectorCategoryFilterBar');
  const sectorPhotosList = document.getElementById('sectorPhotosList');
  const sectorPhotoUploadInput = document.getElementById('sectorPhotoUploadInput');
  const sectorPhotoUrlInput = document.getElementById('sectorPhotoUrlInput');
  const btnAddSectorPhotoUrl = document.getElementById('btnAddSectorPhotoUrl');
  const sectorPhotoUploadStatus = document.getElementById('sectorPhotoUploadStatus');
  const sectorFormErrEl = document.getElementById('sectorFormValidationError');
  const sectorFormOkEl = document.getElementById('sectorFormSuccessMsg');
  const sectorHeroErrEl = document.getElementById('sectorHeroIntroValidationError');
  const sectorHeroOkEl = document.getElementById('sectorHeroIntroSuccessMsg');
  const btnSaveSectorHeroIntro = document.getElementById('btnSaveSectorHeroIntro');

  function setSectorFeedback(errMsg, okMsg) {
    if (sectorFormErrEl) {
      sectorFormErrEl.style.display = errMsg ? 'block' : 'none';
      sectorFormErrEl.innerText = errMsg || '';
    }
    if (sectorFormOkEl) {
      sectorFormOkEl.style.display = okMsg ? 'block' : 'none';
      sectorFormOkEl.innerText = okMsg || '';
    }
  }

  function setSectorHeroIntroFeedback(errMsg, okMsg) {
    if (sectorHeroErrEl) {
      sectorHeroErrEl.style.display = errMsg ? 'block' : 'none';
      sectorHeroErrEl.innerText = errMsg || '';
    }
    if (sectorHeroOkEl) {
      sectorHeroOkEl.style.display = okMsg ? 'block' : 'none';
      sectorHeroOkEl.innerText = okMsg || '';
    }
  }

  function toDateInputValue(ts) {
    try {
      const d = ts ? new Date(Number(ts)) : new Date();
      if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
      return d.toISOString().slice(0, 10);
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function computeRelativeLabel(ts) {
    const diffDays = Math.floor((Date.now() - Number(ts || Date.now())) / (24 * 3600 * 1000));
    if (isNaN(diffDays) || diffDays <= 0) return 'Recently';
    if (diffDays === 1) return 'One day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return 'One week ago';
    if (diffDays < 32) return 'This month';
    return 'This year';
  }

  const sectorVideoFileInput = document.getElementById('sectorVideoFile');
  const sectorVideoPathInput = document.getElementById('sectorVideoPath');
  const sectorVideoUrlInput = document.getElementById('sectorVideoUrl');
  const sectorVideoCaptionInput = document.getElementById('sectorVideoCaption');
  const sectorVideoPreviewEl = document.getElementById('sectorVideoPreview');
  const btnRemoveSectorVideo = document.getElementById('btnRemoveSectorVideo');
  const sectorVideoUploadStatus = document.getElementById('sectorVideoUploadStatus');



  function resetSectorForm(keepFilterCategory = true) {
    if (sectorForm) sectorForm.reset();
    window.adminUI.setVal('sectorItemId', '');
    window.adminUI.setVal('sectorItemSubtitle', '');
    if (keepFilterCategory && window.adminUI.activeSectorFilter && window.adminUI.activeSectorFilter !== 'all') {
      window.adminUI.setVal('sectorPageSelect', window.adminUI.activeSectorFilter);
    }
    window.adminUI.setVal('sectorItemDate', toDateInputValue(Date.now()));
    window.adminUI.sectorDraftPhotos = [];
    window.adminUI.renderSectorPhotosList();
    if (sectorPhotoUploadInput) sectorPhotoUploadInput.value = '';
    if (sectorPhotoUrlInput) sectorPhotoUrlInput.value = '';
    window.adminUI.clearSectorVideoFields();
    if (sectorFormHeading) sectorFormHeading.innerText = 'Add New Category Topic';
    if (btnSaveSector) btnSaveSector.innerText = 'Save Topic';
    if (btnCancelSector) btnCancelSector.style.display = 'none';
    if (window.adminUI && typeof window.adminUI.updateSectorContentValidationState === 'function') {
      window.adminUI.updateSectorContentValidationState({ resetTouched: true });
    }
    setSectorFeedback('', '');
  }

  if (btnRemoveSectorVideo) {
    btnRemoveSectorVideo.addEventListener('click', () => {
      if (sectorVideoFileInput) sectorVideoFileInput.value = '';
      if (sectorVideoPathInput) sectorVideoPathInput.value = '';
      if (sectorVideoPreviewEl) {
        sectorVideoPreviewEl.src = '';
        sectorVideoPreviewEl.style.display = 'none';
      }
      btnRemoveSectorVideo.style.display = 'none';
      if (sectorVideoUploadStatus) sectorVideoUploadStatus.style.display = 'none';
    });
  }

  if (sectorVideoFileInput) {
    sectorVideoFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      setSectorFeedback('', '');
      const validVideoRe = /.(mp4|webm|mov|ogg)$/i;
      if (!validVideoRe.test(file.name) && (!file.type || !file.type.startsWith('video/'))) {
        sectorVideoFileInput.value = '';
        setSectorFeedback('Invalid video format. Please upload .mp4, .webm, .mov, or .ogg.', '');
        return;
      }
      const maxBytes = (window.adminUI && typeof window.adminUI.getMaxUploadSizeBytes === 'function')
        ? window.adminUI.getMaxUploadSizeBytes()
        : (50 * 1024 * 1024);
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      if (typeof file.size === 'number' && file.size > maxBytes) {
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        sectorVideoFileInput.value = '';
        if (sectorVideoUploadStatus) sectorVideoUploadStatus.style.display = 'none';
        setSectorFeedback(`Video "${file.name}" (${mb} MB) exceeds the maximum allowed file size of ${maxMb} MB. Please select a smaller video file or paste a YouTube link instead.`, '');
        return;
      }
      if (sectorVideoUploadStatus) {
        sectorVideoUploadStatus.style.display = 'block';
        sectorVideoUploadStatus.innerText = 'Uploading topic video...';
      }
      const uploadRes = await window.adminService.uploadFile(file, 'video');
      if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.url) {
        if (sectorVideoPathInput) sectorVideoPathInput.value = uploadRes.data.url;
        if (sectorVideoUrlInput) sectorVideoUrlInput.value = '';
        if (sectorVideoPreviewEl) {
          sectorVideoPreviewEl.src = window.adminUI.bustingUrl(uploadRes.data.url);
          sectorVideoPreviewEl.style.display = 'block';
        }
        if (btnRemoveSectorVideo) btnRemoveSectorVideo.style.display = 'inline-block';
        if (sectorVideoUploadStatus) {
          sectorVideoUploadStatus.innerText = 'Video uploaded. Click "Save Topic" to publish.';
        }
      } else {
        if (sectorVideoUploadStatus) sectorVideoUploadStatus.style.display = 'none';
        sectorVideoFileInput.value = '';
        const errMsg = (uploadRes && uploadRes.message && !/failed to fetch/i.test(uploadRes.message))
          ? uploadRes.message
          : `Failed to upload video file. Please ensure the file is under ${maxMb} MB and in a supported format (.mp4, .webm, .mov, .ogg), or paste a YouTube link instead.`;
        setSectorFeedback(errMsg, '');
      }
    });
  }

  // Render initial empty photo strip & today's date
  window.adminUI.setVal('sectorItemDate', toDateInputValue(Date.now()));
  window.adminUI.renderSectorPhotosList();

  if (btnCancelSector) {
    btnCancelSector.addEventListener('click', () => {
      resetSectorForm(true);
    });
  }

  if (btnResetSectorNew) {
    btnResetSectorNew.addEventListener('click', () => {
      resetSectorForm(true);
      const titleIn = document.getElementById('sectorItemTitle');
      if (titleIn) titleIn.focus();
    });
  }

  function applySectorFilterUI(filterVal) {
    const targetFilter = filterVal || 'all';
    window.adminUI.activeSectorFilter = targetFilter;
    setSectorHeroIntroFeedback('', '');
    if (sectorFilterBar) {
      sectorFilterBar.querySelectorAll('.sectorFilterPill').forEach(p => {
        p.classList.toggle('active', p.getAttribute('data-filter') === targetFilter);
      });
    }
    const items = (window.adminUI.currentData && window.adminUI.currentData.sectorInitiatives) || [];
    window.adminUI.renderSectorsTable(items);
  }

  const sectorPageSelectEl = document.getElementById('sectorPageSelect');
  if (sectorPageSelectEl) {
    sectorPageSelectEl.addEventListener('change', () => {
      const selectedSector = window.adminUI.normalizeSectorKey(sectorPageSelectEl.value);
      if (selectedSector) {
        applySectorFilterUI(selectedSector);
      }
    });
  }

  if (sectorFilterBar) {
    sectorFilterBar.addEventListener('click', (e) => {
      const pill = e.target.closest('.sectorFilterPill');
      if (!pill) return;
      const filterVal = pill.getAttribute('data-filter') || 'all';

      // If creating a new topic (not editing an existing one), pre-select the filtered category
      if (!window.adminUI.getVal('sectorItemId') && filterVal !== 'all') {
        window.adminUI.setVal('sectorPageSelect', filterVal);
      }

      applySectorFilterUI(filterVal);
    });
  }



  const dashboardSectorGrid = document.getElementById('dashboardSectorSummaryGrid');
  if (dashboardSectorGrid) {
    dashboardSectorGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-dashboard-sector]');
      if (!card) return;
      const sectorKey = card.getAttribute('data-dashboard-sector');
      const sectorsTab = document.querySelector('.navTab[data-tab="sectors"]');
      if (sectorsTab) sectorsTab.click();
      if (sectorKey) {
        if (!window.adminUI.getVal('sectorItemId')) {
          window.adminUI.setVal('sectorPageSelect', sectorKey);
        }
        applySectorFilterUI(sectorKey);
      }
    });
  }

  if (btnSaveSectorHeroIntro) {
    btnSaveSectorHeroIntro.addEventListener('click', async () => {
      const activeKey = window.adminUI.activeSectorFilter;
      if (!activeKey || activeKey === 'all') return;
      setSectorHeroIntroFeedback('', '');
      const introText = window.adminUI.getVal('sectorHeroIntroInput');
      if (!introText) {
        setSectorHeroIntroFeedback('Please enter a Category Hero Banner Intro before saving.', '');
        return;
      }

      const meta = window.adminUI.getSectorMeta(activeKey);

      const pillars = (window.adminUI.currentData && window.adminUI.currentData.initiativePillars) || [];
      const existing = pillars.find(p => {
        const pk = window.adminUI.normalizeSectorKey(p.key || '');
        const pt = window.adminUI.normalizeSectorKey(p.title || '');
        return pk === activeKey || pt === activeKey;
      });

      const res = await window.adminService.saveInitiativePillar({
        id: existing ? existing.id : '',
        key: activeKey,
        title: meta.label,
        link: meta.href,
        intro: introText
      });

      if (res && res.success) {
        setSectorHeroIntroFeedback('', `${meta.label} Hero Banner Intro saved!`);
        await refreshAdminData();
      } else {
        setSectorHeroIntroFeedback((res && res.message) || 'Error saving category hero intro.', '');
      }
    });
  }

  if (sectorPhotoUploadInput) {
    sectorPhotoUploadInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      setSectorFeedback('', '');

      const uploadedCount = [];
      const errors = [];
      if (sectorPhotoUploadStatus) {
        sectorPhotoUploadStatus.style.display = 'block';
        sectorPhotoUploadStatus.innerText = `Uploading ${files.length} photo(s)...`;
      }

      for (const file of files) {
        const imgErr = window.adminUI && typeof window.adminUI.validateImageUploadFile === 'function'
          ? window.adminUI.validateImageUploadFile(file)
          : (!/\.(jpe?g|png|webp|gif|svg)$/i.test(file.name) ? 'Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP, GIF, SVG.' : '');
        if (imgErr) {
          errors.push(imgErr);
          continue;
        }
        const uploadRes = await window.adminService.uploadFile(file, 'image');
        if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.url) {
          window.adminUI.sectorDraftPhotos.push({
            src: uploadRes.data.url,
            caption: ''
          });
          uploadedCount.push(file.name);
        } else {
          errors.push((uploadRes && uploadRes.message) || `Upload failed for "${file.name}".`);
        }
      }

      if (sectorPhotoUploadStatus) {
        sectorPhotoUploadStatus.style.display = 'none';
      }
      sectorPhotoUploadInput.value = '';
      window.adminUI.renderSectorPhotosList();
      if (errors.length) {
        setSectorFeedback(errors[0], uploadedCount.length ? `Uploaded ${uploadedCount.length} photo(s). Click "Save Topic" to publish changes.` : '');
      } else if (uploadedCount.length) {
        setSectorFeedback('', `Uploaded ${uploadedCount.length} photo(s). Click "Save Topic" to publish changes.`);
      }
    });
  }

  if (btnAddSectorPhotoUrl) {
    btnAddSectorPhotoUrl.addEventListener('click', () => {
      const rawUrl = sectorPhotoUrlInput ? sectorPhotoUrlInput.value.trim() : '';
      if (!rawUrl) {
        setSectorFeedback('Please paste an image path or URL to add.', '');
        return;
      }
      setSectorFeedback('', '');
      window.adminUI.sectorDraftPhotos.push({ src: rawUrl, caption: '' });
      if (sectorPhotoUrlInput) sectorPhotoUrlInput.value = '';
      window.adminUI.renderSectorPhotosList();
    });
  }

  if (sectorPhotosList) {
    sectorPhotosList.addEventListener('input', (e) => {
      const capInput = e.target.closest('.sectorPhotoCaptionInput');
      if (!capInput) return;
      const idx = Number(capInput.getAttribute('data-photo-caption-idx'));
      if (!isNaN(idx) && window.adminUI.sectorDraftPhotos[idx]) {
        window.adminUI.sectorDraftPhotos[idx].caption = capInput.value;
      }
    });

    sectorPhotosList.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-photo-remove-idx]');
      if (removeBtn) {
        const idx = Number(removeBtn.getAttribute('data-photo-remove-idx'));
        if (!isNaN(idx)) {
          window.adminUI.sectorDraftPhotos.splice(idx, 1);
          window.adminUI.renderSectorPhotosList();
        }
        return;
      }

      const moveBtn = e.target.closest('.sectorPhotoMoveBtn');
      if (moveBtn) {
        const idx = Number(moveBtn.getAttribute('data-photo-idx'));
        const dir = Number(moveBtn.getAttribute('data-dir')) || 1;
        const targetIdx = idx + dir;
        const arr = window.adminUI.sectorDraftPhotos;
        if (!isNaN(idx) && targetIdx >= 0 && targetIdx < arr.length) {
          const temp = arr[idx];
          arr[idx] = arr[targetIdx];
          arr[targetIdx] = temp;
          window.adminUI.renderSectorPhotosList();
        }
      }
    });

    bindPhotoDragDrop(
      sectorPhotosList,
      () => window.adminUI.sectorDraftPhotos,
      () => window.adminUI.renderSectorPhotosList()
    );
  }

  if (sectorForm) {
    sectorForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setSectorFeedback('', '');

      const id = window.adminUI.getVal('sectorItemId');
      const sector = window.adminUI.getVal('sectorPageSelect');
      const category = window.adminUI.getVal('sectorItemCategory');
      const title = window.adminUI.getVal('sectorItemTitle');
      const subtitle = window.adminUI.getVal('sectorItemSubtitle');
      const dateStr = window.adminUI.getVal('sectorItemDate');
      const rawDescEl = document.getElementById('sectorItemDesc');
      const rawDesc = rawDescEl ? rawDescEl.value.trim() : '';
      const rawDescFull = rawDescEl ? rawDescEl.value : '';
      const vidPath = sectorVideoPathInput ? sectorVideoPathInput.value.trim() : '';
      const vidUrl = sectorVideoUrlInput ? sectorVideoUrlInput.value.trim() : '';
      const vidCaption = sectorVideoCaptionInput ? sectorVideoCaptionInput.value.trim() : '';

      if (!sector || !title || !category || !rawDesc) {
        if (window.adminUI && typeof window.adminUI.updateSectorContentValidationState === 'function') {
          window.adminUI.updateSectorContentValidationState({ showInvalid: !rawDesc });
        }
        setSectorFeedback('Please fill in Category Page, Sub-Category Tag, Topic Title, and Associated Content.', '');
        return;
      }

      if (window.adminUI && typeof window.adminUI.validateSectorContent === 'function') {
        const contentErr = window.adminUI.validateSectorContent(rawDescFull);
        if (contentErr) {
          window.adminUI.updateSectorContentValidationState({ showInvalid: true });
          setSectorFeedback(contentErr, '');
          if (rawDescEl) rawDescEl.focus();
          return;
        }
      }

      if (vidPath && vidUrl) {
        setSectorFeedback('Please provide either an uploaded video file OR a YouTube/video URL, not both.', '');
        return;
      }

      const paragraphs = rawDesc.split(/\r?\n\s*\r?\n|\r?\n/).map(p => p.trim()).filter(Boolean);
      const parsedDateMs = dateStr ? new Date(`${dateStr}T12:00:00`).getTime() : Date.now();
      const publishedAt = !isNaN(parsedDateMs) ? parsedDateMs : Date.now();
      const relativeLabel = computeRelativeLabel(publishedAt);

      const photos = (window.adminUI.sectorDraftPhotos || [])
        .map(p => ({ src: String(p.src || '').trim(), caption: String(p.caption || '').trim() }))
        .filter(p => p.src !== '');

      const payload = {
        id,
        sector,
        category,
        issue: category,
        subtitle,
        title,
        relativeLabel,
        publishedAt,
        description: rawDesc,
        paragraphs,
        photos,
        video: (vidPath || vidUrl) ? { videoPath: vidPath, videoUrl: vidUrl, caption: vidCaption, title } : null
      };

      if (btnSaveSector) btnSaveSector.disabled = true;
      const res = await window.adminService.saveSectorItem(payload);
      if (btnSaveSector) btnSaveSector.disabled = false;

      if (res && res.success) {
        const savedLabel = window.adminUI.getSectorMeta(sector).label;
        resetSectorForm(false);
        if (window.adminUI.activeSectorFilter !== 'all') {
          window.adminUI.activeSectorFilter = sector;
          if (sectorFilterBar) {
            sectorFilterBar.querySelectorAll('.sectorFilterPill').forEach(p => {
              p.classList.toggle('active', p.getAttribute('data-filter') === sector);
            });
          }
        }
        window.adminUI.setVal('sectorPageSelect', sector);
        await refreshAdminData();
        setSectorFeedback('', `${id ? 'Updated' : 'Added'} topic in ${savedLabel} cleanly!`);
      } else {
        setSectorFeedback((res && res.message) || 'Error saving category topic.', '');
      }
    });
  }

  // Shared Read-Only/Edit-Lock Hero Settings Manager (Constituency, Corporation & Blogs Pages)
  function initHeroLockManager(cfg) {
    const { prefix, capPrefix, label, settingsKeys, defaultSubtitle } = cfg;
    const heroForm = document.getElementById(`${prefix}HeroForm`);
    if (!heroForm) return;

    const titleIn = document.getElementById(`${prefix}HeroTitleInput`);
    const subIn = document.getElementById(`${prefix}HeroSubtitleInput`);
    const introIn = document.getElementById(`${prefix}HeroIntroInput`);
    const lockBadge = document.getElementById(`${prefix}HeroLockBadge`);
    const editBtn = document.getElementById(`btnEdit${capPrefix}Hero`);
    const saveBtn = document.getElementById(`btnSave${capPrefix}Hero`);
    const cancelBtn = document.getElementById(`btnCancel${capPrefix}Hero`);
    const heroStatusEl = document.getElementById(`${prefix}HeroStatusMsg`);

    let snapshot = { title: '', subtitle: '', intro: '' };

    function setHeroLocked(locked) {
      if (window.adminUI && window.adminUI.heroEditState) {
        window.adminUI.heroEditState[prefix] = !locked;
      }
      heroForm.classList.toggle('is-locked', locked);
      [titleIn, subIn, introIn].forEach(el => {
        if (el) el.disabled = locked;
      });
      if (lockBadge) lockBadge.innerText = locked ? 'Locked' : 'Editing';
      if (editBtn) editBtn.style.display = locked ? 'inline-flex' : 'none';
      if (saveBtn) saveBtn.style.display = locked ? 'none' : 'inline-flex';
      if (cancelBtn) cancelBtn.style.display = locked ? 'none' : 'inline-flex';
    }

    setHeroLocked(true);

    if (editBtn) {
      editBtn.addEventListener('click', () => {
        snapshot = {
          title: titleIn ? titleIn.value : '',
          subtitle: subIn ? subIn.value : '',
          intro: introIn ? introIn.value : ''
        };
        if (heroStatusEl) heroStatusEl.style.display = 'none';
        setHeroLocked(false);
        if (titleIn) titleIn.focus();
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        if (titleIn) titleIn.value = snapshot.title;
        if (subIn) subIn.value = snapshot.subtitle;
        if (introIn) introIn.value = snapshot.intro;
        setHeroLocked(true);
      });
    }

    heroForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (window.adminUI && window.adminUI.heroEditState && !window.adminUI.heroEditState[prefix]) {
        return;
      }
      const heroTitle = window.adminUI.getVal(`${prefix}HeroTitleInput`);
      const heroSubtitle = (window.adminUI.getVal(`${prefix}HeroSubtitleInput`) || defaultSubtitle || prefix).toUpperCase();
      const heroIntro = window.adminUI.getVal(`${prefix}HeroIntroInput`);
      if (!heroTitle || !heroIntro) {
        window.adminUI.showToast('Please enter both Hero Title and Hero Intro Paragraph.');
        return;
      }
      const payload = {};
      payload[settingsKeys.title] = heroTitle;
      payload[settingsKeys.subtitle] = heroSubtitle;
      payload[settingsKeys.intro] = heroIntro;

      if (saveBtn) saveBtn.disabled = true;
      const res = await window.adminService.updateSettings(payload);
      if (saveBtn) saveBtn.disabled = false;

      if (res && res.success) {
        setHeroLocked(true);
        if (heroStatusEl) {
          heroStatusEl.innerText = `${label} Hero Banner settings updated cleanly!`;
          heroStatusEl.style.display = 'block';
          setTimeout(() => { heroStatusEl.style.display = 'none'; }, 3500);
        }
        await refreshAdminData();
      } else {
        window.adminUI.showToast((res && res.message) || 'Error saving hero settings');
      }
    });
  }

  // Separate Standalone Showcase Page Managers (Constituency Initiatives Page & Corporation Initiatives Page)
  function initStandaloneShowcaseManager(cfg) {
    const { sectorKey, prefix, capPrefix, label, settingsKeys } = cfg;
    initHeroLockManager({ prefix, capPrefix, label, settingsKeys, defaultSubtitle: sectorKey });

    const topicForm = document.getElementById(`${prefix}TopicForm`);
    const headingEl = document.getElementById(`${prefix}FormHeading`);
    const submitBtn = document.getElementById(`btnSave${capPrefix}Item`);
    const cancelBtn = document.getElementById(`btnCancel${capPrefix}Item`);
    const resetBtn = document.getElementById(`btnReset${capPrefix}ToNew`);
    const photoUploadIn = document.getElementById(`${prefix}PhotoUploadInput`);
    const photoUrlIn = document.getElementById(`${prefix}PhotoUrlInput`);
    const addPhotoUrlBtn = document.getElementById(`btnAdd${capPrefix}PhotoUrl`);
    const photoStatusEl = document.getElementById(`${prefix}PhotoUploadStatus`);
    const photosListEl = document.getElementById(`${prefix}PhotosList`);
    const videoFileIn = document.getElementById(`${prefix}VideoFile`);
    const videoPathIn = document.getElementById(`${prefix}VideoPath`);
    const videoUrlIn = document.getElementById(`${prefix}VideoUrl`);
    const videoCapIn = document.getElementById(`${prefix}VideoCaption`);
    const videoPrevEl = document.getElementById(`${prefix}VideoPreview`);
    const removeVideoBtn = document.getElementById(`btnRemove${capPrefix}Video`);
    const videoStatusEl = document.getElementById(`${prefix}VideoUploadStatus`);
    const errEl = document.getElementById(`${prefix}FormValidationError`);
    const okEl = document.getElementById(`${prefix}FormSuccessMsg`);

    function setFeedback(errMsg, okMsg) {
      if (errEl) { errEl.style.display = errMsg ? 'block' : 'none'; errEl.innerText = errMsg || ''; }
      if (okEl) { okEl.style.display = okMsg ? 'block' : 'none'; okEl.innerText = okMsg || ''; }
    }

    function renderPhotos() {
      window.adminUI.renderPhotoListFor(`${prefix}PhotosList`, window.adminUI.sectionDraftPhotos[prefix] || []);
    }

    function resetForm() {
      if (topicForm) topicForm.reset();
      window.adminUI.setVal(`${prefix}ItemId`, '');
      window.adminUI.setVal(`${prefix}ItemSubtitle`, '');
      window.adminUI.setVal(`${prefix}ItemDate`, toDateInputValue(Date.now()));
      window.adminUI.sectionDraftPhotos[prefix] = [];
      renderPhotos();
      if (photoUploadIn) photoUploadIn.value = '';
      if (photoUrlIn) photoUrlIn.value = '';
      window.adminUI.clearVideoFieldsFor(prefix);
      if (headingEl) headingEl.innerText = `Add New ${label} Topic`;
      if (submitBtn) submitBtn.innerText = 'Save Topic';
      if (cancelBtn) cancelBtn.style.display = 'none';
      setFeedback('', '');
    }

    window.adminUI.setVal(`${prefix}ItemDate`, toDateInputValue(Date.now()));
    renderPhotos();

    if (cancelBtn) cancelBtn.addEventListener('click', resetForm);
    if (resetBtn) resetBtn.addEventListener('click', () => {
      resetForm();
      const t = document.getElementById(`${prefix}ItemTitle`);
      if (t) t.focus();
    });

    if (photoUploadIn) {
      photoUploadIn.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        setFeedback('', '');
        const uploaded = [];
        const errors = [];
        if (photoStatusEl) {
          photoStatusEl.style.display = 'block';
          photoStatusEl.innerText = `Uploading ${files.length} photo(s)...`;
        }
        for (const file of files) {
          const imgErr = window.adminUI && typeof window.adminUI.validateImageUploadFile === 'function'
            ? window.adminUI.validateImageUploadFile(file)
            : (!/\.(jpe?g|png|webp|gif|svg)$/i.test(file.name) ? 'Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP, GIF, SVG.' : '');
          if (imgErr) {
            errors.push(imgErr);
            continue;
          }
          const uploadRes = await window.adminService.uploadFile(file, 'image');
          if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.url) {
            window.adminUI.sectionDraftPhotos[prefix].push({ src: uploadRes.data.url, caption: '' });
            uploaded.push(file.name);
          } else {
            errors.push((uploadRes && uploadRes.message) || `Upload failed for "${file.name}". Please ensure the file is under 50 MB and in a supported format.`);
          }
        }
        if (photoStatusEl) photoStatusEl.style.display = 'none';
        photoUploadIn.value = '';
        renderPhotos();
        if (errors.length) {
          setFeedback(errors.join('\n'), uploaded.length ? `Uploaded ${uploaded.length} photo(s). Click "Save Topic" to publish.` : '');
        } else if (uploaded.length) {
          setFeedback('', `Uploaded ${uploaded.length} photo(s). Click "Save Topic" to publish.`);
        }
      });
    }

    if (addPhotoUrlBtn) {
      addPhotoUrlBtn.addEventListener('click', () => {
        const rawUrl = photoUrlIn ? photoUrlIn.value.trim() : '';
        if (!rawUrl) {
          setFeedback('Please paste an image path or URL to add.', '');
          return;
        }
        setFeedback('', '');
        window.adminUI.sectionDraftPhotos[prefix].push({ src: rawUrl, caption: '' });
        if (photoUrlIn) photoUrlIn.value = '';
        renderPhotos();
      });
    }

    if (photosListEl) {
      photosListEl.addEventListener('input', (e) => {
        const capIn = e.target.closest('.sectorPhotoCaptionInput');
        if (!capIn) return;
        const idx = Number(capIn.getAttribute('data-photo-caption-idx'));
        if (!isNaN(idx) && window.adminUI.sectionDraftPhotos[prefix][idx]) {
          window.adminUI.sectionDraftPhotos[prefix][idx].caption = capIn.value;
        }
      });
      photosListEl.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-photo-remove-idx]');
        if (rm) {
          const idx = Number(rm.getAttribute('data-photo-remove-idx'));
          if (!isNaN(idx)) {
            window.adminUI.sectionDraftPhotos[prefix].splice(idx, 1);
            renderPhotos();
          }
          return;
        }
        const mv = e.target.closest('.sectorPhotoMoveBtn');
        if (mv) {
          const idx = Number(mv.getAttribute('data-photo-idx'));
          const dir = Number(mv.getAttribute('data-dir')) || 1;
          const targetIdx = idx + dir;
          const arr = window.adminUI.sectionDraftPhotos[prefix];
          if (!isNaN(idx) && targetIdx >= 0 && targetIdx < arr.length) {
            const tmp = arr[idx];
            arr[idx] = arr[targetIdx];
            arr[targetIdx] = tmp;
            renderPhotos();
          }
        }
      });

      bindPhotoDragDrop(
        photosListEl,
        () => window.adminUI.sectionDraftPhotos[prefix],
        renderPhotos
      );
    }

    if (removeVideoBtn) {
      removeVideoBtn.addEventListener('click', () => {
        if (videoFileIn) videoFileIn.value = '';
        if (videoPathIn) videoPathIn.value = '';
        if (videoPrevEl) { videoPrevEl.src = ''; videoPrevEl.style.display = 'none'; }
        removeVideoBtn.style.display = 'none';
        if (videoStatusEl) videoStatusEl.style.display = 'none';
      });
    }

    if (videoFileIn) {
      videoFileIn.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        setFeedback('', '');
        const validVideoRe = /\.(mp4|webm|mov|ogg)$/i;
        if (!validVideoRe.test(file.name) && (!file.type || !file.type.startsWith('video/'))) {
          videoFileIn.value = '';
          setFeedback('Invalid video format. Please upload .mp4, .webm, .mov, or .ogg.', '');
          return;
        }
        const maxBytes = (window.adminUI && typeof window.adminUI.getMaxUploadSizeBytes === 'function')
          ? window.adminUI.getMaxUploadSizeBytes()
          : (50 * 1024 * 1024);
        const maxMb = Math.round(maxBytes / (1024 * 1024));
        if (typeof file.size === 'number' && file.size > maxBytes) {
          const mb = (file.size / (1024 * 1024)).toFixed(1);
          videoFileIn.value = '';
          if (videoStatusEl) videoStatusEl.style.display = 'none';
          setFeedback(`Video "${file.name}" (${mb} MB) exceeds the maximum allowed file size of ${maxMb} MB. Please select a smaller video file or paste a YouTube link instead.`, '');
          return;
        }
        if (videoStatusEl) {
          videoStatusEl.style.display = 'block';
          videoStatusEl.innerText = 'Uploading topic video...';
        }
        const uploadRes = await window.adminService.uploadFile(file, 'video');
        if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.url) {
          if (videoPathIn) videoPathIn.value = uploadRes.data.url;
          if (videoUrlIn) videoUrlIn.value = '';
          if (videoPrevEl) {
            videoPrevEl.src = window.adminUI.bustingUrl(uploadRes.data.url);
            videoPrevEl.style.display = 'block';
          }
          if (removeVideoBtn) removeVideoBtn.style.display = 'inline-block';
          if (videoStatusEl) videoStatusEl.innerText = 'Video uploaded. Click "Save Topic" to publish.';
        } else {
          if (videoStatusEl) videoStatusEl.style.display = 'none';
          videoFileIn.value = '';
          const errMsg = (uploadRes && uploadRes.message && !/failed to fetch/i.test(uploadRes.message))
            ? uploadRes.message
            : `Failed to upload video file. Please ensure the file is under ${maxMb} MB and in a supported format (.mp4, .webm, .mov, .ogg), or paste a YouTube link instead.`;
          setFeedback(errMsg, '');
        }
      });
    }

    if (topicForm) {
      topicForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        setFeedback('', '');
        const id = window.adminUI.getVal(`${prefix}ItemId`);
        const category = window.adminUI.getVal(`${prefix}ItemCategory`);
        const title = window.adminUI.getVal(`${prefix}ItemTitle`);
        const subtitle = window.adminUI.getVal(`${prefix}ItemSubtitle`);
        const dateStr = window.adminUI.getVal(`${prefix}ItemDate`);
        const rawDesc = document.getElementById(`${prefix}ItemDesc`) ? document.getElementById(`${prefix}ItemDesc`).value.trim() : '';
        const vidPath = videoPathIn ? videoPathIn.value.trim() : '';
        const vidUrl = videoUrlIn ? videoUrlIn.value.trim() : '';
        const vidCaption = videoCapIn ? videoCapIn.value.trim() : '';

        if (!title || !category || !rawDesc) {
          setFeedback('Please fill in Sub-Category Tag, Topic Title, and Associated Content.', '');
          return;
        }
        if (vidPath && vidUrl) {
          setFeedback('Please provide either an uploaded video file OR a YouTube/video URL, not both.', '');
          return;
        }

        const paragraphs = rawDesc.split(/\r?\n\s*\r?\n|\r?\n/).map(p => p.trim()).filter(Boolean);
        const parsedDateMs = dateStr ? new Date(`${dateStr}T12:00:00`).getTime() : Date.now();
        const publishedAt = !isNaN(parsedDateMs) ? parsedDateMs : Date.now();
        const relativeLabel = computeRelativeLabel(publishedAt);
        const photos = (window.adminUI.sectionDraftPhotos[prefix] || [])
          .map(p => ({ src: String(p.src || '').trim(), caption: String(p.caption || '').trim() }))
          .filter(p => p.src !== '');

        const payload = {
          id,
          sector: sectorKey,
          category,
          issue: category,
          subtitle,
          title,
          relativeLabel,
          publishedAt,
          description: rawDesc,
          paragraphs,
          photos,
          video: (vidPath || vidUrl) ? { videoPath: vidPath, videoUrl: vidUrl, caption: vidCaption, title } : null
        };

        if (submitBtn) submitBtn.disabled = true;
        const res = await window.adminService.saveSectorItem(payload);
        if (submitBtn) submitBtn.disabled = false;

        if (res && res.success) {
          resetForm();
          await refreshAdminData();
          setFeedback('', `${id ? 'Updated' : 'Added'} ${label} topic cleanly!`);
        } else {
          setFeedback((res && res.message) || 'Error saving topic.', '');
        }
      });
    }
  }

  initStandaloneShowcaseManager({
    sectorKey: 'constituency',
    prefix: 'const',
    capPrefix: 'Const',
    label: 'Constituency',
    settingsKeys: { title: 'constituencyPageTitle', subtitle: 'constituencyPageSubtitle', intro: 'constituencyIntroText' }
  });

  initStandaloneShowcaseManager({
    sectorKey: 'corporation',
    prefix: 'corp',
    capPrefix: 'Corp',
    label: 'Corporation',
    settingsKeys: { title: 'corporationPageTitle', subtitle: 'corporationPageSubtitle', intro: 'corporationIntroText' }
  });

  // Blogs Pages Manager (/blogs/)
  function initBlogsPagesManager() {
    initHeroLockManager({
      prefix: 'blog',
      capPrefix: 'Blog',
      label: 'Blogs Page',
      settingsKeys: { title: 'blogPageTitle', subtitle: 'blogPageSubtitle', intro: 'blogIntroText' },
      defaultSubtitle: 'BLOGS'
    });

    const card = document.getElementById('blogSelectionCard');
    const lockBadge = document.getElementById('blogSelectionLockBadge');
    const editBtn = document.getElementById('btnEditBlogSelection');
    const saveBtn = document.getElementById('btnSaveBlogSelection');
    const cancelBtn = document.getElementById('btnCancelBlogSelection');
    const selectAllBtn = document.getElementById('btnBlogSelectAllShown');
    const deselectAllBtn = document.getElementById('btnBlogDeselectAllShown');
    const filterBar = document.getElementById('blogCategoryFilterBar');
    const searchIn = document.getElementById('blogSearchInput');
    const tbody = document.getElementById('blogSelectorTableBody');
    const statusEl = document.getElementById('blogSelectionStatusMsg');

    let snapshotIds = new Set();

    function refreshSelectorTable() {
      const items = (window.adminUI.currentData && window.adminUI.currentData.sectorInitiatives) || [];
      window.adminUI.renderBlogSelectorTable(items);
    }

    function setSelectionLocked(locked) {
      window.adminUI.blogSelectionEditing = !locked;
      if (card) card.classList.toggle('is-locked', locked);
      if (lockBadge) lockBadge.innerText = locked ? 'Locked' : 'Editing';
      if (editBtn) editBtn.style.display = locked ? 'inline-flex' : 'none';
      if (saveBtn) saveBtn.style.display = locked ? 'none' : 'inline-flex';
      if (cancelBtn) cancelBtn.style.display = locked ? 'none' : 'inline-flex';
      if (selectAllBtn) selectAllBtn.disabled = locked;
      if (deselectAllBtn) deselectAllBtn.disabled = locked;
      refreshSelectorTable();
    }

    setSelectionLocked(true);

    if (editBtn) {
      editBtn.addEventListener('click', () => {
        snapshotIds = new Set(Array.from(window.adminUI.draftBlogSelectedIds || []));
        if (statusEl) statusEl.style.display = 'none';
        setSelectionLocked(false);
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        window.adminUI.draftBlogSelectedIds = new Set(Array.from(snapshotIds));
        setSelectionLocked(true);
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const selectedArr = Array.from(window.adminUI.draftBlogSelectedIds || []);
        saveBtn.disabled = true;
        const res = await window.adminService.updateSettings({ blogSelectedIds: selectedArr });
        saveBtn.disabled = false;
        if (res && res.success) {
          setSelectionLocked(true);
          if (statusEl) {
            statusEl.innerText = `Saved ${selectedArr.length} article${selectedArr.length === 1 ? '' : 's'} to display on live /blogs/ page!`;
            statusEl.style.display = 'block';
            setTimeout(() => { statusEl.style.display = 'none'; }, 4000);
          }
          await refreshAdminData();
        } else {
          window.adminUI.showToast((res && res.message) || 'Error saving blog page articles selection');
        }
      });
    }

    if (filterBar) {
      filterBar.addEventListener('click', (e) => {
        const pill = e.target.closest('.sectorFilterPill[data-blog-filter]');
        if (!pill) return;
        const nextFilter = pill.getAttribute('data-blog-filter') || 'all';
        window.adminUI.activeBlogFilter = nextFilter;
        filterBar.querySelectorAll('.sectorFilterPill[data-blog-filter]').forEach(p => {
          p.classList.toggle('active', p === pill);
        });
        refreshSelectorTable();
      });
    }

    if (searchIn) {
      searchIn.addEventListener('input', () => {
        window.adminUI.blogSearchQuery = searchIn.value || '';
        refreshSelectorTable();
      });
    }

    if (tbody) {
      tbody.addEventListener('change', (e) => {
        const cb = e.target.closest('.blogCheckInput[data-blog-select-id]');
        if (!cb || !window.adminUI.blogSelectionEditing) return;
        const idStr = String(cb.getAttribute('data-blog-select-id'));
        if (!window.adminUI.draftBlogSelectedIds) {
          window.adminUI.draftBlogSelectedIds = new Set();
        }
        if (cb.checked) window.adminUI.draftBlogSelectedIds.add(idStr);
        else window.adminUI.draftBlogSelectedIds.delete(idStr);
        refreshSelectorTable();
      });
    }

    function applyBulkToShown(shouldSelect) {
      if (!window.adminUI.blogSelectionEditing) return;
      const items = (window.adminUI.currentData && window.adminUI.currentData.sectorInitiatives) || [];
      const shown = window.adminUI.getFilteredBlogCandidateItems(items);
      if (!window.adminUI.draftBlogSelectedIds) {
        window.adminUI.draftBlogSelectedIds = new Set();
      }
      shown.forEach(item => {
        const idStr = String(item.id);
        if (shouldSelect) window.adminUI.draftBlogSelectedIds.add(idStr);
        else window.adminUI.draftBlogSelectedIds.delete(idStr);
      });
      refreshSelectorTable();
    }

    if (selectAllBtn) selectAllBtn.addEventListener('click', () => applyBulkToShown(true));
    if (deselectAllBtn) deselectAllBtn.addEventListener('click', () => applyBulkToShown(false));
  }

  initBlogsPagesManager();

  // Report Card Form
  const reportCardForm = document.getElementById('reportCardForm');
  if (reportCardForm) {
    reportCardForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pdfUrl = window.adminUI.getVal('reportCardPdfUploadPath');
      if (!pdfUrl) {
        const fileEl = document.getElementById('reportCardPdfUploadFile');
        if (fileEl && typeof window.adminUI.showUploadFieldError === 'function') {
          window.adminUI.showUploadFieldError(fileEl, 'Please upload a PDF document before saving.');
          fileEl.focus();
        }
        window.adminUI.showToast('Please attach a PDF document first.', 'error');
        return;
      }

      const payload = {
        id: window.adminUI.getVal('reportCardId'),
        title: window.adminUI.getVal('reportCardTitle'),
        year: window.adminUI.getVal('reportCardYear'),
        pdfUrl: pdfUrl
      };

      const res = await window.adminService.saveReportCard(payload);
      if (res.success) {
        window.adminUI.showToast('Report Card PDF saved successfully!');
        reportCardForm.reset();
        window.adminUI.setVal('reportCardId', '');
        window.adminUI.setVal('reportCardPdfUploadPath', '');
        const sEl = document.getElementById('reportCardFileStatus');
        const nEl = document.getElementById('reportCardFileNameDisplay');
        const fileEl = document.getElementById('reportCardPdfUploadFile');
        if (sEl) sEl.style.display = 'none';
        if (nEl) {
          nEl.innerText = '';
          if (nEl.tagName === 'A') nEl.href = '#';
        }
        if (fileEl) {
          fileEl.value = '';
          if (typeof window.adminUI.clearUploadFieldError === 'function') window.adminUI.clearUploadFieldError(fileEl);
          if (typeof window.adminUI.setInlineUploadBadge === 'function') window.adminUI.setInlineUploadBadge(fileEl, '', '');
        }
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Error saving report card');
      }
    });
  }

  // Contact Form Notification Email Form
  const notificationEmailForm = document.getElementById('notificationEmailForm');
  if (notificationEmailForm) {
    notificationEmailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById('settingNotificationEmail');
      const emailVal = emailInput ? emailInput.value.trim() : '';

      if (!emailVal || !emailVal.includes('@') || !emailVal.includes('.')) {
        window.adminUI.showToast('Please enter a valid email address.');
        return;
      }

      const res = await window.adminService.updateSettings({
        adminNotificationEmail: emailVal
      });

      if (res.success) {
        window.adminUI.showToast('Notification email updated successfully! Future Contact Us submissions will be sent to ' + emailVal);
        const notifBadge = document.getElementById('currentNotificationEmailBadge');
        if (notifBadge) notifBadge.innerText = emailVal;
        const inboxNotifBadge = document.getElementById('inboxNotificationEmailBadge');
        if (inboxNotifBadge) inboxNotifBadge.innerText = emailVal;
        await refreshAdminData();
      } else {
        window.adminUI.showToast(res.message || 'Failed to update notification email.');
      }
    });
  }

  // Send Test Email button
  const btnSendTestEmail = document.getElementById('btnSendTestEmail');
  if (btnSendTestEmail) {
    btnSendTestEmail.addEventListener('click', async () => {
      const emailInput = document.getElementById('settingNotificationEmail');
      const emailVal = emailInput ? emailInput.value.trim() : '';
      if (!emailVal || !emailVal.includes('@')) {
        window.adminUI.showToast('Please enter a valid email address first.');
        return;
      }

      btnSendTestEmail.disabled = true;
      btnSendTestEmail.innerText = 'Sending...';

      try {
        const res = await window.adminService.sendTestEmail(emailVal);
        if (res.success) {
          window.adminUI.showToast(res.message || `Test email sent successfully to ${emailVal}!`);
        } else {
          window.adminUI.showToast(res.message || 'Failed to send test email.');
        }
      } catch (err) {
        window.adminUI.showToast('Error sending test email: ' + err.message);
      } finally {
        btnSendTestEmail.disabled = false;
        btnSendTestEmail.innerText = 'Send Test Email';
      }
    });
  }
}

// 3. Table Event Delegation (Edit & Delete)
function setupTableEventDelegation() {
  document.addEventListener('click', async (e) => {
    const target = e.target;

    // Edit Initiative Pillar (Primary 8 Sectors)
    if (target.classList.contains('editPillarBtn')) {
      const id = target.getAttribute('data-id');
      const item = (window.adminUI.currentData.initiativePillars || []).find(p => String(p.id) === String(id));
      if (item) {
        const isActive = item.active !== false;
        window.adminUI.setVal('pillarId', item.id);
        window.adminUI.setVal('pillarTitle', item.title);
        window.adminUI.setVal('pillarLink', item.link);
        window.adminUI.setVal('pillarIntro', item.intro || '');
        window.adminUI.setCheckbox('pillarActive', isActive);
        const activeLabel = document.getElementById('pillarActiveLabel');
        if (activeLabel) {
          activeLabel.innerText = isActive
            ? 'Active (Visible on Live Website)'
            : 'Inactive (Hidden from Live Website)';
          activeLabel.style.color = isActive ? '#15803d' : '#64748b';
        }
        const badge = document.getElementById('pillarAutoUrlBadge');
        if (badge) badge.innerText = item.link || computePillarUrl(item.title);
        const btnCancel = document.getElementById('btnCancelPillar');
        if (btnCancel) btnCancel.style.display = 'inline-block';
        const form = document.getElementById('initiativePillarForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const titleIn = document.getElementById('pillarTitle');
        if (titleIn) titleIn.focus();
      }
    }

    // Delete Initiative Pillar
    if (target.classList.contains('deletePillarBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Initiative Pillar',
        message: 'Are you sure you want to permanently delete this initiative pillar? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteInitiativePillar(id);
        await refreshAdminData();
        window.adminUI.showToast('Initiative pillar deleted successfully.', 'success');
      }
    }


    // Delete Highlight
    if (target.classList.contains('deleteHighlightBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Highlight',
        message: 'Are you sure you want to permanently delete this highlight card? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteKeyHighlight(id);
        await refreshAdminData();
        window.adminUI.showToast('Highlight deleted successfully.', 'success');
      }
    }

    // Edit Highlight
    if (target.classList.contains('editHighlightBtn')) {
      const id = target.getAttribute('data-id');
      const item = (window.adminUI.currentData.keyHighlights || []).find(k => String(k.id) === String(id));
      if (item) {
        window.adminUI.setVal('highlightId', item.id);
        window.adminUI.setVal('highlightTitle', item.title);
        window.adminUI.setVal('highlightIssue', item.issue);
        window.adminUI.setVal('highlightDesc', item.description);
        window.adminUI.setVal('highlightDonateUrl', item.donateUrl);
        if (typeof window.adminUI.updateHighlightValidationState === 'function') {
          window.adminUI.updateHighlightValidationState({ showInvalid: true });
        }
        const form = document.getElementById('highlightForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const titleIn = document.getElementById('highlightTitle');
        if (titleIn) titleIn.focus();
      }
    }

    // Delete Meet Kunal
    if (target.classList.contains('deleteMeetBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Biography Slide',
        message: 'Are you sure you want to permanently delete this Meet Kunal biography slide? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteMeetKunal(id);
        await refreshAdminData();
        window.adminUI.showToast('Biography slide deleted successfully.', 'success');
      }
    }

    // Edit Meet Kunal
    if (target.classList.contains('editMeetBtn')) {
      const id = target.getAttribute('data-id');
      const item = (window.adminUI.currentData.meetKunal || []).find(m => String(m.id) === String(id));
      if (item) {
        window.adminUI.setVal('meetId', item.id);
        window.adminUI.setVal('meetTitle', item.title);
        window.adminUI.setVal('meetContent', item.content);
        if (typeof window.adminUI.updateMeetSlideValidationState === 'function') {
          window.adminUI.updateMeetSlideValidationState({ showInvalid: true });
        }
        const form = document.getElementById('meetForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const titleIn = document.getElementById('meetTitle');
        if (titleIn) titleIn.focus();
      }
    }

    // Delete Standalone Page Topic (Constituency / Corporation)
    const standaloneDeleteBtn = e.target.closest('.standaloneDeleteTopicBtn');
    if (standaloneDeleteBtn) {
      e.preventDefault();
      const id = standaloneDeleteBtn.getAttribute('data-id');
      const pfx = standaloneDeleteBtn.getAttribute('data-prefix') || '';
      if (!id || !pfx) return;
      if (await window.adminUI.showConfirm({
        title: 'Delete Topic',
        message: 'Are you sure you want to permanently delete this topic? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        const res = await window.adminService.deleteSectorItem(id);
        if (res && res.success) {
          if (window.adminUI.getVal(`${pfx}ItemId`) === String(id)) {
            const capPfx = pfx.charAt(0).toUpperCase() + pfx.slice(1);
            const resetBtn = document.getElementById(`btnReset${capPfx}ToNew`);
            if (resetBtn) resetBtn.click();
          }
          await refreshAdminData();
        } else {
          window.adminUI.showToast((res && res.message) || 'Error deleting topic');
        }
      }
      return;
    }

    // Edit Standalone Page Topic (Constituency / Corporation)
    const standaloneEditBtn = e.target.closest('.standaloneEditTopicBtn');
    if (standaloneEditBtn) {
      e.preventDefault();
      const id = standaloneEditBtn.getAttribute('data-id');
      const pfx = standaloneEditBtn.getAttribute('data-prefix') || '';
      if (!id || !pfx) return;
      let item = (window.adminUI.currentData && window.adminUI.currentData.sectorInitiatives || []).find(s => String(s.id) === String(id));
      if (!item) {
        const contentRes = await window.adminService.getContent();
        if (contentRes && contentRes.success && contentRes.data) {
          window.adminUI.currentData = contentRes.data;
          item = (contentRes.data.sectorInitiatives || []).find(s => String(s.id) === String(id));
        }
      }
      if (item) {
        const capPfx = pfx.charAt(0).toUpperCase() + pfx.slice(1);
        window.adminUI.setVal(`${pfx}ItemId`, item.id);
        window.adminUI.setVal(`${pfx}ItemCategory`, item.category || item.issue || '');
        window.adminUI.setVal(`${pfx}ItemTitle`, item.title || '');
        window.adminUI.setVal(`${pfx}ItemSubtitle`, item.subtitle || '');
        try {
          const d = item.publishedAt ? new Date(Number(item.publishedAt)) : new Date();
          window.adminUI.setVal(`${pfx}ItemDate`, isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10));
        } catch (err) {
          window.adminUI.setVal(`${pfx}ItemDate`, new Date().toISOString().slice(0, 10));
        }
        const fullBody = (Array.isArray(item.paragraphs) && item.paragraphs.length)
          ? item.paragraphs.join('\n\n')
          : (item.description || '');
        window.adminUI.setVal(`${pfx}ItemDesc`, fullBody);

        window.adminUI.sectionDraftPhotos[pfx] = Array.isArray(item.photos)
          ? item.photos.map(p => ({ src: p.src || '', caption: p.caption || '' })).filter(p => p.src)
          : [];
        window.adminUI.renderPhotoListFor(`${pfx}PhotosList`, window.adminUI.sectionDraftPhotos[pfx]);
        window.adminUI.populateVideoFieldsFor(pfx, item.video);

        const errBox = document.getElementById(`${pfx}FormValidationError`);
        if (errBox) errBox.style.display = 'none';
        const okBox = document.getElementById(`${pfx}FormSuccessMsg`);
        if (okBox) okBox.style.display = 'none';

        const headingEl = document.getElementById(`${pfx}FormHeading`);
        if (headingEl) headingEl.innerText = `Editing Topic #${item.id}`;
        const saveBtn = document.getElementById(`btnSave${capPfx}Item`);
        if (saveBtn) saveBtn.innerText = 'Update Topic';
        const cancelBtn = document.getElementById(`btnCancel${capPfx}Item`);
        if (cancelBtn) cancelBtn.style.display = 'inline-block';

        const form = document.getElementById(`${pfx}TopicForm`);
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const titleIn = document.getElementById(`${pfx}ItemTitle`);
        if (titleIn) titleIn.focus();
      }
      return;
    }

    // Delete Sector Item
    const deleteSectorBtn = e.target.closest('.deleteSectorBtn');
    if (deleteSectorBtn) {
      e.preventDefault();
      const id = deleteSectorBtn.getAttribute('data-id');
      if (!id) return;
      if (await window.adminUI.showConfirm({
        title: 'Delete Category Topic',
        message: 'Are you sure you want to permanently delete this category topic? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        const res = await window.adminService.deleteSectorItem(id);
        if (res && res.success) {
          if (window.adminUI.getVal('sectorItemId') === String(id)) {
            window.adminUI.setVal('sectorItemId', '');
            window.adminUI.setVal('sectorItemSubtitle', '');
            const sectorFormEl = document.getElementById('sectorInitiativeForm');
            if (sectorFormEl) sectorFormEl.reset();
            window.adminUI.sectorDraftPhotos = [];
            window.adminUI.renderSectorPhotosList();
            window.adminUI.clearSectorVideoFields();
            const headingEl = document.getElementById('sectorFormHeading');
            if (headingEl) headingEl.innerText = 'Add New Category Topic';
            const btnSave = document.getElementById('btnSaveSectorItem');
            if (btnSave) btnSave.innerText = 'Save Topic';
            const btnCancel = document.getElementById('btnCancelSectorItem');
            if (btnCancel) btnCancel.style.display = 'none';
          }
          await refreshAdminData();
        } else {
          window.adminUI.showToast((res && res.message) || 'Error deleting category topic');
        }
      }
      return;
    }

    // Edit Sector Item
    const editSectorBtn = e.target.closest('.editSectorBtn');
    if (editSectorBtn) {
      e.preventDefault();
      const id = editSectorBtn.getAttribute('data-id');
      if (!id) return;
      let item = (window.adminUI.currentData && window.adminUI.currentData.sectorInitiatives || []).find(s => String(s.id) === String(id));
      if (!item) {
        const contentRes = await window.adminService.getContent();
        if (contentRes && contentRes.success && contentRes.data) {
          window.adminUI.currentData = contentRes.data;
          item = (contentRes.data.sectorInitiatives || []).find(s => String(s.id) === String(id));
        }
      }
      if (item) {
        const normSector = window.adminUI.normalizeSectorKey(item.sector);
        window.adminUI.setVal('sectorItemId', item.id);
        window.adminUI.setVal('sectorPageSelect', normSector);
        window.adminUI.setVal('sectorItemCategory', item.category || item.issue || '');
        window.adminUI.setVal('sectorItemTitle', item.title || '');
        window.adminUI.setVal('sectorItemSubtitle', item.subtitle || '');

        const dateInputVal = (() => {
          try {
            const d = item.publishedAt ? new Date(Number(item.publishedAt)) : new Date();
            return isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
          } catch (err) {
            return new Date().toISOString().slice(0, 10);
          }
        })();
        window.adminUI.setVal('sectorItemDate', dateInputVal);

        const fullBody = (Array.isArray(item.paragraphs) && item.paragraphs.length)
          ? item.paragraphs.join('\n\n')
          : (item.description || '');
        window.adminUI.setVal('sectorItemDesc', fullBody);
        if (typeof window.adminUI.updateSectorContentValidationState === 'function') {
          window.adminUI.updateSectorContentValidationState({ showInvalid: false });
        }

        window.adminUI.sectorDraftPhotos = Array.isArray(item.photos)
          ? item.photos.map(p => ({ src: p.src || '', caption: p.caption || '' })).filter(p => p.src)
          : [];
        window.adminUI.renderSectorPhotosList();

        window.adminUI.populateSectorVideoFields(item.video);

        const errBox = document.getElementById('sectorFormValidationError');
        if (errBox) errBox.style.display = 'none';
        const okBox = document.getElementById('sectorFormSuccessMsg');
        if (okBox) okBox.style.display = 'none';

        const headingEl = document.getElementById('sectorFormHeading');
        if (headingEl) headingEl.innerText = `Editing Topic #${item.id}`;
        const btnSave = document.getElementById('btnSaveSectorItem');
        if (btnSave) btnSave.innerText = 'Update Topic';
        const btnCancel = document.getElementById('btnCancelSectorItem');
        if (btnCancel) btnCancel.style.display = 'inline-block';

        const form = document.getElementById('sectorInitiativeForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const titleIn = document.getElementById('sectorItemTitle');
        if (titleIn) titleIn.focus();
      }
      return;
    }

    // Delete Parliament Item
    if (target.classList.contains('deleteParlBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Parliamentary Item',
        message: 'Are you sure you want to permanently delete this parliamentary item? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteParliamentItem(id);
        await refreshAdminData();
        window.adminUI.showToast('Parliamentary item deleted successfully.', 'success');
      }
    }

    // Edit Parliament Item
    if (target.classList.contains('editParlBtn')) {
      const id = target.getAttribute('data-id');
      const item = (window.adminUI.currentData.parliamentItems || []).find(p => String(p.id) === String(id));
      if (item) {
        window.adminUI.setVal('parliamentItemId', item.id);
        window.adminUI.setVal('parliamentItemTitle', item.title);
        window.adminUI.setVal('parliamentItemDesc', item.description);
        const form = document.getElementById('parliamentItemForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    // Delete Project
    if (target.classList.contains('deleteProjBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Project Item',
        message: 'Are you sure you want to permanently delete this project item? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteProject(id);
        await refreshAdminData();
        window.adminUI.showToast('Project item deleted successfully.', 'success');
      }
    }

    // Edit Project
    if (target.classList.contains('editProjBtn')) {
      const id = target.getAttribute('data-id');
      const item = (window.adminUI.currentData.constituencyProjects || []).find(c => String(c.id) === String(id));
      if (item) {
        window.adminUI.setVal('constituencyProjectId', item.id);
        window.adminUI.setVal('constituencyProjectTitle', item.title);
        window.adminUI.setVal('constituencyProjectCategory', item.category);
        window.adminUI.setVal('constituencyProjectDesc', item.description);
        const form = document.getElementById('constituencyProjectForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    // Delete Gallery
    const deleteGalleryBtn = e.target.closest('.deleteGalleryBtn');
    if (deleteGalleryBtn) {
      e.preventDefault();
      const id = deleteGalleryBtn.getAttribute('data-id');
      if (!id) return;
      if (await window.adminUI.showConfirm({
        title: 'Delete Gallery Item',
        message: 'Are you sure you want to permanently delete this gallery item? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        const res = await window.adminService.deleteGallery(id);
        if (res && res.success) {
          await refreshAdminData();
          window.adminUI.showToast('Gallery item deleted successfully.', 'success');
        } else {
          window.adminUI.showToast(res?.message || 'Error deleting gallery item.', 'error');
        }
      }
      return;
    }

    // Edit Gallery
    const editGalleryBtn = e.target.closest('.editGalleryBtn');
    if (editGalleryBtn) {
      e.preventDefault();
      const id = editGalleryBtn.getAttribute('data-id');
      const item = (window.adminUI.currentData?.gallery || []).find(g => String(g.id) === String(id));
      if (item) {
        window.adminUI.setVal('galleryId', item.id);
        window.adminUI.setVal('galleryTitle', item.title || '');
        if (typeof window.adminUI.updateGalleryTitleValidationState === 'function') {
          window.adminUI.updateGalleryTitleValidationState({ resetTouched: true });
        }
        window.adminUI.syncGalleryTypeUI(item.type || 'image');
        if (item.type === 'video') {
          const vidFileInput = document.getElementById('galleryVideoFile');
          if (vidFileInput) vidFileInput.value = '';
          if (item.url && (item.url.startsWith('/uploads') || item.url.startsWith('uploads/'))) {
            window.adminUI.setVal('galleryVideoPath', item.url);
            window.adminUI.setVal('galleryVideoUrl', '');
            const vidPrev = document.getElementById('galleryVideoPreview');
            if (vidPrev) {
              vidPrev.src = window.adminService.getEffectiveMediaUrl(item.url);
              vidPrev.style.display = 'block';
            }
            const btn = document.getElementById('btnRemoveVideo');
            if (btn) btn.style.display = 'inline-block';
          } else {
            window.adminUI.setVal('galleryVideoUrl', item.url || '');
            window.adminUI.setVal('galleryVideoPath', '');
            if (typeof window.removeUploadedVideo === 'function') {
              const vidPrev = document.getElementById('galleryVideoPreview');
              if (vidPrev) { vidPrev.src = ''; vidPrev.style.display = 'none'; }
              const btn = document.getElementById('btnRemoveVideo');
              if (btn) btn.style.display = 'none';
            }
          }
          if (typeof window.adminUI.validateGalleryVideoInputs === 'function') {
            window.adminUI.validateGalleryVideoInputs();
          }
        } else {
          window.adminUI.setVal('galleryImagePath', item.url || '');
          window.adminUI.setPreview('galleryImagePreview', item.url || '');
          const fileInput = document.getElementById('galleryImageFile');
          if (fileInput) fileInput.value = '';
          const previewBox = document.querySelector('#galleryImageUploadGroup .imagePreviewBox');
          if (previewBox) {
            previewBox.style.display = item.url ? 'block' : 'none';
          }
        }
        const form = document.getElementById('galleryForm');
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const titleIn = document.getElementById('galleryTitle');
        if (titleIn) titleIn.focus();
      }
      return;
    }

    // Delete Message
    if (target.classList.contains('deleteMsgBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Contact Message',
        message: 'Are you sure you want to permanently delete this contact message? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteMessage(id);
        await refreshAdminData();
        window.adminUI.showToast('Contact message deleted successfully.', 'success');
      }
    }

    // Delete Report Card
    if (target.classList.contains('deleteReportCardBtn')) {
      const id = target.getAttribute('data-id');
      if (await window.adminUI.showConfirm({
        title: 'Delete Report Card',
        message: 'Are you sure you want to permanently delete this report card PDF? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      })) {
        await window.adminService.deleteReportCard(id);
        await refreshAdminData();
        window.adminUI.showToast('Report card deleted successfully.', 'success');
      }
    }

    // Edit Report Card
    if (target.classList.contains('editReportCardBtn')) {
      const id = target.getAttribute('data-id');
      const card = (window.adminUI.currentData.reportCards || []).find(c => String(c.id) === String(id));
      if (card) {
        window.adminUI.setVal('reportCardId', card.id);
        window.adminUI.setVal('reportCardTitle', card.title);
        window.adminUI.setVal('reportCardYear', card.year);
        window.adminUI.setVal('reportCardPdfUploadPath', card.pdfUrl);
        const sEl = document.getElementById('reportCardFileStatus');
        const nEl = document.getElementById('reportCardFileNameDisplay');
        const fileEl = document.getElementById('reportCardPdfUploadFile');
        const cleanPdfUrl = String(card.pdfUrl || '').trim();
        if (sEl) sEl.style.display = cleanPdfUrl ? 'inline-flex' : 'none';
        if (nEl) {
          const cleanName = cleanPdfUrl ? decodeURIComponent(cleanPdfUrl.split('?')[0].split('/').pop() || cleanPdfUrl) : '';
          nEl.innerText = cleanName;
          if (nEl.tagName === 'A') nEl.href = cleanPdfUrl ? window.adminUI.bustingUrl(cleanPdfUrl) : '#';
        }
        if (fileEl) {
          fileEl.value = '';
          if (typeof window.adminUI.clearUploadFieldError === 'function') window.adminUI.clearUploadFieldError(fileEl);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  });

  // Live Active/Inactive Toggle for Constituency Initiatives
  document.addEventListener('change', async (e) => {
    const toggle = e.target;
    if (!toggle || !toggle.classList || !toggle.classList.contains('pillarActiveToggle')) return;

    const id = toggle.getAttribute('data-id');
    const list = (window.adminUI.currentData && window.adminUI.currentData.initiativePillars) || [];
    const item = list.find(p => String(p.id) === String(id));
    if (!item) return;

    const nextActive = toggle.checked;
    toggle.disabled = true;

    try {
      const res = await window.adminService.saveInitiativePillar({
        id: item.id,
        title: item.title,
        link: item.link,
        key: item.key,
        intro: item.intro || '',
        active: nextActive
      });

      if (res && res.success) {
        await refreshAdminData();
      } else {
        toggle.checked = !nextActive;
        window.adminUI.showToast((res && res.message) || 'Failed to update initiative visibility');
      }
    } catch (err) {
      toggle.checked = !nextActive;
      window.adminUI.showToast('Failed to update initiative visibility');
    } finally {
      toggle.disabled = false;
    }
  });
}

// 4. Live Clean QR Code Generator
function setupQrGenerator() {
  const qrInput = document.getElementById('settingWhatsappChannel');
  if (qrInput) {
    let qrSeq = 0;
    qrInput.addEventListener('input', async () => {
      const seq = ++qrSeq;
      const text = qrInput.value.trim();
      if (!text) {
        window.adminUI.setVal('settingWhatsappQrPath', '');
        window.adminUI.setPreview('settingWhatsappQrPreview', '');
        return;
      }
      const res = await window.adminService.generateQr(text);
      if (seq !== qrSeq) return;
      if (res.success && res.data) {
        window.adminUI.setVal('settingWhatsappQrPath', res.data.qrUrl);
        window.adminUI.setPreview('settingWhatsappQrPreview', res.data.qrUrl);
      }
    });
  }
}

function bindPhotoDragDrop(containerEl, getArray, renderFn) {
  if (!containerEl || containerEl.dataset.dndBound === '1') return;
  containerEl.dataset.dndBound = '1';

  let dragFromIdx = null;

  const clearDragClasses = () => {
    containerEl.querySelectorAll('.sectorPhotoCard').forEach((c) => {
      c.classList.remove('is-dragging', 'is-drop-target');
    });
  };

  const restoreDraggable = () => {
    containerEl.querySelectorAll('.sectorPhotoCard').forEach((c) => {
      c.draggable = true;
    });
  };

  // Keep caption inputs and action buttons interactive without initiating card drags
  containerEl.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.sectorPhotoCard');
    if (!card) return;
    card.draggable = !e.target.closest('input, textarea, button');
  });

  window.addEventListener('pointerup', restoreDraggable, { passive: true });

  containerEl.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.sectorPhotoCard');
    if (!card) return;
    if (e.target.closest('input, textarea, button')) {
      e.preventDefault();
      return;
    }
    dragFromIdx = Number(card.getAttribute('data-photo-idx'));
    if (isNaN(dragFromIdx)) {
      dragFromIdx = null;
      e.preventDefault();
      return;
    }
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', String(dragFromIdx));
      } catch (err) {}
    }
    requestAnimationFrame(() => card.classList.add('is-dragging'));
  });

  containerEl.addEventListener('dragover', (e) => {
    const card = e.target.closest('.sectorPhotoCard');
    if (!card || dragFromIdx === null) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const overIdx = Number(card.getAttribute('data-photo-idx'));
    containerEl.querySelectorAll('.sectorPhotoCard.is-drop-target').forEach((c) => {
      if (c !== card) c.classList.remove('is-drop-target');
    });
    if (!isNaN(overIdx) && overIdx !== dragFromIdx) {
      card.classList.add('is-drop-target');
    } else {
      card.classList.remove('is-drop-target');
    }
  });

  containerEl.addEventListener('dragleave', (e) => {
    const card = e.target.closest('.sectorPhotoCard');
    if (card && !card.contains(e.relatedTarget)) {
      card.classList.remove('is-drop-target');
    }
  });

  containerEl.addEventListener('drop', (e) => {
    const card = e.target.closest('.sectorPhotoCard');
    if (!card) {
      clearDragClasses();
      dragFromIdx = null;
      return;
    }
    e.preventDefault();
    const arr = typeof getArray === 'function' ? getArray() : null;
    const rawData = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
    const fromIdx = dragFromIdx !== null ? dragFromIdx : Number(rawData);
    const toIdx = Number(card.getAttribute('data-photo-idx'));
    clearDragClasses();
    dragFromIdx = null;

    if (!Array.isArray(arr) || isNaN(fromIdx) || isNaN(toIdx) || fromIdx === toIdx) return;
    if (fromIdx < 0 || fromIdx >= arr.length || toIdx < 0 || toIdx >= arr.length) return;

    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    if (typeof renderFn === 'function') renderFn();
  });

  containerEl.addEventListener('dragend', () => {
    clearDragClasses();
    dragFromIdx = null;
    restoreDraggable();
  });
}

// 5. Gallery Photos & Videos Lightbox Preview Modal
function setupGalleryPreviewModal() {
  const modal = document.getElementById('galleryPreviewModal');
  const closeBtn = document.getElementById('galleryPreviewCloseBtn');
  const mediaWrap = document.getElementById('galleryPreviewMediaWrap');
  const titleEl = document.getElementById('galleryPreviewTitle');
  const badgeEl = document.getElementById('galleryPreviewTypeBadge');
  if (!modal || !closeBtn || !mediaWrap) return;

  let closeTimer = null;

  const closePreview = () => {
    if (!modal.classList.contains('is-open')) return;
    modal.classList.remove('is-visible');
    modal.setAttribute('aria-hidden', 'true');
    const vid = mediaWrap.querySelector('video');
    if (vid) {
      try { vid.pause(); } catch (err) {}
    }
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      modal.classList.remove('is-open');
      mediaWrap.innerHTML = '';
    }, 220);
  };

  const openPreview = (type, src, title) => {
    if (!src) return;
    if (closeTimer) clearTimeout(closeTimer);

    mediaWrap.innerHTML = '';
    if (type === 'video') {
      const videoEl = document.createElement('video');
      videoEl.src = src;
      videoEl.controls = true;
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      mediaWrap.appendChild(videoEl);
    } else {
      const imgEl = document.createElement('img');
      imgEl.src = src;
      imgEl.alt = title || 'Gallery Preview';
      mediaWrap.appendChild(imgEl);
    }

    if (titleEl) titleEl.innerText = title || (type === 'video' ? 'Gallery Video' : 'Gallery Image');
    if (badgeEl) badgeEl.innerText = type === 'video' ? 'VIDEO' : 'IMAGE';

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    void modal.offsetWidth;
    requestAnimationFrame(() => {
      modal.classList.add('is-visible');
      closeBtn.focus({ preventScroll: true });
    });
  };

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.galleryPreviewTrigger, .galleryPreviewLinkBtn');
    if (!trigger) return;
    e.preventDefault();
    const type = trigger.getAttribute('data-preview-type') || 'image';
    const src = trigger.getAttribute('data-preview-src') || '';
    const title = trigger.getAttribute('data-preview-title') || '';
    openPreview(type, src, title);
  });

  closeBtn.addEventListener('click', closePreview);
}

// 6. Gallery Table Row Drag-and-Drop Reordering (Persisted Live)
function setupGalleryTableDragDrop() {
  const tbody = document.getElementById('galleryTableBody');
  const statusEl = document.getElementById('galleryOrderStatus');
  if (!tbody || tbody.dataset.dndBound === '1') return;
  tbody.dataset.dndBound = '1';

  let dragFromIdx = null;
  let statusTimer = null;

  const showStatus = (msg, isError) => {
    if (!statusEl) return;
    if (statusTimer) clearTimeout(statusTimer);
    statusEl.innerText = msg;
    statusEl.style.color = isError ? '#b91c1c' : '#059669';
    statusEl.style.background = isError ? '#fef2f2' : '#ecfdf5';
    statusEl.style.borderColor = isError ? '#fecaca' : '#a7f3d0';
    statusEl.classList.add('is-visible');
    statusTimer = setTimeout(() => {
      statusEl.classList.remove('is-visible');
    }, 2400);
  };

  const clearClasses = () => {
    tbody.querySelectorAll('tr.gallerySortRow').forEach((r) => {
      r.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after');
    });
  };

  const restoreDraggable = () => {
    tbody.querySelectorAll('tr.gallerySortRow').forEach((r) => {
      r.draggable = true;
    });
  };

  tbody.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('tr.gallerySortRow');
    if (!row) return;
    row.draggable = !e.target.closest('button, a, input, select, textarea');
  });

  window.addEventListener('pointerup', restoreDraggable, { passive: true });

  tbody.addEventListener('dragstart', (e) => {
    const row = e.target.closest('tr.gallerySortRow');
    if (!row) return;
    if (e.target.closest('button, a, input, select, textarea')) {
      e.preventDefault();
      return;
    }
    dragFromIdx = Number(row.getAttribute('data-gallery-idx'));
    if (isNaN(dragFromIdx)) {
      dragFromIdx = null;
      e.preventDefault();
      return;
    }
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', String(dragFromIdx));
      } catch (err) {}
    }
    requestAnimationFrame(() => row.classList.add('is-dragging'));
  });

  tbody.addEventListener('dragover', (e) => {
    const row = e.target.closest('tr.gallerySortRow');
    if (!row || dragFromIdx === null) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const overIdx = Number(row.getAttribute('data-gallery-idx'));
    tbody.querySelectorAll('tr.gallerySortRow').forEach((r) => {
      if (r !== row) r.classList.remove('is-drop-before', 'is-drop-after');
    });
    row.classList.remove('is-drop-before', 'is-drop-after');
    if (!isNaN(overIdx) && overIdx !== dragFromIdx) {
      row.classList.add(overIdx < dragFromIdx ? 'is-drop-before' : 'is-drop-after');
    }
  });

  tbody.addEventListener('dragleave', (e) => {
    const row = e.target.closest('tr.gallerySortRow');
    if (row && !row.contains(e.relatedTarget)) {
      row.classList.remove('is-drop-before', 'is-drop-after');
    }
  });

  tbody.addEventListener('drop', async (e) => {
    const row = e.target.closest('tr.gallerySortRow');
    if (!row) {
      clearClasses();
      dragFromIdx = null;
      return;
    }
    e.preventDefault();
    const gallery = (window.adminUI.currentData && window.adminUI.currentData.gallery) || null;
    const rawData = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
    const fromIdx = dragFromIdx !== null ? dragFromIdx : Number(rawData);
    const toIdx = Number(row.getAttribute('data-gallery-idx'));
    clearClasses();
    dragFromIdx = null;

    if (!Array.isArray(gallery) || isNaN(fromIdx) || isNaN(toIdx) || fromIdx === toIdx) return;
    if (fromIdx < 0 || fromIdx >= gallery.length || toIdx < 0 || toIdx >= gallery.length) return;

    const prevGallery = gallery.slice();
    const [moved] = gallery.splice(fromIdx, 1);
    gallery.splice(toIdx, 0, moved);
    window.adminUI.renderGalleryTable(gallery);

    try {
      const orderedIds = gallery.map(g => g.id);
      const res = await window.adminService.reorderGallery(orderedIds);
      if (res && res.success) {
        if (Array.isArray(res.data)) {
          window.adminUI.currentData.gallery = res.data;
          window.adminUI.renderGalleryTable(res.data);
        }
        showStatus('Order saved', false);
      } else {
        window.adminUI.currentData.gallery = prevGallery;
        window.adminUI.renderGalleryTable(prevGallery);
        showStatus('Could not save order', true);
      }
    } catch (err) {
      window.adminUI.currentData.gallery = prevGallery;
      window.adminUI.renderGalleryTable(prevGallery);
      showStatus('Could not save order', true);
    }
  });

  tbody.addEventListener('dragend', () => {
    clearClasses();
    dragFromIdx = null;
    restoreDraggable();
  });
}
