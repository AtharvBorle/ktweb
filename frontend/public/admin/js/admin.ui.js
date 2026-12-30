/**
 * Enterprise Admin UI Manager
 * Exact element bindings matching admin index.html including Visibility Toggles, Gallery & Report Cards
 */

class AdminUIManager {
  constructor() {
    this.currentData = null;
    this.activeSectorFilter = 'all';
    this.sectorDraftPhotos = [];
    this.sectionDraftPhotos = { const: [], corp: [] };
    this.heroEditState = { const: false, corp: false, blog: false };
    this.activeBlogFilter = 'all';
    this.blogSearchQuery = '';
    this.blogSelectionEditing = false;
    this.draftBlogSelectedIds = null;
  }

  resolveBlogSelectedIds(settings, items) {
    const s = settings || {};
    if (Array.isArray(s.blogSelectedIds)) {
      return new Set(s.blogSelectedIds.map(id => String(id).trim()).filter(Boolean));
    }
    const allItems = Array.isArray(items) ? items : [];
    const fallbackIds = allItems
      .filter(it => this.normalizeSectorKey(it.sector) === 'initiatives')
      .map(it => String(it.id));
    return new Set(fallbackIds);
  }

  bustingUrl(url) {
    return window.adminService ? window.adminService.bustingUrl(url) : (url || '');
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  setVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val !== undefined && val !== null ? val : '';
  }

  getVal(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  setCheckbox(id, checked) {
    const el = document.getElementById(id);
    if (el) el.checked = Boolean(checked);
  }

  getCheckbox(id) {
    const el = document.getElementById(id);
    return el ? el.checked : true;
  }

  setPreview(id, url) {
    const el = document.getElementById(id);
    if (el) {
      if (el._previewObjectUrl) {
        try { URL.revokeObjectURL(el._previewObjectUrl); } catch (e) {}
        el._previewObjectUrl = '';
      }
      const box = el.closest('.imagePreviewBox');
      if (url && url.trim() !== '') {
        el.src = this.bustingUrl(url);
        el.style.display = 'block';
        if (box) box.style.display = 'inline-flex';
      } else {
        el.src = '';
        el.style.display = 'none';
        if (box) box.style.display = 'none';
      }
    }
  }

  /**
   * Renders an instant client-side preview from a local File using ObjectURL (<50ms)
   * while upload/optimization runs asynchronously.
   */
  setLocalObjectPreview(previewId, file) {
    const el = document.getElementById(previewId);
    if (!el || !file || typeof URL === 'undefined' || !URL.createObjectURL) return '';
    if (el._previewObjectUrl) {
      try { URL.revokeObjectURL(el._previewObjectUrl); } catch (e) {}
    }
    const objUrl = URL.createObjectURL(file);
    el._previewObjectUrl = objUrl;
    const box = el.closest('.imagePreviewBox');
    el.src = objUrl;
    el.style.display = 'block';
    if (box) box.style.display = 'inline-flex';
    return objUrl;
  }

  /**
   * Preloads the remote uploaded image offscreen and revokes the local ObjectURL only after
   * the remote image has decoded cleanly (preventing progressive top-to-bottom tearing or flicker).
   */
  syncPreviewToUploadedUrl(previewId, remoteUrl, activeObjUrl) {
    const el = document.getElementById(previewId);
    if (!el || !remoteUrl) return;
    const resolved = this.bustingUrl(remoteUrl);
    if (!resolved) return;

    const preloader = new Image();
    preloader.onload = () => {
      // Only update if this preview wasn't replaced by a newer selection
      if (activeObjUrl && el._previewObjectUrl && el._previewObjectUrl !== activeObjUrl) return;
      el.src = resolved;
      if (el._previewObjectUrl) {
        try { URL.revokeObjectURL(el._previewObjectUrl); } catch (e) {}
        el._previewObjectUrl = '';
      }
    };
    preloader.onerror = () => {
      if (activeObjUrl && el._previewObjectUrl && el._previewObjectUrl !== activeObjUrl) return;
      el.src = resolved;
    };
    preloader.src = resolved;
  }

  /**
   * Downscales oversized raster uploads (>350 KB, >1600px) cleanly to WebP (preserving PNG alpha transparency)
   * so large 2–3+ MB portraits/photos upload in ~150ms instead of 3–5 seconds.
   */
  async optimizeImageBeforeUpload(file) {
    if (!file || typeof document === 'undefined') return file;
    const mime = String(file.type || '').toLowerCase();
    const ext = this.getFileExtension(file.name);
    // Keep SVGs, GIFs (possibly animated), and compact files untouched
    if (ext === '.svg' || ext === '.gif' || mime === 'image/svg+xml' || mime === 'image/gif') return file;
    if (typeof file.size === 'number' && file.size <= 350 * 1024) return file;

    let bitmap = null;
    let fallbackObjUrl = '';
    try {
      let srcW = 0;
      let srcH = 0;
      let sourceDrawable = null;

      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(file);
        srcW = bitmap.width;
        srcH = bitmap.height;
        sourceDrawable = bitmap;
      } else {
        fallbackObjUrl = URL.createObjectURL(file);
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = fallbackObjUrl;
        });
        srcW = img.naturalWidth || img.width;
        srcH = img.naturalHeight || img.height;
        sourceDrawable = img;
      }

      if (!srcW || !srcH) return file;

      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(sourceDrawable, 0, 0, targetW, targetH);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
      if (!blob || blob.size >= file.size) return file;

      const base = (file.name || 'image').replace(/\.[^/.]+$/, '');
      return new File([blob], `${base}.webp`, { type: 'image/webp', lastModified: Date.now() });
    } catch (err) {
      return file;
    } finally {
      if (bitmap && typeof bitmap.close === 'function') {
        try { bitmap.close(); } catch (e) {}
      }
      if (fallbackObjUrl) {
        try { URL.revokeObjectURL(fallbackObjUrl); } catch (e) {}
      }
    }
  }

  setInlineUploadBadge(fileInput, state, text) {
    if (!fileInput) return;
    const container = fileInput.closest('.formGroup') || fileInput.parentElement;
    if (!container) return;
    let badge = container.querySelector('.inlineUploadTimingBadge[data-for="' + fileInput.id + '"]');
    if (!text) {
      if (badge) badge.style.display = 'none';
      return;
    }
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'inlineUploadTimingBadge';
      badge.setAttribute('data-for', fileInput.id);
      badge.style.cssText = 'display:inline-flex; align-items:center; gap:6px; margin-top:6px; padding:3px 9px; border-radius:999px; font-size:11.5px; font-weight:600;';
      const hint = fileInput.nextElementSibling && fileInput.nextElementSibling.classList && fileInput.nextElementSibling.classList.contains('uploadFormatHint')
        ? fileInput.nextElementSibling
        : fileInput;
      hint.insertAdjacentElement('afterend', badge);
    }
    if (state === 'uploading') {
      badge.style.background = '#eff6ff';
      badge.style.color = '#1d4ed8';
      badge.style.border = '1px solid #bfdbfe';
    } else if (state === 'done') {
      badge.style.background = '#ecfdf5';
      badge.style.color = '#047857';
      badge.style.border = '1px solid #a7f3d0';
    } else {
      badge.style.background = '#f8fafc';
      badge.style.color = '#475569';
      badge.style.border = '1px solid #cbd5e1';
    }
    badge.textContent = text;
    badge.style.display = 'inline-flex';
  }

  showLoginScreen() {
    document.documentElement.classList.remove('admin-session-likely');
    document.documentElement.classList.add('admin-session-none');
    const login = document.getElementById('loginScreen');
    const app = document.getElementById('adminApp');
    if (login) login.style.display = 'flex';
    if (app) app.style.display = 'none';
  }

  showAdminApp(admin) {
    document.documentElement.classList.remove('admin-session-none');
    document.documentElement.classList.add('admin-session-likely');
    const login = document.getElementById('loginScreen');
    const app = document.getElementById('adminApp');
    if (login) login.style.display = 'none';
    if (app) app.style.display = 'flex';

    if (admin && admin.name) {
      const nameEl = document.getElementById('adminNameDisplay');
      if (nameEl) nameEl.innerText = admin.name;
    }
  }

  setupTabNavigation() {
    const tabs = document.querySelectorAll('.navTab');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        const target = tab.getAttribute('data-tab');
        if (!target) return;

        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const sections = document.querySelectorAll('.tabSection');
        sections.forEach(s => s.classList.remove('active'));

        const activeSection = document.getElementById(`tab-${target}`);
        if (activeSection) activeSection.classList.add('active');

        const titleEl = document.getElementById('currentTabTitle');
        if (titleEl) titleEl.innerText = tab.innerText;

        const contentBody = document.querySelector('.contentBody');
        if (contentBody) contentBody.scrollTop = 0;

        // Persist active tab across page refreshes
        try {
          sessionStorage.setItem('kt_admin_active_tab', target);
        } catch (err) {}

        // When switching to gallery tab, ensure gallery upload type and sections are strictly synced
        if (target === 'gallery') {
          this.syncGalleryTypeUI();
        }

      });
    });

    // Restore last active tab on refresh
    try {
      const savedTab = sessionStorage.getItem('kt_admin_active_tab');
      if (savedTab) {
        const savedTabBtn = document.querySelector(`.navTab[data-tab="${savedTab}"]`);
        if (savedTabBtn) savedTabBtn.click();
      }
    } catch (err) {}

    document.querySelectorAll('.navTabTrigger').forEach(btn => {
      btn.addEventListener('click', () => {
        const tabName = btn.getAttribute('data-tab');
        const targetTab = document.querySelector(`.navTab[data-tab="${tabName}"]`);
        if (targetTab) targetTab.click();
      });
    });

    const galleryType = document.getElementById('galleryType');
    if (galleryType) {
      // Synchronize initial state on load from persistence or current dropdown value
      this.syncGalleryTypeUI();

      galleryType.addEventListener('change', () => {
        this.syncGalleryTypeUI(galleryType.value);
      });
    }

    const galleryVideoUrl = document.getElementById('galleryVideoUrl');
    if (galleryVideoUrl) {
      galleryVideoUrl.addEventListener('input', () => {
        this.clearGalleryFormError();
        this.validateGalleryVideoInputs();
      });
    }

    const galleryTitle = document.getElementById('galleryTitle');
    if (galleryTitle) {
      galleryTitle.addEventListener('input', () => {
        this.clearGalleryFormError();
        this.updateGalleryTitleValidationState({ showInvalid: false });
      });
      galleryTitle.addEventListener('blur', () => {
        if (String(galleryTitle.value || '').trim().length > 0 || galleryTitle.dataset.touchedValidation === '1') {
          galleryTitle.dataset.touchedValidation = '1';
          this.updateGalleryTitleValidationState({ showInvalid: true });
        }
      });
    }

    const galleryImageFile = document.getElementById('galleryImageFile');
    if (galleryImageFile) {
      galleryImageFile.addEventListener('change', () => {
        this.clearGalleryFormError();
      });
    }
  }

  getMaxUploadSizeBytes() {
    return 50 * 1024 * 1024; // 50 MB
  }

  getFileExtension(nameOrPath) {
    if (!nameOrPath) return '';
    const clean = String(nameOrPath).split('?')[0].split('#')[0].trim().toLowerCase();
    const dotIdx = clean.lastIndexOf('.');
    return dotIdx !== -1 ? clean.slice(dotIdx) : '';
  }

  /**
   * Validates selected image files against supported formats and max 50 MB size.
   * Returns an error message string if invalid, or '' if valid.
   */
  validateImageUploadFile(file) {
    if (!file) return 'No image file selected.';
    const ext = this.getFileExtension(file.name);
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'];
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    const mime = (file.type || '').trim().toLowerCase();

    if (!allowedExts.includes(ext) || (mime && !allowedMimes.includes(mime))) {
      const label = ext || mime || 'unknown';
      return `Unsupported image format (${label}). Allowed formats: JPG, JPEG, PNG, WEBP, GIF, SVG.`;
    }
    const maxBytes = this.getMaxUploadSizeBytes();
    if (typeof file.size === 'number' && file.size > maxBytes) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      return `Image "${file.name}" (${mb} MB) exceeds the maximum allowed size of 50 MB. Please choose a smaller file.`;
    }
    return '';
  }

  validatePdfUploadFile(file) {
    if (!file) return 'No PDF file selected.';
    const ext = this.getFileExtension(file.name);
    const mime = (file.type || '').trim().toLowerCase();
    if (ext !== '.pdf' || (mime && mime !== 'application/pdf')) {
      return `Invalid file format (${ext || mime || 'unknown'}). Only PDF (.pdf) files are allowed.`;
    }
    const maxBytes = this.getMaxUploadSizeBytes();
    if (typeof file.size === 'number' && file.size > maxBytes) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      return `PDF "${file.name}" (${mb} MB) exceeds the maximum allowed file size of 50 MB. Please select a smaller PDF file.`;
    }
    return '';
  }

  clearUploadFieldError(fileInput) {
    if (!fileInput) return;
    fileInput.style.borderColor = '';
    fileInput.classList.remove('is-field-invalid', 'is-field-valid');
    const container = fileInput.closest('.formGroup') || fileInput.parentElement;
    if (!container) return;
    const errEl = container.querySelector('.fieldUploadError[data-for="' + fileInput.id + '"]');
    if (errEl) {
      errEl.textContent = '';
      errEl.style.display = 'none';
    }
  }

  setFieldValidState(inputEl) {
    if (!inputEl) return;
    this.clearUploadFieldError(inputEl);
    inputEl.classList.add('is-field-valid');
  }

  showUploadFieldError(fileInput, msg) {
    if (!fileInput) {
      this.showToast(msg, 'error');
      return;
    }
    this.clearUploadFieldError(fileInput);
    fileInput.classList.add('is-field-invalid');
    const container = fileInput.closest('.formGroup') || fileInput.parentElement;
    if (!container) {
      this.showToast(msg, 'error');
      return;
    }
    let errEl = container.querySelector('.fieldUploadError[data-for="' + fileInput.id + '"]');
    if (!errEl) {
      errEl = document.createElement('div');
      errEl.className = 'fieldUploadError';
      errEl.setAttribute('data-for', fileInput.id);
      errEl.setAttribute('role', 'alert');
      errEl.style.cssText = 'margin-top:8px; padding:8px 11px; border-radius:6px; background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; font-size:12.5px; font-weight:500; line-height:1.45;';
      const hintEl = fileInput.nextElementSibling && fileInput.nextElementSibling.classList && fileInput.nextElementSibling.classList.contains('uploadFormatHint')
        ? fileInput.nextElementSibling
        : fileInput;
      hintEl.insertAdjacentElement('afterend', errEl);
    }
    errEl.textContent = msg;
    errEl.style.display = 'block';
  }

  /**
   * Validates Header & Branding Contact Email.
   * Rejects malformed emails, spaces/.., and gibberish extensions like .insdsdsd.
   */
  validateContactEmail(rawEmail) {
    const val = String(rawEmail || '').trim();
    if (!val) {
      return 'Please enter a valid Contact Email address (e.g. office@kunaltilak.in).';
    }
    const emailRe = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,8}$/;
    if (val.length > 100 || !emailRe.test(val) || val.includes('..')) {
      return 'Invalid Contact Email format. Please enter a valid email address (e.g. office@kunaltilak.in).';
    }
    const domainPart = val.split('@')[1] || '';
    const tld = domainPart.split('.').pop() || '';
    if (
      /(.)\1{4,}/.test(val) ||
      /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(domainPart) ||
      /[bcdfghjklmnpqrstvwxyz]{4,}/i.test(tld)
    ) {
      return `Invalid email domain or extension (${domainPart}). Please enter a valid email address (e.g. office@kunaltilak.in).`;
    }
    return '';
  }

  /**
   * Validates Header & Branding Contact Phone for India (+91 + 10-digit mobile starting 6-9).
   * Rejects letters, unsupported special symbols, wrong country codes, and invalid digit lengths.
   */
  validateContactPhone(rawPhone) {
    const val = String(rawPhone || '').trim();
    if (!val) {
      return 'Please enter a valid Contact Phone number (e.g. +91 9876543210).';
    }
    if (!/^\+?[\d\s-]+$/.test(val) || val.indexOf('+') > 0 || (val.match(/\+/g) || []).length > 1) {
      return 'Invalid characters in Contact Phone. Only digits, optional +91 country code, spaces, and hyphens are allowed.';
    }
    const digits = val.replace(/\D/g, '');
    let local = '';
    if (val.startsWith('+')) {
      if (!digits.startsWith('91') || digits.length !== 12) {
        return 'Invalid country code or length. Use +91 followed by a 10-digit mobile number (e.g. +91 9876543210).';
      }
      local = digits.slice(2);
    } else if (digits.length === 10) {
      local = digits;
    } else if (digits.length === 11 && digits.startsWith('0')) {
      local = digits.slice(1);
    } else if (digits.length === 12 && digits.startsWith('91')) {
      local = digits.slice(2);
    } else {
      return 'Invalid mobile number length. Enter a 10-digit Indian mobile number (e.g. +91 9876543210 or 9876543210).';
    }
    if (!/^[6-9]\d{9}$/.test(local) || /^(\d)\1{9}$/.test(local)) {
      return 'Invalid mobile number. Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
    }
    return '';
  }

  getPhoneMaxDigitsLimit(rawPhone) {
    const trimmed = String(rawPhone || '').trimStart();
    if (trimmed.startsWith('+')) return 12; // +91 + 10 local mobile digits
    return 10; // strictly 10 local mobile digits
  }

  /**
   * Validates Blog Categories Associated Content (Paragraphs): 50 to 5,000 characters.
   */
  getSectorContentCharLimits() {
    return { min: 50, max: 5000 };
  }

  validateSectorContent(rawContent) {
    const { min, max } = this.getSectorContentCharLimits();
    const rawStr = String(rawContent || '');
    const trimmedLen = rawStr.trim().length;
    if (trimmedLen === 0) {
      return `Associated Content (Paragraphs) is required. Please enter between ${min} and ${max.toLocaleString()} characters.`;
    }
    if (trimmedLen < min) {
      return `Associated Content (Paragraphs) must be at least ${min} characters (currently ${trimmedLen} / ${min}).`;
    }
    if (trimmedLen > max || rawStr.length > max) {
      return `Associated Content (Paragraphs) cannot exceed ${max.toLocaleString()} characters (currently ${rawStr.length.toLocaleString()} / ${max.toLocaleString()}).`;
    }
    return '';
  }

  updateSectorContentValidationState({ showInvalid = false, resetTouched = false } = {}) {
    const descEl = document.getElementById('sectorItemDesc');
    const counterEl = document.getElementById('sectorItemDescCounter');
    if (!descEl) return;

    const { min, max } = this.getSectorContentCharLimits();
    if (resetTouched) {
      delete descEl.dataset.touchedValidation;
    }

    const rawStr = String(descEl.value || '');
    const trimmedLen = rawStr.trim().length;
    const rawLen = rawStr.length;

    if (counterEl) {
      counterEl.classList.remove('is-under', 'is-valid', 'is-over');
      if (rawLen > max) {
        counterEl.textContent = `${rawLen.toLocaleString()} / ${max.toLocaleString()} characters (limit exceeded)`;
        counterEl.classList.add('is-over');
      } else if (trimmedLen === 0 && rawLen === 0) {
        counterEl.textContent = `0 / ${max.toLocaleString()} characters`;
      } else if (trimmedLen < min) {
        counterEl.textContent = `${trimmedLen} / ${max.toLocaleString()} characters (${min - trimmedLen} more needed)`;
        counterEl.classList.add('is-under');
      } else {
        counterEl.textContent = `${rawLen.toLocaleString()} / ${max.toLocaleString()} characters`;
        counterEl.classList.add('is-valid');
      }
    }

    const err = this.validateSectorContent(rawStr);
    if (!err) {
      this.setFieldValidState(descEl);
    } else if (showInvalid || rawLen > max || descEl.dataset.touchedValidation === '1') {
      if (showInvalid) descEl.dataset.touchedValidation = '1';
      this.showUploadFieldError(descEl, err);
    } else {
      this.clearUploadFieldError(descEl);
    }
  }

  setupSectorContentValidation() {
    const descEl = document.getElementById('sectorItemDesc');
    if (!descEl || descEl.dataset.sectorContentValidationBound === '1') return;
    descEl.dataset.sectorContentValidationBound = '1';

    descEl.addEventListener('input', () => {
      this.updateSectorContentValidationState({ showInvalid: false });
    });

    descEl.addEventListener('blur', () => {
      if (String(descEl.value || '').trim().length > 0 || descEl.dataset.touchedValidation === '1') {
        descEl.dataset.touchedValidation = '1';
        this.updateSectorContentValidationState({ showInvalid: true });
      }
    });

    descEl.addEventListener('invalid', (e) => {
      e.preventDefault();
      this.updateSectorContentValidationState({ showInvalid: true });
      const err = this.validateSectorContent(descEl.value);
      const errBox = document.getElementById('sectorFormValidationError');
      if (errBox && err) {
        errBox.innerText = err;
        errBox.style.display = 'block';
      }
    });

    this.updateSectorContentValidationState({ resetTouched: true });
  }

  /**
   * Shared validator for short CMS headings (5–120 chars, meaningful letters, no numbers-only/spam).
   */
  validateEditorialTitle(rawTitle, fieldLabel = 'Title', min = 5, max = 120) {
    const val = String(rawTitle || '').trim();
    if (!val) {
      return `${fieldLabel} is required (${min}–${max} characters).`;
    }
    if (val.length < min) {
      return `${fieldLabel} must be at least ${min} characters long (currently ${val.length} / ${min}).`;
    }
    if (val.length > max) {
      return `${fieldLabel} cannot exceed ${max} characters (currently ${val.length} / ${max}).`;
    }
    if (!/^[a-zA-Z0-9\u0900-\u097F\s.,:&'"/()\-\u2013\u2014]+$/.test(val)) {
      return `${fieldLabel} contains invalid special characters. Use letters, numbers, and standard punctuation only.`;
    }
    if (!/[a-zA-Z\u0900-\u097F]{2,}/.test(val)) {
      return `${fieldLabel} must contain meaningful words (numbers or symbols alone are not allowed).`;
    }
    if (/(.)\1{3,}/.test(val)) {
      return `${fieldLabel} cannot contain excessive repeated characters.`;
    }
    if (/\S{21,}/.test(val) || /[bcdfghjklmnpqrstvwxyz]{7,}/i.test(val)) {
      return `Please enter a readable ${fieldLabel} with properly spaced words.`;
    }
    return '';
  }

  /**
   * Shared validator for concise CMS prose descriptions (min–max chars, >= 3 words, no gibberish/spam).
   */
  validateEditorialProse(rawContent, fieldLabel = 'Description', min = 25, max = 600) {
    const val = String(rawContent || '').trim();
    if (!val) {
      return `${fieldLabel} is required (${min}–${max} characters).`;
    }
    if (val.length < min) {
      return `${fieldLabel} must be at least ${min} characters long (currently ${val.length} / ${min}).`;
    }
    if (val.length > max) {
      return `${fieldLabel} cannot exceed ${max} characters (currently ${val.length} / ${max}).`;
    }
    if (!/^[a-zA-Z0-9\u0900-\u097F\s.,!?;:'"%&/()+\-\u2013\u2014\r\n]+$/.test(val)) {
      return `${fieldLabel} contains unsupported special symbols (e.g. @, #, $, *). Please enter clean text.`;
    }
    if (/(.)\1{3,}/.test(val)) {
      return `${fieldLabel} cannot contain excessive repeated characters.`;
    }
    const alphaWords = val.match(/[a-zA-Z\u0900-\u097F]{2,}/g) || [];
    if (alphaWords.length < 3) {
      return `${fieldLabel} must contain a meaningful sentence (at least 3 words).`;
    }
    if (/\S{26,}/.test(val) || /[bcdfghjklmnpqrstvwxyz]{7,}/i.test(val)) {
      return `Please enter readable sentences in ${fieldLabel} without unspaced gibberish.`;
    }
    return '';
  }

  validateHeroHeadline(rawTitle) {
    return this.validateEditorialTitle(rawTitle, 'Main Headline', 10, 120);
  }

  validateHeroBio(rawBio) {
    return this.validateEditorialProse(rawBio, 'Hero Short Bio Paragraph', 25, 400);
  }

  validateMeetSlideTitle(rawTitle) {
    return this.validateEditorialTitle(rawTitle, 'Slide Title');
  }

  validateMeetSlideContent(rawContent) {
    return this.validateEditorialProse(rawContent, 'Slide Content / Bio');
  }

  validateHighlightTitle(rawTitle) {
    return this.validateEditorialTitle(rawTitle, 'Title');
  }

  validateHighlightDesc(rawDesc) {
    return this.validateEditorialProse(rawDesc, 'Description');
  }

  /**
   * Optional support / donate cause URL validator (empty allowed; non-empty must be valid public http(s) URL).
   */
  validateHighlightDonateUrl(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val) return '';
    if (val.length > 500) {
      return 'Support / Donate Link cannot exceed 500 characters.';
    }
    if (/\s|[<>"'`]/.test(val)) {
      return 'Support / Donate Link cannot contain spaces or special quote characters.';
    }
    if (!/^https?:\/\//i.test(val)) {
      return 'Please enter a valid full URL starting with https:// or http:// (placeholders like "#" or plain text are not allowed).';
    }
    let parsed;
    try {
      parsed = new URL(val);
    } catch (e) {
      return 'Please enter a valid Support / Donate URL (e.g. https://hospitalcare.org/support).';
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Only http:// or https:// support/donate links are allowed.';
    }
    if (parsed.username || parsed.password) {
      return 'URLs containing embedded login credentials are not allowed.';
    }
    const host = (parsed.hostname || '').toLowerCase().replace(/\.+$/, '');
    const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
    const isIpv6 = host.includes(':');
    if (
      !host ||
      host === 'localhost' ||
      isIpv4 ||
      isIpv6 ||
      /\.(local|localhost|internal|test|invalid|example)$/i.test(host)
    ) {
      return 'Localhost, IP addresses, and private network URLs are not allowed. Enter a verified public link.';
    }
    const blockedDummyHosts = new Set([
      'example.com', 'www.example.com', 'example.org', 'www.example.org', 'example.net', 'www.example.net',
      'test.com', 'www.test.com', 'test.org', 'dummy.com', 'fake.com', 'sample.com', 'placeholder.com',
      'yourdomain.com', 'yourwebsite.com'
    ]);
    if (blockedDummyHosts.has(host)) {
      return 'Placeholder or dummy domains (like example.com or test.com) are not allowed.';
    }
    const shorteners = new Set([
      'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'is.gd', 'cutt.ly', 'ow.ly', 'shorturl.at'
    ]);
    if (shorteners.has(host)) {
      return 'Shortened redirect links are not allowed. Please enter the full destination https:// link.';
    }
    const parts = host.split('.');
    const tld = parts[parts.length - 1] || '';
    const validLabels = parts.length >= 2 && parts.every(p => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(p));
    if (
      !validLabels ||
      !/^[a-z]{2,12}$/i.test(tld) ||
      /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(tld) ||
      /(.)\1{3,}/.test(host)
    ) {
      return 'Please enter a valid website domain (e.g. https://hospitalcare.org/support).';
    }
    return '';
  }

  updateValidatedFieldsGroup(configs, { showInvalid = false, resetTouched = false } = {}) {
    configs.forEach(({ id, counterId, validator, min, max }) => {
      const el = document.getElementById(id);
      const counter = document.getElementById(counterId);
      if (!el) return;
      if (resetTouched) delete el.dataset.touchedValidation;
      const rawStr = String(el.value || '');
      const len = rawStr.trim().length;
      const err = validator(rawStr);

      if (counter) {
        counter.classList.remove('is-under', 'is-valid', 'is-over');
        if (rawStr.length > max) {
          counter.textContent = `${rawStr.length} / ${max}`;
          counter.classList.add('is-over');
        } else if (len === 0 && rawStr.length === 0) {
          counter.textContent = `0 / ${max}`;
        } else if (len < min || err) {
          counter.textContent = `${len} / ${max}`;
          counter.classList.add(len < min ? 'is-under' : 'is-over');
        } else {
          counter.textContent = `${rawStr.length} / ${max}`;
          counter.classList.add('is-valid');
        }
      }

      if (!err) {
        this.setFieldValidState(el);
      } else if (showInvalid || rawStr.length > max || el.dataset.touchedValidation === '1') {
        if (showInvalid) el.dataset.touchedValidation = '1';
        this.showUploadFieldError(el, err);
      } else {
        this.clearUploadFieldError(el);
      }
    });
  }

  bindValidatedFieldsGroup(configs, boundAttr) {
    configs.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el || el.dataset[boundAttr] === '1') return;
      el.dataset[boundAttr] = '1';
      el.addEventListener('input', () => this.updateValidatedFieldsGroup(configs, { showInvalid: false }));
      el.addEventListener('blur', () => {
        if (String(el.value || '').trim().length > 0 || el.dataset.touchedValidation === '1') {
          el.dataset.touchedValidation = '1';
          this.updateValidatedFieldsGroup(configs, { showInvalid: true });
        }
      });
    });
    this.updateValidatedFieldsGroup(configs, { resetTouched: true });
  }

  getMeetSlideFieldConfigs() {
    return [
      { id: 'meetTitle', counterId: 'meetTitleCounter', validator: (v) => this.validateMeetSlideTitle(v), min: 5, max: 120 },
      { id: 'meetContent', counterId: 'meetContentCounter', validator: (v) => this.validateMeetSlideContent(v), min: 25, max: 600 }
    ];
  }

  getHighlightFieldConfigs() {
    return [
      { id: 'highlightTitle', counterId: 'highlightTitleCounter', validator: (v) => this.validateHighlightTitle(v), min: 5, max: 120 },
      { id: 'highlightDesc', counterId: 'highlightDescCounter', validator: (v) => this.validateHighlightDesc(v), min: 25, max: 600 }
    ];
  }

  updateMeetSlideValidationState(opts = {}) {
    this.updateValidatedFieldsGroup(this.getMeetSlideFieldConfigs(), opts);
  }

  updateHighlightValidationState(opts = {}) {
    this.updateValidatedFieldsGroup(this.getHighlightFieldConfigs(), opts);
    const donateEl = document.getElementById('highlightDonateUrl');
    if (donateEl) {
      if (opts.resetTouched) delete donateEl.dataset.touchedValidation;
      const rawUrl = String(donateEl.value || '').trim();
      if (!rawUrl) {
        this.clearUploadFieldError(donateEl);
      } else {
        const urlErr = this.validateHighlightDonateUrl(rawUrl);
        if (!urlErr) {
          this.setFieldValidState(donateEl);
        } else {
          const isObviouslyNotHttpPrefix = !/^h(?:t(?:t(?:p(?:s?(?::(?:\/(?:\/.*)?)?)?)?)?)?)?$/i.test(rawUrl);
          if (opts.showInvalid || donateEl.dataset.touchedValidation === '1' || isObviouslyNotHttpPrefix) {
            if (opts.showInvalid || isObviouslyNotHttpPrefix) donateEl.dataset.touchedValidation = '1';
            this.showUploadFieldError(donateEl, urlErr);
          } else {
            this.clearUploadFieldError(donateEl);
          }
        }
      }
    }
  }

  setupMeetSlideValidation() {
    this.bindValidatedFieldsGroup(this.getMeetSlideFieldConfigs(), 'meetValidationBound');
  }

  getHeroFieldConfigs() {
    return [
      { id: 'heroHeadlineInput', counterId: 'heroHeadlineCounter', validator: (v) => this.validateHeroHeadline(v), min: 10, max: 120 },
      { id: 'heroBioInput', counterId: 'heroBioCounter', validator: (v) => this.validateHeroBio(v), min: 25, max: 400 }
    ];
  }

  updateHeroValidationState(opts = {}) {
    this.updateValidatedFieldsGroup(this.getHeroFieldConfigs(), opts);
  }

  setupHeroValidation() {
    this.bindValidatedFieldsGroup(this.getHeroFieldConfigs(), 'heroValidationBound');
  }

  setupHighlightValidation() {
    this.bindValidatedFieldsGroup(this.getHighlightFieldConfigs(), 'highlightValidationBound');
    const donateEl = document.getElementById('highlightDonateUrl');
    if (donateEl && donateEl.dataset.highlightUrlBound !== '1') {
      donateEl.dataset.highlightUrlBound = '1';
      donateEl.addEventListener('input', () => this.updateHighlightValidationState({ showInvalid: false }));
      donateEl.addEventListener('blur', () => {
        if (String(donateEl.value || '').trim().length > 0 || donateEl.dataset.touchedValidation === '1') {
          donateEl.dataset.touchedValidation = '1';
          this.updateHighlightValidationState({ showInvalid: true });
        } else {
          this.clearUploadFieldError(donateEl);
        }
      });
    }
    this.updateHighlightValidationState({ resetTouched: true });
  }

  setupContactSettingsValidation() {
    const emailEl = document.getElementById('settingContactEmail');
    const phoneEl = document.getElementById('settingContactPhone');

    const applyLiveState = (el, validator, alwaysShowLive) => {
      const err = validator(el.value);
      if (!err) {
        this.setFieldValidState(el);
      } else if (alwaysShowLive || el.dataset.touchedValidation === '1') {
        this.showUploadFieldError(el, err);
      } else {
        this.clearUploadFieldError(el);
      }
    };

    if (emailEl && emailEl.dataset.contactValidationBound !== '1') {
      emailEl.dataset.contactValidationBound = '1';
      emailEl.addEventListener('input', () => applyLiveState(emailEl, (v) => this.validateContactEmail(v), false));
      emailEl.addEventListener('blur', () => {
        emailEl.dataset.touchedValidation = '1';
        applyLiveState(emailEl, (v) => this.validateContactEmail(v), true);
      });
    }

    if (phoneEl && phoneEl.dataset.contactValidationBound !== '1') {
      phoneEl.dataset.contactValidationBound = '1';

      // Block letters, unsupported symbols, and extra digits once 10 mobile digits are entered
      phoneEl.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const navKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Home', 'End', 'Enter'];
        if (navKeys.includes(e.key) || e.key.length > 1) return;

        const selStart = phoneEl.selectionStart ?? phoneEl.value.length;
        const selEnd = phoneEl.selectionEnd ?? phoneEl.value.length;
        const selectedText = phoneEl.value.slice(selStart, selEnd);

        if (!/^[0-9+\s-]$/.test(e.key)) {
          e.preventDefault();
          return;
        }
        if (e.key === '+' && (selStart > 0 || (phoneEl.value.includes('+') && !selectedText.includes('+')))) {
          e.preventDefault();
          return;
        }
        if (/^[0-9]$/.test(e.key)) {
          const remainingVal = phoneEl.value.slice(0, selStart) + phoneEl.value.slice(selEnd);
          const remainingDigits = remainingVal.replace(/\D/g, '');
          const futurePreview = phoneEl.value.slice(0, selStart) + e.key + phoneEl.value.slice(selEnd);
          const maxDigits = this.getPhoneMaxDigitsLimit(futurePreview);
          if (remainingDigits.length >= maxDigits) {
            e.preventDefault();
          }
        }
      });

      // Fallback guard for mobile/IME input insertion beyond 10 digits or disallowed chars
      phoneEl.addEventListener('beforeinput', (e) => {
        if (!e.data || e.inputType === 'deleteContentBackward' || e.inputType === 'deleteContentForward') return;
        const selStart = phoneEl.selectionStart ?? phoneEl.value.length;
        const selEnd = phoneEl.selectionEnd ?? phoneEl.value.length;
        if (!/^[0-9+\s-]+$/.test(e.data)) {
          e.preventDefault();
          return;
        }
        const addedDigits = e.data.replace(/\D/g, '');
        if (addedDigits.length > 0 && e.data.length === 1) {
          const remainingVal = phoneEl.value.slice(0, selStart) + phoneEl.value.slice(selEnd);
          const remainingDigits = remainingVal.replace(/\D/g, '');
          const futurePreview = phoneEl.value.slice(0, selStart) + e.data + phoneEl.value.slice(selEnd);
          const maxDigits = this.getPhoneMaxDigitsLimit(futurePreview);
          if (remainingDigits.length >= maxDigits) {
            e.preventDefault();
          }
        }
      });

      phoneEl.addEventListener('input', () => {
        phoneEl.dataset.touchedValidation = '1';
        applyLiveState(phoneEl, (v) => this.validateContactPhone(v), true);
      });

      phoneEl.addEventListener('blur', () => {
        phoneEl.dataset.touchedValidation = '1';
        applyLiveState(phoneEl, (v) => this.validateContactPhone(v), true);
      });
    }
  }

  isValidVideoExtension(nameOrPath) {
    if (!nameOrPath) return false;
    const clean = String(nameOrPath).split('?')[0].split('#')[0].trim().toLowerCase();
    return /\.(mp4|webm|mov|ogg)$/.test(clean);
  }

  isValidVideoFile(file) {
    if (!file) return false;
    const allowedMimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];
    const hasValidExt = this.isValidVideoExtension(file.name);
    const mime = (file.type || '').trim().toLowerCase();
    // Require valid video extension, and reject any non-video MIME (e.g. image/*, application/pdf)
    if (!hasValidExt) return false;
    if (mime && !allowedMimes.includes(mime)) return false;
    return true;
  }

  validateGalleryTitle(rawTitle, currentId = '') {
    const cleanTitle = String(rawTitle || '').trim().replace(/\s+/g, ' ');
    if (!cleanTitle) {
      return 'Please enter a title or caption.';
    }
    const items = (this.currentData && Array.isArray(this.currentData.gallery)) ? this.currentData.gallery : [];
    const targetNorm = cleanTitle.toLowerCase();
    const excludeId = String(currentId || '').trim();
    const duplicate = items.find(item => {
      if (!item || (excludeId && String(item.id) === excludeId)) return false;
      const itemNorm = String(item.title || '').trim().replace(/\s+/g, ' ').toLowerCase();
      return itemNorm === targetNorm;
    });
    if (duplicate) {
      return `A gallery item with the title "${cleanTitle}" already exists. Please enter a unique title.`;
    }
    return '';
  }

  updateGalleryTitleValidationState({ showInvalid = false, resetTouched = false } = {}) {
    const titleEl = document.getElementById('galleryTitle');
    if (!titleEl) return '';
    if (resetTouched) delete titleEl.dataset.touchedValidation;
    const rawVal = String(titleEl.value || '');
    const currentId = this.getVal('galleryId') || '';
    const err = this.validateGalleryTitle(rawVal, currentId);

    if (!err) {
      this.setFieldValidState(titleEl);
    } else if (showInvalid || titleEl.dataset.touchedValidation === '1' || (rawVal.trim().length > 0 && err.includes('already exists'))) {
      if (showInvalid || (rawVal.trim().length > 0 && err.includes('already exists'))) {
        titleEl.dataset.touchedValidation = '1';
      }
      this.showUploadFieldError(titleEl, err);
    } else {
      this.clearUploadFieldError(titleEl);
    }
    return err;
  }

  showGalleryFormError(msg) {
    const formErrEl = document.getElementById('galleryFormValidationError');
    if (formErrEl) {
      formErrEl.textContent = msg;
      formErrEl.style.display = 'block';
    }
  }

  clearGalleryFormError() {
    const formErrEl = document.getElementById('galleryFormValidationError');
    if (formErrEl) {
      formErrEl.textContent = '';
      formErrEl.style.display = 'none';
    }
  }

  clearGalleryVideoError() {
    const errEl = document.getElementById('galleryVideoValidationError');
    const urlInputEl = document.getElementById('galleryVideoUrl');
    const uploadBoxEl = document.getElementById('galleryVideoUploadBox');
    if (errEl) {
      errEl.textContent = '';
      errEl.style.display = 'none';
    }
    if (urlInputEl) {
      urlInputEl.style.borderColor = '';
    }
    if (uploadBoxEl) {
      uploadBoxEl.style.borderColor = '#cbd5e1';
      uploadBoxEl.style.background = '#f8fafc';
    }
  }

  showGalleryVideoError(msg, target = 'both') {
    this.clearGalleryVideoError();
    const errEl = document.getElementById('galleryVideoValidationError');
    const urlInputEl = document.getElementById('galleryVideoUrl');
    const uploadBoxEl = document.getElementById('galleryVideoUploadBox');

    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'block';
    }
    if ((target === 'url' || target === 'both') && urlInputEl) {
      urlInputEl.style.borderColor = '#ef4444';
    }
    if ((target === 'file' || target === 'both') && uploadBoxEl) {
      uploadBoxEl.style.borderColor = '#ef4444';
      uploadBoxEl.style.background = '#fef2f2';
    }
  }

  validateGalleryVideoInputs() {
    const vidPath = (this.getVal('galleryVideoPath') || '').trim();
    const vidUrl = (this.getVal('galleryVideoUrl') || '').trim();
    const fileInput = document.getElementById('galleryVideoFile');
    const selectedFile = fileInput && fileInput.files && fileInput.files[0];
    const hasSelectedFile = !!selectedFile;

    if (hasSelectedFile && !this.isValidVideoFile(selectedFile)) {
      const msg = 'Invalid file format. Please upload a valid video file (.mp4, .webm, .mov, or .ogg) only — photos and non-video files are not allowed.';
      this.showGalleryVideoError(msg, 'file');
      return { valid: false, reason: 'invalid_format', message: msg };
    }

    if (vidPath && !this.isValidVideoExtension(vidPath)) {
      const msg = 'Invalid file format. Only video files (.mp4, .webm, .mov, or .ogg) are allowed.';
      this.showGalleryVideoError(msg, 'file');
      return { valid: false, reason: 'invalid_format', message: msg };
    }

    const hasFile = vidPath.length > 0 || hasSelectedFile;
    const hasUrl = vidUrl.length > 0;

    if (hasFile && hasUrl) {
      const msg = 'Only one type of media input can be provided. Please provide either a video file upload or a video URL, not both.';
      this.showGalleryVideoError(msg, 'both');
      return { valid: false, reason: 'both', message: msg };
    }

    this.clearGalleryVideoError();
    return { valid: true, hasFile, hasUrl };
  }

  syncGalleryTypeUI(preferredType) {
    const galleryType = document.getElementById('galleryType');
    const imgGroup = document.getElementById('galleryImageUploadGroup');
    const vidGroup = document.getElementById('galleryVideoUrlGroup');
    if (!galleryType || !imgGroup || !vidGroup) return;

    let type = preferredType;
    if (!type) {
      try {
        type = localStorage.getItem('admin_gallery_media_type');
      } catch (e) {}
    }
    if (!type) {
      type = galleryType.value || 'image';
    }

    galleryType.value = type;
    try {
      localStorage.setItem('admin_gallery_media_type', type);
    } catch (e) {}

    const isVideo = type === 'video';
    imgGroup.style.display = isVideo ? 'none' : 'block';
    vidGroup.style.display = isVideo ? 'block' : 'none';
    this.clearGalleryFormError();
    this.validateGalleryVideoInputs();
  }

  populateForms(data) {
    this.currentData = data;

    // 1. Settings & Section Visibility
    if (data.settings) {
      const s = data.settings;
      this.setVal('settingCandidateName', s.candidateName);
      this.setVal('settingDesignation', s.designation);
      this.setVal('votesCount', s.votesCount);
      this.setVal('settingVotesCount', s.votesCount);
      this.setVal('settingVotesDescription', s.votesDescription);
      this.setVal('settingShortBio', s.shortBio);
      this.setVal('settingContactEmail', s.contactEmail);
      this.setVal('settingContactPhone', s.contactPhone);
      const emailIn = document.getElementById('settingContactEmail');
      if (emailIn) {
        if (!this.validateContactEmail(emailIn.value)) this.setFieldValidState(emailIn);
        else this.clearUploadFieldError(emailIn);
      }
      const phoneIn = document.getElementById('settingContactPhone');
      if (phoneIn) {
        if (!this.validateContactPhone(phoneIn.value)) this.setFieldValidState(phoneIn);
        else this.clearUploadFieldError(phoneIn);
      }
      this.setVal('settingOfficeAddress', s.officeAddress);
      this.setVal('settingWhatsappChannel', s.whatsappChannel);

      // Contact Form Notification Email
      const notifEmail = s.adminNotificationEmail || 'johnwick380900@gmail.com';
      this.setVal('settingNotificationEmail', notifEmail);
      const notifBadge = document.getElementById('currentNotificationEmailBadge');
      if (notifBadge) notifBadge.innerText = notifEmail;
      const inboxNotifBadge = document.getElementById('inboxNotificationEmailBadge');
      if (inboxNotifBadge) inboxNotifBadge.innerText = notifEmail;

      this.setVal('settingBjpLogoPath', s.bjpLogo || '');
      this.setPreview('settingBjpLogoPreview', s.bjpLogo || '');

      this.setVal('settingCandLogoPath', s.candidateLogo || '');
      this.setPreview('settingCandLogoPreview', s.candidateLogo || '');

      this.setVal('settingWhatsappQrPath', s.whatsappQrCode || '');
      this.setPreview('settingWhatsappQrPreview', s.whatsappQrCode || '');

      this.setVal('settingSubpageBannerPath', s.subpageHeaderBanner || '');
      this.setPreview('settingSubpageBannerPreview', s.subpageHeaderBanner || '');

      this.setVal('settingInstagramUrl', s.instagramUrl);
      this.setVal('settingFacebookUrl', s.facebookUrl);
      this.setVal('settingYoutubeUrl', s.youtubeUrl);
      this.setVal('settingLinkedinUrl', s.linkedinUrl);

      // Section Headings & Intros
      this.setVal('hlSectionHeadingInput', s.keyHighlightsHeading);
      this.setVal('hlSectionImgPath', s.keyHighlightsImage || '');
      this.setPreview('hlSectionImgPreview', s.keyHighlightsImage || '');

      this.setVal('meetSectionTitleInput', s.meetKunalSectionTitle);
      this.setVal('meetLeaderImgPath', s.meetKunalImage || '');
      this.setPreview('meetLeaderImgPreview', s.meetKunalImage || '');

      this.setVal('initSectionTitleInput', s.initiativesSectionTitle);
      this.setVal('initSectionDescInput', s.initiativesSectionDesc);

      this.setVal('parliamentPageTitleInput', s.parliamentPageTitle);
      this.setVal('parliamentIntroTextInput', s.parliamentIntroText);
      this.setVal('parliamentAttendanceInput', s.parliamentAttendance);
      this.setVal('parliamentDebatesInput', s.parliamentDebates);
      this.setVal('parliamentQuestionsInput', s.parliamentQuestions);
      this.setVal('parliamentZeroHourInput', s.parliamentZeroHour);

      this.setVal('projectsPageTitleInput', s.projectsPageTitle);
      this.setVal('projectsIntroTextInput', s.projectsIntroText);

      // Visibility Toggles Binding
      const v = s.sectionVisibility || {};
      this.setCheckbox('visHero', v.hero !== false);
      this.setCheckbox('visKeyHighlights', v.keyHighlights !== false);
      this.setCheckbox('visMeetKunal', v.meetKunal !== false);
      this.setCheckbox('visInitiatives', v.initiatives !== false);
      this.setCheckbox('visBjym', v.bjym !== false);
      this.setCheckbox('visGallery', v.gallery !== false);
      this.setCheckbox('visSectorLinks', v.sectorLinks !== false);
      this.setCheckbox('visReportCard', v.reportCard !== false);
      this.setCheckbox('visContact', v.contact !== false);
      this.setCheckbox('visFooter', v.footer !== false);
    }

    // 2. Hero Form
    if (data.hero) {
      const h = data.hero;
      this.setVal('heroHeadlineInput', h.headline);
      this.setVal('heroBioInput', h.heroBio);
      this.updateHeroValidationState({ showInvalid: false });
      this.setVal('reportCardPdfPath', h.reportCardPdf || '');
      this.updateHeroPdfPreview(h.reportCardPdf || '');

      this.setVal('heroPortraitPath', h.heroPortrait || '');
      this.setPreview('heroPortraitPreview', h.heroPortrait || '');

      this.setVal('heroBgPath', h.heroBackground || '');
      this.setPreview('heroBgPreview', h.heroBackground || '');
    }

    // 2.5 Standalone Constituency, Corporation & Blogs Hero Forms
    if (data.settings) {
      const s = data.settings;
      if (!this.heroEditState || !this.heroEditState.const) {
        this.setVal('constHeroTitleInput', s.constituencyPageTitle || 'Constituency Initiatives');
        this.setVal('constHeroSubtitleInput', s.constituencyPageSubtitle || 'CONSTITUENCY');
        this.setVal('constHeroIntroInput', s.constituencyIntroText || '');
      }
      if (!this.heroEditState || !this.heroEditState.corp) {
        this.setVal('corpHeroTitleInput', s.corporationPageTitle || 'Corporation Initiatives');
        this.setVal('corpHeroSubtitleInput', s.corporationPageSubtitle || 'CORPORATION');
        this.setVal('corpHeroIntroInput', s.corporationIntroText || '');
      }
      if (!this.heroEditState || !this.heroEditState.blog) {
        this.setVal('blogHeroTitleInput', s.blogPageTitle || 'Blogs & Articles');
        this.setVal('blogHeroSubtitleInput', s.blogPageSubtitle || 'BLOGS');
        this.setVal('blogHeroIntroInput', s.blogIntroText || '');
      }
    }

    if (!this.blogSelectionEditing) {
      this.draftBlogSelectedIds = this.resolveBlogSelectedIds(data.settings, data.sectorInitiatives || []);
    }

    // 3. Organization Form
    if (data.organization || data.settings) {
      const org = data.organization || {};
      const pick = (key) => (Object.prototype.hasOwnProperty.call(org, key) && org[key] !== undefined && org[key] !== null ? org[key] : '');
      this.setVal('orgSectionTitle', pick('sectionTitle'));
      this.setVal('orgMainDesc', pick('mainDesc'));
      const img = pick('mainImage');
      this.setVal('orgMainImgPath', img);
      this.setPreview('orgMainImgPreview', img);

      this.setVal('orgCard1Title', pick('card1Title'));
      this.setVal('orgCard1Desc', pick('card1Desc'));
      this.setVal('orgCard2Title', pick('card2Title'));
      this.setVal('orgCard2Desc', pick('card2Desc'));
      this.setVal('orgCard3Title', pick('card3Title'));
      this.setVal('orgCard3Desc', pick('card3Desc'));
    }
  }
  populateTables(data) {
    this.syncDynamicSectorCategoryControls(data.initiativePillars || []);
    this.renderDashboardSectorSummary(data.sectorInitiatives || []);
    this.renderInitiativePillarsTable(data.initiativePillars || []);
    this.renderKeyHighlightsTable(data.keyHighlights || []);
    this.renderMeetKunalTable(data.meetKunal || []);
    this.renderSectorsTable(data.sectorInitiatives || []);
    this.renderStandaloneTopicsTable('constituency', 'const', data.sectorInitiatives || []);
    this.renderStandaloneTopicsTable('corporation', 'corp', data.sectorInitiatives || []);
    this.renderBlogSelectorTable(data.sectorInitiatives || []);
    this.renderParliamentTable(data.parliamentItems || []);
    this.renderProjectsTable(data.constituencyProjects || []);
    this.renderGalleryTable(data.gallery || []);
    this.renderReportCardsTable(data.reportCards || []);
  }

  renderDashboardSectorSummary(items) {
    const grid = document.getElementById('dashboardSectorSummaryGrid');
    if (!grid) return;
    const allItems = Array.isArray(items) ? items : [];
    const keys = ['education', 'health', 'sports', 'leadership', 'politics', 'initiatives', ...this.getCustomCategoryKeys().map(c => c.key)];
    grid.innerHTML = keys.map(k => {
      const meta = this.getSectorMeta(k);
      const catItems = allItems.filter(it => this.normalizeSectorKey(it.sector) === k);
      const latestTitle = catItems.length ? catItems[0].title : 'No topics yet';
      return `
        <button type="button" class="dashboardSectorCard" data-dashboard-sector="${k}">
          <div class="dashboardSectorCardTop">
            <span class="dashboardSectorCardTitle">${this.escapeHtml(meta.label)}</span>
            <span class="dashboardSectorCardCount">${catItems.length} topic${catItems.length === 1 ? '' : 's'}</span>
          </div>
          <span class="dashboardSectorCardLatest" title="${this.escapeHtml(latestTitle)}">${this.escapeHtml(latestTitle)}</span>
        </button>
      `;
    }).join('');
  }

  // --- Table Renderers ---

  renderInitiativePillarsTable(items) {
    const tbody = document.getElementById('pillarsTableBody');
    const titleEl = document.getElementById('pillarsSectionTitle');
    const list = Array.isArray(items) ? items : [];
    const count = list.length;
    const activeCount = list.filter(item => item && item.active !== false).length;
    if (titleEl) {
      titleEl.innerText = `Constituency Initiatives & Page Intros (${activeCount} active / ${count} total)`;
    }
    if (!tbody) return;
    if (count === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #888; padding: 25px;">No initiatives published yet. Create one above!</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(item => {
      const isActive = item.active !== false;
      return `
      <tr class="${isActive ? '' : 'pillarRowInactive'}">
        <td><strong>${this.escapeHtml(item.title)}</strong></td>
        <td><a href="${item.link}" target="_blank" style="color: #4f46e5; text-decoration: underline; font-weight: 500;">${this.escapeHtml(item.link)}</a></td>
        <td style="font-size: 13px; color: #475569; line-height: 1.4;">${this.escapeHtml(item.intro || '').substring(0, 140)}${(item.intro && item.intro.length > 140) ? '...' : ''}</td>
        <td class="pillarStatusCell">
          <div class="pillarStatusWrap">
            <label class="switch pillarSwitch" title="${isActive ? 'Deactivate (Hide from website)' : 'Activate (Show on website)'}">
              <input type="checkbox" class="pillarActiveToggle" data-id="${item.id}" ${isActive ? 'checked' : ''} aria-label="Toggle active status for ${this.escapeHtml(item.title)}" />
              <span class="slider"></span>
            </label>
            <span class="pillarStatusBadge ${isActive ? 'is-active' : 'is-inactive'}">${isActive ? 'Active' : 'Inactive'}</span>
          </div>
        </td>
        <td class="pillarActionsCell">
          <div class="tableActions">
            <button class="btn btn-sm btn-outline editPillarBtn" data-id="${item.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-danger deletePillarBtn" data-id="${item.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `;
    }).join('');
  }


  renderKeyHighlightsTable(items) {
    const tbody = document.getElementById('highlightsTableBody');
    if (!tbody) return;
    tbody.innerHTML = items.map(item => `
      <tr>
        <td><strong>${this.escapeHtml(item.title)}</strong></td>
        <td>${this.escapeHtml(item.issue || '')}</td>
        <td>${this.escapeHtml(item.description || '').substring(0, 80)}...</td>
        <td>
          <div class="tableActions">
            <button class="btn btn-sm btn-outline editHighlightBtn" data-id="${item.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-danger deleteHighlightBtn" data-id="${item.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  renderMeetKunalTable(items) {
    const tbody = document.getElementById('meetTableBody');
    if (!tbody) return;
    tbody.innerHTML = items.map(item => `
      <tr>
        <td><strong>${this.escapeHtml(item.title)}</strong></td>
        <td>${this.escapeHtml(item.content || '').substring(0, 100)}...</td>
        <td>
          <div class="tableActions">
            <button class="btn btn-sm btn-outline editMeetBtn" data-id="${item.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-danger deleteMeetBtn" data-id="${item.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  normalizeSectorKey(sector) {
    const s = String(sector || '').trim().toLowerCase();
    if (s === 'initiative') return 'initiatives';
    if (s === 'constituency-projects' || s === 'constituency initiatives') return 'constituency';
    if (s === 'policy-and-parliamentary-work' || s === 'corporation initiatives' || s === 'in corporation') return 'corporation';
    return s;
  }

  getCustomCategoryKeys(pillarsList) {
    const core = new Set(['education', 'health', 'sports', 'leadership', 'politics', 'initiatives', 'constituency', 'corporation']);
    const pillars = Array.isArray(pillarsList)
      ? pillarsList
      : ((this.currentData && Array.isArray(this.currentData.initiativePillars)) ? this.currentData.initiativePillars : []);
    const seen = new Set();
    const out = [];
    pillars.forEach(p => {
      if (!p || p.active === false) return;
      const linkStr = String(p.link || '').trim();
      if (/^\/(constituency-projects|policy-and-parliamentary-work)(\/|$)/i.test(linkStr)) return;
      const linkSlug = linkStr.startsWith('/initiatives/') ? linkStr.replace(/^\/initiatives\//i, '').replace(/\/+$/, '') : '';
      const titleSlug = String(p.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const key = this.normalizeSectorKey(p.key || linkSlug || titleSlug);
      if (key && !core.has(key) && !seen.has(key)) {
        seen.add(key);
        out.push({ key, label: p.title || key, href: linkStr || `/initiatives/${key}` });
      }
    });
    return out;
  }

  syncDynamicSectorCategoryControls(pillars) {
    const customList = this.getCustomCategoryKeys(pillars);
    const selectEl = document.getElementById('sectorPageSelect');
    if (selectEl) {
      const prevVal = selectEl.value;
      selectEl.querySelectorAll('option[data-custom-sector="1"]').forEach(o => o.remove());
      customList.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.key;
        opt.textContent = c.label;
        opt.setAttribute('data-custom-sector', '1');
        selectEl.appendChild(opt);
      });
      if (prevVal && Array.from(selectEl.options).some(o => o.value === prevVal)) {
        selectEl.value = prevVal;
      }
    }
    const filterBar = document.getElementById('sectorCategoryFilterBar');
    if (filterBar) {
      filterBar.querySelectorAll('.sectorFilterPill[data-custom-sector="1"]').forEach(el => el.remove());
      customList.forEach(c => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sectorFilterPill' + (this.activeSectorFilter === c.key ? ' active' : '');
        btn.setAttribute('data-filter', c.key);
        btn.setAttribute('data-custom-sector', '1');
        btn.innerHTML = `${this.escapeHtml(c.label)} <span class="sectorPillCount" id="sectorCount-${this.escapeHtml(c.key)}">0</span>`;
        filterBar.appendChild(btn);
      });
    }
    const blogFilterBar = document.getElementById('blogCategoryFilterBar');
    if (blogFilterBar) {
      blogFilterBar.querySelectorAll('.sectorFilterPill[data-custom-sector="1"]').forEach(el => el.remove());
      customList.forEach(c => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sectorFilterPill' + (this.activeBlogFilter === c.key ? ' active' : '');
        btn.setAttribute('data-blog-filter', c.key);
        btn.setAttribute('data-custom-sector', '1');
        btn.innerHTML = `${this.escapeHtml(c.label)} <span class="sectorPillCount" id="blogFilterCount-${this.escapeHtml(c.key)}">0</span>`;
        blogFilterBar.appendChild(btn);
      });
    }
  }

  getSectorMeta(sectorKey) {
    const key = this.normalizeSectorKey(sectorKey);
    const map = {
      education: { label: 'Education', href: '/initiatives/education' },
      health: { label: 'Health', href: '/initiatives/health' },
      sports: { label: 'Sports', href: '/initiatives/sports' },
      leadership: { label: 'Leadership', href: '/initiatives/leadership' },
      politics: { label: 'Politics', href: '/initiatives/politics' },
      initiatives: { label: 'Initiatives', href: '/initiatives/initiative' },
      constituency: { label: 'Constituency Initiatives', href: '/constituency-projects/' },
      corporation: { label: 'Corporation Initiatives', href: '/policy-and-parliamentary-work/' }
    };
    if (map[key]) return map[key];
    const pillars = (this.currentData && Array.isArray(this.currentData.initiativePillars)) ? this.currentData.initiativePillars : [];
    const matched = pillars.find(p => {
      const pk = this.normalizeSectorKey(p.key || '');
      const ts = String(p.title || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      return pk === key || ts === key;
    });
    if (matched) return { label: matched.title || sectorKey, href: matched.link || `/initiatives/${key}` };
    return { label: sectorKey || 'Category', href: key ? `/initiatives/${key}` : '/initiatives/education' };
  }

  renderPhotoListFor(containerId, photosArray) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const arr = Array.isArray(photosArray) ? photosArray : [];
    if (!arr.length) {
      container.innerHTML = '<div style="grid-column: 1 / -1; color: #64748b; font-size: 13px; font-style: italic;">No photos added yet. Upload images or paste a URL above.</div>';
      return;
    }
    container.innerHTML = arr.map((photo, idx) => `
      <div class="sectorPhotoCard" data-photo-idx="${idx}" draggable="true" title="Drag to reorder photo">
        <div class="sectorPhotoCardTop">
          <img src="${this.escapeHtml(this.bustingUrl(photo.src))}" alt="Photo ${idx + 1}" draggable="false" />
          <span class="sectorPhotoOrderBadge">#${idx + 1}</span>
          ${arr.length > 1 ? '<span class="sectorPhotoDragHint" aria-hidden="true">&#8942;&#8942; Drag</span>' : ''}
        </div>
        <input
          type="text"
          class="sectorPhotoCaptionInput"
          data-photo-caption-idx="${idx}"
          value="${this.escapeHtml(photo.caption || '')}"
          placeholder="Optional photo caption..."
        />
        <div class="sectorPhotoCardActions">
          <div class="sectorPhotoMoveGroup">
            <button type="button" class="sectorPhotoMiniBtn sectorPhotoMoveBtn" data-photo-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move earlier">&larr;</button>
            <button type="button" class="sectorPhotoMiniBtn sectorPhotoMoveBtn" data-photo-idx="${idx}" data-dir="1" ${idx === arr.length - 1 ? 'disabled' : ''} title="Move later">&rarr;</button>
          </div>
          <button type="button" class="sectorPhotoRemoveBtn" data-photo-remove-idx="${idx}">Remove</button>
        </div>
      </div>
    `).join('');
  }

  clearVideoFieldsFor(prefix) {
    const capPfx = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    const fileIn = document.getElementById(`${prefix}VideoFile`);
    const pathIn = document.getElementById(`${prefix}VideoPath`);
    const urlIn = document.getElementById(`${prefix}VideoUrl`);
    const capIn = document.getElementById(`${prefix}VideoCaption`);
    const prev = document.getElementById(`${prefix}VideoPreview`);
    const rmBtn = document.getElementById(`btnRemove${capPfx}Video`);
    const status = document.getElementById(`${prefix}VideoUploadStatus`);
    if (fileIn) fileIn.value = '';
    if (pathIn) pathIn.value = '';
    if (urlIn) urlIn.value = '';
    if (capIn) capIn.value = '';
    if (prev) {
      prev.src = '';
      prev.style.display = 'none';
    }
    if (rmBtn) rmBtn.style.display = 'none';
    if (status) status.style.display = 'none';
  }

  populateVideoFieldsFor(prefix, video) {
    this.clearVideoFieldsFor(prefix);
    if (!video || typeof video !== 'object') return;
    const capPfx = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    const pathIn = document.getElementById(`${prefix}VideoPath`);
    const urlIn = document.getElementById(`${prefix}VideoUrl`);
    const capIn = document.getElementById(`${prefix}VideoCaption`);
    const prev = document.getElementById(`${prefix}VideoPreview`);
    const rmBtn = document.getElementById(`btnRemove${capPfx}Video`);
    if (capIn) capIn.value = video.caption || '';
    const vSrc = String(video.src || '').trim();
    if (video.type === 'file' || vSrc.startsWith('/uploads') || vSrc.startsWith('uploads/')) {
      if (pathIn) pathIn.value = vSrc;
      if (prev && vSrc) {
        prev.src = this.bustingUrl(vSrc);
        prev.style.display = 'block';
      }
      if (rmBtn && vSrc) rmBtn.style.display = 'inline-block';
    } else if (vSrc || video.embedUrl) {
      if (urlIn) urlIn.value = vSrc || video.embedUrl || '';
    }
  }

  renderStandaloneTopicsTable(sectorKey, prefix, items) {
    const tbody = document.getElementById(`${prefix}TopicsTableBody`);
    const badgeEl = document.getElementById(`${prefix}TableCountBadge`);
    const filtered = (Array.isArray(items) ? items : []).filter(it => this.normalizeSectorKey(it.sector) === sectorKey);
    if (badgeEl) {
      badgeEl.innerText = `${filtered.length} topic${filtered.length === 1 ? '' : 's'}`;
    }
    if (!tbody) return;
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #64748b; padding: 26px;">No topics published yet. Use the form above to add one!</td></tr>';
      return;
    }
    tbody.innerHTML = filtered.map(item => {
      const photos = Array.isArray(item.photos) ? item.photos : [];
      const firstPhoto = photos.length && photos[0].src ? photos[0].src : '';
      const hasVideo = Boolean(item.video && (item.video.embedUrl || item.video.src));
      const subTag = item.category || item.issue || '';
      const subtitleText = item.subtitle ? String(item.subtitle).trim() : '';
      const previewText = (Array.isArray(item.paragraphs) && item.paragraphs.length)
        ? item.paragraphs[0]
        : (item.description || '');
      const dateStr = item.publishedAt ? new Date(Number(item.publishedAt)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
      return `
        <tr>
          <td>
            <div style="margin-bottom:6px;"><span class="badge" style="background:#fff0e6; color:#ff6b00; padding:3px 8px; border-radius:4px; font-weight:700; text-transform:uppercase;">${this.escapeHtml(subTag)}</span></div>
            <div class="sectorTablePhotoCell">
              ${firstPhoto ? `<img class="sectorTableThumb" src="${this.escapeHtml(this.bustingUrl(firstPhoto))}" alt="" onerror="this.style.display='none'" />` : ''}
              <span class="sectorPhotoCountBadge">${photos.length} photo${photos.length === 1 ? '' : 's'}</span>
              ${hasVideo ? `<span class="sectorPhotoCountBadge" style="background:#fff7ed; color:#c2410c; border-color:#fdba74;">${item.video.embedUrl ? 'YouTube Video' : 'Video File'}</span>` : ''}
            </div>
          </td>
          <td>
            <div style="margin-bottom: 3px;"><strong>${this.escapeHtml(item.title)}</strong></div>
            ${subtitleText ? `<div style="font-size: 12.5px; color: #334155; font-weight: 500; margin-bottom: 3px;">${this.escapeHtml(subtitleText)}</div>` : ''}
            ${dateStr ? `<div style="font-size: 12px; color:#64748b; margin-bottom: 4px;">${this.escapeHtml(dateStr)}</div>` : ''}
            <div style="font-size: 12.5px; color: #475569; line-height: 1.4;">${this.escapeHtml(previewText).substring(0, 120)}${previewText.length > 120 ? '...' : ''}</div>
          </td>
          <td>
            <div class="tableActions">
              <button class="btn btn-sm btn-outline standaloneEditTopicBtn" data-prefix="${prefix}" data-id="${item.id}" type="button">Edit</button>
              <button class="btn btn-sm btn-danger standaloneDeleteTopicBtn" data-prefix="${prefix}" data-sector="${sectorKey}" data-id="${item.id}" type="button">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  clearSectorVideoFields() {
    const fileIn = document.getElementById('sectorVideoFile');
    const pathIn = document.getElementById('sectorVideoPath');
    const urlIn = document.getElementById('sectorVideoUrl');
    const capIn = document.getElementById('sectorVideoCaption');
    const prev = document.getElementById('sectorVideoPreview');
    const rmBtn = document.getElementById('btnRemoveSectorVideo');
    const status = document.getElementById('sectorVideoUploadStatus');
    if (fileIn) fileIn.value = '';
    if (pathIn) pathIn.value = '';
    if (urlIn) urlIn.value = '';
    if (capIn) capIn.value = '';
    if (prev) {
      prev.src = '';
      prev.style.display = 'none';
    }
    if (rmBtn) rmBtn.style.display = 'none';
    if (status) status.style.display = 'none';
  }

  populateSectorVideoFields(video) {
    this.clearSectorVideoFields();
    if (!video || typeof video !== 'object') return;
    const pathIn = document.getElementById('sectorVideoPath');
    const urlIn = document.getElementById('sectorVideoUrl');
    const capIn = document.getElementById('sectorVideoCaption');
    const prev = document.getElementById('sectorVideoPreview');
    const rmBtn = document.getElementById('btnRemoveSectorVideo');
    if (capIn) capIn.value = video.caption || '';
    const vSrc = String(video.src || '').trim();
    if (video.type === 'file' || vSrc.startsWith('/uploads') || vSrc.startsWith('uploads/')) {
      if (pathIn) pathIn.value = vSrc;
      if (prev && vSrc) {
        prev.src = this.bustingUrl(vSrc);
        prev.style.display = 'block';
      }
      if (rmBtn && vSrc) rmBtn.style.display = 'inline-block';
    } else if (vSrc || video.embedUrl) {
      if (urlIn) urlIn.value = vSrc || video.embedUrl || '';
    }
  }

  renderSectorPhotosList() {
    this.renderPhotoListFor('sectorPhotosList', this.sectorDraftPhotos);
    return;
    const container = document.getElementById('sectorPhotosList');
    if (!container) return;

    if (!this.sectorDraftPhotos.length) {
      container.innerHTML = '<div style="grid-column: 1 / -1; color: #64748b; font-size: 13px; font-style: italic;">No photos added yet. Upload images or paste a URL above.</div>';
      return;
    }

    container.innerHTML = this.sectorDraftPhotos.map((photo, idx) => `
      <div class="sectorPhotoCard" data-photo-idx="${idx}">
        <div class="sectorPhotoCardTop">
          <img src="${this.escapeHtml(this.bustingUrl(photo.src))}" alt="Photo ${idx + 1}" />
          <span class="sectorPhotoOrderBadge">#${idx + 1}</span>
        </div>
        <input
          type="text"
          class="sectorPhotoCaptionInput"
          data-photo-caption-idx="${idx}"
          value="${this.escapeHtml(photo.caption || '')}"
          placeholder="Optional photo caption..."
        />
        <div class="sectorPhotoCardActions">
          <div class="sectorPhotoMoveGroup">
            <button type="button" class="sectorPhotoMiniBtn sectorPhotoMoveBtn" data-photo-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move earlier">&larr;</button>
            <button type="button" class="sectorPhotoMiniBtn sectorPhotoMoveBtn" data-photo-idx="${idx}" data-dir="1" ${idx === this.sectorDraftPhotos.length - 1 ? 'disabled' : ''} title="Move later">&rarr;</button>
          </div>
          <button type="button" class="sectorPhotoRemoveBtn" data-photo-remove-idx="${idx}">Remove</button>
        </div>
      </div>
    `).join('');
  }

  updateSectorFilterCounts(allItems) {
    const customKeys = this.getCustomCategoryKeys().map(c => c.key);
    const blogKeys = new Set(['education', 'health', 'sports', 'leadership', 'politics', 'initiatives', ...customKeys]);
    const blogOnlyItems = allItems.filter(it => blogKeys.has(this.normalizeSectorKey(it.sector)));
    const counts = {
      all: blogOnlyItems.length,
      education: 0,
      health: 0,
      sports: 0,
      leadership: 0,
      politics: 0,
      initiatives: 0
    };
    customKeys.forEach(k => { counts[k] = 0; });
    allItems.forEach(item => {
      const k = this.normalizeSectorKey(item.sector);
      if (counts[k] !== undefined) counts[k] += 1;
    });
    Object.keys(counts).forEach(k => {
      const el = document.getElementById(`sectorCount-${k}`);
      if (el) el.innerText = counts[k];
    });
  }

  syncSectorCategoryIntroBox() {
    const box = document.getElementById('sectorHeroIntroBox');
    const labelEl = document.getElementById('sectorHeroIntroLabel');
    const inputEl = document.getElementById('sectorHeroIntroInput');
    const liveBtn = document.getElementById('btnViewLiveSectorPage');
    const filter = this.activeSectorFilter;

    const meta = this.getSectorMeta(filter === 'all' ? 'education' : filter);
    if (liveBtn) {
      liveBtn.href = meta.href;
      liveBtn.innerHTML = `View Live ${this.escapeHtml(meta.label)} Page &rarr;`;
    }

    if (!box) return;
    if (filter === 'all') {
      box.style.display = 'none';
      return;
    }

    box.style.display = 'block';
    if (labelEl) labelEl.innerText = `${meta.label} — Category Hero Banner Intro`;

    const pillars = (this.currentData && Array.isArray(this.currentData.initiativePillars))
      ? this.currentData.initiativePillars
      : [];
    const pillar = pillars.find(p => {
      const pk = this.normalizeSectorKey(p.key || '');
      const pt = this.normalizeSectorKey(p.title || '');
      return pk === filter || pt === filter;
    });
    if (inputEl) {
      inputEl.value = pillar ? (pillar.intro || '') : '';
    }
  }

  renderSectorsTable(items) {
    const tbody = document.getElementById('sectorItemsTableBody');
    const allItems = Array.isArray(items) ? items : [];
    this.updateSectorFilterCounts(allItems);
    this.syncSectorCategoryIntroBox();

    const activeFilter = this.activeSectorFilter || 'all';
    const blogKeysSet = new Set(['education', 'health', 'sports', 'leadership', 'politics', 'initiatives', ...this.getCustomCategoryKeys().map(c => c.key)]);
    const blogItems = allItems.filter(item => blogKeysSet.has(this.normalizeSectorKey(item.sector)));
    const filtered = activeFilter === 'all'
      ? blogItems
      : blogItems.filter(item => this.normalizeSectorKey(item.sector) === activeFilter);

    const titleEl = document.getElementById('sectorTableTitle');
    const badgeEl = document.getElementById('sectorTableCountBadge');
    if (titleEl) {
      titleEl.innerText = activeFilter === 'all'
        ? 'Existing Topics (All Categories)'
        : `${this.getSectorMeta(activeFilter).label} Topics`;
    }
    if (badgeEl) {
      badgeEl.innerText = `${filtered.length} topic${filtered.length === 1 ? '' : 's'}`;
    }

    if (!tbody) return;
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 26px;">No topics found for this category yet. Use the form above to add one!</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(item => {
      const meta = this.getSectorMeta(item.sector);
      const photos = Array.isArray(item.photos) ? item.photos : [];
      const firstPhoto = photos.length && photos[0].src ? photos[0].src : '';
      const hasVideo = Boolean(item.video && (item.video.embedUrl || item.video.src));
      const subTag = item.category || item.issue || '';
      const subtitleText = item.subtitle ? String(item.subtitle).trim() : '';
      const previewText = (Array.isArray(item.paragraphs) && item.paragraphs.length)
        ? item.paragraphs[0]
        : (item.description || '');
      const dateStr = item.publishedAt ? new Date(Number(item.publishedAt)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

      return `
        <tr>
          <td><span class="badge" style="background:#fff0e6; color:#ff6b00; padding:3px 8px; border-radius:4px; font-weight:700; text-transform:uppercase;">${this.escapeHtml(meta.label)}</span></td>
          <td>
            <div class="sectorTablePhotoCell">
              ${firstPhoto ? `<img class="sectorTableThumb" src="${this.escapeHtml(this.bustingUrl(firstPhoto))}" alt="" onerror="this.style.display='none'" />` : ''}
              <span class="sectorPhotoCountBadge">${photos.length} photo${photos.length === 1 ? '' : 's'}</span>
              ${hasVideo ? `<span class="sectorPhotoCountBadge" style="background:#fff7ed; color:#c2410c; border-color:#fdba74;">${item.video.embedUrl ? 'YouTube Video' : 'Video File'}</span>` : ''}
            </div>
          </td>
          <td>
            <div style="margin-bottom: 3px;"><strong>${this.escapeHtml(item.title)}</strong></div>
            ${subtitleText ? `<div style="font-size: 12.5px; color: #334155; font-weight: 500; margin-bottom: 3px;">${this.escapeHtml(subtitleText)}</div>` : ''}
            <div style="font-size: 12px; color: #fd5330; font-weight: 600; margin-bottom: 3px;">
              ${this.escapeHtml(subTag)}${dateStr ? ` &bull; <span style="color:#64748b; font-weight:400;">${this.escapeHtml(dateStr)}</span>` : ''}
            </div>
            <div style="font-size: 12.5px; color: #475569; line-height: 1.4;">${this.escapeHtml(previewText).substring(0, 110)}${previewText.length > 110 ? '...' : ''}</div>
          </td>
          <td>
            <div class="tableActions">
              <button class="btn btn-sm btn-outline editSectorBtn" data-id="${item.id}" type="button">Edit</button>
              <button class="btn btn-sm btn-danger deleteSectorBtn" data-id="${item.id}" type="button">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  getFilteredBlogCandidateItems(items) {
    const allItems = Array.isArray(items) ? items : [];
    const selectedSet = this.draftBlogSelectedIds || new Set();
    const activeFilter = this.activeBlogFilter || 'all';
    const q = (this.blogSearchQuery || '').trim().toLowerCase();

    return allItems.filter(item => {
      const sectorKey = this.normalizeSectorKey(item.sector);
      if (activeFilter === 'selected') {
        if (!selectedSet.has(String(item.id))) return false;
      } else if (activeFilter !== 'all') {
        if (sectorKey !== activeFilter) return false;
      }
      if (!q) return true;
      const meta = this.getSectorMeta(item.sector);
      const haystack = [
        item.title,
        item.subtitle,
        item.category,
        item.issue,
        meta.label,
        Array.isArray(item.paragraphs) ? item.paragraphs[0] : item.description
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }

  renderBlogSelectorTable(items) {
    const allItems = Array.isArray(items) ? items : [];
    const selectedSet = this.draftBlogSelectedIds || new Set();
    const counts = {
      all: allItems.length,
      selected: 0,
      initiatives: 0,
      education: 0,
      health: 0,
      sports: 0,
      leadership: 0,
      politics: 0,
      constituency: 0,
      corporation: 0
    };
    this.getCustomCategoryKeys().forEach(c => { counts[c.key] = 0; });

    allItems.forEach(item => {
      if (selectedSet.has(String(item.id))) counts.selected += 1;
      const k = this.normalizeSectorKey(item.sector);
      if (counts[k] !== undefined) counts[k] += 1;
    });

    Object.keys(counts).forEach(k => {
      const el = document.getElementById(`blogFilterCount-${k}`);
      if (el) el.innerText = counts[k];
    });

    const countBadge = document.getElementById('blogSelectedCountBadge');
    if (countBadge) {
      countBadge.innerText = `${counts.selected} selected`;
    }

    const tbody = document.getElementById('blogSelectorTableBody');
    if (!tbody) return;

    const filtered = this.getFilteredBlogCandidateItems(allItems);
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 26px;">No matching articles found in this view.</td></tr>';
      return;
    }

    const disabledAttr = this.blogSelectionEditing ? '' : 'disabled';
    tbody.innerHTML = filtered.map(item => {
      const idStr = String(item.id);
      const isChecked = selectedSet.has(idStr);
      const meta = this.getSectorMeta(item.sector);
      const photos = Array.isArray(item.photos) ? item.photos : [];
      const firstPhoto = photos.length && photos[0].src ? photos[0].src : '';
      const hasVideo = Boolean(item.video && (item.video.embedUrl || item.video.src));
      const subTag = item.category || item.issue || '';
      const subtitleText = item.subtitle ? String(item.subtitle).trim() : '';
      const previewText = (Array.isArray(item.paragraphs) && item.paragraphs.length)
        ? item.paragraphs[0]
        : (item.description || '');

      return `
        <tr class="${isChecked ? 'blogSelectedRow' : ''}">
          <td>
            <label class="blogCheckLabel">
              <input type="checkbox" class="blogCheckInput" data-blog-select-id="${this.escapeHtml(idStr)}" ${isChecked ? 'checked' : ''} ${disabledAttr} />
              <span>${isChecked ? 'Yes' : 'No'}</span>
            </label>
          </td>
          <td>
            <span class="badge" style="background:#fff0e6; color:#ff6b00; padding:3px 8px; border-radius:4px; font-weight:700; text-transform:uppercase;">${this.escapeHtml(meta.label)}</span>
          </td>
          <td>
            <div class="sectorTablePhotoCell">
              ${firstPhoto ? `<img class="sectorTableThumb" src="${this.escapeHtml(this.bustingUrl(firstPhoto))}" alt="" onerror="this.style.display='none'" />` : ''}
              <span class="sectorPhotoCountBadge">${photos.length} photo${photos.length === 1 ? '' : 's'}</span>
              ${hasVideo ? `<span class="sectorPhotoCountBadge" style="background:#fff7ed; color:#c2410c; border-color:#fdba74;">Video</span>` : ''}
            </div>
          </td>
          <td>
            <div style="margin-bottom: 3px;"><strong>${this.escapeHtml(item.title)}</strong></div>
            ${subtitleText ? `<div style="font-size: 12.5px; color: #334155; font-weight: 500; margin-bottom: 3px;">${this.escapeHtml(subtitleText)}</div>` : ''}
            ${subTag ? `<div style="font-size: 12px; color: #fd5330; font-weight: 600; margin-bottom: 3px;">${this.escapeHtml(subTag)}</div>` : ''}
            <div style="font-size: 12.5px; color: #475569; line-height: 1.4;">${this.escapeHtml(previewText).substring(0, 110)}${previewText.length > 110 ? '...' : ''}</div>
          </td>
        </tr>
      `;
    }).join('');
  }

  renderParliamentTable(items) {
    const tbody = document.getElementById('parliamentTableBody');
    if (!tbody) return;
    tbody.innerHTML = items.map(item => `
      <tr>
        <td><strong>${this.escapeHtml(item.title)}</strong></td>
        <td>${this.escapeHtml(item.description || '').substring(0, 80)}...</td>
        <td>
          <div class="tableActions">
            <button class="btn btn-sm btn-outline editParlBtn" data-id="${item.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-danger deleteParlBtn" data-id="${item.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  renderProjectsTable(items) {
    const tbody = document.getElementById('constituencyProjectsTableBody');
    if (!tbody) return;
    tbody.innerHTML = items.map(item => `
      <tr>
        <td><strong>${this.escapeHtml(item.title)}</strong></td>
        <td><span class="badge" style="background:#eef2ff; color:#4f46e5; padding:3px 8px; border-radius:4px; font-weight:700;">${this.escapeHtml(item.category || 'General')}</span></td>
        <td>${this.escapeHtml(item.description || '').substring(0, 80)}...</td>
        <td>
          <div class="tableActions">
            <button class="btn btn-sm btn-outline editProjBtn" data-id="${item.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-danger deleteProjBtn" data-id="${item.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  extractYouTubeId(url) {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/i);
    return match ? match[1] : null;
  }

  renderGalleryTable(items) {
    const tbody = document.getElementById('galleryTableBody');
    if (!tbody) return;
    tbody.innerHTML = items.map((item, idx) => {
      const isVideo = item.type === 'video';
      const ytId = isVideo ? this.extractYouTubeId(item.url) : null;
      let previewHtml = '';

      if (isVideo) {
        if (ytId) {
          previewHtml = `
            <div style="display: flex; align-items: center; gap: 10px;">
              <div style="position: relative; width: 80px; height: 50px; border-radius: 6px; overflow: hidden; background: #000; flex-shrink: 0; box-shadow: 0 2px 5px rgba(0,0,0,0.15);">
                <img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" draggable="false" style="width: 100%; height: 100%; object-fit: cover; display: block;" onerror="this.style.display='none'" />
                <span style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 22px; height: 22px; background: rgba(244, 130, 30, 0.9); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 10px;">▶</span>
              </div>
              <a href="${this.escapeHtml(item.url)}" target="_blank" style="font-size: 12px; color: #F4821E; font-weight: 600; text-decoration: underline; word-break: break-all;">Watch YouTube ↗</a>
            </div>
          `;
        } else {
          previewHtml = `
            <div style="display: flex; align-items: center; gap: 10px;">
              <button type="button" class="galleryPreviewTrigger" data-preview-type="video" data-preview-src="${this.escapeHtml(this.bustingUrl(item.url))}" data-preview-title="${this.escapeHtml(item.title || 'Gallery Video')}" title="Preview video">
                <video src="${this.bustingUrl(item.url)}#t=0.5" preload="metadata" muted style="width: 100%; height: 100%; object-fit: cover; display: block;"></video>
                <span style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 22px; height: 22px; background: rgba(244, 130, 30, 0.9); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 10px;">▶</span>
              </button>
              <button type="button" class="galleryPreviewLinkBtn" data-preview-type="video" data-preview-src="${this.escapeHtml(this.bustingUrl(item.url))}" data-preview-title="${this.escapeHtml(item.title || 'Gallery Video')}" style="background: none; border: none; padding: 0; font-size: 12px; color: #F4821E; font-weight: 600; text-decoration: underline; cursor: pointer;">Play Video</button>
            </div>
          `;
        }
      } else {
        previewHtml = `
          <button type="button" class="galleryPreviewTrigger" data-preview-type="image" data-preview-src="${this.escapeHtml(this.bustingUrl(item.url))}" data-preview-title="${this.escapeHtml(item.title || 'Gallery Image')}" title="Preview image">
            <img src="${this.bustingUrl(item.url)}" class="galleryThumbImg" draggable="false" alt="${this.escapeHtml(item.title || 'Gallery preview')}" onerror="this.style.display='none'"/>
            <span class="galleryThumbZoomBadge" aria-hidden="true">&#x2922;</span>
          </button>
        `;
      }

      return `
        <tr class="gallerySortRow" data-gallery-id="${item.id}" data-gallery-idx="${idx}" draggable="true">
          <td>
            <div class="galleryTitleCell">
              <span class="galleryDragHandle" title="Drag to reorder" aria-hidden="true">&#8942;&#8942;</span>
              <span class="galleryOrderNum">#${idx + 1}</span>
              <strong>${this.escapeHtml(item.title)}</strong>
            </div>
          </td>
          <td><span class="badge" style="background: ${isVideo ? '#fff7ed' : '#f0fdf4'}; color: ${isVideo ? '#c2410c' : '#15803d'}; padding: 4px 8px; border-radius: 4px; font-weight: 600;">${isVideo ? '🎬 Video' : '🖼️ Image'}</span></td>
          <td>${previewHtml}</td>
          <td>
            <div class="tableActions">
              <button class="btn btn-sm btn-outline editGalleryBtn" data-id="${item.id}" type="button">Edit</button>
              <button class="btn btn-sm btn-danger deleteGalleryBtn" data-id="${item.id}" type="button">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  renderReportCardsTable(cards) {
    const tbody = document.getElementById('reportCardsTableBody');
    if (!tbody) return;
    tbody.innerHTML = cards.map(c => `
      <tr>
        <td><strong>${this.escapeHtml(c.title)}</strong></td>
        <td><span class="badge" style="background:#ecfdf5; color:#059669; padding:4px 8px; border-radius:4px; font-weight:bold;">${this.escapeHtml(c.year || 'General')}</span></td>
        <td>
          <a href="${this.bustingUrl(c.pdfUrl)}" target="_blank" style="color:#F4821E; text-decoration:underline; font-weight:600;">
            📄 View PDF
          </a>
        </td>
        <td>
          <div class="tableActions">
            <button class="btn btn-sm btn-outline editReportCardBtn" data-id="${c.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-danger deleteReportCardBtn" data-id="${c.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  renderMessagesTable(messages) {
    const tbody = document.getElementById('messagesTableBody');
    if (!tbody) return;
    tbody.innerHTML = messages.map(msg => `
      <tr>
        <td>${msg.createdAt ? new Date(msg.createdAt).toLocaleDateString() : ''}</td>
        <td><strong>${this.escapeHtml(msg.name)}</strong></td>
        <td>${this.escapeHtml(msg.email || msg.phone)}</td>
        <td>${this.escapeHtml(msg.subject || '')}</td>
        <td>${this.escapeHtml(msg.message)}</td>
        <td>
          <div class="tableActions">
            <button class="btn btn-sm btn-danger deleteMsgBtn" data-id="${msg.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  setupUploadHandlers() {
    this.setupContactSettingsValidation();
    this.setupSectorContentValidation();
    this.setupMeetSlideValidation();
    this.setupHighlightValidation();
    this.setupHeroValidation();
    const uploadMappings = [
      { file: 'settingBjpLogoFile', path: 'settingBjpLogoPath', preview: 'settingBjpLogoPreview', isImage: true },
      { file: 'settingCandLogoFile', path: 'settingCandLogoPath', preview: 'settingCandLogoPreview', isImage: true },
      { file: 'settingSubpageBannerFile', path: 'settingSubpageBannerPath', preview: 'settingSubpageBannerPreview', isImage: true },
      { file: 'heroPortraitFile', path: 'heroPortraitPath', preview: 'heroPortraitPreview', isImage: true },
      { file: 'heroBgFile', path: 'heroBgPath', preview: 'heroBgPreview', isImage: true },
      { file: 'reportCardPdfFile', path: 'reportCardPdfPath', preview: null, isPdf: true, statusEl: 'heroReportCardPdfBox', nameEl: 'heroReportCardPdfName' },
      { file: 'reportCardPdfUploadFile', path: 'reportCardPdfUploadPath', preview: null, isPdf: true, statusEl: 'reportCardFileStatus', nameEl: 'reportCardFileNameDisplay' },
      { file: 'hlSectionImgFile', path: 'hlSectionImgPath', preview: 'hlSectionImgPreview', isImage: true },
      { file: 'meetLeaderImgFile', path: 'meetLeaderImgPath', preview: 'meetLeaderImgPreview', isImage: true },
      { file: 'orgMainImgFile', path: 'orgMainImgPath', preview: 'orgMainImgPreview', isImage: true },
      { file: 'galleryImageFile', path: 'galleryImagePath', preview: 'galleryImagePreview', isImage: true },
      { file: 'galleryVideoFile', path: 'galleryVideoPath', preview: null, isVideo: true }
    ];

    uploadMappings.forEach(mapping => {
      const fileInput = document.getElementById(mapping.file);
      if (fileInput) {
        fileInput.addEventListener('change', async (e) => {
          const file = e.target.files[0];
          this.clearUploadFieldError(fileInput);
          if (!file) {
            if (mapping.isVideo) this.validateGalleryVideoInputs();
            return;
          }

          if (mapping.isVideo) {
            if (!this.isValidVideoFile(file)) {
              const errMsg = 'Invalid file format. Please upload a valid video file (.mp4, .webm, .mov, or .ogg) only — photos and non-video files are not allowed.';
              if (typeof window.removeUploadedVideo === 'function') {
                window.removeUploadedVideo();
              } else {
                fileInput.value = '';
              }
              this.showGalleryVideoError(errMsg, 'file');
              return;
            }
            if (typeof file.size === 'number' && file.size > this.getMaxUploadSizeBytes()) {
              const mb = (file.size / (1024 * 1024)).toFixed(1);
              if (typeof window.removeUploadedVideo === 'function') window.removeUploadedVideo();
              else fileInput.value = '';
              this.showGalleryVideoError(`Video "${file.name}" (${mb} MB) exceeds the maximum allowed size of 50 MB.`, 'file');
              return;
            }
            this.validateGalleryVideoInputs();
          } else if (mapping.isPdf) {
            const pdfErr = this.validatePdfUploadFile(file);
            if (pdfErr) {
              fileInput.value = '';
              this.showUploadFieldError(fileInput, pdfErr);
              if (typeof this.showToast === 'function') this.showToast(pdfErr, 'error');
              return;
            }
          } else if (mapping.isImage) {
            const imgErr = this.validateImageUploadFile(file);
            if (imgErr) {
              fileInput.value = '';
              this.showUploadFieldError(fileInput, imgErr);
              return;
            }
          }

          const seq = (Number(fileInput.dataset.uploadSeq || '0') || 0) + 1;
          fileInput.dataset.uploadSeq = String(seq);

          let localObjUrl = '';
          let fileToUpload = file;
          const parentForm = fileInput.closest('form');
          const submitBtn = parentForm ? parentForm.querySelector('button[type="submit"], .btnSubmit') : null;
          if (submitBtn) {
            submitBtn.dataset.pendingUploads = String((Number(submitBtn.dataset.pendingUploads || '0') || 0) + 1);
            submitBtn.disabled = true;
          }

          if (mapping.isImage) {
            // Instant <50ms preview directly from local memory so image appears immediately
            if (mapping.preview) {
              localObjUrl = this.setLocalObjectPreview(mapping.preview, file);
            }
            this.setInlineUploadBadge(fileInput, 'uploading', 'Optimizing & uploading image...');
            fileToUpload = await this.optimizeImageBeforeUpload(file);
          } else {
            this.setInlineUploadBadge(fileInput, 'uploading', 'Uploading file...');
          }

          let result;
          try {
            result = await window.adminService.uploadFile(fileToUpload, mapping.isVideo ? 'video' : '');
          } finally {
            if (submitBtn) {
              const left = Math.max(0, (Number(submitBtn.dataset.pendingUploads || '1') || 1) - 1);
              submitBtn.dataset.pendingUploads = String(left);
              if (left === 0) submitBtn.disabled = false;
            }
          }

          // Ignore stale response if another file was chosen before this upload finished
          if (String(fileInput.dataset.uploadSeq || '') !== String(seq)) return;

          if (result && result.success && result.data && result.data.url) {
            const url = result.data.url;
            this.clearUploadFieldError(fileInput);
            this.setVal(mapping.path, url);
            if (mapping.preview) {
              if (mapping.isImage && localObjUrl) {
                this.syncPreviewToUploadedUrl(mapping.preview, url, localObjUrl);
              } else {
                this.setPreview(mapping.preview, url);
              }
            }
            if (mapping.isImage) {
              this.setInlineUploadBadge(fileInput, 'done', 'Image ready');
              setTimeout(() => {
                if (String(fileInput.dataset.uploadSeq || '') === String(seq)) {
                  this.setInlineUploadBadge(fileInput, '', '');
                }
              }, 2200);
            } else {
              this.setInlineUploadBadge(fileInput, '', '');
            }
            if (mapping.isVideo) {
              const vidPrev = document.getElementById('galleryVideoPreview');
              if (vidPrev) {
                vidPrev.src = this.bustingUrl(url);
                vidPrev.style.display = 'block';
              }
              const btn = document.getElementById('btnRemoveVideo');
              if (btn) btn.style.display = 'inline-block';
              this.validateGalleryVideoInputs();
            }
            if (mapping.statusEl) {
              const sEl = document.getElementById(mapping.statusEl);
              if (sEl) sEl.style.display = mapping.isPdf ? 'inline-flex' : 'block';
            }
            if (mapping.nameEl) {
              const nEl = document.getElementById(mapping.nameEl);
              if (nEl) {
                nEl.innerText = file.name;
                if (nEl.tagName === 'A') nEl.href = this.bustingUrl(url);
              }
            }
          } else {
            this.setInlineUploadBadge(fileInput, '', '');
            fileInput.value = '';
            if (mapping.preview && localObjUrl) {
              this.setPreview(mapping.preview, this.getVal(mapping.path) || '');
            }
            if (mapping.isVideo) {
              this.showGalleryVideoError((result && result.message) || 'Video upload failed. Please ensure the file is a valid .mp4, .webm, .mov, or .ogg video.', 'file');
            } else {
              this.showUploadFieldError(fileInput, (result && result.message) || 'File upload failed');
            }
          }
        });
      }
    });
  }
}

// Global Singleton & Helper
window.adminUI = new AdminUIManager();

AdminUIManager.prototype.showToast = function(message, type) {
  const text = String(message || '').trim();
  if (!text) return;

  let resolvedType = type;
  if (!resolvedType) {
    if (/success|updated|saved|sent|uploaded|published|completed/i.test(text)) resolvedType = 'success';
    else if (/error|failed|invalid|exceeds|must |cannot|unable|wrong/i.test(text)) resolvedType = 'error';
    else if (/please |warning|select |attach |first|verify/i.test(text)) resolvedType = 'warning';
    else resolvedType = 'info';
  }

  let container = document.getElementById('adminToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'adminToastContainer';
    container.className = 'adminToastContainer';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    document.body.appendChild(container);
  }

  const icons = { success: '✓', error: '!', warning: '!', info: 'i' };
  const toast = document.createElement('div');
  toast.className = `adminToast is-${resolvedType}`;
  toast.setAttribute('role', resolvedType === 'error' ? 'alert' : 'status');

  const iconEl = document.createElement('span');
  iconEl.className = 'adminToastIcon';
  iconEl.setAttribute('aria-hidden', 'true');
  iconEl.textContent = icons[resolvedType] || 'i';

  const msgEl = document.createElement('div');
  msgEl.className = 'adminToastMsg';
  msgEl.textContent = text;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'adminToastClose';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';

  const duration = (resolvedType === 'error' || resolvedType === 'warning') ? 6000 : 4000;
  toast.style.setProperty('--admin-toast-duration', `${duration}ms`);

  const progressTrack = document.createElement('div');
  progressTrack.className = 'adminToastProgressTrack';
  progressTrack.setAttribute('aria-hidden', 'true');
  const progressBar = document.createElement('div');
  progressBar.className = 'adminToastProgressBar';
  progressTrack.appendChild(progressBar);

  toast.appendChild(iconEl);
  toast.appendChild(msgEl);
  toast.appendChild(closeBtn);
  toast.appendChild(progressTrack);
  container.appendChild(toast);

  let autoTimer = null;
  const dismiss = () => {
    if (toast.dataset.dismissing === '1') return;
    toast.dataset.dismissing = '1';
    clearTimeout(autoTimer);
    toast.classList.remove('is-visible');
    void toast.offsetWidth;
    toast.classList.add('is-leaving');
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 420);
  };

  closeBtn.addEventListener('click', dismiss);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  autoTimer = setTimeout(dismiss, duration);
};

AdminUIManager.prototype.showConfirm = function(options) {
  const opts = typeof options === 'string' ? { message: options } : (options || {});
  const title = opts.title || 'Confirm Action';
  const message = opts.message || 'Are you sure you want to continue?';
  const confirmText = opts.confirmText || 'Delete';
  const cancelText = opts.cancelText || 'Cancel';
  const variant = opts.variant || 'danger';

  return new Promise((resolve) => {
    let modal = document.getElementById('adminConfirmModal');
    if (modal && modal.parentNode) modal.parentNode.removeChild(modal);

    modal = document.createElement('div');
    modal.id = 'adminConfirmModal';
    modal.className = 'adminConfirmModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'adminConfirmTitle');

    const backdrop = document.createElement('div');
    backdrop.className = 'adminConfirmBackdrop';

    const dialog = document.createElement('div');
    dialog.className = 'adminConfirmDialog';

    const header = document.createElement('div');
    header.className = 'adminConfirmHeader';

    const icon = document.createElement('div');
    icon.className = `adminConfirmIcon${variant === 'danger' ? '' : ' is-warning'}`;
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = variant === 'danger' ? '!' : '?';

    const titleEl = document.createElement('h3');
    titleEl.id = 'adminConfirmTitle';
    titleEl.className = 'adminConfirmTitle';
    titleEl.textContent = title;

    header.appendChild(icon);
    header.appendChild(titleEl);

    const msgEl = document.createElement('p');
    msgEl.className = 'adminConfirmMessage';
    msgEl.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'adminConfirmActions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'adminConfirmBtn adminConfirmBtnCancel';
    cancelBtn.textContent = cancelText;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = `adminConfirmBtn ${variant === 'danger' ? 'adminConfirmBtnDanger' : 'adminConfirmBtnPrimary'}`;
    confirmBtn.textContent = confirmText;

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    dialog.appendChild(header);
    dialog.appendChild(msgEl);
    dialog.appendChild(actions);
    modal.appendChild(backdrop);
    modal.appendChild(dialog);
    document.body.appendChild(modal);

    let settled = false;
    const cleanup = (result) => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown);
      modal.classList.remove('is-visible');
      setTimeout(() => {
        if (modal.parentNode) modal.parentNode.removeChild(modal);
        resolve(result);
      }, 220);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };

    backdrop.addEventListener('click', () => cleanup(false));
    cancelBtn.addEventListener('click', () => cleanup(false));
    confirmBtn.addEventListener('click', () => cleanup(true));
    document.addEventListener('keydown', onKeyDown);

    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      requestAnimationFrame(() => {
        modal.classList.add('is-visible');
        cancelBtn.focus();
      });
    });
  });
};

window.removeUploadedImage = function(pathId, previewId, fileId) {
  window.adminUI.setVal(pathId, '');
  window.adminUI.setPreview(previewId, '');
  const fileInput = document.getElementById(fileId);
  if (fileInput) {
    const nextSeq = (Number(fileInput.dataset.uploadSeq || '0') || 0) + 1;
    fileInput.dataset.uploadSeq = String(nextSeq);
    fileInput.value = '';
    window.adminUI.clearUploadFieldError(fileInput);
    window.adminUI.setInlineUploadBadge(fileInput, '', '');
  }
};

AdminUIManager.prototype.isPlaceholderHeroPdf = function(pdfUrl) {
  const clean = String(pdfUrl || '').trim().toLowerCase().split('?')[0].split('#')[0];
  if (!clean) return true;
  if (/\/uploads\//i.test(clean)) return false;
  return clean.includes('5years-report-card') || clean.includes('kunal-surya-5years-report-card');
};

AdminUIManager.prototype.updateHeroPdfPreview = function(pdfUrl) {
  const box = document.getElementById('heroReportCardPdfBox');
  const nameLink = document.getElementById('heroReportCardPdfName');
  const cleanUrl = String(pdfUrl || '').trim();
  if (!box) return;
  if (!cleanUrl || this.isPlaceholderHeroPdf(cleanUrl)) {
    this.setVal('reportCardPdfPath', '');
    if (nameLink) {
      nameLink.innerText = '';
      nameLink.href = '#';
    }
    box.style.display = 'none';
    return;
  }

  const fileName = decodeURIComponent(cleanUrl.split('?')[0].split('/').pop() || 'report-card.pdf');
  const resolvedHref = this.bustingUrl(cleanUrl);
  if (nameLink) {
    nameLink.innerText = fileName;
    nameLink.href = resolvedHref;
  }
  box.style.display = 'inline-flex';

  // Verify the referenced local PDF file is actually reachable (not a missing file falling back to index.html)
  if (cleanUrl.startsWith('/') || /^https?:\/\//i.test(cleanUrl)) {
    fetch(resolvedHref, { method: 'HEAD' }).then((res) => {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.status === 404 || res.status === 410 || ct.includes('text/html')) {
        if (this.getVal('reportCardPdfPath') === cleanUrl) {
          this.setVal('reportCardPdfPath', '');
          if (nameLink) {
            nameLink.innerText = '';
            nameLink.href = '#';
          }
          box.style.display = 'none';
        }
      }
    }).catch(() => {});
  }
};

window.removeUploadedPdf = async function(pathId, fileId, boxId, nameElId) {
  window.adminUI.setVal(pathId, '');
  const fileInput = document.getElementById(fileId);
  if (fileInput) {
    const nextSeq = (Number(fileInput.dataset.uploadSeq || '0') || 0) + 1;
    fileInput.dataset.uploadSeq = String(nextSeq);
    fileInput.value = '';
    window.adminUI.clearUploadFieldError(fileInput);
    window.adminUI.setInlineUploadBadge(fileInput, '', '');
  }
  const box = document.getElementById(boxId);
  if (box) box.style.display = 'none';
  const nameEl = document.getElementById(nameElId);
  if (nameEl) {
    nameEl.innerText = '';
    if (nameEl.tagName === 'A') nameEl.href = '#';
  }

  if (pathId === 'reportCardPdfPath' && window.adminService && typeof window.adminService.updateHero === 'function') {
    const curHero = (window.adminUI.currentData && window.adminUI.currentData.hero) || {};
    const formHeadline = window.adminUI.getVal('heroHeadlineInput');
    const formBio = window.adminUI.getVal('heroBioInput');
    const headline = !window.adminUI.validateHeroHeadline(formHeadline) ? formHeadline : (curHero.headline || formHeadline);
    const heroBio = !window.adminUI.validateHeroBio(formBio) ? formBio : (curHero.heroBio || formBio);

    if (headline && heroBio) {
      const res = await window.adminService.updateHero({
        headline,
        heroBio,
        heroPortrait: window.adminUI.getVal('heroPortraitPath') || curHero.heroPortrait || '',
        heroBackground: window.adminUI.getVal('heroBgPath') || curHero.heroBackground || '',
        reportCardPdf: ''
      });
      if (res && res.success) {
        if (window.adminUI.currentData && window.adminUI.currentData.hero) {
          window.adminUI.currentData.hero.reportCardPdf = '';
        }
        if (typeof window.adminUI.showToast === 'function') {
          window.adminUI.showToast('5-Year Report Card PDF removed.', 'success');
        }
        return;
      }
    }
  }

  if (typeof window.adminUI.showToast === 'function') {
    const msg = pathId === 'reportCardPdfPath'
      ? 'PDF removed. Click "Save Hero Banner" to apply changes.'
      : 'Uploaded PDF removed. You can now attach a new PDF document.';
    window.adminUI.showToast(msg, 'info');
  }
};

window.removeUploadedVideo = function() {
  window.adminUI.setVal('galleryVideoPath', '');
  const vidPrev = document.getElementById('galleryVideoPreview');
  if (vidPrev) {
    vidPrev.src = '';
    vidPrev.style.display = 'none';
  }
  const btn = document.getElementById('btnRemoveVideo');
  if (btn) btn.style.display = 'none';
  const fileInput = document.getElementById('galleryVideoFile');
  if (fileInput) fileInput.value = '';
  if (typeof window.adminUI.validateGalleryVideoInputs === 'function') {
    window.adminUI.validateGalleryVideoInputs();
  }
};
