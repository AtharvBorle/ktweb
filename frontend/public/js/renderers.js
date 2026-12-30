/**
 * Universal Frontend UI Renderers (Precision Enterprise Edition)
 * Pure Vanilla JS, Zero Selector Collisions, Resilient Live Image Data Binding
 */

class UIRenderers {
  constructor() {
    this.state = {
      data: null
    };
    this.setupReportCardHandlers();
    this.setupContactModal();
  }

  bustingUrl(url) {
    if (!url) return '';
    if (window.apiService) return window.apiService.bustingUrl(url);
    return url.includes('?') ? url : `${url}?_t=${Date.now()}`;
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

  extractYouTubeId(url) {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/i);
    return match ? match[1] : null;
  }

  /**
   * Universal Interactive Detail Modal for "Read More" & Video Playback
   */
  showDetailModal(title, image, content, link, mediaType, galleryOptions = null) {
    let modal = document.getElementById('universalDetailModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'universalDetailModal';
      modal.style.cssText = `
        position: fixed;
        top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(15, 23, 42, 0.86);
        z-index: 999999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
      `;
      modal.innerHTML = `
        <div id="universalDetailCard" style="background: #ffffff; max-width: 680px; width: 100%; max-height: 90vh; overflow-y: auto; border-radius: 14px; padding: 28px; position: relative; box-shadow: 0 20px 40px rgba(0,0,0,0.3); box-sizing: border-box;">
          <button type="button" id="closeDetailModal" aria-label="Close" style="position: absolute; top: 18px; right: 18px; background: #f0f0f0; border: none; font-size: 22px; font-weight: bold; width: 38px; height: 38px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; color: #333; z-index: 10;">&times;</button>
          <div id="detailModalBody"></div>
        </div>
        <div id="galleryLightboxNavGroup" class="galleryLightboxNavGroup" style="display: none;">
          <button type="button" id="galleryLightboxPrev" class="galleryLightboxNavBtn prev" aria-label="Previous gallery item" style="display: none;">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <button type="button" id="galleryLightboxNext" class="galleryLightboxNavBtn next" aria-label="Next gallery item" style="display: none;">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>
        <div id="galleryLightboxCounter" class="galleryLightboxCounter" style="display: none;"></div>
      `;
      document.body.appendChild(modal);

      const finishCloseModal = () => {
        clearTimeout(modal.__ojCloseTimer);
        modal.dataset.closing = '';
        modal.classList.remove('is-preparing', 'is-opening', 'is-closing');
        modal.style.display = 'none';
        modal._galleryItems = null;
        modal._galleryIndex = 0;
        const cElCard = modal.querySelector('#universalDetailCard');
        if (cElCard) {
          clearTimeout(cElCard.__ojBookTimer);
          cElCard.classList.remove('oj-lightbox-card', 'is-closing');
        }
        const b = modal.querySelector('#detailModalBody');
        if (b) b.innerHTML = '';
        const navGroup = modal.querySelector('#galleryLightboxNavGroup');
        const pBtn = modal.querySelector('#galleryLightboxPrev');
        const nBtn = modal.querySelector('#galleryLightboxNext');
        const cEl = modal.querySelector('#galleryLightboxCounter');
        if (navGroup) navGroup.style.display = 'none';
        if (pBtn) {
          pBtn.classList.remove('is-closing');
          pBtn.style.display = 'none';
        }
        if (nBtn) {
          nBtn.classList.remove('is-closing');
          nBtn.style.display = 'none';
        }
        if (cEl) {
          cEl.classList.remove('is-closing');
          cEl.style.display = 'none';
        }
      };

      const closeModal = () => {
        if (modal.style.display === 'none' || modal.dataset.closing === '1') return;
        const prefersReduced =
          window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReduced) {
          finishCloseModal();
          return;
        }
        modal.dataset.closing = '1';
        modal.classList.remove('is-preparing', 'is-opening');
        modal.classList.add('is-closing');
        const cElCard = modal.querySelector('#universalDetailCard');
        const navGroup = modal.querySelector('#galleryLightboxNavGroup');
        const pBtn = modal.querySelector('#galleryLightboxPrev');
        const nBtn = modal.querySelector('#galleryLightboxNext');
        const cEl = modal.querySelector('#galleryLightboxCounter');
        if (navGroup) navGroup.style.display = 'none';
        if (cElCard) cElCard.classList.add('is-closing');
        if (pBtn && pBtn.style.display !== 'none') pBtn.classList.add('is-closing');
        if (nBtn && nBtn.style.display !== 'none') nBtn.classList.add('is-closing');
        if (cEl && cEl.style.display !== 'none') cEl.classList.add('is-closing');
        clearTimeout(modal.__ojCloseTimer);
        modal.__ojCloseTimer = setTimeout(finishCloseModal, 370);
      };

      const stepGallery = (delta) => {
        const items = modal._galleryItems;
        if (!Array.isArray(items) || items.length <= 1) return;
        const len = items.length;
        const curIdx = modal._galleryIndex || 0;
        const nextIdx = (((curIdx + delta) % len) + len) % len;
        const curItem = items[curIdx];
        const nextItem = items[nextIdx];
        if (!nextItem) return;

        const dir = delta >= 0 ? 'next' : 'prev';
        const cardEl = modal.querySelector('#universalDetailCard');
        this.triggerBookPageTurn(cardEl, dir, () => {
          this.showDetailModal('', nextItem.url, '', '', nextItem.type, {
            items,
            index: nextIdx,
            _fromBookTurn: true,
            _prevItem: curItem
          });
        }, curItem);
      };

      const detailCardEl = modal.querySelector('#universalDetailCard');
      if (detailCardEl) {
        let swipeStartX = null;
        detailCardEl.addEventListener('touchstart', (e) => {
          swipeStartX = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : null);
        }, { passive: true });
        detailCardEl.addEventListener('touchend', (e) => {
          const endX = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : null);
          if (swipeStartX == null || endX == null) return;
          const dx = endX - swipeStartX;
          swipeStartX = null;
          if (Math.abs(dx) > 42 && Array.isArray(modal._galleryItems) && modal._galleryItems.length > 1) {
            stepGallery(dx < 0 ? 1 : -1);
          }
        });
      }

      const triggerNavBlink = (btn) => {
        if (!btn) return;
        clearTimeout(btn.__ktBlinkTimer);
        btn.classList.remove('kt-nav-blink');
        void btn.offsetWidth;
        btn.classList.add('kt-nav-blink');
        btn.__ktBlinkTimer = setTimeout(() => {
          btn.classList.remove('kt-nav-blink');
        }, 270);
      };

      const prevNavBtn = modal.querySelector('#galleryLightboxPrev');
      const nextNavBtn = modal.querySelector('#galleryLightboxNext');
      if (prevNavBtn) {
        prevNavBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          triggerNavBlink(prevNavBtn);
          stepGallery(-1);
        });
      }
      if (nextNavBtn) {
        nextNavBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          triggerNavBlink(nextNavBtn);
          stepGallery(1);
        });
      }

      modal.addEventListener('click', (e) => {
        if (e.target.closest('.galleryLightboxNavBtn')) return;
        if (e.target.id === 'universalDetailModal' || e.target.closest('#closeDetailModal')) {
          closeModal();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (modal.style.display === 'none') return;
        if (e.key === 'Escape') {
          closeModal();
        } else if (e.key === 'ArrowLeft' && Array.isArray(modal._galleryItems) && modal._galleryItems.length > 1) {
          e.preventDefault();
          stepGallery(-1);
        } else if (e.key === 'ArrowRight' && Array.isArray(modal._galleryItems) && modal._galleryItems.length > 1) {
          e.preventDefault();
          stepGallery(1);
        }
      });
    }

    const navGroup = modal.querySelector('#galleryLightboxNavGroup');
    const prevBtn = modal.querySelector('#galleryLightboxPrev');
    const nextBtn = modal.querySelector('#galleryLightboxNext');
    const counterEl = modal.querySelector('#galleryLightboxCounter');
    const hasGalleryNav = Boolean(galleryOptions && Array.isArray(galleryOptions.items) && galleryOptions.items.length > 1);
    if (hasGalleryNav) {
      const len = galleryOptions.items.length;
      const safeIdx = Math.max(0, Math.min(Number(galleryOptions.index) || 0, len - 1));
      modal._galleryItems = galleryOptions.items;
      modal._galleryIndex = safeIdx;
      if (navGroup) navGroup.style.display = '';
      if (prevBtn) prevBtn.style.display = 'flex';
      if (nextBtn) nextBtn.style.display = 'flex';
      if (counterEl) {
        counterEl.textContent = `${safeIdx + 1} / ${len}`;
        counterEl.style.display = 'block';
      }
    } else {
      modal._galleryItems = null;
      modal._galleryIndex = 0;
      if (navGroup) navGroup.style.display = 'none';
      if (prevBtn) prevBtn.style.display = 'none';
      if (nextBtn) nextBtn.style.display = 'none';
      if (counterEl) counterEl.style.display = 'none';
    }

    const card = modal.querySelector('#universalDetailCard');
    const closeBtn = modal.querySelector('#closeDetailModal');
    const body = modal.querySelector('#detailModalBody');
    const mediaOnly = !title && !content && !link && Boolean(image && image.trim() !== '');

    const isVideo = mediaType === 'video' || (image && (image.includes('youtube.com') || image.includes('youtu.be') || /\.(mp4|webm|ogg|mov)$/i.test(image)));
    const ytId = isVideo && image ? this.extractYouTubeId(image) : null;

    if (card && closeBtn) {
      if (mediaOnly) {
        card.classList.add('kt-lightbox-card', 'oj-lightbox-card');
        card.style.cssText = '';
        closeBtn.style.cssText = `
          position: absolute;
          top: 12px;
          right: 12px;
          background: rgba(255, 255, 255, 0.94);
          border: 1px solid rgba(15, 23, 42, 0.12);
          font-size: 22px;
          font-weight: bold;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #111827;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
          z-index: 10;
        `;
      } else {
        card.classList.remove('kt-lightbox-card', 'oj-lightbox-card');
        card.style.cssText = `
          background: #ffffff;
          max-width: 680px;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 14px;
          padding: 28px;
          position: relative;
          box-shadow: 0 20px 40px rgba(0,0,0,0.3);
          box-sizing: border-box;
        `;
        closeBtn.style.cssText = `
          position: absolute;
          top: 18px;
          right: 18px;
          background: #f0f0f0;
          border: none;
          font-size: 22px;
          font-weight: bold;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #333;
          z-index: 10;
        `;
      }
    }

    let mediaHtml = '';
    if (image && image.trim() !== '') {
      if (isVideo) {
        if (ytId) {
          mediaHtml = `
            <div style="position:relative; width:100%; ${mediaOnly ? 'height:100%;' : 'padding-bottom:56.25%; height:0;'} border-radius:${mediaOnly ? '14px' : '10px'}; overflow:hidden; margin-bottom:${mediaOnly ? '0' : '20px'}; background:#000; box-shadow:${mediaOnly ? 'none' : '0 4px 14px rgba(0,0,0,0.2)'};">
              <iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="position:absolute; top:0; left:0; width:100%; height:100%; border:none;"></iframe>
            </div>
          `;
        } else {
          mediaHtml = `
            <div style="width:100%; ${mediaOnly ? 'height:100%; display:flex; align-items:center; justify-content:center;' : 'max-height:400px;'} border-radius:${mediaOnly ? '14px' : '10px'}; overflow:hidden; margin-bottom:${mediaOnly ? '0' : '20px'}; background:#000; box-shadow:${mediaOnly ? 'none' : '0 4px 14px rgba(0,0,0,0.2)'};">
              <video src="${this.bustingUrl(image)}" controls autoplay playsinline style="width:100%; ${mediaOnly ? 'height:100%; object-fit:contain;' : 'max-height:400px;'} display:block; outline:none;"></video>
            </div>
          `;
        }
      } else if (mediaOnly) {
        mediaHtml = `<img id="universalLightboxImage" class="kt-lightbox-image" decoding="async" src="${this.bustingUrl(image)}" alt="Gallery Photo" />`;
      } else {
        mediaHtml = `<img decoding="async" src="${this.bustingUrl(image)}" alt="${this.escapeHtml(title)}" style="width:100%; max-height:340px; object-fit:cover; border-radius:10px; margin-bottom:20px; display:block;" />`;
      }
    }

    if (mediaOnly) {
      body.style.cssText = 'width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden;';
      const preserveBookStage = Boolean(galleryOptions && galleryOptions._fromBookTurn && body.querySelector('.oj-book-stage .oj-book-page'));
      if (preserveBookStage) {
        const basePage = body.querySelector('.oj-book-stage .oj-book-page');
        basePage.innerHTML = mediaHtml;
      } else {
        body.innerHTML = `
          <div class="oj-book-stage">
            <div class="oj-book-spine-shadow" aria-hidden="true"></div>
            <div class="oj-book-page">${mediaHtml}</div>
          </div>
        `;
      }
    } else {
      body.style.cssText = '';
      body.innerHTML = `
        ${mediaHtml}
        ${title ? `<h2 style="font-family:'Alegreya', serif; font-size:26px; font-weight:bold; color:#212121; margin-bottom:14px; line-height:1.3;">${this.escapeHtml(title)}</h2>` : ''}
        ${content ? `<div style="font-family:'IBM Plex Sans', sans-serif; font-size:15px; line-height:1.7; color:#444444; margin-bottom:24px; white-space:pre-line;">${this.escapeHtml(content)}</div>` : ''}
        ${link && link.trim() !== '' ? `<a href="${this.bustingUrl(link)}" target="_blank" style="display:inline-block; padding:10px 22px; background:#F4821E; color:#ffffff; font-weight:bold; border-radius:24px; text-decoration:none; box-shadow: 0 4px 12px rgba(244,130,30,0.3);">Explore More &rarr;</a>` : ''}
      `;
    }

    clearTimeout(modal.__ojCloseTimer);
    if (modal.__ojOpenRaf1) cancelAnimationFrame(modal.__ojOpenRaf1);
    if (modal.__ojOpenRaf2) cancelAnimationFrame(modal.__ojOpenRaf2);
    const shouldAnimateOpen = !(galleryOptions && galleryOptions._fromBookTurn) && (modal.style.display !== 'flex' || modal.dataset.closing === '1');
    modal.dataset.closing = '';
    modal.classList.remove('is-closing');
    if (card) card.classList.remove('is-closing');
    if (prevBtn) prevBtn.classList.remove('is-closing');
    if (nextBtn) nextBtn.classList.remove('is-closing');
    if (counterEl) counterEl.classList.remove('is-closing');
    if (shouldAnimateOpen) {
      modal.classList.remove('is-opening');
      modal.classList.add('is-preparing');
      modal.style.display = 'flex';
      modal.__ojOpenRaf1 = requestAnimationFrame(() => {
        modal.__ojOpenRaf2 = requestAnimationFrame(() => {
          if (modal.dataset.closing === '1' || modal.style.display === 'none') return;
          modal.classList.remove('is-preparing');
          modal.classList.add('is-opening');
        });
      });
    } else {
      modal.classList.remove('is-preparing');
      modal.style.display = 'flex';
    }
  }

  /**
   * 3D Book Page-Turn Transition for Gallery Images & Videos
   * @param {HTMLElement} cardEl - Lightbox container (#universalDetailCard)
   * @param {'next'|'prev'} dir - Navigation direction
   * @param {Function} updateIncomingMedia - Callback that swaps the new img/video into the stage
   * @param {Object|null} outgoingItem - Optional metadata of outgoing gallery item (for instant YouTube leaf preview)
   */
  triggerBookPageTurn(cardEl, dir, updateIncomingMedia, outgoingItem = null) {
    if (!cardEl) {
      if (typeof updateIncomingMedia === 'function') updateIncomingMedia();
      return;
    }
    const bodyEl = cardEl.querySelector('#detailModalBody') || cardEl;
    let stage = bodyEl.querySelector('.oj-book-stage');
    if (!stage) {
      stage = document.createElement('div');
      stage.className = 'oj-book-stage';
      const spine = document.createElement('div');
      spine.className = 'oj-book-spine-shadow';
      spine.setAttribute('aria-hidden', 'true');
      stage.appendChild(spine);
      const basePage = document.createElement('div');
      basePage.className = 'oj-book-page';
      const existingMedia = bodyEl.querySelector('img, video, div');
      if (existingMedia) basePage.appendChild(existingMedia);
      stage.appendChild(basePage);
      bodyEl.appendChild(stage);
    }

    const basePage = stage.querySelector('.oj-book-page');
    const currentMedia = basePage ? basePage.firstElementChild : null;
    stage.querySelectorAll('.oj-book-leaf-next, .oj-book-leaf-prev, .oj-book-temp-under').forEach((n) => n.remove());
    if (basePage) basePage.classList.remove('oj-book-page-under', 'oj-book-leaf-prev');

    if (!currentMedia) {
      if (typeof updateIncomingMedia === 'function') updateIncomingMedia();
      return;
    }

    // Build visual snapshot of outgoing page; pause cloned videos & use static YouTube poster so 3D flip is instant
    let outgoingSnapshot;
    const ytId = outgoingItem && outgoingItem.url ? this.extractYouTubeId(outgoingItem.url) : null;
    if (ytId) {
      outgoingSnapshot = document.createElement('img');
      outgoingSnapshot.src = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      outgoingSnapshot.alt = outgoingItem.title || 'Gallery Video';
    } else {
      outgoingSnapshot = currentMedia.cloneNode(true);
      const videos = outgoingSnapshot.tagName === 'VIDEO'
        ? [outgoingSnapshot]
        : Array.from(outgoingSnapshot.querySelectorAll('video'));
      videos.forEach((v) => {
        try { v.pause(); } catch (e) {}
        v.removeAttribute('autoplay');
        v.muted = true;
      });
    }

    const BOOK_TURN_CLEANUP_MS = 1080;
    if (dir === 'next') {
      if (typeof updateIncomingMedia === 'function') updateIncomingMedia();
      basePage.classList.remove('oj-book-page-under');
      void basePage.offsetWidth;
      basePage.classList.add('oj-book-page-under');
      const leaf = document.createElement('div');
      leaf.className = 'oj-book-page oj-book-leaf-next';
      leaf.appendChild(outgoingSnapshot);
      stage.appendChild(leaf);
      clearTimeout(cardEl.__ojBookTimer);
      cardEl.__ojBookTimer = setTimeout(() => {
        leaf.remove();
        basePage.classList.remove('oj-book-page-under');
      }, BOOK_TURN_CLEANUP_MS);
    } else {
      const underLeaf = document.createElement('div');
      underLeaf.className = 'oj-book-page oj-book-page-under oj-book-temp-under';
      underLeaf.appendChild(outgoingSnapshot);
      stage.appendChild(underLeaf);
      if (typeof updateIncomingMedia === 'function') updateIncomingMedia();
      basePage.classList.remove('oj-book-leaf-prev');
      void basePage.offsetWidth;
      basePage.classList.add('oj-book-leaf-prev');
      clearTimeout(cardEl.__ojBookTimer);
      cardEl.__ojBookTimer = setTimeout(() => {
        underLeaf.remove();
        basePage.classList.remove('oj-book-leaf-prev');
      }, BOOK_TURN_CLEANUP_MS);
    }
  }

  /**
   * 0. Master Section Visibility Engine
   */
  applySectionVisibility(visibility) {
    if (!visibility) return;

    const sectionMap = {
      hero: ['.sc-jNRKYE', '.jHGDop', '.heroBanner', 'section.heroWrap', '.bannerLinkWrap'],
      keyHighlights: ['.sc-hOayVG', '.dnnknw', '#press-coverage-prev', 'section.keyHighlightsSection'],
      meetKunal: ['#press-coverage', '.sc-dtgxmn', '.dQDszw', 'section.meetKunalSection'],
      initiatives: ['#bengaluru', '.initiativesSection'],
      bjym: ['#bjym', '.bjymWrapper', 'section.bjymSection'],
      gallery: ['#videos', '.sc-cZhcFc', '.gkPqiL', '.sc-bBbNsw', 'section.gallerySection'],
      sectorLinks: ['#myBlog', '.sc-jTIKuF', '.cLNFnR', 'section.sectorLinksSection'],
      reportCard: ['#reportCardId', '.sc-jQXlCi', '.bsGuHH', '.sc-cwKisF', 'section.reportCardSection', '.reportButton', 'a.reportButton', 'a.reportCardBtn'],
      contact: ['#contact-me', '.sc-fwdjSP', '.htpZlO', '.sc-iUeHef', '.ljGClc', '.sc-lltjXc', 'section.contactSection'],
      footer: ['footer.sc-fcdPlE', '.hJzSZn', 'footer.sc-iAfmwU', '.etlfrS', 'footer']
    };

    // Navigation links corresponding to sections
    const navLinkMap = {
      meetKunal: ['a[href*="#press-coverage"]'],
      initiatives: ['a[href*="#bengaluru"]'],
      bjym: ['a[href*="#bjym"]'],
      gallery: ['a[href*="#videos"]'],
      sectorLinks: ['a[href*="#myBlog"]'],
      reportCard: ['a[href*="#reportCardId"]'],
      contact: ['a[href*="#contact-me"]']
    };

    // Parent container logic for Initiatives + BJYM shared wrapper
    const parentInitiativesSection = document.querySelector('.sc-dIEoRj, .jKBbUA');
    if (parentInitiativesSection) {
      if (visibility.initiatives === false && visibility.bjym === false) {
        parentInitiativesSection.style.setProperty('display', 'none', 'important');
      } else {
        parentInitiativesSection.style.removeProperty('display');
      }
    }

    Object.keys(sectionMap).forEach(key => {
      const isVisible = visibility[key] !== false;
      const selectors = sectionMap[key];
      selectors.forEach(sel => {
        const elements = document.querySelectorAll(sel);
        elements.forEach(el => {
          if (!isVisible) {
            el.style.setProperty('display', 'none', 'important');
          } else {
            el.style.removeProperty('display');
          }
        });
      });

      // Also hide corresponding navigation menu links
      if (navLinkMap[key]) {
        navLinkMap[key].forEach(sel => {
          const links = document.querySelectorAll(sel);
          links.forEach(a => {
            const li = a.closest('li');
            const targetEl = li || a;
            if (!isVisible) {
              targetEl.style.setProperty('display', 'none', 'important');
            } else {
              targetEl.style.removeProperty('display');
            }
          });
        });
      }
    });
  }

  /**
   * 1. Core Profile, Header & Footer Settings
   */
  renderCandidateProfile(settings) {
    const s = settings || {};

    if (s.sectionVisibility) {
      this.applySectionVisibility(s.sectionVisibility);
    }

    // Document Title & Candidate Name
    if (s.candidateName) {
      document.title = `${s.candidateName} | Official Website`;
      const names = document.querySelectorAll('.candidateNameText, .leaderWrap h1, .brand h2, .mobileDrawerHeader h3, .desc h4, .bottom .left');
      names.forEach(el => {
        if (!el.innerText.includes('Admin') && !el.classList.contains('no-replace')) {
          if (el.tagName.toLowerCase() === 'h4' || el.closest('.mobileDrawerHeader')) {
            el.innerText = s.candidateName;
          } else if (el.classList.contains('left') && el.closest('.bottom')) {
            el.innerText = `${s.candidateName} © ${new Date().getFullYear()} ALL RIGHTS RESERVED.`;
          }
        }
      });
    }

    // Designation
    const desigEls = document.querySelectorAll('.cttLvF .linkWrap span, .linkWrap span, .gJVyPZ .linkWrap span');
    desigEls.forEach(el => {
      if (s.designation) el.innerText = s.designation;
    });

    // 1A. Party Logo (BJP)
    const bjpImgs = document.querySelectorAll('.linkWrap > img[alt*="BJP"], img[alt="BJP-logo"], img[src*="BJP-logo"]');
    bjpImgs.forEach(img => {
      if (s.bjpLogo && s.bjpLogo.trim() !== '') {
        img.src = this.bustingUrl(s.bjpLogo);
        img.style.display = '';
        img.style.objectFit = 'contain';
      } else {
        img.style.display = 'none';
      }
    });

    // 1B. Candidate Header Logo
    const candLogoImgs = document.querySelectorAll('.linkWrap a > img, header .linkWrap a > img, .menuWrap .linkWrap a > img, .gJVyPZ .linkWrap a > img, .cttLvF .linkWrap a > img');
    candLogoImgs.forEach(img => {
      if (!img.alt.includes('BJP') && !img.src.includes('BJP')) {
        if (s.candidateLogo && s.candidateLogo.trim() !== '') {
          img.src = this.bustingUrl(s.candidateLogo);
          img.style.display = '';
          img.style.objectFit = 'contain';
        } else {
          img.style.display = 'none';
        }
      }
    });

    // 1C. WhatsApp Channel Link & Live QR Code Binding
    const FALLBACK_WA_URL = 'https://wa.me/919999999999?text=hey%20there';
    const FALLBACK_WA_QR = '/assets/images/default-whatsapp-qr.png';
    const waAnchors = document.querySelectorAll('.urCodeWrapper a, a[href*="whatsapp.com"], a[href*="wa.me"]');
    const qrImgs = document.querySelectorAll('.urCodeWrapper > img:first-child, img[alt="url-qr-code.png"], img[src*="url-qr-code"], img[src*="default-whatsapp-qr"]');
    const customWaLink = s.whatsappChannel && typeof s.whatsappChannel === 'string' ? s.whatsappChannel.trim() : '';
    const customQrSrc = s.whatsappQrCode && typeof s.whatsappQrCode === 'string' ? s.whatsappQrCode.trim() : '';
    const effectiveWaLink = customWaLink || FALLBACK_WA_URL;
    const effectiveQrSrc = customWaLink && customQrSrc ? this.bustingUrl(customQrSrc) : this.bustingUrl(FALLBACK_WA_QR);

    waAnchors.forEach(el => {
      const anchor = el.tagName.toLowerCase() === 'a' ? el : el.closest('a');
      if (anchor) {
        anchor.href = effectiveWaLink;
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
        anchor.onclick = null;
        anchor.title = 'Engage With Us In WhatsApp';
      }
    });

    qrImgs.forEach(img => {
      img.src = effectiveQrSrc;
      img.alt = 'WhatsApp QR Code';
      img.style.display = 'inline-block';
      img.style.width = '120px';
      img.style.height = '120px';
      img.style.maxWidth = '120px';
      img.style.maxHeight = '120px';
      img.style.aspectRatio = '1 / 1';
      img.style.objectFit = 'contain';
      img.style.cursor = 'pointer';
      img.title = 'Scan or click to connect on WhatsApp';
      img.onclick = () => window.open(effectiveWaLink, '_blank', 'noopener,noreferrer');
    });

    const waLogoImgs = document.querySelectorAll('.urCodeWrapper > div img, img[alt="whatsapp"]');
    waLogoImgs.forEach(img => {
      img.style.display = 'inline-block';
      img.style.width = '24px';
      img.style.height = '24px';
    });

    // 1D. Sub-Pages Dynamic Header Banner CSS
    let subStyle = document.getElementById('dynamicSubpageBannerCss');
    if (!subStyle) {
      subStyle = document.createElement('style');
      subStyle.id = 'dynamicSubpageBannerCss';
      document.head.appendChild(subStyle);
    }
    if (s.subpageHeaderBanner && s.subpageHeaderBanner.trim() !== '') {
      subStyle.innerHTML = `
        .sc-hHvkSs.nVCTi, .nVCTi, .subpageBanner {
          background: url("${this.bustingUrl(s.subpageHeaderBanner)}") no-repeat center top / cover !important;
        }
      `;
    }

    // 1E. Social Media URLs (covers sidebar, footer & subpage hero .mediaSplit icons)
    const socialMappings = [
      { sel: 'a[href*="instagram.com"]', alt: 'Instagram', url: s.instagramUrl },
      { sel: 'a[href*="facebook.com"]', alt: 'Facebook', url: s.facebookUrl },
      { sel: 'a[href*="twitter.com"], a[href*="x.com"]', alt: 'Twitter', url: s.twitterUrl || 'https://x.com/kunalstilak' },
      { sel: 'a[href*="youtube.com"]', alt: 'YouTube', url: s.youtubeUrl },
      { sel: 'a[href*="linkedin.com"]', alt: 'LinkedIn', url: s.linkedinUrl }
    ];
    socialMappings.forEach(item => {
      if (!item.url) return;
      document.querySelectorAll(item.sel).forEach(a => {
        a.href = item.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      });
      if (item.alt) {
        document.querySelectorAll(`.media a img[alt*="${item.alt}" i], .socialMedia a img[alt*="${item.alt}" i]`).forEach(img => {
          const anchor = img.closest('a');
          if (anchor) {
            anchor.href = item.url;
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
          }
        });
      }
    });

    // 1F. Footer Bio & Details
    const footerDesc = document.querySelector('footer .desc p, footer .top .desc p');
    if (footerDesc && s.shortBio) footerDesc.innerText = s.shortBio;

    const addressEl = document.querySelector('#contact-me .letsTalk div:last-child p');
    if (addressEl && s.officeAddress) addressEl.innerText = s.officeAddress;

    const phoneEl = document.querySelector('#contact-me a[href^="tel:"]');
    if (phoneEl && s.contactPhone) {
      phoneEl.href = `tel:${s.contactPhone}`;
      phoneEl.innerText = s.contactPhone;
    }

    const emailEl = document.querySelector('#contact-me a[href^="mailto:"]');
    if (emailEl && s.contactEmail) {
      emailEl.href = `mailto:${s.contactEmail}`;
      emailEl.innerText = s.contactEmail;
    }
  }

  /**
   * 2. Hero Section (Precision Target - No Collision with Download Icon)
   */
  renderHeroSection(hero, settings) {
    const h = hero || {};
    const s = settings || {};

    const headline = document.querySelector('.heroHeadline, .leaderWrap h1');
    if (headline && h.headline) headline.innerText = h.headline;

    const votesCount = document.querySelector('.votes h3, .bannerLinkWrap .votes h3');
    if (votesCount && (s.votesCount || h.votesCount)) {
      const rawVal = String(s.votesCount || h.votesCount).trim();
      const lakhMatch = rawVal.match(/^(.*?)\s+(lakh\s+votes?)$/i);
      if (lakhMatch) {
        votesCount.innerHTML = `<strong>${this.escapeHtml(lakhMatch[1])}</strong> ${this.escapeHtml(lakhMatch[2].toUpperCase())}`;
      } else {
        votesCount.innerHTML = `<strong>${this.escapeHtml(rawVal)}</strong> LAKH VOTES`;
      }
    }

    const votesDesc = document.querySelector('.votes p, .bannerLinkWrap .votes p');
    if (votesDesc && (s.votesDescription || h.votesDescription)) {
      votesDesc.innerText = s.votesDescription || h.votesDescription;
    }

    const heroBio = document.querySelector('.heroContent p, .bannerText p, .leaderWrap > p');
    const resolvedBio = (s.shortBio && s.shortBio.trim() !== '') ? s.shortBio : h.heroBio;
    if (heroBio && resolvedBio) heroBio.innerText = resolvedBio;

    // Hero Portrait Cutout (Strictly first child of imgWrap, preserving .btnImgWrap img)
    const heroPortraitImgs = document.querySelectorAll('.leaderWrap .right.desktop .imgWrap > img:first-child, .leaderWrap .right.mobile .imgWrap > img:first-child, .right.desktop .imgWrap > img:first-child, .right.mobile .imgWrap > img:first-child');
    heroPortraitImgs.forEach(img => {
      if (h.heroPortrait && h.heroPortrait.trim() !== '') {
        img.src = this.bustingUrl(h.heroPortrait);
        img.style.display = '';
        if (img.parentElement && img.parentElement.classList.contains('imgWrap')) {
          img.parentElement.style.display = '';
        }
      } else {
        img.style.display = 'none';
        if (img.parentElement && img.parentElement.classList.contains('imgWrap')) {
          img.parentElement.style.display = 'none';
        }
      }
    });

    // Hero Background Graphic
    const heroBgImgs = document.querySelectorAll('.leaderWrap .right.desktop > img[alt="Banner"], .leaderWrap .right.mobile > img[alt="Banner"], .right.desktop > img[alt="Banner"], .right.mobile > img[alt="Banner"]');
    heroBgImgs.forEach(img => {
      if (h.heroBackground && h.heroBackground.trim() !== '') {
        img.src = this.bustingUrl(h.heroBackground);
        img.style.display = '';
      } else {
        img.style.display = 'none';
      }
    });
  }

  /**
   * 3. Organization / BJYM Section Binding
   */
  renderOrganizationSection(organization, settings) {
    const s = settings || {};
    const org = organization || {};
    const pickOrgValue = (key, fallbackKey) => {
      if (Object.prototype.hasOwnProperty.call(org, key) && org[key] !== undefined && org[key] !== null) {
        return org[key];
      }
      return fallbackKey ? s[fallbackKey] : '';
    };

    const sectionTitle = pickOrgValue('sectionTitle', 'bjymSectionTitle');
    const bjymH2 = document.querySelectorAll('.bjymLeft .leftTop h2, #bjym h2');
    bjymH2.forEach(h2 => {
      if (typeof sectionTitle === 'string') h2.innerText = sectionTitle;
    });

    const mainDesc = pickOrgValue('mainDesc', 'bjymMainDesc');
    const bjymP = document.querySelectorAll('.bjymLeft .leftTop p, #bjym .leftTop p');
    bjymP.forEach(p => {
      if (typeof mainDesc === 'string') p.innerText = mainDesc;
    });

    const bjymImgs = document.querySelectorAll('#bjym .TSimage > img, .bjymWrapper .TSimage > img, .TSimage img, img[alt="Kunal Tilak in BJYM"]');
    const imgPath = pickOrgValue('mainImage', 'bjymMainImage');
    bjymImgs.forEach(img => {
      if (imgPath && imgPath.trim() !== '') {
        img.src = this.bustingUrl(imgPath);
        img.style.display = '';
      } else {
        img.style.display = 'none';
      }
    });

    const bjymSectionEl = document.getElementById('bjym') || document.querySelector('.bjymWrapper');

    const ensureBjymOverlay = () => {
      if (!bjymSectionEl) return null;
      let overlay = document.getElementById('bjymDetailOverlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'bjymDetailOverlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML = `
          <div class="bjymOverlayBox">
            <div class="bjymOverlayHeader">
              <div>
                <span class="bjymOverlayEyebrow" id="bjymOverlayEyebrow">BHARATIYA JANATA YUVA MORCHA</span>
                <h3 class="bjymOverlayTitle" id="bjymOverlayTitle"></h3>
              </div>
              <button type="button" class="bjymOverlayCloseBtn" id="bjymOverlayCloseBtn" aria-label="Close">&times;</button>
            </div>
            <div class="bjymOverlayScroll" id="bjymOverlayScroll">
              <p class="bjymOverlayBody" id="bjymOverlayBody"></p>
            </div>
          </div>
        `;
        bjymSectionEl.appendChild(overlay);

        const removeClosingPortal = () => {
          const existingPortal = document.getElementById('bjymClosingPortal');
          if (existingPortal) existingPortal.remove();
        };

        const closeOverlay = () => {
          if (!overlay.classList.contains('is-open') || overlay.dataset.closing === '1') return;
          const box = overlay.querySelector('.bjymOverlayBox');
          const prefersReduced =
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (prefersReduced) {
            removeClosingPortal();
            bjymSectionEl.classList.remove('is-bjym-blurred');
            overlay.classList.remove('is-open', 'is-closing');
            if (box) {
              box.classList.remove('is-closing');
              box.style.visibility = '';
            }
            overlay.setAttribute('aria-hidden', 'true');
            return;
          }

          removeClosingPortal();
          const rect = box ? box.getBoundingClientRect() : null;
          let hasPortal = false;
          if (box && rect && rect.width > 0 && rect.height > 0) {
            const portal = document.createElement('div');
            portal.id = 'bjymClosingPortal';
            const boxClone = box.cloneNode(true);
            boxClone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
            const srcScroll = box.querySelector('#bjymOverlayScroll');
            const cloneScroll = boxClone.querySelector('.bjymOverlayScroll');
            boxClone.style.position = 'fixed';
            boxClone.style.top = `${rect.top}px`;
            boxClone.style.left = `${rect.left}px`;
            boxClone.style.width = `${rect.width}px`;
            boxClone.style.height = `${rect.height}px`;
            boxClone.style.visibility = 'visible';
            boxClone.style.opacity = '1';
            boxClone.style.animation = 'none';
            portal.appendChild(boxClone);
            document.body.appendChild(portal);
            if (srcScroll && cloneScroll) {
              cloneScroll.scrollTop = srcScroll.scrollTop;
            }
            void boxClone.offsetWidth;
            boxClone.style.animation = '';
            boxClone.classList.add('is-closing');
            box.style.visibility = 'hidden';
            hasPortal = true;
          }

          bjymSectionEl.classList.remove('is-bjym-blurred');
          overlay.dataset.closing = '1';
          overlay.classList.add('is-closing');
          if (box && !hasPortal) box.classList.add('is-closing');
          clearTimeout(overlay.__ojCloseTimer);
          overlay.__ojCloseTimer = setTimeout(() => {
            removeClosingPortal();
            const bjymOverflowHost = bjymSectionEl.closest('.jKBbUA, .initiativesSection');
            if (bjymOverflowHost) bjymOverflowHost.classList.remove('oj-bjym-overflow-open');
            overlay.dataset.closing = '';
            overlay.classList.remove('is-open', 'is-closing');
            if (box) {
              box.classList.remove('is-closing');
              box.style.visibility = '';
            }
            overlay.setAttribute('aria-hidden', 'true');
          }, 370);
        };

        const closeBtn = overlay.querySelector('#bjymOverlayCloseBtn');
        if (closeBtn) closeBtn.addEventListener('click', closeOverlay);
        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) closeOverlay();
        });
        if (!this._bjymEscBound) {
          this._bjymEscBound = true;
          document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
              const activeOverlay = document.getElementById('bjymDetailOverlay');
              const btn = activeOverlay ? activeOverlay.querySelector('#bjymOverlayCloseBtn') : null;
              if (activeOverlay && activeOverlay.classList.contains('is-open') && btn) {
                btn.click();
              }
            }
          });
        }
      }
      return overlay;
    };

    const openBjymOverlay = (eyebrow, title, bodyText) => {
      const overlay = ensureBjymOverlay();
      if (!overlay) return;
      clearTimeout(overlay.__ojCloseTimer);
      if (overlay.__ojOpenRaf1) cancelAnimationFrame(overlay.__ojOpenRaf1);
      if (overlay.__ojOpenRaf2) cancelAnimationFrame(overlay.__ojOpenRaf2);
      const stalePortal = document.getElementById('bjymClosingPortal');
      if (stalePortal) stalePortal.remove();
      const bjymOverflowHost = bjymSectionEl.closest('.jKBbUA, .initiativesSection');
      if (bjymOverflowHost) bjymOverflowHost.classList.add('oj-bjym-overflow-open');
      overlay.dataset.closing = '';
      overlay.classList.remove('is-closing', 'is-open');
      const box = overlay.querySelector('.bjymOverlayBox');
      if (box) {
        box.classList.remove('is-closing');
        box.style.visibility = '';
      }
      const eyebrowEl = overlay.querySelector('#bjymOverlayEyebrow');
      const titleEl = overlay.querySelector('#bjymOverlayTitle');
      const bodyEl = overlay.querySelector('#bjymOverlayBody');
      const scrollEl = overlay.querySelector('#bjymOverlayScroll');

      if (eyebrowEl) eyebrowEl.innerText = eyebrow || 'Bharatiya Janata Yuva Morcha';
      if (titleEl) titleEl.innerText = title || '';
      if (bodyEl) bodyEl.innerText = bodyText || '';
      if (scrollEl) scrollEl.scrollTop = 0;

      bjymSectionEl.classList.add('is-bjym-blurred');
      overlay.setAttribute('aria-hidden', 'false');
      overlay.__ojOpenRaf1 = requestAnimationFrame(() => {
        overlay.__ojOpenRaf2 = requestAnimationFrame(() => {
          if (overlay.dataset.closing === '1') return;
          overlay.classList.add('is-open');
        });
      });
    };

    const sectionEyebrow = typeof sectionTitle === 'string' && sectionTitle.trim()
      ? sectionTitle.trim()
      : 'Bharatiya Janata Yuva Morcha';

    const applyBjymCard = (cardEl, h3El, pEl, titleText, descText, cardKey) => {
      if (h3El && typeof titleText === 'string') {
        h3El.innerText = titleText;
        h3El.classList.add('bjymCardTitle');
      }
      if (pEl && typeof descText === 'string') {
        pEl.innerText = descText;
        pEl.classList.add('bjymCardDesc');
      }
      if (!cardEl) return;

      // Remove any legacy See More / See Less or old Read more buttons before cleanly injecting Read more
      cardEl.querySelectorAll('.bjymToggleBtn, .bjymReadMoreBtn').forEach(b => b.remove());
      cardEl.classList.remove('bjymCardExpanded');

      const resolvedTitle = (typeof titleText === 'string' && titleText.trim())
        ? titleText.trim()
        : (h3El ? h3El.innerText.trim() : '');
      const resolvedDesc = (typeof descText === 'string' && descText.trim())
        ? descText.trim()
        : (pEl ? pEl.innerText.trim() : '');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bjymReadMoreBtn';
      btn.setAttribute('data-bjym-card', cardKey);
      btn.innerHTML = 'Read more <span class="bjymReadMoreArrow" aria-hidden="true">&rarr;</span>';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openBjymOverlay(sectionEyebrow, resolvedTitle, resolvedDesc);
      });
      cardEl.appendChild(btn);
    };

    const card1El = document.querySelector('.bjymLeft .leftBottom .content');
    const card1H3 = card1El ? card1El.querySelector('h3') : null;
    const card1P = card1El ? card1El.querySelector('p') : null;
    applyBjymCard(
      card1El,
      card1H3,
      card1P,
      pickOrgValue('card1Title', 'bjymCard1Title'),
      pickOrgValue('card1Desc', 'bjymCard1Desc'),
      'card1'
    );

    const card2El = document.querySelector('.bjymRight .content:nth-child(1)');
    const card2H3 = card2El ? card2El.querySelector('h3') : null;
    const card2P = card2El ? card2El.querySelector('p') : null;
    applyBjymCard(
      card2El,
      card2H3,
      card2P,
      pickOrgValue('card2Title', 'bjymCard2Title'),
      pickOrgValue('card2Desc', 'bjymCard2Desc'),
      'card2'
    );

    const card3El = document.querySelector('.bjymRight .content:nth-child(2)');
    const card3H3 = card3El ? card3El.querySelector('h3') : null;
    const card3P = card3El ? card3El.querySelector('p') : null;
    applyBjymCard(
      card3El,
      card3H3,
      card3P,
      pickOrgValue('card3Title', 'bjymCard3Title'),
      pickOrgValue('card3Desc', 'bjymCard3Desc'),
      'card3'
    );

    const bjymReadMores = document.querySelectorAll('.bjymLeft .leftTop small, #bjym .leftTop small');
    bjymReadMores.forEach(sm => {
      sm.innerHTML = 'Read more <span class="bjymReadMoreArrow" aria-hidden="true">&rarr;</span>';
      sm.style.cursor = 'pointer';
      sm.setAttribute('role', 'button');
      sm.setAttribute('tabindex', '0');
      const fullMainDesc = (typeof mainDesc === 'string' && mainDesc.trim())
        ? mainDesc.trim()
        : ((document.querySelector('#bjym .leftTop p') || {}).innerText || '');
      const openMainBox = (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        openBjymOverlay('Overview', sectionEyebrow, fullMainDesc);
      };
      sm.onclick = openMainBox;
      sm.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          openMainBox(e);
        }
      };
    });
  }

  _isValidSupportUrl(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val || !/^https?:\/\//i.test(val) || /\s|[<>"'`]/.test(val)) return false;
    try {
      const parsed = new URL(val);
      if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.username || parsed.password) {
        return false;
      }
      const host = (parsed.hostname || '').toLowerCase().replace(/\.+$/, '');
      if (
        !host ||
        host === 'localhost' ||
        /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) ||
        host.includes(':') ||
        /\.(local|localhost|internal|test|invalid|example)$/i.test(host)
      ) {
        return false;
      }
      const blockedHosts = new Set([
        'example.com', 'www.example.com', 'example.org', 'www.example.org', 'example.net', 'www.example.net',
        'test.com', 'www.test.com', 'test.org', 'dummy.com', 'fake.com', 'sample.com', 'placeholder.com',
        'yourdomain.com', 'yourwebsite.com',
        'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'is.gd', 'cutt.ly', 'ow.ly', 'shorturl.at'
      ]);
      if (blockedHosts.has(host)) return false;
      const parts = host.split('.');
      const tld = parts[parts.length - 1] || '';
      if (
        parts.length < 2 ||
        !parts.every(p => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(p)) ||
        !/^[a-z]{2,12}$/i.test(tld) ||
        /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(tld) ||
        /(.)\1{3,}/.test(host)
      ) {
        return false;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * 4. Key Highlights Section
   */
  renderKeyHighlights(keyHighlights, settings) {
    const s = settings || {};

    const hlH2 = document.querySelector('.sc-hOayVG .left h2, .keyHighlightsSection .left h2');
    if (hlH2 && s.keyHighlightsHeading) hlH2.innerText = s.keyHighlightsHeading;

    const hlImgs = document.querySelectorAll('.sc-hOayVG .left .imgWrap img, .sc-hOayVG .imgWrap img, img[alt="Key Highlights"]');
    hlImgs.forEach(img => {
      if (s.keyHighlightsImage && s.keyHighlightsImage.trim() !== '') {
        img.src = this.bustingUrl(s.keyHighlightsImage);
        img.style.display = '';
      } else {
        img.style.display = 'none';
      }
    });

    if (!keyHighlights || !keyHighlights.length) return;

    const track = document.querySelector('.sc-hOayVG .slick-track, .keyHighlightsSection .slick-track');
    if (track) {
      if (!document.getElementById('blobGooSvgFilter')) {
        const svgFilter = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svgFilter.id = 'blobGooSvgFilter';
        svgFilter.setAttribute('aria-hidden', 'true');
        svgFilter.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
        svgFilter.innerHTML = '<defs><filter id="goo"><feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="10"></feGaussianBlur><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 21 -7" result="goo"></feColorMatrix><feBlend in2="goo" in="SourceGraphic" result="mix"></feBlend></filter></defs>';
        document.body.appendChild(svgFilter);
      }

      const count = keyHighlights.length;
      track.style.width = `${count * 100}%`;
      track.style.display = 'flex';
      track.style.flexDirection = 'row';
      track.style.transition = 'transform 0.4s ease';

      track.innerHTML = keyHighlights.map((item, idx) => {
        const cleanIssue = item.issue ? item.issue.replace(/^issue:\s*/i, '') : '';
        const rawDonate = String(item.donateUrl || '').trim();
        const hasValidSupportUrl = this._isValidSupportUrl(rawDonate);
        return `
        <div data-index="${idx}" class="slick-slide ${idx === 0 ? 'slick-active slick-current' : ''}" style="outline:none; width:${(100 / count).toFixed(6)}%;">
          <div>
            <div tabindex="-1" style="width:100%; display:inline-block;">
              <b>${this.escapeHtml(item.title)}</b>
              ${cleanIssue ? `<p>Issue: ${this.escapeHtml(cleanIssue)}</p>` : ''}
              <p>${this.escapeHtml(item.description || '')}</p>
              ${hasValidSupportUrl ? `<a href="${this.escapeHtml(rawDonate)}" target="_blank" rel="noopener noreferrer" class="blob-btn supportNowBlobBtn"><span class="blob-btn__label">Support Now</span><span class="blob-btn__inner" aria-hidden="true"><span class="blob-btn__blobs"><span class="blob-btn__blob"></span><span class="blob-btn__blob"></span><span class="blob-btn__blob"></span><span class="blob-btn__blob"></span></span></span></a>` : ''}
            </div>
          </div>
        </div>
        `;
      }).join('');

      const prevBtn = document.querySelector('.sc-hOayVG .slick-prev, .keyHighlightsSection .slick-prev');
      const nextBtn = document.querySelector('.sc-hOayVG .slick-next, .keyHighlightsSection .slick-next');

      if (prevBtn && nextBtn) {
        let currentIndex = 0;

        const updateSliderPosition = () => {
          const percentage = -(currentIndex * (100 / count));
          track.style.transform = `translateX(${percentage}%)`;

          if (currentIndex === 0) {
            prevBtn.classList.add('slick-disabled');
          } else {
            prevBtn.classList.remove('slick-disabled');
          }

          if (currentIndex >= count - 1) {
            nextBtn.classList.add('slick-disabled');
          } else {
            nextBtn.classList.remove('slick-disabled');
          }

          const slides = track.querySelectorAll('.slick-slide');
          slides.forEach((sEl, i) => {
            if (i === currentIndex) {
              sEl.classList.add('slick-active', 'slick-current');
              sEl.setAttribute('aria-hidden', 'false');
            } else {
              sEl.classList.remove('slick-active', 'slick-current');
              sEl.setAttribute('aria-hidden', 'true');
            }
          });
        };

        prevBtn.onclick = (e) => {
          e.preventDefault();
          if (currentIndex > 0) {
            currentIndex--;
            updateSliderPosition();
          }
        };

        nextBtn.onclick = (e) => {
          e.preventDefault();
          if (currentIndex < count - 1) {
            currentIndex++;
            updateSliderPosition();
          }
        };

        updateSliderPosition();
      }
    }
  }

  /**
   * 5. Meet Kunal Section
   */
  renderMeetKunal(meetKunal, settings) {
    const s = settings || {};

    const meetH2 = document.querySelector('#press-coverage .right h2, .meetKunalSection h2');
    if (meetH2 && s.meetKunalSectionTitle) meetH2.innerText = s.meetKunalSectionTitle;

    const leaderImgs = document.querySelectorAll('#press-coverage .leaderContainer .left > img, #press-coverage .left img, .meetKunalSection .left img, img[alt*="Leader of the new generation"]');
    leaderImgs.forEach(img => {
      if (s.meetKunalImage && s.meetKunalImage.trim() !== '') {
        img.src = this.bustingUrl(s.meetKunalImage);
        img.style.display = '';
      } else {
        img.style.display = 'none';
      }
    });

    if (!meetKunal || !meetKunal.length) return;

    const container = document.querySelector('#press-coverage .right, .meetKunalSection .right');
    const track = document.querySelector('#press-coverage .slick-track, .meetKunalSlider .slick-track');

    if (track && container) {
      const count = meetKunal.length;
      track.style.width = `${count * 100}%`;
      track.style.display = 'flex';
      track.style.flexDirection = 'row';
      track.style.transition = 'transform 0.5s ease-in-out';

      track.innerHTML = meetKunal.map((item, idx) => `
        <div data-index="${idx}" class="slick-slide ${idx === 0 ? 'slick-active slick-current' : ''}" style="outline:none; width:${(100 / count).toFixed(6)}%;">
          <div>
            <div class="sliderItem" tabindex="-1" style="width:100%; display:inline-block;">
              <strong>${this.escapeHtml(item.title)}</strong>
              <p>${this.escapeHtml(item.content)}</p>
            </div>
          </div>
        </div>
      `).join('');

      // Render Dots (Clean duplicate containers)
      const existingDots = container.querySelectorAll('.slick-dots');
      existingDots.forEach((el, i) => {
        if (i > 0) el.remove();
      });

      let dotsContainer = container.querySelector('.slick-dots');
      if (!dotsContainer) {
        dotsContainer = document.createElement('ul');
        dotsContainer.className = 'slick-dots';
        dotsContainer.style.display = 'flex';
        container.appendChild(dotsContainer);
      }

      dotsContainer.innerHTML = meetKunal.map((_, idx) => `
        <li class="${idx === 0 ? 'slick-active' : ''}">
          <button type="button" data-index="${idx}">${idx + 1}</button>
        </li>
      `).join('');

      const prevBtn = container.querySelector('.slick-prev');
      const nextBtn = container.querySelector('.slick-next');
      const dotLis = dotsContainer.querySelectorAll('li');

      let currentIndex = 0;
      let autoPlayTimer = null;

      const updateSliderPosition = () => {
        const percentage = -(currentIndex * (100 / count));
        track.style.transform = `translateX(${percentage}%)`;

        // Update Prev / Next buttons
        if (prevBtn) {
          if (currentIndex === 0) prevBtn.classList.add('slick-disabled');
          else prevBtn.classList.remove('slick-disabled');
        }

        if (nextBtn) {
          if (currentIndex >= count - 1) nextBtn.classList.add('slick-disabled');
          else nextBtn.classList.remove('slick-disabled');
        }

        // Update Dots Active State
        dotLis.forEach((li, i) => {
          if (i === currentIndex) {
            li.classList.add('slick-active');
          } else {
            li.classList.remove('slick-active');
          }
        });

        // Update Slides Active State
        const slides = track.querySelectorAll('.slick-slide');
        slides.forEach((sEl, i) => {
          if (i === currentIndex) {
            sEl.classList.add('slick-active', 'slick-current');
            sEl.setAttribute('aria-hidden', 'false');
          } else {
            sEl.classList.remove('slick-active', 'slick-current');
            sEl.setAttribute('aria-hidden', 'true');
          }
        });
      };

      const goToNext = () => {
        currentIndex = (currentIndex + 1) % count;
        updateSliderPosition();
      };

      const goToPrev = () => {
        currentIndex = (currentIndex - 1 + count) % count;
        updateSliderPosition();
      };

      if (prevBtn) {
        prevBtn.onclick = (e) => {
          e.preventDefault();
          goToPrev();
          resetAutoPlay();
        };
      }

      if (nextBtn) {
        nextBtn.onclick = (e) => {
          e.preventDefault();
          goToNext();
          resetAutoPlay();
        };
      }

      // Attach click events to dots
      dotLis.forEach((li, idx) => {
        const btn = li.querySelector('button');
        if (btn) {
          btn.onclick = (e) => {
            e.preventDefault();
            currentIndex = idx;
            updateSliderPosition();
            resetAutoPlay();
          };
        }
      });

      // Auto-play interval (every 2 seconds)
      const startAutoPlay = () => {
        if (autoPlayTimer) clearInterval(autoPlayTimer);
        autoPlayTimer = setInterval(goToNext, 2000);
      };

      const resetAutoPlay = () => {
        startAutoPlay();
      };

      // Pause on hover
      container.onmouseenter = () => {
        if (autoPlayTimer) clearInterval(autoPlayTimer);
      };

      container.onmouseleave = () => {
        startAutoPlay();
      };

      updateSliderPosition();
      startAutoPlay();
    }
  }

  /**
   * 6. Main Initiatives Section & Universal Interactive Slider
   */
  renderMainInitiatives(initiatives, settings) {
    const s = settings || {};

    const initH2 = document.querySelectorAll('.sc-dIEoRj > .cointainer > h2, .initiativesSection > .cointainer > h2, #bengaluru > h2');
    initH2.forEach(h => {
      if (s.initiativesSectionTitle) h.innerText = s.initiativesSectionTitle;
    });

    const initSubP = document.querySelectorAll('.sc-dIEoRj > .cointainer > .up p, .initiativesSection > .cointainer > .up p, #bengaluru > .up p');
    initSubP.forEach(p => {
      if (s.initiativesSectionDesc) p.innerText = s.initiativesSectionDesc;
    });

    const stateData = (this.state && this.state.data) ? this.state.data : {};
    const rawPillars = Array.isArray(stateData.initiativePillars) ? stateData.initiativePillars : [];
    const pillars = this.getActivePillars(rawPillars);
    const sectorItems = Array.isArray(stateData.sectorInitiatives) ? stateData.sectorInitiatives : [];

    const categoryFallbacks = {
      education: { label: 'Education', link: '/initiatives/education', image: '/_next/static/media/best.f65e5294.jpg' },
      health: { label: 'Health', link: '/initiatives/health', image: '/_next/static/media/pic3.f32ea54f.jpg' },
      sports: { label: 'Sports', link: '/initiatives/sports', image: '/_next/static/media/slideone5.1a0ba9df.png' },
      leadership: { label: 'Leadership', link: '/initiatives/leadership', image: '/_next/static/media/youth-can-lead.2458f56b.jpg' },
      politics: { label: 'Politics', link: '/initiatives/politics', image: '/_next/static/media/slideone8.2150898b.png' },
      initiatives: { label: 'Initiatives', link: '/initiatives/initiative', image: '/_next/static/media/mantri-serenity.77390ddf.jpg' }
    };

    const normalizeKey = (raw) => {
      const k = String(raw || '').trim().toLowerCase();
      return k === 'initiative' ? 'initiatives' : k;
    };

    let cards = [];
    if (rawPillars.length > 0) {
      const orderedKeys = pillars.map(p => normalizeKey(p.key || p.title)).filter(Boolean);
      const seen = new Set();
      cards = orderedKeys.reduce((acc, rawKey, idx) => {
        const key = normalizeKey(rawKey);
        if (!key || seen.has(key)) return acc;
        seen.add(key);

        const fb = categoryFallbacks[key] || { label: rawKey, link: `/initiatives/${key}`, image: '/_next/static/media/best.f65e5294.jpg' };
        const pillar = pillars[idx] && normalizeKey(pillars[idx].key || pillars[idx].title) === key
          ? pillars[idx]
          : pillars.find(p => normalizeKey(p.key || p.title) === key);

        const titleSlug = normalizeKey((pillar && pillar.title) || '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const matchingTopics = sectorItems.filter(it => {
          const sec = normalizeKey(it.sector);
          return sec === key || (titleSlug && sec === titleSlug);
        });
        const topicWithPhoto = matchingTopics.find(it => Array.isArray(it.photos) && it.photos.length && it.photos[0].src);
        const photoSrc = (topicWithPhoto && topicWithPhoto.photos[0].src) || fb.image;

        const firstTopic = matchingTopics[0];
        const summaryText = (pillar && pillar.intro)
          || (firstTopic && Array.isArray(firstTopic.paragraphs) && firstTopic.paragraphs[0])
          || (firstTopic && firstTopic.description)
          || '';

        acc.push({
          title: (pillar && pillar.title) || fb.label,
          topicTitle: (firstTopic && firstTopic.title) || '',
          image: photoSrc,
          shortDesc: summaryText,
          link: (pillar && pillar.link) || fb.link
        });
        return acc;
      }, []);
    } else if (sectorItems.length) {
      const orderedKeys = ['education', 'health', 'sports', 'leadership', 'politics', 'initiatives'];
      const seen = new Set();
      cards = orderedKeys.reduce((acc, rawKey) => {
        const key = normalizeKey(rawKey);
        if (!key || seen.has(key)) return acc;
        seen.add(key);

        const fb = categoryFallbacks[key] || { label: rawKey, link: `/initiatives/${key}`, image: '/_next/static/media/best.f65e5294.jpg' };
        const titleSlug = normalizeKey((pillar && pillar.title) || '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const matchingTopics = sectorItems.filter(it => {
          const sec = normalizeKey(it.sector);
          return sec === key || (titleSlug && sec === titleSlug);
        });
        const topicWithPhoto = matchingTopics.find(it => Array.isArray(it.photos) && it.photos.length && it.photos[0].src);
        const photoSrc = (topicWithPhoto && topicWithPhoto.photos[0].src) || fb.image;

        const firstTopic = matchingTopics[0];
        const summaryText = (firstTopic && Array.isArray(firstTopic.paragraphs) && firstTopic.paragraphs[0])
          || (firstTopic && firstTopic.description)
          || '';

        acc.push({
          title: fb.label,
          topicTitle: (firstTopic && firstTopic.title) || '',
          image: photoSrc,
          shortDesc: summaryText,
          link: fb.link
        });
        return acc;
      }, []);
    } else if (initiatives && initiatives.length) {
      cards = initiatives;
    }

    document.querySelectorAll('.sc-dIEoRj .sliderWrapper, #bengaluru .sliderWrapper').forEach(wrapper => {
      wrapper.style.display = cards.length ? '' : 'none';
    });

    if (!cards.length) {
      document.querySelectorAll('.sc-dIEoRj .slick-track, #bengaluru .slick-track').forEach(track => {
        track.innerHTML = '';
      });
      return;
    }

    const tracks = document.querySelectorAll('.sc-dIEoRj .slick-track, #bengaluru .slick-track');
    tracks.forEach(track => {
      track.style.transform = 'none';
      track.innerHTML = cards.map((card, idx) => `
        <div class="sliderItem" tabindex="-1" data-index="${idx}">
          ${card.image && card.image.trim() !== '' ? `<img alt="${this.escapeHtml(card.title)}" loading="lazy" src="${this.escapeHtml(this.bustingUrl(card.image))}" />` : ''}
          <div>
            <strong>${this.escapeHtml(card.title)}</strong>
            ${card.topicTitle ? `<h4 class="sliderTopicTitle">${this.escapeHtml(card.topicTitle)}</h4>` : ''}
            <p>${this.escapeHtml(card.shortDesc || card.fullDesc || '')}</p>
            ${card.link
              ? `<a class="readMore" href="${this.escapeHtml(card.link)}">Read More &rarr;</a>`
              : `<small class="readMore" style="cursor:pointer; color:#F4821E; font-weight:bold;">Read more &rarr;</small>`
            }
          </div>
        </div>
      `).join('');

      track.querySelectorAll('.sliderItem').forEach((itemEl, idx) => {
        const cardData = cards[idx];
        const readMoreBtn = itemEl.querySelector('.readMore');
        if (readMoreBtn && cardData) {
          readMoreBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (cardData.link) {
              window.location.href = cardData.link;
            } else {
              window.location.href = '/initiatives/initiative/';
            }
          };
        }
      });
    });

    // Interactive Arrows + Two-Finger Trackpad & Pointer Horizontal Scroll
    document.querySelectorAll('.sc-dIEoRj .sliderWrapper, #bengaluru .sliderWrapper').forEach(wrapper => {
      const list = wrapper.querySelector('.slick-list');
      const track = wrapper.querySelector('.slick-track');
      const prevBtn = wrapper.querySelector('.slick-prev');
      const nextBtn = wrapper.querySelector('.slick-next');

      if (!list || !track || !prevBtn || !nextBtn) return;

      track.style.transform = 'none';
      list.scrollLeft = 0;

      // Upgrade static arrow images into crisp interactive vector buttons
      prevBtn.setAttribute('role', 'button');
      prevBtn.setAttribute('tabindex', '0');
      prevBtn.setAttribute('aria-label', 'Previous category');
      prevBtn.innerHTML = '<span class="eduInitArrowBtn" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg></span>';

      nextBtn.setAttribute('role', 'button');
      nextBtn.setAttribute('tabindex', '0');
      nextBtn.setAttribute('aria-label', 'Next category');
      nextBtn.innerHTML = '<span class="eduInitArrowBtn" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg></span>';

      const getStep = () => {
        const firstCard = track.querySelector('.sliderItem');
        const gap = parseFloat(window.getComputedStyle(track).columnGap || window.getComputedStyle(track).gap) || (window.innerWidth <= 768 ? 14 : 25);
        return firstCard ? (firstCard.offsetWidth + gap) : 375;
      };

      const updateArrowState = () => {
        const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth);
        const atStart = list.scrollLeft <= 2;
        const atEnd = list.scrollLeft >= maxScroll - 2;
        prevBtn.classList.toggle('slick-disabled', atStart);
        nextBtn.classList.toggle('slick-disabled', atEnd);
        prevBtn.setAttribute('aria-disabled', String(atStart));
        nextBtn.setAttribute('aria-disabled', String(atEnd));
      };

      const slideBy = (direction) => {
        const cardEls = Array.from(track.querySelectorAll('.sliderItem'));
        if (cardEls.length > 0 && window.innerWidth > 768) {
          const trackLeft = cardEls[0].offsetLeft;
          const offsets = cardEls.map(c => Math.max(0, c.offsetLeft - trackLeft));
          const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth);
          let nearestIdx = 0;
          let bestDist = Infinity;
          offsets.forEach((off, idx) => {
            const dist = Math.abs(list.scrollLeft - off);
            if (dist < bestDist) {
              bestDist = dist;
              nearestIdx = idx;
            }
          });
          const targetIdx = Math.max(0, Math.min(offsets.length - 1, nearestIdx + direction));
          const targetLeft = Math.min(maxScroll, offsets[targetIdx]);
          if (typeof list.scrollTo === 'function') {
            list.scrollTo({ left: targetLeft, behavior: 'smooth' });
          } else {
            list.scrollLeft = targetLeft;
          }
          return;
        }
        const step = getStep() * direction;
        if (typeof list.scrollBy === 'function') {
          list.scrollBy({ left: step, behavior: 'smooth' });
        } else {
          list.scrollLeft += step;
        }
      };

      prevBtn.onclick = (e) => {
        e.preventDefault();
        slideBy(-1);
      };

      nextBtn.onclick = (e) => {
        e.preventDefault();
        slideBy(1);
      };

      [prevBtn, nextBtn].forEach((btn, idx) => {
        btn.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            slideBy(idx === 0 ? -1 : 1);
          }
        };
      });

      list.addEventListener('scroll', updateArrowState, { passive: true });
      window.addEventListener('resize', updateArrowState, { passive: true });

      // Smooth pointer drag-to-scroll on desktop without interfering with Read More links
      let isDragging = false;
      let dragStartX = 0;
      let startScrollLeft = 0;
      let didDrag = false;

      list.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' || e.target.closest('a.readMore, small.readMore, button')) return;
        isDragging = true;
        didDrag = false;
        dragStartX = e.clientX;
        startScrollLeft = list.scrollLeft;
        list.classList.add('is-dragging');
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 4) didDrag = true;
        list.scrollLeft = startScrollLeft - dx;
      });

      window.addEventListener('pointerup', () => {
        if (!isDragging) return;
        isDragging = false;
        list.classList.remove('is-dragging');
      });

      list.addEventListener('click', (e) => {
        if (didDrag) {
          e.preventDefault();
          e.stopPropagation();
          didDrag = false;
        }
      }, true);

      updateArrowState();
      requestAnimationFrame(() => {
        list.scrollLeft = 0;
        updateArrowState();
      });
    });
  }

  /**
   * 7. Gallery Photos & Videos Section Binding with Bidirectional Auto-Slide
   */
  renderGallery(gallery) {
    const gallerySections = document.querySelectorAll('section#videos, section.sc-cZhcFc, section.sc-bBbNsw, .fLwwqA');
    if (!gallerySections.length) return;

    gallerySections.forEach(section => {
      const row1Track = section.querySelector('.sliderOneWrapper .slick-track');
      const row2Track = section.querySelector('.sliderTwoWrapper .slick-track');

      const validItems = Array.isArray(gallery)
        ? gallery.filter(item => item && item.url && item.url.trim() !== '')
        : [];

      if (validItems.length > 0) {
        section.style.display = '';
        section.classList.add('has-cms-gallery');
          // Split into two distinct non-overlapping sets when >= 2 items exist:
          // Row 1 starts from the first item; Row 2 starts reversed from the last item so both rows always show different media
          const splitIdx = validItems.length >= 2 ? Math.ceil(validItems.length / 2) : validItems.length;
          const row1Base = validItems.slice(0, splitIdx);
          const row2Base = validItems.length >= 2 ? validItems.slice(splitIdx).reverse() : validItems.slice();

          let r1 = [...row1Base];
          while (r1.length < 8) {
            r1 = r1.concat(row1Base);
          }
          const fullRow1 = r1.concat(r1);

          let r2 = [...row2Base];
          while (r2.length < 8) {
            r2 = r2.concat(row2Base);
          }
          const fullRow2 = r2.concat(r2);

          // Cache resolved URLs once per unique item and preload/decode immediately
          // so iOS Safari / iPadOS have every Gallery image ready before scroll.
          const resolvedUrlCache = new Map();
          const getGalleryUrl = (rawUrl) => {
            if (!rawUrl) return '';
            if (!resolvedUrlCache.has(rawUrl)) {
              resolvedUrlCache.set(rawUrl, this.bustingUrl(rawUrl));
            }
            return resolvedUrlCache.get(rawUrl);
          };

          validItems.forEach(item => {
            const isVideo = item.type === 'video';
            const ytId = isVideo ? this.extractYouTubeId(item.url) : null;
            const preloadSrc = ytId
              ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
              : (!isVideo ? getGalleryUrl(item.url) : '');
            if (preloadSrc) {
              const preImg = new Image();
              preImg.decoding = 'sync';
              preImg.src = preloadSrc;
              if (typeof preImg.decode === 'function') {
                preImg.decode().catch(() => {});
              }
            }
          });

          const renderItems = (items) => items.map((item, i) => {
            const isVideo = item.type === 'video';
            const ytId = isVideo ? this.extractYouTubeId(item.url) : null;
            let mediaMarkup = '';

            if (isVideo) {
              if (ytId) {
                mediaMarkup = `<img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" alt="${this.escapeHtml(item.title || 'Video')}" loading="eager" decoding="sync" fetchpriority="high" style="width: 290px; height: 190px; object-fit: cover; border-radius: 10px; display: block;" onerror="this.src='/uploads/video_placeholder.png'" />`;
              } else {
                mediaMarkup = `<video src="${getGalleryUrl(item.url)}#t=0.5" preload="metadata" muted playsinline style="width: 290px; height: 190px; object-fit: cover; border-radius: 10px; display: block; pointer-events: none;"></video>`;
              }
            } else {
              mediaMarkup = `<img src="${getGalleryUrl(item.url)}" alt="${this.escapeHtml(item.title || 'Gallery Item')}" loading="eager" decoding="sync" fetchpriority="high" style="width: 290px; height: 190px; object-fit: cover; border-radius: 10px; display: block;" />`;
            }

            return `
              <div class="slick-slide" tabindex="-1" style="width: auto !important; float: none !important;">
                <div class="slideItem" style="cursor: pointer; position: relative; display: block;" data-idx="${i}" title="${this.escapeHtml(item.title || (isVideo ? 'Watch Video' : 'View Photo'))}">
                  ${mediaMarkup}
                  ${isVideo ? `
                    <div class="galleryVideoBadge" style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 48px; height: 48px; background: rgba(244, 130, 30, 0.92); border: 2px solid #ffffff; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0,0,0,0.35); pointer-events: none; transition: transform 0.2s ease;">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="#ffffff" style="margin-left: 2px;"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('');

          if (row1Track) {
            row1Track.innerHTML = renderItems(fullRow1);
            row1Track.querySelectorAll('.slideItem').forEach((el, idx) => {
              const itm = fullRow1[idx];
              const galleryIdx = validItems.indexOf(itm);
              el.onclick = () => this.showDetailModal('', itm.url, '', '', itm.type, {
                items: validItems,
                index: galleryIdx >= 0 ? galleryIdx : (idx % validItems.length)
              });
            });
          }

          if (row2Track) {
            row2Track.innerHTML = renderItems(fullRow2);
            row2Track.querySelectorAll('.slideItem').forEach((el, idx) => {
              const itm = fullRow2[idx];
              const galleryIdx = validItems.indexOf(itm);
              el.onclick = () => this.showDetailModal('', itm.url, '', '', itm.type, {
                items: validItems,
                index: galleryIdx >= 0 ? galleryIdx : 0
              });
            });
          }

          requestAnimationFrame(() => {
            this.restartGalleryAnimations(section);
            this.setupGalleryMotionObserver(section);
            if (window.location.hash === '#videos' && !this._hashVideosScrolled) {
              this._hashVideosScrolled = true;
              setTimeout(() => {
                this.scrollToGallery();
              }, 150);
            }
          });
          return;
      }

      // No CMS gallery items configured: keep tracks clean and hide gallery section (no static fallback photos)
      if (row1Track) row1Track.innerHTML = '';
      if (row2Track) row2Track.innerHTML = '';
      section.classList.remove('has-cms-gallery');
      section.style.display = 'none';
    });
  }

  /**
   * 7.5. Gallery Horizontal Marquee Watchdog & Smooth Scroll (iOS Safari fix)
   */
  restartGalleryAnimations(section) {
    const sections = section
      ? [section]
      : Array.from(document.querySelectorAll('section#videos.has-cms-gallery'));

    sections.forEach(sec => {
      const tracks = sec.querySelectorAll('.sliderOneWrapper .slick-track, .sliderTwoWrapper .slick-track');
      tracks.forEach(track => {
        if (!track || !track.children.length) return;
        track.classList.add('gallery-track-restart');
        void track.offsetWidth;
        requestAnimationFrame(() => {
          track.classList.remove('gallery-track-restart');
          track.style.animationPlayState = 'running';
          track.style.webkitAnimationPlayState = 'running';
          if (typeof track.getAnimations === 'function') {
            try {
              track.getAnimations().forEach(anim => {
                if (anim && anim.playState !== 'running') anim.play();
              });
            } catch (err) {}
          }
        });
      });
    });
  }

  ensureGalleryRunning(section) {
    const targetSection = section || document.getElementById('videos');
    if (!targetSection || !targetSection.classList.contains('has-cms-gallery')) return;
    if (targetSection._galleryCheckPending) return;

    const rect = targetSection.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;

    const tracks = Array.from(targetSection.querySelectorAll('.sliderOneWrapper .slick-track, .sliderTwoWrapper .slick-track'))
      .filter(t => t && t.children.length > 0);
    if (!tracks.length) return;

    targetSection._galleryCheckPending = true;
    const beforePositions = tracks.map(t => {
      const firstSlide = t.firstElementChild;
      return firstSlide ? firstSlide.getBoundingClientRect().left : 0;
    });

    setTimeout(() => {
      targetSection._galleryCheckPending = false;
      const nowRect = targetSection.getBoundingClientRect();
      if (nowRect.bottom <= 0 || nowRect.top >= window.innerHeight) return;

      const isFrozen = tracks.some((t, idx) => {
        const firstSlide = t.firstElementChild;
        const afterLeft = firstSlide ? firstSlide.getBoundingClientRect().left : 0;
        const stalled = Math.abs(afterLeft - beforePositions[idx]) < 0.25;
        let paused = false;
        if (typeof t.getAnimations === 'function') {
          try {
            paused = t.getAnimations().some(anim => anim && anim.playState !== 'running');
          } catch (err) {}
        }
        return stalled || paused;
      });

      if (isFrozen) {
        this.restartGalleryAnimations(targetSection);
      }
    }, 150);
  }

  setupGalleryMotionObserver(section) {
    if (!section) return;
    if (!section._galleryObserverBound && typeof IntersectionObserver !== 'undefined') {
      section._galleryObserverBound = true;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.ensureGalleryRunning(section);
          }
        });
      }, { threshold: 0.05 });
      observer.observe(section);
    }

    if (!this._galleryPageShowBound) {
      this._galleryPageShowBound = true;
      window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
          this.restartGalleryAnimations();
        }
      });
    }
  }

  scrollToGallery(e) {
    if (e) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
    }

    const mobileDrawer = document.getElementById('mobileDrawer');
    const mobileOverlay = document.getElementById('mobileDrawerOverlay');
    if (mobileDrawer) mobileDrawer.classList.remove('open', 'active');
    if (mobileOverlay) mobileOverlay.classList.remove('open', 'active');
    document.body.style.overflow = '';

    const target = document.getElementById('videos') || document.querySelector('section.sc-cZhcFc');
    if (!target) return;

    const headerOffset = 16;
    const targetPos = Math.max(
      0,
      target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) - headerOffset
    );

    try {
      window.scrollTo({ top: targetPos, behavior: 'smooth' });
    } catch (err) {
      window.scrollTo(0, targetPos);
    }

    let settled = false;
    let settleTimer = null;
    const onSettle = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener('scroll', onScrollTick);
      this.restartGalleryAnimations(target);
      setTimeout(() => this.ensureGalleryRunning(target), 200);
    };

    const onScrollTick = () => {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(onSettle, 140);
    };

    window.addEventListener('scroll', onScrollTick, { passive: true });
    settleTimer = setTimeout(onSettle, 650);
  }

  /**
   * 8. Report Cards Section
   */
  renderReportCards(reportCards, hero) {
    const borderSvgMarkup = `
      <svg viewBox="0 0 190 66" preserveAspectRatio="none" class="reportBorderSvg" aria-hidden="true">
        <rect x="1" y="1" width="188" height="64" rx="5" ry="5" class="bg-line" />
        <rect x="1" y="1" width="188" height="64" rx="5" ry="5" class="hl-line" />
      </svg>
    `;
    const wrappers = document.querySelectorAll('.reportCardWrapper, #reportCardId .reportCardWrapper');
    wrappers.forEach(wrapper => {
      if (reportCards && reportCards.length > 0) {
        wrapper.innerHTML = reportCards.map(c => `
          <a href="${this.bustingUrl(c.pdfUrl)}" class="last reportCardInteractiveBtn" target="_blank" rel="noopener noreferrer">
            ${borderSvgMarkup}
            <span class="reportBtnLabel">${this.escapeHtml(c.title)}</span>
            <span class="reportBtnIcon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
            </span>
          </a>
        `).join('');
        wrapper.querySelectorAll('a.reportCardInteractiveBtn').forEach(btn => {
          this.precheckReportButtonStatus(btn, btn.getAttribute('href'));
        });
      } else {
        wrapper.querySelectorAll('a.last').forEach(btn => {
          if (!btn.querySelector('.reportBorderSvg')) {
            btn.insertAdjacentHTML('afterbegin', borderSvgMarkup);
          }
        });
      }
    });

    const heroReportBtns = document.querySelectorAll('a.reportButton, a.reportCardBtn, a[href*="report-card"]');
    const rawHeroPdf = hero && typeof hero.reportCardPdf === 'string' ? hero.reportCardPdf.trim() : '';
    const hasHeroPdf = !!(rawHeroPdf && !this.isPlaceholderReportUrl(rawHeroPdf));
    heroReportBtns.forEach(btn => {
      if (btn.classList.contains('reportCardInteractiveBtn')) return;
      if (hasHeroPdf) {
        const resolvedUrl = this.bustingUrl(rawHeroPdf);
        btn.href = resolvedUrl;
        btn.setAttribute('target', '_blank');
        btn.setAttribute('rel', 'noopener noreferrer');
        btn.removeAttribute('download');
        btn.style.display = '';
        const txtSpan = btn.querySelector('.btn-text');
        if (txtSpan && hero.reportCardTitle) txtSpan.innerText = hero.reportCardTitle;
        this.precheckReportButtonStatus(btn, resolvedUrl);
      } else {
        btn.href = '#';
        btn.removeAttribute('target');
        btn.removeAttribute('rel');
        btn.removeAttribute('download');
        btn.dataset.reportStatus = 'missing';
      }
    });

    this.setupReportCardHandlers();
  }

  isPlaceholderReportUrl(rawHref) {
    const href = String(rawHref || '').trim();
    if (!href || href === '#' || href.startsWith('javascript:')) return true;
    // Uploaded files under /uploads/ are real CMS PDFs regardless of original filename
    if (/\/uploads\//i.test(href)) return false;
    return href.includes('5years-report-card') || href.includes('kunal-surya-5years-report-card');
  }

  async checkReportFileReachable(href) {
    if (this.isPlaceholderReportUrl(href)) return false;
    try {
      let res = await fetch(href, { method: 'HEAD' });
      if (res.status === 405 || res.status === 501) {
        res = await fetch(href, { method: 'GET', headers: { Range: 'bytes=0-0' } });
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      if (res.ok) return true;
      if (res.status === 404 || res.status === 410) return false;
      return true;
    } catch (err) {
      // Cross-origin CORS / proxy restriction on static PDF HEAD check should not falsely block real /uploads/ PDFs
      return /\/uploads\//i.test(href);
    }
  }

  precheckReportButtonStatus(btn, url) {
    if (!btn) return;
    if (this.isPlaceholderReportUrl(url)) {
      btn.dataset.reportStatus = 'missing';
      return;
    }
    btn.dataset.reportStatus = 'checking';
    this.checkReportFileReachable(url).then((ok) => {
      btn.dataset.reportStatus = ok ? 'ok' : 'missing';
    });
  }

  /**
   * 8.5. Report Card Download & Intercept Handlers
   */
  setupReportCardHandlers() {
    if (this._reportCardHandlerAttached) return;
    this._reportCardHandlerAttached = true;

    document.addEventListener('click', async (e) => {
      const reportBtn = e.target.closest('a.reportButton, .reportButton, a[href*="report-card"], a.reportCardBtn, a.reportCardInteractiveBtn');
      if (!reportBtn) return;

      let href = (reportBtn.getAttribute('href') || '').trim();
      const heroPdf = this.state && this.state.data && this.state.data.hero && this.state.data.hero.reportCardPdf;
      if (reportBtn.classList.contains('reportButton') && this.isPlaceholderReportUrl(href) && heroPdf && !this.isPlaceholderReportUrl(heroPdf)) {
        href = this.bustingUrl(heroPdf.trim());
        reportBtn.href = href;
        reportBtn.setAttribute('target', '_blank');
        reportBtn.setAttribute('rel', 'noopener noreferrer');
        reportBtn.removeAttribute('download');
      }

      if (this.isPlaceholderReportUrl(href) || reportBtn.dataset.reportStatus === 'missing') {
        e.preventDefault();
        this.showRightCornerToast('Report is not available right now');
        return;
      }

      if (reportBtn.dataset.reportStatus === 'ok') {
        // Keep synchronous user gesture so browser never blocks opening the PDF tab
        reportBtn.setAttribute('target', '_blank');
        reportBtn.setAttribute('rel', 'noopener noreferrer');
        reportBtn.removeAttribute('download');
        return;
      }

      e.preventDefault();
      const ok = await this.checkReportFileReachable(href);
      reportBtn.dataset.reportStatus = ok ? 'ok' : 'missing';
      if (ok) {
        window.open(href, '_blank', 'noopener,noreferrer');
      } else {
        this.showRightCornerToast('Report is not available right now');
      }
    });
  }

  /**
   * Right-Corner Animated Toast Notification
   * Slides in from right corner, shows travelling orange time bar, then slides out cleanly.
   */
  showRightCornerToast(message = 'Report is not available right now') {
    const toastDuration = 3000;
    let existing = document.getElementById('reportCardToastNotification');
    if (existing) {
      if (this._reportToastTimeout) clearTimeout(this._reportToastTimeout);
      if (this._reportToastRemoveTimeout) clearTimeout(this._reportToastRemoveTimeout);
      existing.remove();
    }

    const toast = document.createElement('div');
    toast.id = 'reportCardToastNotification';
    toast.style.cssText = `
      position: fixed;
      top: 28px;
      right: 28px;
      z-index: 9999999;
      display: flex;
      align-items: center;
      gap: 10px;
      background: #ffffff;
      color: #212121;
      padding: 13px 16px 16px;
      border-radius: 8px;
      border: 1px solid rgba(33, 33, 33, 0.12);
      border-left: 4px solid #F4821E;
      box-shadow: 0 10px 28px rgba(33, 33, 33, 0.12);
      font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 14px;
      font-weight: 500;
      letter-spacing: 0.1px;
      line-height: 1.4;
      opacity: 0;
      overflow: hidden;
      pointer-events: auto;
      max-width: calc(100vw - 40px);
    `;
    toast.style.setProperty('--kt-toast-duration', `${toastDuration}ms`);

    const unavailableRedSign = `
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; display: block;">
        <circle cx="12" cy="12" r="9.5"></circle>
        <line x1="12" y1="8" x2="12" y2="12.5"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
    `;

    toast.innerHTML = `
      ${unavailableRedSign}
      <span style="flex: 1; color: #212121;">${this.escapeHtml(message)}</span>
      <span class="kt-toast-dismiss" style="cursor: pointer; color: #666666; font-size: 18px; margin-left: 6px; padding: 0 2px; line-height: 1;" title="Dismiss">&times;</span>
      <div class="kt-toast-progress-track" aria-hidden="true">
        <div class="kt-toast-progress-bar"></div>
      </div>
    `;

    const dismissToast = () => {
      if (toast.dataset.closing === '1') return;
      toast.dataset.closing = '1';
      if (this._reportToastTimeout) clearTimeout(this._reportToastTimeout);
      if (this._reportToastRemoveTimeout) clearTimeout(this._reportToastRemoveTimeout);
      toast.classList.remove('kt-toast-enter');
      void toast.offsetWidth;
      toast.classList.add('kt-toast-exit');
      this._reportToastRemoveTimeout = setTimeout(() => {
        if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
      }, 440);
    };

    const closeBtn = toast.querySelector('.kt-toast-dismiss');
    if (closeBtn) {
      closeBtn.addEventListener('click', dismissToast);
    }

    document.body.appendChild(toast);
    void toast.offsetWidth;
    toast.classList.add('kt-toast-enter');

    this._reportToastTimeout = setTimeout(dismissToast, toastDuration);
  }

  /**
   * 9. Universal Blog Posts Renderer
   */
  renderBlogs(blogs) {
    const container = document.querySelector('.ncFdE .bottomWrap, .blogListContainer');
    if (!container) return;

    // If no blogs exist (or all were deleted), remove fallback and show clean empty message
    if (!blogs || !blogs.length) {
      container.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: #888; width: 100%; font-size: 15px; font-style: italic;">No blog posts published yet.</div>';
      return;
    }

    const half = Math.ceil(blogs.length / 2);
    const col1 = blogs.slice(0, half);
    const col2 = blogs.slice(half);

    const renderCol = (list) => list.map(b => `
      <div class="list">
        <strong>${this.escapeHtml(b.category || 'Article')}</strong>
        <a href="${b.link || '/blog/index.html'}">${this.escapeHtml(b.title)}</a>
        <p>${this.escapeHtml(b.excerpt || b.content || '')}</p>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="right">${renderCol(col1)}</div>
      <div class="right">${renderCol(col2)}</div>
    `;
  }

  /**
   * 10. Universal Sector Subpage Renderer (Education, Health, Transport, Labour, Security, Sports)
   */
  renderSectorSubpage(sectorKey, sectorInitiatives, settings) {
    if (!sectorInitiatives) return;
    const items = sectorInitiatives.filter(i => i.sector === sectorKey);

    // Locate the initiative container dynamically across all 6 sector subpages:
    // Every subpage has the "Recently Posted" block (.sc-jSwlEQ) at the bottom of the initiatives container
    const recentBlock = document.querySelector('.sc-jSwlEQ, .bottomWrap');
    let parentContainer = null;
    if (recentBlock) {
      parentContainer = recentBlock.closest('.container') || recentBlock.parentElement;
    }
    if (!parentContainer) {
      parentContainer = document.querySelector('.sc-jdkVqZ .container, .sc-dPOtYP .container, .sc-gSkWNA .container, .sc-egWZns .container, .sc-eGmjcv .container, .sc-dujzCk .container, .sectorInitiativesList, .sc-kgflAQ, .sc-gldtlU');
    }
    if (!parentContainer) return;

    // Remove ALL static hardcoded fallback paragraphs from the old template
    const existingPs = parentContainer.querySelectorAll('p:not(.recentP)');
    existingPs.forEach(p => p.remove());

    if (items.length > 0) {
      const itemsHtml = items.map((item, i) => `
        <p class="sectorInitiativeItem">
          <strong>${i + 1}. ${this.escapeHtml(item.title)}</strong><br/>
          ${item.issue ? `<b>${this.escapeHtml(item.issue)}</b><br/>` : ''}
          ${this.escapeHtml(item.description)}
        </p>
      `).join('');

      const temp = document.createElement('div');
      temp.innerHTML = itemsHtml;
      while (temp.firstChild) {
        if (recentBlock) {
          parentContainer.insertBefore(temp.firstChild, recentBlock);
        } else {
          parentContainer.appendChild(temp.firstChild);
        }
      }
    } else {
      // If deleted or empty, remove fallback and show clean empty notice
      const emptyNote = document.createElement('p');
      emptyNote.style.cssText = 'padding: 30px 0; color: #888; font-style: italic; font-size: 15px;';
      emptyNote.innerText = 'No initiatives currently published for this sector.';
      if (recentBlock) {
        parentContainer.insertBefore(emptyNote, recentBlock);
      } else {
        parentContainer.appendChild(emptyNote);
      }
    }
  }

  /**
   * 10.4. Universal Dynamic Initiative Subpage Handler (/initiatives/:slug)
   */
  renderDynamicInitiativePage(slug, data) {
    if (!data) return;
    const s = (slug || '').toLowerCase();

    // 1. Match initiative pillar by key, link slug, or title slug
    const pillars = data.initiativePillars || [];
    const pillar = pillars.find(p => {
      const k = (p.key || '').toLowerCase();
      const l = (p.link || '').toLowerCase().replace('/initiatives/', '').replace(/^\//, '').replace(/\/index\.html$/, '');
      const t = (p.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return k === s || l === s || t === s || (k && s.includes(k));
    });

    const isShowcaseRoute = Boolean(document.getElementById('educationShowcaseRoot')) || window.location.pathname.toLowerCase().includes('/initiatives/');
    const slugTitle = slug ? slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '';
    const pageTitle = pillar ? pillar.title : (slugTitle || 'Initiatives');
    const pageIntro = pillar ? pillar.intro : '';

    // 2. Set Page Title & Breadcrumb Header
    const featuredSpan = document.querySelector('.featured span');
    if (featuredSpan) featuredSpan.innerText = pageTitle.toUpperCase();

    const titleAnchor = document.querySelector('.content > a, .content h1, .featured + .content > a');
    if (titleAnchor) titleAnchor.innerText = pageTitle;

    document.title = `${pageTitle} | Kunal Tilak Initiatives`;

    // 3. Set Header Introduction Narrative
    const introP = document.querySelector('.mediaSplit p, .content .mediaSplit p, .content p');
    if (introP && pageIntro) {
      introP.innerText = pageIntro;
    }

    // 4. Render Sector Initiatives matching this pillar (skip when minimalist showcase handles this category)
    if (!isShowcaseRoute) {
      const sectorKey = (pillar && pillar.key) ? pillar.key : slug;
      this.renderSectorSubpage(sectorKey, data.sectorInitiatives, data.settings);

      // Remove legacy hardcoded "Recently Posted" fallback block on dynamic initiative pages
      const contentContainer = document.querySelector('.sc-jdkVqZ .container, .sectorInitiativesList');
      if (contentContainer) {
        contentContainer.querySelectorAll('.sc-jSwlEQ, .bottomWrap, .eduOtherTopicsSection').forEach(el => el.remove());

        // Render a common, consistent "Other Categories" bar across all relevant pages
        const currentPath = window.location.pathname.toLowerCase().replace(/\/+$/, '').replace(/\/index\.html$/, '');
        const currentTitleKey = (pillar && pillar.title ? pillar.title : '').trim().toLowerCase();
        const seenLinks = new Set();
        const otherCategories = this.getActivePillars(pillars)
          .map(p => {
            const rawTitle = (p.title || '').trim();
            const label = rawTitle.toLowerCase() === 'initiative'
              ? 'Initiatives'
              : (rawTitle ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1) : 'Initiative');
            const href = p.link || '/index.html#myBlog';
            const normHref = href.toLowerCase().replace(/\/+$/, '').replace(/\/index\.html$/, '');
            const pKey = (p.key || '').toLowerCase();
            const pTitle = rawTitle.toLowerCase();
            const isCurrent = Boolean(
              (normHref && currentPath && normHref === currentPath) ||
              (pKey && (pKey === s || (pillar && pillar.key && pKey === String(pillar.key).toLowerCase()))) ||
              (currentTitleKey && pTitle === currentTitleKey) ||
              (s && pTitle === s)
            );
            return { label, href, normHref, isCurrent };
          })
          .filter(c => {
            const dedupeKey = c.normHref || c.label.toLowerCase();
            if (seenLinks.has(dedupeKey)) return false;
            seenLinks.add(dedupeKey);
            return true;
          });

        if (otherCategories.length) {
          const otherSection = document.createElement('div');
          otherSection.className = 'eduOtherTopicsSection';
          otherSection.innerHTML = `
            <h3 class="eduOtherTopicsLabel">Other Categories</h3>
            <div class="eduOtherTopicsViewport">
              <div class="eduOtherTopicsRow">
                ${otherCategories.map(c => `<a href="${this.escapeHtml(c.href)}" class="eduOtherTopicLink${c.isCurrent ? ' is-active' : ''}"${c.isCurrent ? ' aria-current="page"' : ''}>${this.escapeHtml(c.label)}</a>`).join('')}
              </div>
            </div>
          `;
          contentContainer.appendChild(otherSection);
          this.bindOtherCategoriesHorizontalScroll(otherSection.querySelector('.eduOtherTopicsRow'));
        }
      }
    }
  }

  /**
   * 10.45. Smooth Horizontal Trackpad / Wheel / Drag Scroller for "Other Categories"
   */
  bindOtherCategoriesHorizontalScroll(row) {
    if (!row || row.dataset.hScrollBound === '1') return;
    row.dataset.hScrollBound = '1';

    const viewport = row.closest('.eduOtherTopicsViewport');
    let targetScroll = row.scrollLeft;
    let rafId = null;
    let glideShift = 0;

    // Disable native anchor link drag so pointer drag works directly on top of category text
    row.querySelectorAll('a').forEach(a => a.setAttribute('draggable', 'false'));
    row.addEventListener('dragstart', (e) => e.preventDefault());

    let prevBtn = viewport ? viewport.querySelector('.eduOtherScrollBtn.prev') : null;
    let nextBtn = viewport ? viewport.querySelector('.eduOtherScrollBtn.next') : null;

    if (viewport && !viewport.querySelector('.eduOtherScrollBtn')) {
      prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'eduOtherScrollBtn prev';
      prevBtn.setAttribute('aria-label', 'Scroll categories left');
      prevBtn.innerHTML = '&#8249;';

      nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'eduOtherScrollBtn next';
      nextBtn.setAttribute('aria-label', 'Scroll categories right');
      nextBtn.innerHTML = '&#8250;';

      viewport.appendChild(prevBtn);
      viewport.appendChild(nextBtn);

      const scrollByStep = (dir) => {
        const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
        if (maxScroll <= 2) return;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        const step = Math.max(180, Math.round(row.clientWidth * 0.6));
        const nextLeft = Math.max(0, Math.min(maxScroll, row.scrollLeft + dir * step));
        targetScroll = nextLeft;
        if (typeof row.scrollTo === 'function') {
          row.scrollTo({ left: nextLeft, behavior: 'smooth' });
        } else {
          row.scrollLeft = nextLeft;
        }
        setTimeout(updateEdges, 220);
        setTimeout(updateEdges, 420);
      };

      prevBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        scrollByStep(-1);
      });
      nextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        scrollByStep(1);
      });
    }

    const updateEdges = () => {
      if (!viewport) return;
      const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
      const isScrollable = maxScroll > 4;
      const canLeft = isScrollable && row.scrollLeft > 4;
      const canRight = isScrollable && row.scrollLeft < maxScroll - 4;
      viewport.classList.toggle('is-scrollable', isScrollable);
      viewport.classList.toggle('can-scroll-left', canLeft);
      viewport.classList.toggle('can-scroll-right', canRight);
      if (prevBtn) prevBtn.disabled = !canLeft;
      if (nextBtn) nextBtn.disabled = !canRight;
    };

    const setGlideShift = (px) => {
      glideShift = Math.max(-10, Math.min(10, px));
      row.style.setProperty('--glide-x', `${glideShift.toFixed(2)}px`);
    };

    const animateScroll = () => {
      const diff = targetScroll - row.scrollLeft;
      if (Math.abs(diff) > 0.4) {
        row.scrollLeft += diff * 0.22;
        setGlideShift(-diff * 0.08);
        updateEdges();
        rafId = requestAnimationFrame(animateScroll);
      } else {
        row.scrollLeft = targetScroll;
        setGlideShift(0);
        updateEdges();
        rafId = null;
      }
    };

    const kickAnimation = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(animateScroll);
      }
    };

    row.addEventListener('wheel', (e) => {
      const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
      if (maxScroll <= 2) return;

      const isHorizontal = Math.abs(e.deltaX) >= Math.abs(e.deltaY);
      const rawDelta = isHorizontal ? e.deltaX : e.deltaY;
      if (!rawDelta) return;

      // Let normal vertical page scroll pass through once at left/right bounds
      if (!isHorizontal) {
        const atRightEnd = rawDelta > 0 && targetScroll >= maxScroll - 1;
        const atLeftEnd = rawDelta < 0 && targetScroll <= 1;
        if (atRightEnd || atLeftEnd) return;
      }

      e.preventDefault();
      if (!rafId) targetScroll = row.scrollLeft;
      targetScroll = Math.max(0, Math.min(maxScroll, targetScroll + rawDelta));
      kickAnimation();
    }, { passive: false });

    let isDown = false;
    let dragged = false;
    let startX = 0;
    let startScrollLeft = 0;

    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || row.scrollWidth <= row.clientWidth + 2) return;
      isDown = true;
      dragged = false;
      startX = e.clientX;
      startScrollLeft = row.scrollLeft;
      targetScroll = row.scrollLeft;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      row.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5) dragged = true;
      if (!dragged) return;
      const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
      row.scrollLeft = Math.max(0, Math.min(maxScroll, startScrollLeft - dx));
      targetScroll = row.scrollLeft;
      setGlideShift(dx * 0.04);
      updateEdges();
    });

    const endDrag = () => {
      if (!isDown) return;
      isDown = false;
      row.classList.remove('is-dragging');
      setGlideShift(0);
      updateEdges();
    };

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    row.addEventListener('click', (e) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    }, true);

    row.addEventListener('scroll', updateEdges, { passive: true });
    window.addEventListener('resize', updateEdges, { passive: true });
    requestAnimationFrame(updateEdges);
  }

  /**
   * 10.48. Filter only active constituency initiatives (default true when unset)
   */
  getActivePillars(pillars) {
    return (Array.isArray(pillars) ? pillars : []).filter(p => p && p.active !== false);
  }

  /**
   * 10.5. Primary Initiative Pillars Renderer (Homepage 8 Sector Cards)
   */
  renderInitiativePillars(pillars) {
    const activePillars = this.getActivePillars(pillars);
    const section = document.querySelector('#myBlog, section.sc-jTIKuF, section.sectorLinksSection');
    const container = document.querySelector('#myBlog .right, .sc-jTIKuF .right, section.sectorLinksSection .right');
    const leftHeader = document.querySelector('#myBlog .left, .sc-jTIKuF .left');

    if (!activePillars.length) {
      this._latestPillars = [];
      if (section) {
        section.classList.remove('has-initiatives');
        section.style.cssText = 'display: none !important;';
      }
      if (leftHeader) {
        leftHeader.style.cssText = 'display: none !important; visibility: hidden !important;';
      }
      if (container) container.innerHTML = '';
      return;
    }

    this._latestPillars = activePillars;

    if (section) {
      section.classList.add('has-initiatives');
      section.style.display = '';
    }

    if (leftHeader) {
      leftHeader.style.display = '';
      leftHeader.style.visibility = '';
      if (!leftHeader.querySelector('h2')) {
        leftHeader.innerHTML = '<h2>Initiatives</h2>';
      }
    }

    if (!container) return;

    const ROWS_PER_COL = 6;
    const getMaxCols = () => {
      if (window.innerWidth > 1100) return 3;
      if (window.innerWidth > 768) return 2;
      return 1;
    };

    const bindRealNav = (rootEl) => {
      rootEl.querySelectorAll('a').forEach(a => {
        a.addEventListener('click', (e) => {
          const href = a.getAttribute('href');
          if (href && !href.startsWith('#')) {
            e.preventDefault();
            e.stopPropagation();
            window.location.href = href;
          }
        });
      });
    };

    const buildColumnsData = (slice) => {
      const cols = [];
      for (let i = 0; i < slice.length; i += ROWS_PER_COL) {
        cols.push(slice.slice(i, i + ROWS_PER_COL));
      }
      const colsHtml = cols.map(colItems => `
        <div class="initiativesCol">
          ${colItems.map(p => `
            <div class="content">
              <a href="${p.link}"><h3>${this.escapeHtml(p.title)}</h3></a>
              <a href="${p.link}">Read More</a>
            </div>
          `).join('')}
        </div>
      `).join('');
      const maxRows = cols.reduce((m, c) => Math.max(m, c.length), 0);
      return { colsCount: cols.length, maxRows, html: colsHtml };
    };

    const maxCols = getMaxCols();
    const maxPerPage = ROWS_PER_COL * maxCols;
    const totalPages = Math.max(1, Math.ceil(activePillars.length / maxPerPage));
    const hasPager = activePillars.length > maxPerPage;
    this._initiativesLastMaxCols = maxCols;
    this._initiativesPage = Math.max(0, Math.min(this._initiativesPage || 0, totalPages - 1));

    const firstSlice = activePillars.slice(this._initiativesPage * maxPerPage, (this._initiativesPage + 1) * maxPerPage);
    const firstBuild = buildColumnsData(firstSlice);
    const layoutCols = hasPager ? maxCols : firstBuild.colsCount;

    container.classList.remove('has-cols-1', 'has-cols-2', 'has-cols-3');
    container.classList.add(`has-cols-${layoutCols}`);

    const pagerHtml = hasPager
      ? `
        <nav class="initiativesPager" aria-label="Initiatives pages">
          <button type="button" class="initiativesPagerBtn prev" data-initiatives-dir="-1" aria-label="Previous initiatives">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <button type="button" class="initiativesPagerBtn next" data-initiatives-dir="1" aria-label="Next initiatives">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </nav>
      `
      : '';

    container.innerHTML = `
      <div class="initiativesColumns cols-${layoutCols}">${firstBuild.html}</div>
      ${pagerHtml}
    `;

    bindRealNav(container);
    this.applyDynamicInitiativesLayout(section, leftHeader, container, hasPager ? ROWS_PER_COL : firstBuild.maxRows);

    const columnsWrap = container.querySelector('.initiativesColumns');
    const syncStablePagerHeight = () => {
      if (!hasPager || !columnsWrap) return;
      if (this._initiativesPage === 0 && columnsWrap.offsetHeight > 0) {
        const fullH = columnsWrap.offsetHeight;
        this._initiativesFullColsHeight = fullH;
        columnsWrap.style.minHeight = `${fullH}px`;
      } else if (this._initiativesFullColsHeight > 0) {
        columnsWrap.style.minHeight = `${this._initiativesFullColsHeight}px`;
      }
    };

    if (hasPager && columnsWrap) {
      this._initiativesFullColsHeight = 0;
      requestAnimationFrame(() => {
        syncStablePagerHeight();
        this.applyDynamicInitiativesLayout(section, leftHeader, container, ROWS_PER_COL);
      });

      let swapTimer = null;
      container.querySelectorAll('.initiativesPagerBtn').forEach(btn => {
        btn.addEventListener('click', () => {
          const dir = Number(btn.getAttribute('data-initiatives-dir')) || 1;
          this._initiativesPage = (this._initiativesPage + dir + totalPages) % totalPages;
          const nextSlice = activePillars.slice(this._initiativesPage * maxPerPage, (this._initiativesPage + 1) * maxPerPage);
          const nextBuild = buildColumnsData(nextSlice);
          const outX = dir > 0 ? -18 : 18;
          const inX = dir > 0 ? 18 : -18;

          syncStablePagerHeight();
          if (swapTimer) clearTimeout(swapTimer);
          columnsWrap.style.opacity = '0';
          columnsWrap.style.transform = `translateX(${outX}px)`;

          swapTimer = setTimeout(() => {
            columnsWrap.style.transition = 'none';
            columnsWrap.innerHTML = nextBuild.html;
            bindRealNav(columnsWrap);
            syncStablePagerHeight();
            this.applyDynamicInitiativesLayout(section, leftHeader, container, ROWS_PER_COL);
            columnsWrap.style.transform = `translateX(${inX}px)`;
            void columnsWrap.offsetWidth;
            columnsWrap.style.transition = '';
            columnsWrap.style.opacity = '1';
            columnsWrap.style.transform = 'translateX(0)';
          }, 150);
        });
      });
    }

    if (!this._initiativesResizeBound) {
      this._initiativesResizeBound = true;
      window.addEventListener('resize', () => {
        const sec = document.querySelector('#myBlog, section.sc-jTIKuF, section.sectorLinksSection');
        const cont = document.querySelector('#myBlog .right, .sc-jTIKuF .right, section.sectorLinksSection .right');
        const left = document.querySelector('#myBlog .left, .sc-jTIKuF .left');
        const list = this._latestPillars || [];
        if (sec && cont && list.length) {
          const nextMaxCols = getMaxCols();
          if (nextMaxCols !== this._initiativesLastMaxCols) {
            this._initiativesPage = 0;
            this.renderInitiativePillars(list);
            return;
          }
          const wrap = cont.querySelector('.initiativesColumns');
          if (wrap && this._initiativesPage === 0) {
            wrap.style.minHeight = '';
          }
          const rows = list.length > ROWS_PER_COL * nextMaxCols ? ROWS_PER_COL : Math.min(ROWS_PER_COL, list.length);
          this.applyDynamicInitiativesLayout(sec, left, cont, rows);
          if (wrap && list.length > ROWS_PER_COL * nextMaxCols && this._initiativesPage === 0 && wrap.offsetHeight > 0) {
            this._initiativesFullColsHeight = wrap.offsetHeight;
            wrap.style.minHeight = `${wrap.offsetHeight}px`;
            this.applyDynamicInitiativesLayout(sec, left, cont, rows);
          }
        }
      }, { passive: true });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          const sec = document.querySelector('#myBlog, section.sc-jTIKuF, section.sectorLinksSection');
          const cont = document.querySelector('#myBlog .right, .sc-jTIKuF .right, section.sectorLinksSection .right');
          const left = document.querySelector('#myBlog .left, .sc-jTIKuF .left');
          const list = this._latestPillars || [];
          if (sec && cont && list.length) {
            const curCols = getMaxCols();
            const wrap = cont.querySelector('.initiativesColumns');
            const rows = list.length > ROWS_PER_COL * curCols ? ROWS_PER_COL : Math.min(ROWS_PER_COL, list.length);
            if (wrap && list.length > ROWS_PER_COL * curCols && this._initiativesPage === 0) {
              wrap.style.minHeight = '';
            }
            this.applyDynamicInitiativesLayout(sec, left, cont, rows);
            if (wrap && list.length > ROWS_PER_COL * curCols && this._initiativesPage === 0 && wrap.offsetHeight > 0) {
              this._initiativesFullColsHeight = wrap.offsetHeight;
              wrap.style.minHeight = `${wrap.offsetHeight}px`;
              this.applyDynamicInitiativesLayout(sec, left, cont, rows);
            }
          }
        });
      }
    }
  }

  /**
   * 10.52. Dynamically scale #myBlog dark surface padding & vertical "Initiatives" heading to match items
   */
  applyDynamicInitiativesLayout(section, leftHeader, container, rowCount) {
    if (!section || !container || !section.classList.contains('has-initiatives')) return;

    const isMobile = window.innerWidth <= 768;
    const isNarrowMobile = window.innerWidth <= 400;

    // Adapt dark section padding & per-column vertical spacing cleanly so 1-5 items shrink cleanly and 6+ expand side-by-side in columns of 6
    let padY = isMobile ? 45 : 100;
    let itemGap = isMobile ? 30 : 70;
    if (rowCount <= 1) {
      padY = isMobile ? 30 : 48;
      itemGap = 0;
    } else if (rowCount === 2) {
      padY = isMobile ? 34 : 58;
      itemGap = isMobile ? 24 : 42;
    } else if (rowCount === 3) {
      padY = isMobile ? 38 : 72;
      itemGap = isMobile ? 26 : 52;
    } else if (rowCount <= 5) {
      padY = isMobile ? 42 : 84;
      itemGap = isMobile ? 28 : 60;
    }

    section.style.paddingTop = `${padY}px`;
    section.style.paddingBottom = `${padY}px`;

    const cols = container.querySelectorAll('.initiativesCol');
    if (cols.length) {
      cols.forEach(col => {
        const cards = col.querySelectorAll('.content');
        cards.forEach((card, idx) => {
          card.style.marginBottom = idx < cards.length - 1 ? `${itemGap}px` : '0px';
        });
      });
    } else {
      const cards = container.querySelectorAll('.content');
      cards.forEach((card, idx) => {
        card.style.marginBottom = idx < cards.length - 1 ? `${itemGap}px` : '0px';
      });
    }

    const h2 = leftHeader && leftHeader.querySelector('h2');
    if (!h2) return;

    const rightHeight = container.offsetHeight;
    const sectionHeight = section.clientHeight;
    if (!rightHeight || !sectionHeight) return;

    const prevVisibility = h2.style.visibility;
    h2.style.visibility = 'hidden';
    h2.style.fontSize = '100px';
    let currentLetterSpacing = isMobile ? 12 : 0;
    h2.style.letterSpacing = isMobile ? `${currentLetterSpacing}px` : '';

    const refHeight = h2.getBoundingClientRect().height || 1;
    const edgeBuffer = isMobile ? 24 : 44;
    const maxSafeHeight = Math.max(56, sectionHeight - edgeBuffer);
    const desiredHeight = Math.min(maxSafeHeight, rightHeight + (isMobile ? 16 : 64));

    const maxFont = isNarrowMobile ? 84 : (isMobile ? 115 : 240);
    const minFont = isNarrowMobile ? 18 : (isMobile ? 22 : 34);
    let computedSize = Math.max(minFont, Math.min(maxFont, (desiredHeight / refHeight) * 100));

    h2.style.fontSize = `${computedSize.toFixed(1)}px`;

    let rectAfterScale = h2.getBoundingClientRect();
    if (rectAfterScale.height > maxSafeHeight) {
      if (isMobile) {
        const ratio = maxSafeHeight / rectAfterScale.height;
        currentLetterSpacing = Math.max(2, Math.floor(currentLetterSpacing * ratio));
        h2.style.letterSpacing = `${currentLetterSpacing}px`;
        rectAfterScale = h2.getBoundingClientRect();
      }
      if (rectAfterScale.height > maxSafeHeight) {
        computedSize = Math.max(14, computedSize * (maxSafeHeight / rectAfterScale.height) * 0.96);
        h2.style.fontSize = `${computedSize.toFixed(1)}px`;
      }
    }

    // Prevent large vertical text from horizontally encroaching into right-hand category columns
    const rightLeftEdge = container.getBoundingClientRect().left;
    const rectNow = h2.getBoundingClientRect();
    if (rectNow.width > 0 && rectNow.right > rightLeftEdge - 14) {
      const maxAllowWidth = Math.max(36, rightLeftEdge - rectNow.left - 18);
      if (rectNow.width > maxAllowWidth) {
        computedSize = Math.max(minFont, computedSize * (maxAllowWidth / rectNow.width));
        h2.style.fontSize = `${computedSize.toFixed(1)}px`;
      }
    }

    h2.style.visibility = prevVisibility || '';
  }

  /**
   * 10.55. Universal Dynamic Footer Links Renderer
   */
  ensureFooterCredit() {
    document.querySelectorAll('footer .bottom').forEach(bottom => {
      if (bottom.querySelector('.kt-footer-credit')) return;
      const creditDiv = document.createElement('div');
      creditDiv.className = 'kt-footer-credit';
      creditDiv.innerHTML = '<a href="https://neopaceinfotech.com/" class="kt-credit-link" target="_blank" rel="noopener noreferrer" aria-label="Crafted by NeoPace Infotech LLP"><span class="kt-credit-text">Crafted by NeoPace Infotech LLP</span></a>';
      const rightEl = bottom.querySelector('.right');
      if (rightEl) {
        bottom.insertBefore(creditDiv, rightEl);
      } else {
        bottom.appendChild(creditDiv);
      }
    });
  }

  renderFooterLinks(pillars) {
    this.ensureFooterCredit();
    const footerLinksWrappers = document.querySelectorAll('.footerLinks');
    if (!footerLinksWrappers.length) return;

    const list = this.getActivePillars(pillars);
    const hasPillars = list.length > 0;

    // Column 1: Base site links (HOME, BLOG, REPORTS, GALLERY)
    const col1Html = `
      <div>
        <ul>
          <li><a href="/index.html">HOME</a></li>
          <li><a href="/blogs/">BLOG</a></li>
          <li><a href="/index.html#reportCardId">REPORTS</a></li>
          <li><a href="/index.html#videos">GALLERY</a></li>
          ${hasPillars ? `<li><a href="/index.html#myBlog">INITIATIVES</a></li>` : ''}
        </ul>
      </div>
    `;

    // Maximum available slots in footer columns (5 in Column 2, 5 in Column 3 = 10 total)
    const MAX_FOOTER_INITIATIVES = 10;
    const totalPages = Math.max(1, Math.ceil(list.length / MAX_FOOTER_INITIATIVES));
    const hasPager = list.length > MAX_FOOTER_INITIATIVES;

    const buildSliceColumns = (pageIdx) => {
      const start = pageIdx * MAX_FOOTER_INITIATIVES;
      const visiblePillars = list.slice(start, start + MAX_FOOTER_INITIATIVES);
      const firstHalf = visiblePillars.slice(0, 5);
      const secondHalf = visiblePillars.slice(5, 10);
      return {
        col2Items: firstHalf.map(p => `<li><a href="${p.link}">${this.escapeHtml((p.title || '').toUpperCase())}</a></li>`).join(''),
        col3Items: secondHalf.map(p => `<li><a href="${p.link}">${this.escapeHtml((p.title || '').toUpperCase())}</a></li>`).join('')
      };
    };

    const bindRealNav = (rootEl) => {
      rootEl.querySelectorAll('a').forEach(a => {
        a.addEventListener('click', (e) => {
          const href = a.getAttribute('href');
          if (href && !href.startsWith('#')) {
            e.preventDefault();
            e.stopPropagation();
            window.location.href = href;
          }
        });
      });
    };

    footerLinksWrappers.forEach(wrapper => {
      let currentPage = 0;
      const initial = buildSliceColumns(0);

      const pagerHtml = hasPager
        ? `
          <nav class="footerInitiativesPager" aria-label="Footer initiatives pages">
            <button type="button" class="footerPagerBtn prev" data-footer-dir="-1" aria-label="Previous initiatives">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
            <button type="button" class="footerPagerBtn next" data-footer-dir="1" aria-label="Next initiatives">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </nav>
        `
        : '';

      wrapper.classList.toggle('has-footer-pager', hasPager);
      wrapper.style.minHeight = '';
      wrapper.innerHTML = `
        ${col1Html}
        <div><ul>${initial.col2Items}</ul></div>
        <div><ul>${initial.col3Items}</ul></div>
        ${pagerHtml}
      `;

      bindRealNav(wrapper);

      if (hasPager) {
        const cols = wrapper.querySelectorAll(':scope > div');
        // Lock Page 1 dimensions on desktop so switching pages replaces initiatives cleanly with zero layout jump
        requestAnimationFrame(() => {
          if (window.innerWidth > 768) {
            if (wrapper.offsetHeight > 0) {
              wrapper.style.minHeight = `${wrapper.offsetHeight}px`;
            }
            cols.forEach(col => {
              if (col.offsetWidth > 0) {
                col.style.minWidth = `${col.offsetWidth}px`;
              }
            });
          }
        });

        let swapTimer = null;

        wrapper.querySelectorAll('.footerPagerBtn').forEach(btn => {
          btn.addEventListener('click', () => {
            const dir = Number(btn.getAttribute('data-footer-dir')) || 1;
            currentPage = (currentPage + dir + totalPages) % totalPages;
            const nextSlice = buildSliceColumns(currentPage);
            const ul2 = cols[1] && cols[1].querySelector('ul');
            const ul3 = cols[2] && cols[2].querySelector('ul');
            const outX = dir > 0 ? -12 : 12;
            const inX = dir > 0 ? 12 : -12;

            if (swapTimer) clearTimeout(swapTimer);
            [ul2, ul3].forEach(ul => {
              if (!ul) return;
              ul.style.opacity = '0';
              ul.style.transform = `translateX(${outX}px)`;
            });

            swapTimer = setTimeout(() => {
              if (ul2) {
                ul2.style.transition = 'none';
                ul2.innerHTML = nextSlice.col2Items;
                bindRealNav(ul2);
                ul2.style.transform = `translateX(${inX}px)`;
                void ul2.offsetWidth;
                ul2.style.transition = '';
                ul2.style.opacity = '1';
                ul2.style.transform = 'translateX(0)';
              }
              if (ul3) {
                ul3.style.transition = 'none';
                ul3.innerHTML = nextSlice.col3Items;
                bindRealNav(ul3);
                ul3.style.transform = `translateX(${inX}px)`;
                void ul3.offsetWidth;
                ul3.style.transition = '';
                ul3.style.opacity = '1';
                ul3.style.transform = 'translateX(0)';
              }
            }, 150);
          });
        });
      }
    });
  }

  /**
   * 10.6. Sub-Page Header Introduction Dynamic Renderer (Education, Health, etc.)
   */
  renderSubpageIntro(pillars, currentPath) {
    if (!pillars || !pillars.length) return;
    const path = (currentPath || window.location.pathname || '').toLowerCase();
    const cleanPath = path.replace('/index.html', '').replace(/^\//, '').replace(/\/$/, '');

    // Match the current page to the appropriate initiative pillar
    const matched = pillars.find(p => {
      const link = (p.link || '').toLowerCase();
      const key = (p.key || '').toLowerCase();
      const cleanLink = link.replace('/index.html', '').replace(/^\//, '').replace(/\/$/, '');
      const slugTitle = (p.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return (cleanLink && (cleanPath === cleanLink || cleanPath.includes(cleanLink))) ||
             (key && (cleanPath === key || cleanPath.includes(key))) ||
             (slugTitle && (cleanPath === slugTitle || cleanPath.includes(slugTitle)));
    });

    if (matched) {
      // 1. Update the subpage header introduction paragraph in .mediaSplit or .content
      const introP = document.querySelector('.mediaSplit p, .content .mediaSplit p, .sc-ciJnBw .content p, .sc-jOHGOj .content p, .sc-eflkNB .content p, .sc-gXCJSa .content p');
      if (introP && matched.intro) {
        introP.innerText = matched.intro;
      }

      // 2. Update the subpage title anchor in the header if available
      const titleLink = document.querySelector('.content > a, .content h1, .sc-ciJnBw .content > a, .sc-jOHGOj .content > a');
      if (titleLink && matched.title) {
        titleLink.innerText = matched.title;
      }
    }
  }

  /**
   * 11. Parliament Subpage Renderer
   */
  renderParliamentSubpage(parliamentItems, settings) {
    const s = settings || {};

    if (s.parliamentPageTitle) {
      const h1 = document.querySelector('.featured + .content > a, .content > a, .sc-ciJnBw .content a, h1.pageTitle');
      if (h1) h1.innerText = s.parliamentPageTitle;
    }
    if (s.parliamentIntroText) {
      const introP = document.querySelector('.featured + .content p, .content p, .sc-ciJnBw .content p');
      if (introP) introP.innerText = s.parliamentIntroText;
    }
    if (s.parliamentAttendance) {
      const el = document.querySelector('.highlightsAndMedia .item:nth-child(1) strong');
      if (el) el.innerText = s.parliamentAttendance;
    }
    if (s.parliamentDebates) {
      const el = document.querySelector('.highlightsAndMedia .item:nth-child(2) strong');
      if (el) el.innerText = s.parliamentDebates;
    }
    if (s.parliamentQuestions) {
      const el = document.querySelector('.highlightsAndMedia .item:nth-child(3) strong');
      if (el) el.innerText = s.parliamentQuestions;
    }
    if (s.parliamentZeroHour) {
      const el = document.querySelector('.highlightsAndMedia .item:nth-child(4) strong');
      if (el) el.innerText = s.parliamentZeroHour;
    }

    if (parliamentItems && parliamentItems.length > 0) {
      const container = document.querySelector('.sc-dwvMdg .container, .gOQYXh .container');
      if (container) {
        const itemsHtml = parliamentItems.map((item, i) => `
          <p>
            <strong>${i + 1}. ${this.escapeHtml(item.title)}</strong><br/><br/>
            ${this.escapeHtml(item.description)}
          </p>
        `).join('');
        container.innerHTML = itemsHtml;
      }
    }
  }

  /**
   * 12. Constituency Projects Subpage Renderer
   */
  renderProjectsSubpage(constituencyProjects, settings) {
    const s = settings || {};

    if (s.projectsPageTitle) {
      const h1 = document.querySelector('.featured + .content > a, .content > a, .sc-ciJnBw .content a, h1.pageTitle');
      if (h1) h1.innerText = s.projectsPageTitle;
    }
    if (s.projectsIntroText) {
      const introP = document.querySelector('.featured + .content p, .content p, .sc-ciJnBw .content p');
      if (introP) introP.innerText = s.projectsIntroText;
    }

    if (constituencyProjects && constituencyProjects.length > 0) {
      const container = document.querySelector('.sc-kMbQoj .container, .gbsxhe .container');
      if (container) {
        const itemsHtml = constituencyProjects.map((item, i) => `
          <p>
            <strong>${i + 1}. ${this.escapeHtml(item.title)}</strong><br/><br/>
            ${this.escapeHtml(item.description)}
          </p>
        `).join('');
        container.innerHTML = itemsHtml;
      }
    }
  }

  /**
   * Universal Modern Floating Toast Notification
   */
  showToast(message, type = 'success') {
    const toastDuration = 4500;
    let toast = document.getElementById('universalToastNotification');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'universalToastNotification';
      toast.style.cssText = `
        position: fixed;
        bottom: 28px;
        right: 28px;
        min-width: 260px;
        max-width: 440px;
        padding: 13px 18px 16px;
        border-radius: 8px;
        background: #ffffff;
        color: #212121;
        border: 1px solid rgba(33, 33, 33, 0.12);
        border-left: 4px solid #F4821E;
        font-family: 'IBM Plex Sans', sans-serif;
        font-size: 14px;
        font-weight: 500;
        line-height: 1.4;
        box-shadow: 0 10px 28px rgba(33, 33, 33, 0.12);
        z-index: 999999;
        display: flex;
        align-items: center;
        gap: 10px;
        opacity: 0;
        overflow: hidden;
        pointer-events: none;
      `;
      document.body.appendChild(toast);
    }

    clearTimeout(this._toastTimeout);
    clearTimeout(this._toastHideTimeout);

    const isUnavailableOrError = type === 'error' || /unavailable|not available/i.test(String(message || ''));
    const redSignHtml = isUnavailableOrError
      ? `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; display: block;"><circle cx="12" cy="12" r="9.5"></circle><line x1="12" y1="8" x2="12" y2="12.5"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`
      : '';

    const accentColor = type === 'success' ? '#2e7d32' : (type === 'error' ? '#c62828' : '#F4821E');
    toast.setAttribute('data-toast-type', type);
    toast.style.setProperty('--kt-toast-duration', `${toastDuration}ms`);
    toast.style.background = '#ffffff';
    toast.style.color = '#212121';
    toast.style.borderLeft = `4px solid ${accentColor}`;
    toast.innerHTML = `
      ${redSignHtml}
      <span style="flex: 1; color: #212121;">${this.escapeHtml(message)}</span>
      <div class="kt-toast-progress-track" aria-hidden="true">
        <div class="kt-toast-progress-bar"></div>
      </div>
    `;

    toast.classList.remove('kt-toast-enter', 'kt-toast-exit');
    toast.style.display = 'flex';
    toast.style.pointerEvents = 'auto';
    void toast.offsetWidth;
    toast.classList.add('kt-toast-enter');

    this._toastTimeout = setTimeout(() => {
      toast.classList.remove('kt-toast-enter');
      void toast.offsetWidth;
      toast.classList.add('kt-toast-exit');
      toast.style.pointerEvents = 'none';
      this._toastHideTimeout = setTimeout(() => {
        if (toast.classList.contains('kt-toast-exit')) {
          toast.style.opacity = '0';
          toast.style.display = 'none';
        }
      }, 440);
    }, toastDuration);
  }

  /**
   * Smoothly scrolls down to the Contact Us section with gliding animation
   * and highlights the contact form on arrival.
   */
  scrollToContact(e) {
    if (e) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
    }

    // Ensure mobile navigation drawer & overlay close when navigating to Contact
    const mobileDrawer = document.getElementById('mobileDrawer');
    const mobileOverlay = document.getElementById('mobileDrawerOverlay');
    if (mobileDrawer) mobileDrawer.classList.remove('open', 'active');
    if (mobileOverlay) mobileOverlay.classList.remove('open', 'active');
    document.body.style.overflow = '';

    const target = document.getElementById('contact-me') || 
                   document.querySelector('section.contactSection, .sc-fwdjSP, .sc-iUeHef, #contact');

    if (target) {
      const headerOffset = 70;
      const targetPos = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) - headerOffset;

      // Universally smooth scroll through all container targets
      try {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {}

      try {
        window.scrollTo({ top: targetPos, behavior: 'smooth' });
      } catch (err) {}

      try {
        document.documentElement.scrollTo({ top: targetPos, behavior: 'smooth' });
      } catch (err) {}

      try {
        document.body.scrollTo({ top: targetPos, behavior: 'smooth' });
      } catch (err) {}

      // Trigger subtle zero-shift backdrop highlight behind the form right on arrival
      let arrivalTriggered = false;
      const triggerArrivalHighlight = () => {
        if (arrivalTriggered) return;
        arrivalTriggered = true;

        const formBox = target.querySelector('.getInTouch, form');
        if (formBox) {
          formBox.classList.remove('running-contact-glow');
          void formBox.offsetWidth; // Trigger reflow to restart CSS animation
          formBox.classList.add('running-contact-glow');

          setTimeout(() => {
            formBox.classList.remove('running-contact-glow');
          }, 3000);
        }

        const firstInput = target.querySelector('input');
        if (firstInput) {
          try {
            firstInput.focus({ preventScroll: true });
          } catch (err) {
            firstInput.focus();
          }
          firstInput.classList.add('running-input-glow');
          setTimeout(() => firstInput.classList.remove('running-input-glow'), 2600);
        }
      };

      if (typeof IntersectionObserver !== 'undefined') {
        const observer = new IntersectionObserver((entries) => {
          if (entries.some(entry => entry.isIntersecting)) {
            observer.disconnect();
            setTimeout(triggerArrivalHighlight, 250);
          }
        }, { threshold: 0.25 });
        observer.observe(target);
        setTimeout(() => {
          observer.disconnect();
          triggerArrivalHighlight();
        }, 2000);
      } else {
        setTimeout(triggerArrivalHighlight, 1600);
      }
    } else {
      // Fallback for subpages without a local contact section
      window.location.href = '/index.html#contact-me';
    }
  }

  /**
   * 13. Interactive Contact Modal & Form Handler
   */
  setupContactModal() {
    const handleScroll = (e) => this.scrollToContact(e);

    // Global document capture-phase delegation ensures "Contact Me" button always works reliably
    if (!this._contactDelegationAttached) {
      this._contactDelegationAttached = true;
      document.addEventListener('click', (e) => {
        // Do not scroll if click originates inside the contact form itself (e.g. submit button)
        if (e.target.closest('#contact-me, .getInTouch, form')) return;

        const btn = e.target.closest('.btnWrap button, .mobileMenuWrap button, button.contact-btn, .sc-bcPKhP.primary button, a[href*="#contact-me"], a.supportNowBlobBtn[data-contact-scroll="1"], button[data-action="contact"], .contactBtn, .btnWrap .btn-text, .sc-bcPKhP.primary');
        if (btn) {
          const text = (btn.innerText || btn.textContent || '').trim().toLowerCase();
          if (text.includes('contact') || text.includes('connect') || btn.closest('a[href*="#contact-me"]') || btn.matches('a.supportNowBlobBtn[data-contact-scroll="1"]')) {
            handleScroll(e);
          }
        }
      }, true);
    }

    // A. Bind all Header & Banner "Contact Me" buttons directly as fallback
    const headerButtons = document.querySelectorAll('.btnWrap button, .mobileMenuWrap button, button.contact-btn, .sc-bcPKhP.primary button, .btnWrap .btn-text, .sc-bcPKhP.primary');
    headerButtons.forEach(btn => {
      if (btn.closest('#contact-me, .getInTouch, form')) return;
      const text = (btn.innerText || btn.textContent || '').trim().toLowerCase();
      if (text.includes('contact') || text.includes('connect')) {
        btn.style.cursor = 'pointer';
        btn.onclick = (e) => handleScroll(e);
      }
    });

    // Also bind any anchor links targeting #contact-me
    const contactLinks = document.querySelectorAll('a[href*="#contact-me"]');
    contactLinks.forEach(link => {
      link.onclick = (e) => {
        if (document.getElementById('contact-me')) {
          handleScroll(e);
        }
      };
    });

    // If page is loaded with #contact-me in hash (e.g. redirected from subpage), animate scroll smoothly
    if (window.location.hash === '#contact-me' && !this._hashContactScrolled) {
      this._hashContactScrolled = true;
      setTimeout(() => {
        this.scrollToContact();
      }, 350);
    }

    // B. Bind Contact Form Submissions & Click Events
    const forms = document.querySelectorAll('form#contactForm, form.contactForm, section#contact-me form, .getInTouch form');
    forms.forEach(form => {
      // Guard against multiple registrations on the same form element
      if (form._contactFormBound) return;
      form._contactFormBound = true;

      const submitBtn = form.querySelector('button');
      if (submitBtn) {
        submitBtn.style.cursor = 'pointer';
        // Cache the pristine original button HTML once so it is never permanently overwritten with "Sending..."
        if (!submitBtn._originalHtml || submitBtn._originalHtml.includes('Sending...')) {
          submitBtn._originalHtml = submitBtn.innerHTML || '<div class="textWrapper"><span class="btn-text">Contact us</span></div>';
        }
      }

      const fieldEntries = [];

      const classifyContactField = (input) => {
        const type = input.type ? input.type.toLowerCase() : '';
        const ph = (input.placeholder || '').toLowerCase();
        if (type === 'email' || ph.includes('email')) return 'email';
        if (type === 'number' || type === 'tel' || ph.includes('mobile') || ph.includes('phone')) return 'phone';
        if (ph.includes('name')) return 'name';
        if (ph.includes('city')) return 'city';
        if (ph.includes('address')) return 'address';
        return 'message';
      };

      const isLikelyGibberish = (val) => {
        const text = String(val || '').trim();
        if (!text) return false;
        if (/(.)\1{3,}/.test(text)) return true;
        if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(text)) return true;
        if (/(qwer|wert|erty|asdf|sdfg|dfgh|zxcv|xcvb|qazwsx|poiuy|lkjhg|mnbvc)/i.test(text)) return true;
        if (/\S{21,}/.test(text)) return true;
        return false;
      };

      const validateContactField = (key, rawVal) => {
        const val = String(rawVal || '').trim();

        if (key === 'name') {
          if (!val) return 'Please enter your full name (letters only, 2–60 characters).';
          if (val.length < 2 || val.length > 60) return 'Name must be between 2 and 60 characters.';
          if (!/^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s.'-]{1,59}$/.test(val)) {
            return 'Name can only contain letters, spaces, dots, hyphens, or apostrophes (no numbers or symbols).';
          }
          if (isLikelyGibberish(val) || val.split(/\s+/).filter(Boolean).length > 5) {
            return 'Please enter your real full name (no random character strings).';
          }
          return '';
        }

        if (key === 'phone') {
          const digits = val.replace(/\D/g, '');
          if (!digits) return 'Please enter your 10-digit mobile number.';
          if (!/^[6-9]\d{9}$/.test(digits) || /^(\d)\1{9}$/.test(digits)) {
            return 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
          }
          return '';
        }

        if (key === 'email') {
          if (!val) return 'Please enter your email address (e.g. name@example.com).';
          const emailRe = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,12}$/;
          if (val.length > 100 || !emailRe.test(val) || val.includes('..')) {
            return 'Please enter a valid email address (e.g. name@example.com, no spaces).';
          }
          const domainPart = val.split('@')[1] || '';
          if (/(.)\1{4,}/.test(val) || /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(domainPart) || /(qwer|wert|asdf|sdfg|zxcv|ertqwe)/i.test(val)) {
            return 'Please enter an authentic email address (avoid random characters).';
          }
          return '';
        }

        if (key === 'city') {
          if (!val) return 'Please enter your city name (letters only, 2–50 characters).';
          if (val.length < 2 || val.length > 50) return 'City name must be between 2 and 50 characters.';
          if (!/^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s.-]{1,49}$/.test(val)) {
            return 'City name must contain valid letters only (no digits or special symbols).';
          }
          if (isLikelyGibberish(val)) {
            return 'Please enter a valid city name (e.g. Pune, Mumbai, Nashik).';
          }
          return '';
        }

        if (key === 'address') {
          if (!val) return 'Please enter your street / area address (6–200 characters).';
          if (val.length < 6 || val.length > 200) return 'Address must be between 6 and 200 characters.';
          if (!/[A-Za-z\u0900-\u097F]{2,}/.test(val) || val.split(/\s+/).filter(Boolean).length < 2) {
            return 'Please enter a complete address with street/area and locality (at least two words).';
          }
          if (/(.)\1{4,}/.test(val) || /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(val) || /(qwer|wert|asdf|sdfg|zxcv)/i.test(val) || /\S{21,}/.test(val)) {
            return 'Please enter a real residential or office address (no random character strings).';
          }
          return '';
        }

        return '';
      };

      const ensureFieldErrorEl = (input) => {
        const wrapper = input.closest('.cMqNhI') || input.parentElement;
        if (!wrapper) return null;
        let errEl = wrapper.querySelector('.contactFieldError');
        if (!errEl) {
          errEl = document.createElement('div');
          errEl.className = 'contactFieldError';
          errEl.setAttribute('role', 'alert');
          wrapper.appendChild(errEl);
        }
        return errEl;
      };

      const showFieldState = (entry, msg, markValid = true) => {
        const { input, errorEl } = entry;
        if (msg) {
          input.classList.add('contactInputInvalid');
          input.classList.remove('contactInputValid');
          input.setAttribute('aria-invalid', 'true');
          if (errorEl) {
            errorEl.textContent = msg;
            errorEl.classList.add('visible');
          }
        } else {
          input.classList.remove('contactInputInvalid');
          input.removeAttribute('aria-invalid');
          if (markValid && input.value.trim() !== '') {
            input.classList.add('contactInputValid');
          } else {
            input.classList.remove('contactInputValid');
          }
          if (errorEl) {
            errorEl.textContent = '';
            errorEl.classList.remove('visible');
          }
        }
      };

      form.querySelectorAll('input, textarea').forEach(input => {
        const key = classifyContactField(input);
        const errorEl = ensureFieldErrorEl(input);
        const entry = { key, input, errorEl, touched: false };
        fieldEntries.push(entry);

        if (key === 'name') {
          input.maxLength = 60;
          input.autocomplete = 'name';
        } else if (key === 'phone') {
          input.type = 'tel';
          input.setAttribute('inputmode', 'numeric');
          input.maxLength = 10;
          input.autocomplete = 'tel';
          input.addEventListener('keydown', (ev) => {
            if (['e', 'E', '+', '-', '.'].includes(ev.key)) ev.preventDefault();
          });
        } else if (key === 'email') {
          input.maxLength = 100;
          input.setAttribute('inputmode', 'email');
          input.autocomplete = 'email';
        } else if (key === 'city') {
          input.maxLength = 50;
          input.autocomplete = 'address-level2';
        } else if (key === 'address') {
          input.maxLength = 200;
          input.autocomplete = 'street-address';
        }

        input.addEventListener('input', () => {
          let v = input.value;
          if (key === 'name') {
            v = v.replace(/[^A-Za-z\u0900-\u097F\s.'-]/g, '').slice(0, 60);
          } else if (key === 'phone') {
            let digits = v.replace(/\D/g, '');
            if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
              digits = digits.slice(2);
            } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
              digits = digits.slice(1);
            }
            v = digits.slice(0, 10);
          } else if (key === 'email') {
            v = v.replace(/\s+/g, '').slice(0, 100);
          } else if (key === 'city') {
            v = v.replace(/[^A-Za-z\u0900-\u097F\s.-]/g, '').slice(0, 50);
          } else if (key === 'address') {
            v = v.replace(/[<>]/g, '').slice(0, 200);
          }
          if (input.value !== v) {
            input.value = v;
          }

          if (entry.touched || input.classList.contains('contactInputInvalid')) {
            showFieldState(entry, validateContactField(key, input.value), true);
          }
        });

        input.addEventListener('blur', () => {
          entry.touched = true;
          input.value = input.value.trim();
          showFieldState(entry, validateContactField(key, input.value), true);
        });
      });

      const doSubmit = async (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }

        // Prevent concurrent double clicks
        if (form._isSubmitting) return;
        form._isSubmitting = true;

        const formData = {
          name: '',
          phone: '',
          email: '',
          city: '',
          address: '',
          subject: 'Website Inquiry',
          message: ''
        };

        let firstInvalidEntry = null;
        let firstErrorMsg = '';

        fieldEntries.forEach(entry => {
          entry.touched = true;
          const cleanVal = entry.input.value.trim();
          entry.input.value = cleanVal;
          const err = validateContactField(entry.key, cleanVal);
          showFieldState(entry, err, true);
          if (err && !firstInvalidEntry) {
            firstInvalidEntry = entry;
            firstErrorMsg = err;
          }
          if (entry.key === 'name') formData.name = cleanVal;
          else if (entry.key === 'phone') formData.phone = cleanVal;
          else if (entry.key === 'email') formData.email = cleanVal;
          else if (entry.key === 'city') formData.city = cleanVal;
          else if (entry.key === 'address') formData.address = cleanVal;
          else if (entry.input.tagName.toLowerCase() === 'textarea') formData.message = cleanVal;
        });

        if (firstInvalidEntry) {
          form._isSubmitting = false;
          this.showToast(firstErrorMsg, 'error');
          firstInvalidEntry.input.focus();
          return;
        }

        if (!formData.message) {
          formData.message = `City: ${formData.city}, Address: ${formData.address}`;
        }

        // Visual loading state: get pristine original HTML to restore afterwards
        const originalBtnHtml = (submitBtn && submitBtn._originalHtml && !submitBtn._originalHtml.includes('Sending...'))
          ? submitBtn._originalHtml
          : '<div class="textWrapper"><span class="btn-text">Contact us</span></div>';

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.style.opacity = '0.7';
          submitBtn.style.cursor = 'not-allowed';
          submitBtn.innerHTML = '<div class="textWrapper"><span class="btn-text">Sending...</span></div>';
        }

        try {
          const result = await window.apiService.submitContact(formData);
          if (result && result.success) {
            this.showToast('Thank you! Your message has been sent successfully.', 'success');
            form.reset();
            fieldEntries.forEach(entry => {
              entry.touched = false;
              showFieldState(entry, '', false);
            });
          } else {
            this.showToast((result && result.message) || 'Could not send message. Please try again.', 'error');
          }
        } catch (err) {
          this.showToast('Network error while sending message. Please try again.', 'error');
        } finally {
          form._isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.style.opacity = '1';
            submitBtn.style.cursor = 'pointer';
            submitBtn.innerHTML = originalBtnHtml;
          }
        }
      };

      if (submitBtn) {
        submitBtn.addEventListener('click', doSubmit);
      }
      form.addEventListener('submit', doSubmit);
    });
  }

  /**
   * 14. Global Navigation & Hamburger Drawer (Universal across Home & Subpages)
   */
  setupGlobalNavigation() {
    // 1. Ensure Mobile Drawer Overlay exists
    let overlay = document.getElementById('mobileDrawerOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'mobileDrawerOverlay';
      document.body.appendChild(overlay);
    }

    // 2. Ensure Mobile Drawer Container exists
    let drawer = document.getElementById('mobileDrawer');
    if (!drawer) {
      drawer = document.createElement('div');
      drawer.id = 'mobileDrawer';
      drawer.innerHTML = `
        <div class="mobileDrawerHeader">
          <h3>Kunal Tilak</h3>
          <span class="mobileDrawerClose" id="mobileDrawerClose">&times;</span>
        </div>
        <ul class="mobileDrawerNav">
          <li><a href="/index.html">Home</a></li>
          <li><a href="/index.html#press-coverage">About Kunal</a></li>
          <li><a href="/constituency-projects/index.html">Constituency Initiatives</a></li>
          <li><a href="/policy-and-parliamentary-work/index.html">In Corporation</a></li>
          <li><a href="/index.html#bjym">BJYM Youth Wing</a></li>
          <li><a href="/blogs/">Blog & Press</a></li>
          <li><a href="/index.html#videos">Gallery</a></li>
          <li><a href="https://dev.office.kunaltilak.com/track" class="kt-track-link" target="_blank" rel="noopener noreferrer">Track Complaint<span class="kt-track-arrow" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 268.832 268.832"><path d="M265.17 125.577l-80-80c-4.88-4.88-12.796-4.88-17.677 0-4.882 4.882-4.882 12.796 0 17.678l58.66 58.66H12.5c-6.903 0-12.5 5.598-12.5 12.5 0 6.903 5.597 12.5 12.5 12.5h213.654l-58.66 58.662c-4.88 4.882-4.88 12.796 0 17.678 2.44 2.44 5.64 3.66 8.84 3.66s6.398-1.22 8.84-3.66l79.997-80c4.883-4.882 4.883-12.796 0-17.678z"/></svg></span></a></li>
          <li><a href="#contact-me" style="color:#F4821E; font-weight:600;">Contact Me &rarr;</a></li>
        </ul>
      `;
      document.body.appendChild(drawer);
    }

    // 3. Normalise links inside existing drawer to root-relative paths
    const drawerNav = drawer.querySelector('.mobileDrawerNav');
    if (drawerNav) {
      const linkMap = {
        'home': '/index.html',
        'about': '/index.html#press-coverage',
        'constituency': '/constituency-projects/index.html',
        'parliament': '/policy-and-parliamentary-work/index.html',
        'corporation': '/policy-and-parliamentary-work/index.html',
        'bjym': '/index.html#bjym',
        'blog': '/blogs/',
        'gallery': '/index.html#videos'
      };

      drawerNav.querySelectorAll('a').forEach(a => {
        const text = (a.innerText || '').toLowerCase();
        Object.keys(linkMap).forEach(key => {
          if (text.includes(key)) {
            a.setAttribute('href', linkMap[key]);
          }
        });
      });

      // Remove Admin CMS link from sidebar drawer
      drawerNav.querySelectorAll('a[href*="/admin"]').forEach(a => {
        const li = a.closest('li');
        if (li) li.remove();
        else a.remove();
      });

      const existingContact = drawerNav.querySelector('a[href*="#contact-me"]');

      if (!drawerNav.querySelector('.kt-track-link, a[href*="/track"]')) {
        const trackLi = document.createElement('li');
        trackLi.innerHTML = '<a href="https://dev.office.kunaltilak.com/track" class="kt-track-link" target="_blank" rel="noopener noreferrer">Track Complaint<span class="kt-track-arrow" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 268.832 268.832"><path d="M265.17 125.577l-80-80c-4.88-4.88-12.796-4.88-17.677 0-4.882 4.882-4.882 12.796 0 17.678l58.66 58.66H12.5c-6.903 0-12.5 5.598-12.5 12.5 0 6.903 5.597 12.5 12.5 12.5h213.654l-58.66 58.662c-4.88 4.882-4.88 12.796 0 17.678 2.44 2.44 5.64 3.66 8.84 3.66s6.398-1.22 8.84-3.66l79.997-80c4.883-4.882 4.883-12.796 0-17.678z"/></svg></span></a>';
        if (existingContact && existingContact.closest('li')) {
          drawerNav.insertBefore(trackLi, existingContact.closest('li'));
        } else {
          drawerNav.appendChild(trackLi);
        }
      }

      // Normalize Contact Kunal -> Contact Me and ensure it exists
      if (existingContact) {
        existingContact.innerHTML = 'Contact Me &rarr;';
      } else {
        const contactLi = document.createElement('li');
        contactLi.innerHTML = '<a href="#contact-me" style="color:#F4821E; font-weight:600;">Contact Me &rarr;</a>';
        drawerNav.appendChild(contactLi);
      }
    }

    // 3.5. Remove any leftover Schemes Dashboard links in desktop header or subpage navbars
    document.querySelectorAll('.bannerLink a[href*="dashboard"], a[href*="dashboard/index.html"], a[href*="index.php/dashboard"]').forEach(a => {
      const li = a.closest('li');
      if (li) li.remove();
      else a.remove();
    });

    // 4. Open / Close Controllers
    const openDrawer = (e) => {
      if (e) e.preventDefault();
      drawer.classList.remove('open', 'active');
      void drawer.offsetWidth;
      drawer.classList.add('open');
      drawer.classList.add('active');
      overlay.classList.add('open');
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    };

    const closeDrawer = (e) => {
      if (e) e.preventDefault();
      drawer.classList.remove('open');
      drawer.classList.remove('active');
      overlay.classList.remove('open');
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    };

    // 4.5. Remove any duplicate old .mobileMenu button placed right beside Contact Me and ensure responsive hamburger exists
    document.querySelectorAll('.btnWrap .mobileMenu, header .btnWrap .mobileMenu').forEach(btn => {
      btn.remove();
    });

    document.querySelectorAll('.cttLvF .btnWrap, .sc-eKQWOK .btnWrap').forEach(wrap => {
      if (!wrap.querySelector('.responsiveHamburgerBtn')) {
        const ham = document.createElement('button');
        ham.type = 'button';
        ham.className = 'responsiveHamburgerBtn';
        ham.setAttribute('aria-label', 'Open menu');
        ham.innerHTML = '<span></span><span></span><span></span>';
        wrap.appendChild(ham);
      }
    });

    // 5. Bind All Menu Buttons (.mobileMenu, div.mobileMenu, .mobileMenuWrap .mobileMenu, .responsiveHamburgerBtn)
    const mobileMenuBtns = document.querySelectorAll('.sNxBf .mobileMenu, div.mobileMenu, .mobileMenuWrap .mobileMenu, .responsiveHamburgerBtn');
    mobileMenuBtns.forEach(btn => {
      btn.style.cursor = 'pointer';
      // Prevent duplicate event handlers
      btn.removeEventListener('click', openDrawer);
      btn.addEventListener('click', openDrawer);
    });

    // 6. Bind Close Button & Overlay Backdrop
    const closeBtn = drawer.querySelector('#mobileDrawerClose') || document.getElementById('mobileDrawerClose');
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    overlay.addEventListener('click', closeDrawer);

    // 7. Bind Drawer Nav Links
    if (drawerNav) {
      drawerNav.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', (e) => {
          const href = link.getAttribute('href') || '';
          closeDrawer();

          if (href.startsWith('#contact-me') || href === '#contact-me') {
            e.preventDefault();
            // Allow drawer slide-out animation to finish and body overflow to restore before scrolling
            setTimeout(() => {
              this.scrollToContact(e);
            }, 250);
          } else if (href.includes('#videos') && document.getElementById('videos')) {
            e.preventDefault();
            // Allow drawer slide-out animation and body overflow restore to settle before scrolling to Gallery
            setTimeout(() => {
              this.scrollToGallery(e);
            }, 260);
          }
        });
      });
    }

    // 8. ESC Key Handler
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });

    // 9. Tablet & Mobile Back-to-Top Floating Button
    this.setupScrollToTop();

    // 10. Right Sidebar Social Icons Brand-Color Hover Reveal
    this.setupSocialBrandHover();

    // 11. Silky YouTube-style Inertial Page Scrolling
    this.setupSmoothPageScroll();
  }

  /**
   * 16. Right Sidebar & Subpage Hero Social Icons Brand-Color Hover Reveal
   */
  setupSocialBrandHover() {
    const brandSvgs = {
      instagram: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>',
      facebook: '<svg viewBox="0 0 24 24" width="16" height="16" fill="#ffffff"><path d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.05.29-1.73 1.76-1.73z"/></svg>',
      twitter: '<svg viewBox="0 0 24 24" width="16" height="16" fill="#ffffff"><path d="M22.46 6c-.77.35-1.6.58-2.46.69a4.3 4.3 0 0 0 1.88-2.38 8.59 8.59 0 0 1-2.72 1.04 4.28 4.28 0 0 0-7.3 3.9A12.14 12.14 0 0 1 3.16 4.8a4.28 4.28 0 0 0 1.32 5.71 4.25 4.25 0 0 1-1.94-.54v.05a4.28 4.28 0 0 0 3.43 4.2 4.3 4.3 0 0 1-1.93.07 4.28 4.28 0 0 0 4 2.97A8.59 8.59 0 0 1 2 19.54 12.11 12.11 0 0 0 8.56 21.5c7.88 0 12.2-6.53 12.2-12.2 0-.19 0-.37-.01-.56A8.72 8.72 0 0 0 22.46 6z"/></svg>',
      youtube: '<svg viewBox="0 0 24 24" width="16" height="16" fill="#ffffff"><path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.6 15.62V8.38L15.88 12 9.6 15.62z"/></svg>',
      linkedin: '<svg viewBox="0 0 24 24" width="15" height="15" fill="#ffffff"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>'
    };

    document.querySelectorAll('.sNxBf .socialMedia a, .mediaSplit .media a, footer .socialMedia a').forEach(link => {
      const href = (link.getAttribute('href') || '').toLowerCase();
      const alt = (link.querySelector('img')?.getAttribute('alt') || '').toLowerCase();
      let platform = '';
      if (href.includes('instagram') || alt.includes('instagram')) platform = 'instagram';
      else if (href.includes('facebook') || alt.includes('facebook')) platform = 'facebook';
      else if (href.includes('twitter') || href.includes('x.com') || alt.includes('twitter')) platform = 'twitter';
      else if (href.includes('youtube') || alt.includes('youtube')) platform = 'youtube';
      else if (href.includes('linkedin') || alt.includes('linkedin')) platform = 'linkedin';

      if (!platform || !brandSvgs[platform]) return;
      link.classList.add('socialColorLink', `social-${platform}`);

      if (!link.querySelector('.socialBrandOverlay')) {
        const badge = document.createElement('span');
        badge.className = 'socialBrandOverlay';
        badge.setAttribute('aria-hidden', 'true');
        badge.innerHTML = brandSvgs[platform];
        link.appendChild(badge);
      }
    });
  }

  /**
   * 15. Back-to-Top Floating Button for Tablet & Mobile Viewports
   */
  setupScrollToTop() {
    let btn = document.getElementById('scrollToTopBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'scrollToTopBtn';
      btn.className = 'scrollToTopBtn';
      btn.setAttribute('aria-label', 'Scroll back to top');
      btn.setAttribute('title', 'Back to top');
      btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"></path><polyline points="5 12 12 5 19 12"></polyline></svg>';
      document.body.appendChild(btn);
    }

    const updateVisibility = () => {
      const scrollTop = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
      if (scrollTop > 280) {
        btn.classList.add('is-visible');
      } else {
        btn.classList.remove('is-visible');
      }
    };

    if (!this._scrollToTopBound) {
      this._scrollToTopBound = true;
      window.addEventListener('scroll', updateVisibility, { passive: true });
      document.addEventListener('scroll', updateVisibility, { passive: true, capture: true });
      btn.addEventListener('click', () => {
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
          window.scrollTo(0, 0);
        }
        try {
          document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {}
        try {
          document.body.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {}
        btn.blur();
      });
    }

    updateVisibility();
  }

  /**
   * 17. Silky Inertial Page Scrolling (fixes stuck scroll & adds subtle brisk glide)
   */
  setupSmoothPageScroll() {
    if (this._smoothScrollBound) return;
    if (window.location.pathname.toLowerCase().includes('/admin')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this._smoothScrollBound = true;

    const getScrollY = () => window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const getMaxScroll = () => Math.max(0, (document.documentElement.scrollHeight || document.body.scrollHeight) - window.innerHeight);

    let currentY = getScrollY();
    let targetY = currentY;
    let rafId = null;
    let lastTime = 0;
    let lastStepAt = 0;
    let lastStepTargetY = currentY;
    let easingRate = 9.5;

    const hasInnerScrollableAncestor = (el, deltaY) => {
      let node = el;
      while (node && node !== document.body && node !== document.documentElement) {
        if (node.nodeType === 1) {
          const tag = node.tagName;
          if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
          const style = window.getComputedStyle(node);
          const overflowY = style.overflowY;
          if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 2) {
            const atBottom = deltaY > 0 && node.scrollTop + node.clientHeight >= node.scrollHeight - 2;
            const atTop = deltaY < 0 && node.scrollTop <= 2;
            if (!atBottom && !atTop) return true;
          }
        }
        node = node.parentElement;
      }
      return false;
    };

    const tick = (now) => {
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.35) {
        lastStepAt = performance.now();
        lastStepTargetY = Math.round(targetY);
        window.scrollTo({ top: lastStepTargetY, behavior: 'instant' });
        currentY = lastStepTargetY;
        rafId = null;
        lastTime = 0;
        return;
      }

      // Continuous silky deceleration (~9.5 rad/s for mouse wheel, ~18 rad/s for precision trackpad)
      const factor = 1 - Math.exp(-easingRate * dt);
      currentY += diff * factor;
      lastStepAt = performance.now();
      lastStepTargetY = currentY;
      window.scrollTo({ top: currentY, behavior: 'instant' });
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('wheel', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
      if (document.body.style.overflow === 'hidden') return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      const maxScroll = getMaxScroll();
      if (maxScroll <= 0) return;

      if (hasInnerScrollableAncestor(e.target, e.deltaY)) return;

      let pixelDelta = e.deltaY;
      if (e.deltaMode === 1) pixelDelta *= 34;
      else if (e.deltaMode === 2) pixelDelta *= window.innerHeight * 0.85;

      const isPrecisionMicroDelta = e.deltaMode === 0 && Math.abs(e.deltaY) < 28;
      easingRate = isPrecisionMicroDelta ? 18.0 : 9.5;
      const speedGain = isPrecisionMicroDelta ? 1.0 : 1.15;
      pixelDelta *= speedGain;

      const liveY = getScrollY();
      if (!rafId) {
        currentY = liveY;
        targetY = liveY;
      }

      // Let bounds settle cleanly
      const nextTarget = Math.max(0, Math.min(maxScroll, targetY + pixelDelta));
      if (nextTarget === targetY && (liveY <= 0 || liveY >= maxScroll - 1)) return;

      e.preventDefault();
      targetY = nextTarget;
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    }, { passive: false });

    // Sync immediately only if scrollbar drag, anchor jump, or keyboard navigation changes scrollY externally
    window.addEventListener('scroll', () => {
      const liveY = getScrollY();
      const recentlyStepped = (performance.now() - lastStepAt) < 85;
      if (recentlyStepped && Math.abs(liveY - lastStepTargetY) <= 60) {
        return;
      }
      if (rafId && (!recentlyStepped || Math.abs(liveY - currentY) > 120)) {
        cancelAnimationFrame(rafId);
        rafId = null;
        lastTime = 0;
      }
      if (!rafId) {
        currentY = liveY;
        targetY = liveY;
      }
    }, { passive: true });
  }
}

// Global Singleton
window.uiRenderers = new UIRenderers();
