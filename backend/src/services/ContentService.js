const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const config = require('../config/config');
const dataRepo = require('../repositories/DataRepository');
const emailService = require('./EmailService');
const { BadRequestError, sanitizer, logger } = require('../utils/helpers');

const CORE_STATIC_INITIATIVE_SLUGS = new Set([
  'education', 'health', 'sports', 'leadership', 'politics', 'initiative', 'initiatives'
]);

/**
 * Enterprise Content Service
 * Handles business logic, data sanitization, and content aggregation
 */
class ContentService {
  constructor() {
    this._syncAllDynamicInitiativeRoutes();
  }

  _getInitiativesDir() {
    const publicDir = path.resolve(config.upload.frontendUploadDir || path.join(__dirname, '..', '..', '..', 'frontend', 'public', 'uploads'), '..');
    return path.join(publicDir, 'initiatives');
  }

  _extractInitiativeSlug(link) {
    const raw = String(link || '').trim().toLowerCase();
    if (!raw.startsWith('/initiatives/')) return '';
    const slug = raw.slice('/initiatives/'.length).replace(/\/index\.html$/i, '').replace(/\/+$/, '');
    return /^[a-z0-9-]+$/i.test(slug) ? slug : '';
  }

  _syncInitiativeRouteFile(link) {
    try {
      const slug = this._extractInitiativeSlug(link);
      if (!slug) return;
      const initiativesDir = this._getInitiativesDir();
      const tplPath = path.join(initiativesDir, 'index.html');
      if (!fs.existsSync(tplPath)) return;
      const destDir = path.join(initiativesDir, slug);
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      const destHtml = path.join(destDir, 'index.html');
      if (!fs.existsSync(destHtml)) {
        fs.copyFileSync(tplPath, destHtml);
      }
    } catch (err) {
      logger.warn(`Failed syncing static route page for ${link}: ${err.message}`);
    }
  }

  _syncAllDynamicInitiativeRoutes() {
    try {
      const pillars = dataRepo.getInitiativePillars();
      if (Array.isArray(pillars)) {
        pillars.forEach(p => this._syncInitiativeRouteFile(p && p.link));
      }
    } catch (e) {}
  }

  _removeInitiativeRouteIfUnused(deletedPillar, remainingPillars) {
    try {
      const slug = this._extractInitiativeSlug(deletedPillar && deletedPillar.link);
      if (!slug || CORE_STATIC_INITIATIVE_SLUGS.has(slug)) return;
      const stillUsed = (remainingPillars || []).some(p => this._extractInitiativeSlug(p && p.link) === slug);
      if (stillUsed) return;
      const destDir = path.join(this._getInitiativesDir(), slug);
      if (fs.existsSync(destDir)) {
        fs.rmSync(destDir, { recursive: true, force: true });
      }
    } catch (err) {
      logger.warn(`Failed cleaning up route page: ${err.message}`);
    }
  }
  /**
   * Retrieves full aggregated site content for public display
   */
  isStorageHealthy() {
    return dataRepo.isStorageHealthy();
  }

  _isPlaceholderReportPdf(rawUrl) {
    const clean = String(rawUrl || '').trim().toLowerCase().split('?')[0].split('#')[0];
    if (!clean) return true;
    if (/\/uploads\//i.test(clean)) return false;
    return clean.includes('5years-report-card') || clean.includes('kunal-surya-5years-report-card');
  }

  _resolveExistingHeroPdf(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;

    const cleanRel = val.split('?')[0].split('#')[0].replace(/^\/+/, '');
    if (!cleanRel) return '';

    const candidates = [];
    if (config.paths && config.paths.frontendPublic) {
      candidates.push(path.join(config.paths.frontendPublic, cleanRel));
    }
    if (/^uploads\//i.test(cleanRel) && config.upload) {
      const subName = cleanRel.replace(/^uploads\//i, '');
      if (config.upload.frontendUploadDir) {
        candidates.push(path.join(config.upload.frontendUploadDir, subName));
      }
      if (config.upload.destDir) {
        candidates.push(path.join(config.upload.destDir, subName));
      }
    }

    const exists = candidates.some((filePath) => {
      try {
        return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
      } catch (e) {
        return false;
      }
    });
    if (exists) return val;
    if (this._isPlaceholderReportPdf(val)) return '';
    return '';
  }

  async getFullContent() {
    const content = await dataRepo.getFullContent();
    if (content && content.hero) {
      content.hero = {
        ...content.hero,
        reportCardPdf: this._resolveExistingHeroPdf(content.hero.reportCardPdf)
      };
    }
    if (content && content.settings && !String(content.settings.whatsappChannel || '').trim()) {
      content.settings = {
        ...content.settings,
        whatsappChannel: '',
        whatsappQrCode: ''
      };
    }
    return content;
  }

  // --- Settings ---
  async getSettings() {
    const settings = dataRepo.getSettings();
    if (settings && !String(settings.whatsappChannel || '').trim()) {
      return { ...settings, whatsappChannel: '', whatsappQrCode: '' };
    }
    return settings;
  }

  async updateSettings(settingsData) {
    const sanitized = sanitizer.sanitizeObject(settingsData);
    if (Object.prototype.hasOwnProperty.call(sanitized, 'whatsappChannel')) {
      const wa = String(sanitized.whatsappChannel || '').trim();
      if (!wa) {
        sanitized.whatsappChannel = '';
        sanitized.whatsappQrCode = '';
      } else if (!String(sanitized.whatsappQrCode || '').trim()) {
        try {
          const qr = await this.generateCleanQrCode(wa);
          sanitized.whatsappQrCode = qr.qrUrl;
        } catch (e) {}
      }
    }
    if (Object.prototype.hasOwnProperty.call(sanitized, 'contactEmail')) {
      const email = String(sanitized.contactEmail || '').trim();
      const emailRe = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,8}$/;
      const domainPart = email.split('@')[1] || '';
      const tld = domainPart.split('.').pop() || '';
      if (
        !email ||
        email.length > 100 ||
        !emailRe.test(email) ||
        email.includes('..') ||
        /(.)\1{4,}/.test(email) ||
        /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(domainPart) ||
        /[bcdfghjklmnpqrstvwxyz]{4,}/i.test(tld)
      ) {
        throw new BadRequestError('Please enter a valid Contact Email address (e.g. office@kunaltilak.in).');
      }
      sanitized.contactEmail = email;
    }
    if (Object.prototype.hasOwnProperty.call(sanitized, 'contactPhone')) {
      const phone = String(sanitized.contactPhone || '').trim();
      if (!phone || !/^\+?[\d\s-]+$/.test(phone) || phone.indexOf('+') > 0 || (phone.match(/\+/g) || []).length > 1) {
        throw new BadRequestError('Invalid characters in Contact Phone. Only digits, optional +91 country code, spaces, and hyphens are allowed.');
      }
      const digits = phone.replace(/\D/g, '');
      let local = '';
      if (phone.startsWith('+')) {
        if (!digits.startsWith('91') || digits.length !== 12) {
          throw new BadRequestError('Invalid Contact Phone length or country code. Use +91 followed by a 10-digit mobile number.');
        }
        local = digits.slice(2);
      } else if (digits.length === 10) {
        local = digits;
      } else if (digits.length === 11 && digits.startsWith('0')) {
        local = digits.slice(1);
      } else if (digits.length === 12 && digits.startsWith('91')) {
        local = digits.slice(2);
      } else {
        throw new BadRequestError('Invalid Contact Phone length. Enter a 10-digit Indian mobile number.');
      }
      if (!/^[6-9]\d{9}$/.test(local) || /^(\d)\1{9}$/.test(local)) {
        throw new BadRequestError('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      }
      sanitized.contactPhone = phone;
    }
    if (Object.prototype.hasOwnProperty.call(sanitized, 'blogSelectedIds')) {
      sanitized.blogSelectedIds = Array.isArray(sanitized.blogSelectedIds)
        ? Array.from(new Set(sanitized.blogSelectedIds.map(id => String(id).trim()).filter(Boolean)))
        : [];
    }
    if (typeof sanitized.blogPageSubtitle === 'string') {
      sanitized.blogPageSubtitle = sanitized.blogPageSubtitle.trim().toUpperCase();
    }
    const updated = dataRepo.updateSettings(sanitized);
    if (typeof sanitized.shortBio === 'string' && sanitized.shortBio.trim() !== '') {
      dataRepo.updateHero({ heroBio: sanitized.shortBio.trim() });
    }
    return updated;
  }

  // --- Hero Section ---
  async getHero() {
    const hero = dataRepo.getHero();
    return {
      ...hero,
      reportCardPdf: this._resolveExistingHeroPdf(hero && hero.reportCardPdf)
    };
  }

  async updateHero(heroData) {
    const headline = this._validateEditorialTitle(heroData.headline, 'Main Headline', 10, 120);
    const heroBio = this._validateEditorialProse(heroData.heroBio, 'Hero Short Bio Paragraph', 25, 400);
    const rawReportPdf = Object.prototype.hasOwnProperty.call(heroData || {}, 'reportCardPdf')
      ? String(heroData.reportCardPdf || '').trim()
      : undefined;
    const sanitizedPayload = { ...heroData, headline, heroBio };
    if (rawReportPdf !== undefined) {
      sanitizedPayload.reportCardPdf = rawReportPdf ? this._resolveExistingHeroPdf(rawReportPdf) : '';
    }
    const sanitized = sanitizer.sanitizeObject(sanitizedPayload);
    const updated = dataRepo.updateHero(sanitized);
    if (typeof sanitized.heroBio === 'string' && sanitized.heroBio.trim() !== '') {
      dataRepo.updateSettings({ shortBio: sanitized.heroBio.trim() });
    }
    return {
      ...updated,
      reportCardPdf: this._resolveExistingHeroPdf(updated && updated.reportCardPdf)
    };
  }

  // --- Organization / BJYM ---
  async getOrganization() {
    return dataRepo.getOrganization();
  }

  async updateOrganization(orgData) {
    const sanitized = sanitizer.sanitizeObject(orgData);
    return dataRepo.updateOrganization(sanitized);
  }

  // --- Main Initiatives ---
  async getInitiatives() {
    return dataRepo.getInitiatives();
  }

  async saveInitiative(initiativeData) {
    if (!initiativeData.title) {
      throw new BadRequestError('Initiative title is required.');
    }
    const sanitized = sanitizer.sanitizeObject(initiativeData);
    return dataRepo.saveInitiative(sanitized);
  }

  async deleteInitiative(id) {
    return dataRepo.deleteInitiative(id);
  }

  // --- Initiative Pillars (8 Core Pillars) ---
  async getInitiativePillars() {
    return dataRepo.getInitiativePillars();
  }

  async saveInitiativePillar(pillarData) {
    if (!pillarData.title) {
      throw new BadRequestError('Pillar title is required.');
    }
    const t = (pillarData.title || '').trim().toLowerCase();
    if (!pillarData.link || pillarData.link.trim() === '' || pillarData.link === '/a/index.html' || pillarData.link.endsWith('.html')) {
      if (t === 'education' || t.startsWith('edu') || t.includes('school') || t.includes('student')) {
        pillarData.link = '/initiatives/education';
        pillarData.key = 'education';
      } else if (t === 'health' || t.startsWith('health') || t.includes('medic') || t.includes('hospital')) {
        pillarData.link = '/initiatives/health';
        pillarData.key = 'health';
      } else if (t === 'sports' || t.startsWith('sport') || t.includes('game') || t.includes('fit')) {
        pillarData.link = '/initiatives/sports';
        pillarData.key = 'sports';
      } else if (t === 'leadership' || t.includes('leader') || t.includes('youth')) {
        pillarData.link = '/initiatives/leadership';
        pillarData.key = 'leadership';
      } else if (t === 'politics' || t.includes('politic') || t.includes('parliament') || t.includes('policy')) {
        pillarData.link = '/initiatives/politics';
        pillarData.key = 'politics';
      } else if (t === 'initiative' || t === 'initiatives') {
        pillarData.link = '/initiatives/initiative';
        pillarData.key = 'initiatives';
      } else if (t.includes('infra') || t.includes('transport') || t.includes('mobility') || t.includes('road') || t.includes('metro')) {
        pillarData.link = '/initiatives/infrastructure-transport-mobility';
        pillarData.key = 'infrastructure';
      } else if (t.includes('constituency') || t.includes('project') || t.includes('swamih')) {
        pillarData.link = '/initiatives/constituency-projects';
        pillarData.key = 'projects';
      } else if (t.includes('secur') || t.includes('police') || t.includes('defense') || t.includes('law')) {
        pillarData.link = '/initiatives/security';
        pillarData.key = 'security';
      } else if (t.includes('labour') || t.includes('labor') || t.includes('worker') || t.includes('gig')) {
        pillarData.link = '/initiatives/labour';
        pillarData.key = 'labour';
      } else {
        const slug = t.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        pillarData.link = `/initiatives/${slug || 'initiative'}`;
        pillarData.key = slug || 'initiative';
      }
    }
    pillarData.active = pillarData.active === false || pillarData.active === 'false' ? false : true;
    const sanitized = sanitizer.sanitizeObject(pillarData);
    const savedList = dataRepo.saveInitiativePillar(sanitized);
    this._syncInitiativeRouteFile(sanitized.link);
    return savedList;
  }

  async deleteInitiativePillar(id) {
    const existing = (dataRepo.getInitiativePillars() || []).find(p => String(p.id) === String(id));
    const ok = dataRepo.deleteInitiativePillar(id);
    if (existing) {
      this._removeInitiativeRouteIfUnused(existing, dataRepo.getInitiativePillars());
    }
    return ok;
  }

  _validateEditorialTitle(rawTitle, fieldLabel = 'Title', min = 5, max = 120) {
    const title = String(rawTitle || '').trim();
    if (!title) {
      throw new BadRequestError(`${fieldLabel} is required (${min}–${max} characters).`);
    }
    if (title.length < min || title.length > max) {
      throw new BadRequestError(`${fieldLabel} must be between ${min} and ${max} characters.`);
    }
    if (!/^[a-zA-Z0-9\u0900-\u097F\s.,:&'"/()\-\u2013\u2014]+$/.test(title) || !/[a-zA-Z\u0900-\u097F]{2,}/.test(title)) {
      throw new BadRequestError(`${fieldLabel} must contain meaningful words without unsupported special symbols.`);
    }
    if (/(.)\1{3,}/.test(title) || /\S{21,}/.test(title) || /[bcdfghjklmnpqrstvwxyz]{7,}/i.test(title)) {
      throw new BadRequestError(`Please enter a readable ${fieldLabel} without repeated or gibberish characters.`);
    }
    return title;
  }

  _validateEditorialProse(rawContent, fieldLabel = 'Description', min = 25, max = 600) {
    const content = String(rawContent || '').trim();
    if (!content) {
      throw new BadRequestError(`${fieldLabel} is required (${min}–${max} characters).`);
    }
    if (content.length < min || content.length > max) {
      throw new BadRequestError(`${fieldLabel} must be between ${min} and ${max} characters.`);
    }
    if (!/^[a-zA-Z0-9\u0900-\u097F\s.,!?;:'"%&/()+\-\u2013\u2014\r\n]+$/.test(content)) {
      throw new BadRequestError(`${fieldLabel} contains unsupported special symbols.`);
    }
    const alphaWords = content.match(/[a-zA-Z\u0900-\u097F]{2,}/g) || [];
    if (/(.)\1{3,}/.test(content) || alphaWords.length < 3 || /\S{26,}/.test(content) || /[bcdfghjklmnpqrstvwxyz]{7,}/i.test(content)) {
      throw new BadRequestError(`${fieldLabel} must contain meaningful sentences (at least 3 words, no gibberish).`);
    }
    return content;
  }

  _validateOptionalSupportUrl(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val) return null;
    if (val.length > 500) {
      throw new BadRequestError('Support / Donate Link cannot exceed 500 characters.');
    }
    if (/\s|[<>"'`]/.test(val)) {
      throw new BadRequestError('Support / Donate Link cannot contain spaces or special quote characters.');
    }
    if (!/^https?:\/\//i.test(val)) {
      throw new BadRequestError('Please enter a valid full URL starting with https:// or http:// (placeholders like "#" or plain text are not allowed).');
    }
    let parsed;
    try {
      parsed = new URL(val);
    } catch (e) {
      throw new BadRequestError('Please enter a valid Support / Donate URL.');
    }
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.username || parsed.password) {
      throw new BadRequestError('Only clean http:// or https:// support/donate links without credentials are allowed.');
    }
    const host = (parsed.hostname || '').toLowerCase().replace(/\.+$/, '');
    const isIp = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':');
    if (
      !host ||
      host === 'localhost' ||
      isIp ||
      /\.(local|localhost|internal|test|invalid|example)$/i.test(host)
    ) {
      throw new BadRequestError('Localhost, IP addresses, and private network URLs are not allowed.');
    }
    const blockedHosts = new Set([
      'example.com', 'www.example.com', 'example.org', 'www.example.org', 'example.net', 'www.example.net',
      'test.com', 'www.test.com', 'test.org', 'dummy.com', 'fake.com', 'sample.com', 'placeholder.com',
      'yourdomain.com', 'yourwebsite.com',
      'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'is.gd', 'cutt.ly', 'ow.ly', 'shorturl.at'
    ]);
    if (blockedHosts.has(host)) {
      throw new BadRequestError('Placeholder, dummy, or shortened redirect links are not allowed. Please enter the full cause URL.');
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
      throw new BadRequestError('Please enter a valid website domain (e.g. https://hospitalcare.org/support).');
    }
    return val;
  }

  // --- Key Highlights ---
  async getKeyHighlights() {
    return dataRepo.getKeyHighlights();
  }

  async saveKeyHighlight(highlightData) {
    const title = this._validateEditorialTitle(highlightData.title, 'Title');
    const description = this._validateEditorialProse(highlightData.description, 'Description');
    const donateUrl = this._validateOptionalSupportUrl(highlightData.donateUrl);
    const sanitized = sanitizer.sanitizeObject({ ...highlightData, title, description, donateUrl });
    return dataRepo.saveKeyHighlight(sanitized);
  }

  async deleteKeyHighlight(id) {
    return dataRepo.deleteKeyHighlight(id);
  }

  // --- Meet Kunal Slides ---
  async getMeetKunal() {
    return dataRepo.getMeetKunal();
  }

  async saveMeetKunalSlide(slideData) {
    const title = this._validateEditorialTitle(slideData.title, 'Slide Title');
    const content = this._validateEditorialProse(slideData.content, 'Slide Content / Bio');
    const sanitized = sanitizer.sanitizeObject({ ...slideData, title, content });
    return dataRepo.saveMeetKunalSlide(sanitized);
  }

  async deleteMeetKunalSlide(id) {
    return dataRepo.deleteMeetKunalSlide(id);
  }

  // --- Parliament Items ---
  async getParliamentItems() {
    return dataRepo.getParliamentItems();
  }

  async saveParliamentItem(itemData) {
    if (!itemData.title) {
      throw new BadRequestError('Parliament item title is required.');
    }
    const sanitized = sanitizer.sanitizeObject(itemData);
    return dataRepo.saveParliamentItem(sanitized);
  }

  async deleteParliamentItem(id) {
    return dataRepo.deleteParliamentItem(id);
  }

  // --- Sector Initiatives ---
  async getSectorItems(sector = null) {
    return dataRepo.getSectorItems(sector);
  }

  _extractYoutubeId(url) {
    try {
      const parsed = new URL(String(url || '').trim());
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (host === 'youtu.be') {
        const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
        return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : '';
      }
      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
        const vParam = parsed.searchParams.get('v');
        if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) return vParam;
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
          return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : '';
        }
      }
    } catch (e) {}
    return '';
  }

  _normalizeSectorVideo(sectorData) {
    const rawVideo = (sectorData && sectorData.video && typeof sectorData.video === 'object') ? sectorData.video : {};
    const videoPath = String(rawVideo.videoPath || sectorData.videoPath || '').trim();
    const videoUrl = String(rawVideo.videoUrl || sectorData.videoUrl || '').trim();
    const fallbackSrc = String(rawVideo.src || rawVideo.embedUrl || rawVideo.url || '').trim();
    const caption = String(rawVideo.caption || sectorData.videoCaption || '').trim();
    const title = String(rawVideo.title || sectorData.title || '').trim();

    if (videoPath && videoUrl) {
      throw new BadRequestError('Please provide either a topic video file upload OR a video URL, not both.');
    }

    const chosenUrl = videoPath || videoUrl || fallbackSrc;
    if (!chosenUrl) return null;

    if (chosenUrl.startsWith('/uploads') || chosenUrl.startsWith('uploads/')) {
      const cleanPath = chosenUrl.split('?')[0].split('#')[0].toLowerCase();
      if (!/\.(mp4|webm|mov|ogg)$/.test(cleanPath)) {
        throw new BadRequestError('Invalid topic video format. Only .mp4, .webm, .mov, or .ogg video files are allowed.');
      }
      return {
        type: 'file',
        src: chosenUrl.startsWith('/') ? chosenUrl : '/' + chosenUrl,
        embedUrl: '',
        caption,
        title
      };
    }

    let parsed;
    try {
      parsed = new URL(chosenUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
    } catch (e) {
      throw new BadRequestError('Please enter a valid video URL starting with http:// or https://.');
    }

    const ytId = this._extractYoutubeId(chosenUrl);
    if (ytId) {
      return {
        type: 'youtube',
        src: chosenUrl,
        embedUrl: `https://www.youtube.com/embed/${ytId}`,
        caption,
        title
      };
    }

    const lowerPath = parsed.pathname.toLowerCase();
    if (/\.(mp4|webm|mov|ogg)$/.test(lowerPath)) {
      return {
        type: 'file',
        src: chosenUrl,
        embedUrl: '',
        caption,
        title
      };
    }

    throw new BadRequestError('Video URL must be a valid YouTube link or direct .mp4/.webm/.mov/.ogg video URL.');
  }

  async saveSectorItem(sectorData) {
    if (!sectorData || !sectorData.title || !String(sectorData.title).trim() || !sectorData.sector || !String(sectorData.sector).trim()) {
      throw new BadRequestError('Category and topic title are required.');
    }

    let normalizedSector = String(sectorData.sector).trim().toLowerCase();
    if (normalizedSector === 'initiative') {
      normalizedSector = 'initiatives';
    } else if (normalizedSector === 'constituency-projects' || normalizedSector === 'constituency initiatives') {
      normalizedSector = 'constituency';
    } else if (
      normalizedSector === 'policy-and-parliamentary-work' ||
      normalizedSector === 'corporation initiatives' ||
      normalizedSector === 'in corporation'
    ) {
      normalizedSector = 'corporation';
    }

    const coreSectors = ['education', 'health', 'sports', 'leadership', 'politics', 'initiatives', 'constituency', 'corporation'];
    const dynamicPillarKeys = (dataRepo.getInitiativePillars() || []).reduce((acc, p) => {
      if (!p) return acc;
      if (p.key) acc.push(String(p.key).trim().toLowerCase());
      if (p.title) {
        const slug = String(p.title).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        if (slug) acc.push(slug);
      }
      const linkSlug = this._extractInitiativeSlug(p.link);
      if (linkSlug) acc.push(linkSlug);
      return acc;
    }, []);
    const allowedSectors = new Set([...coreSectors, ...dynamicPillarKeys]);
    if (!allowedSectors.has(normalizedSector)) {
      throw new BadRequestError('Invalid category selected. Please choose an active category or Education, Health, Sports, Leadership, Politics, Initiatives, Constituency, or Corporation.');
    }

    const rawDesc = typeof sectorData.description === 'string' ? sectorData.description.trim() : '';
    let paragraphs = Array.isArray(sectorData.paragraphs)
      ? sectorData.paragraphs.map(p => String(p || '').trim()).filter(Boolean)
      : [];
    if (!paragraphs.length && rawDesc) {
      paragraphs = rawDesc.split(/\r?\n\s*\r?\n|\r?\n/).map(p => p.trim()).filter(Boolean);
    }
    if (!paragraphs.length) {
      throw new BadRequestError('Topic content / description is required.');
    }
    const combinedRaw = rawDesc || paragraphs.join('\n\n');
    const trimmedContentLen = combinedRaw.trim().length;
    if (trimmedContentLen < 50) {
      throw new BadRequestError(`Associated Content (Paragraphs) must be at least 50 characters (currently ${trimmedContentLen} / 50).`);
    }
    if (trimmedContentLen > 5000 || combinedRaw.length > 5000) {
      throw new BadRequestError('Associated Content (Paragraphs) cannot exceed 5,000 characters.');
    }

    const normalizedPhotos = [];
    if (Array.isArray(sectorData.photos)) {
      for (const entry of sectorData.photos) {
        if (!entry || typeof entry !== 'object') continue;
        const src = String(entry.src || '').trim();
        if (!src) continue;
        normalizedPhotos.push({
          src,
          caption: String(entry.caption || '').trim()
        });
      }
    }

    const normalizedVideo = this._normalizeSectorVideo(sectorData);
    const categoryBadge = String(sectorData.category || sectorData.issue || '').trim() || 'Initiative';
    const subtitle = String(sectorData.subtitle || '').trim();
    const parsedPublishedAt = sectorData.publishedAt ? Number(sectorData.publishedAt) : NaN;
    const publishedAt = !isNaN(parsedPublishedAt) && parsedPublishedAt > 0 ? parsedPublishedAt : Date.now();
    const relativeLabel = String(sectorData.relativeLabel || '').trim() || 'Recently';

    const cleanPayload = {
      ...(sectorData.id !== undefined && sectorData.id !== '' ? { id: sectorData.id } : {}),
      sector: normalizedSector,
      category: categoryBadge,
      issue: categoryBadge,
      subtitle,
      title: String(sectorData.title).trim(),
      relativeLabel,
      publishedAt,
      description: rawDesc || paragraphs.join('\n\n'),
      paragraphs,
      photos: normalizedPhotos,
      video: normalizedVideo
    };

    const sanitized = sanitizer.sanitizeObject(cleanPayload);
    return dataRepo.saveSectorItem(sanitized);
  }

  async deleteSectorItem(id) {
    return dataRepo.deleteSectorItem(id);
  }

  // --- Constituency Projects ---
  async getConstituencyProjects() {
    return dataRepo.getConstituencyProjects();
  }

  async saveConstituencyProject(projectData) {
    if (!projectData.title) {
      throw new BadRequestError('Project title is required.');
    }
    const sanitized = sanitizer.sanitizeObject(projectData);
    return dataRepo.saveConstituencyProject(sanitized);
  }

  async deleteConstituencyProject(id) {
    return dataRepo.deleteConstituencyProject(id);
  }

  // --- Blogs ---
  async getBlogs() {
    return dataRepo.getBlogs();
  }

  async saveBlogPost(blogData) {
    if (!blogData.title) {
      throw new BadRequestError('Blog title is required.');
    }
    const sanitized = sanitizer.sanitizeObject(blogData);
    return dataRepo.saveBlogPost(sanitized);
  }

  async deleteBlogPost(id) {
    return dataRepo.deleteBlogPost(id);
  }

  // --- Gallery ---
  async getGallery() {
    return dataRepo.getGallery();
  }

  async saveGalleryItem(galleryData) {
    const cleanTitle = String(galleryData.title || '').trim().replace(/\s+/g, ' ');
    if (!cleanTitle) {
      throw new BadRequestError('Gallery item title is required.');
    }
    const excludeId = galleryData.id !== undefined && galleryData.id !== '' ? String(galleryData.id).trim() : '';
    const existingGallery = dataRepo.getGallery() || [];
    const targetNorm = cleanTitle.toLowerCase();
    const isDuplicateTitle = existingGallery.some(item => {
      if (!item || (excludeId && String(item.id) === excludeId)) return false;
      const itemNorm = String(item.title || '').trim().replace(/\s+/g, ' ').toLowerCase();
      return itemNorm === targetNorm;
    });
    if (isDuplicateTitle) {
      throw new BadRequestError(`A gallery item with the title "${cleanTitle}" already exists. Please enter a unique title.`);
    }
    const type = galleryData.type || 'image';
    if (type === 'video') {
      const hasVideoPath = !!(galleryData.videoPath && String(galleryData.videoPath).trim());
      const hasVideoUrl = !!(galleryData.videoUrl && String(galleryData.videoUrl).trim());
      if (hasVideoPath && hasVideoUrl) {
        throw new BadRequestError('Only one type of media input can be provided. Please provide either a video file upload or a video URL, not both.');
      }
    }
    if (!galleryData.url || !galleryData.url.trim()) {
      throw new BadRequestError(
        type === 'video'
          ? 'Please provide either a video file upload or a valid video URL.'
          : 'Please upload an image.'
      );
    }
    const cleanUrl = String(galleryData.url).trim();
    if (type === 'video') {
      if (cleanUrl.startsWith('/uploads') || cleanUrl.startsWith('uploads/')) {
        const cleanPath = cleanUrl.split('?')[0].split('#')[0].toLowerCase();
        if (!/\.(mp4|webm|mov|ogg)$/.test(cleanPath)) {
          throw new BadRequestError('Invalid file format. Only video files (.mp4, .webm, .mov, .ogg) are allowed; photos and non-video files are not accepted.');
        }
      } else {
        try {
          const parsed = new URL(cleanUrl);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            throw new Error('Invalid protocol');
          }
        } catch (e) {
          throw new BadRequestError('Please enter a valid URL.');
        }
      }
    }
    const cleanPayload = {
      ...(galleryData.id !== undefined && galleryData.id !== '' ? { id: galleryData.id } : {}),
      title: cleanTitle,
      type,
      url: cleanUrl
    };
    const sanitized = sanitizer.sanitizeObject(cleanPayload);
    return dataRepo.saveGalleryItem(sanitized);
  }

  async deleteGalleryItem(id) {
    return dataRepo.deleteGalleryItem(id);
  }

  async reorderGallery(orderedIds) {
    if (!Array.isArray(orderedIds) || !orderedIds.length) {
      throw new BadRequestError('orderedIds array is required to reorder gallery items.');
    }
    return dataRepo.reorderGallery(orderedIds);
  }

  // --- Contact Inquiries ---
  _isLikelyGibberish(text) {
    const val = String(text || '').trim();
    if (!val) return false;
    if (/(.)\1{4,}/.test(val)) return true;
    if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(val)) return true;
    if (/(qwer|wert|erty|asdf|sdfg|dfgh|zxcv|xcvb|qazwsx|poiuy|lkjhg|mnbvc)/i.test(val)) return true;
    return false;
  }

  _validateContactPayload(contactData) {
    const name = String(contactData.name || '').trim();
    const phone = String(contactData.phone || '').replace(/\D/g, '');
    const email = String(contactData.email || '').trim();
    const city = contactData.city !== undefined ? String(contactData.city || '').trim() : null;
    const address = contactData.address !== undefined ? String(contactData.address || '').trim() : null;
    const message = String(contactData.message || '').trim();

    if (!name || name.length < 2 || name.length > 60) {
      throw new BadRequestError('Please enter a valid full name (2 to 60 characters).');
    }
    if (!/^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s.'-]{1,59}$/.test(name) || this._isLikelyGibberish(name)) {
      throw new BadRequestError('Name must contain valid letters only (no numbers, symbols, or random characters).');
    }

    if (!phone && !email) {
      throw new BadRequestError('Please enter both a valid 10-digit mobile number and email address.');
    }
    if (phone !== undefined && phone !== '') {
      if (!/^[6-9]\d{9}$/.test(phone) || /^(\d)\1{9}$/.test(phone)) {
        throw new BadRequestError('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      }
    }
    if (email !== undefined && email !== '') {
      const emailRe = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,12}$/;
      if (email.length > 100 || !emailRe.test(email) || email.includes('..') || this._isLikelyGibberish(email.split('@')[1])) {
        throw new BadRequestError('Please enter a valid, active email address (e.g. name@example.com).');
      }
    }

    if (city !== null) {
      if (city.length < 2 || city.length > 50 || !/^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s.-]{1,49}$/.test(city) || this._isLikelyGibberish(city)) {
        throw new BadRequestError('Please enter a valid city name (2 to 50 letters, no numbers or random text).');
      }
    }

    if (address !== null) {
      if (address.length < 6 || address.length > 200 || !/[A-Za-z\u0900-\u097F]{2,}/.test(address) || address.split(/\s+/).filter(Boolean).length < 2 || this._isLikelyGibberish(address)) {
        throw new BadRequestError('Please enter a complete street/area address (6 to 200 characters with at least two words).');
      }
    }

    if (!message) {
      throw new BadRequestError('Please provide inquiry details.');
    }

    return { name, phone, email, city: city || '', address: address || '', subject: String(contactData.subject || 'Website Inquiry').trim(), message };
  }

  async submitContactMessage(contactData) {
    const validated = this._validateContactPayload(contactData || {});
    const sanitized = sanitizer.sanitizeObject(validated);
    const saved = dataRepo.saveContactMessage(sanitized);

    // Asynchronously send email notification via SMTP
    emailService.sendContactNotification(sanitized).catch(err => {
      logger.warn(`Failed to send contact notification email: ${err.message}`);
    });

    return saved;
  }

  async getContactMessages() {
    return dataRepo.getContactMessages();
  }

  async deleteContactMessage(id) {
    return dataRepo.deleteContactMessage(id);
  }

  // --- Report Cards ---
  async getReportCards() {
    return dataRepo.getReportCards();
  }

  async saveReportCard(cardData) {
    if (!cardData.title) {
      throw new BadRequestError('Report Card title is required.');
    }
    const sanitized = sanitizer.sanitizeObject(cardData);
    return dataRepo.saveReportCard(sanitized);
  }

  async deleteReportCard(id) {
    return dataRepo.deleteReportCard(id);
  }

  // --- Categories ---
  async getCategories() {
    return dataRepo.getCategories();
  }

  async saveCategory(catData) {
    if (!catData.name) {
      throw new BadRequestError('Category name is required.');
    }
    const sanitized = sanitizer.sanitizeObject(catData);
    return dataRepo.saveCategory(sanitized);
  }

  async deleteCategory(id) {
    return dataRepo.deleteCategory(id);
  }

  // --- QR Code Generator ---
  async generateCleanQrCode(rawText) {
    let text = (rawText || '').trim();
    if (text.includes('\\')) text = text.replace(/\\/g, '/');
    if (text.includes('data=')) {
      try {
        const parsedUrl = new URL(text);
        if (parsedUrl.searchParams.get('data')) {
          text = parsedUrl.searchParams.get('data');
        }
      } catch (e) {}
    }
    if (!text.startsWith('http://') && !text.startsWith('https://')) {
      text = 'https://' + text;
    }

    const qrDataUrl = await QRCode.toDataURL(text, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: 'M'
    });

    return { qrUrl: qrDataUrl, cleanLink: text };
  }
}

module.exports = new ContentService();
