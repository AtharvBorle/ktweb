/**
 * Core Application Bootstrapper
 * Dynamically updates all pages with centralized CMS data
 */

document.addEventListener('DOMContentLoaded', async () => {
  if (!window.apiService || !window.uiRenderers) {
    console.error('API service or UI Renderers not initialized');
    return;
  }

  // 1. Fetch live CMS content from API
  const result = await window.apiService.getContent();
  if (!result.success || !result.data) {
    console.warn('Could not load live content from API, keeping static layout');
    return;
  }

  const data = result.data;
  window.uiRenderers.state.data = data;

  // 2. Render Core Profile, Header, Footer & Section Visibility across all pages
  window.uiRenderers.renderCandidateProfile(data.settings);
  window.uiRenderers.renderHeroSection(data.hero, data.settings);
  window.uiRenderers.renderOrganizationSection(data.organization, data.settings);

  // 3. Render Common Home & Subpage Sections
  window.uiRenderers.renderKeyHighlights(data.keyHighlights, data.settings);
  window.uiRenderers.renderMeetKunal(data.meetKunal, data.settings);
  window.uiRenderers.renderMainInitiatives(data.initiatives, data.settings);
  window.uiRenderers.renderInitiativePillars(data.initiativePillars);
  window.uiRenderers.renderGallery(data.gallery);
  window.uiRenderers.renderReportCards(data.reportCards, data.hero);
  window.uiRenderers.renderBlogs(data.blogs);
  window.uiRenderers.renderFooterLinks(data.initiativePillars);

  // 4. Subpage Detection & Dedicated Renderers
  const path = window.location.pathname.toLowerCase();

  // Dynamic Universal /initiatives/:slug Template Handler
  if (path.includes('/initiatives/')) {
    const slug = path.split('/initiatives/')[1].replace(/\/index\.html$/, '').replace(/\/$/, '');
    if (slug && !document.querySelector('.efEiml')) {
      window.location.replace(`/initiatives/?category=${encodeURIComponent(slug)}`);
      return;
    }
    window.uiRenderers.renderDynamicInitiativePage(slug, data);
  } else {
    // Dynamic Subpage Intro Header Text (for legacy subpages if directly loaded)
    window.uiRenderers.renderSubpageIntro(data.initiativePillars, path);

    if (path.includes('education')) {
      window.uiRenderers.renderSectorSubpage('education', data.sectorInitiatives, data.settings);
    } else if (path.includes('health')) {
      window.uiRenderers.renderSectorSubpage('health', data.sectorInitiatives, data.settings);
    } else if (path.includes('infrastructure-transport-mobility') || path.includes('infrastructure')) {
      window.uiRenderers.renderSectorSubpage('infrastructure', data.sectorInitiatives, data.settings);
    } else if (path.includes('sports')) {
      window.uiRenderers.renderSectorSubpage('sports', data.sectorInitiatives, data.settings);
    } else if (path.includes('labour')) {
      window.uiRenderers.renderSectorSubpage('labour', data.sectorInitiatives, data.settings);
    } else if (path.includes('security')) {
      window.uiRenderers.renderSectorSubpage('security', data.sectorInitiatives, data.settings);
    } else if (path.includes('policy-and-parliamentary-work')) {
      window.uiRenderers.renderParliamentSubpage(data.parliamentItems, data.settings);
    } else if (path.includes('constituency-projects')) {
      window.uiRenderers.renderProjectsSubpage(data.constituencyProjects, data.settings);
    }
  }

  // 5. Contact Form and Global Navigation
  window.uiRenderers.setupContactModal();
  window.uiRenderers.setupGlobalNavigation();

  // 6. Master Section Visibility Enforcement
  if (data.settings && data.settings.sectionVisibility) {
    window.uiRenderers.applySectionVisibility(data.settings.sectionVisibility);
  }

  // 7. Additive Scroll-Triggered Reveal Animations
  if (typeof initAdditiveScrollReveal === 'function') {
    requestAnimationFrame(() => initAdditiveScrollReveal());
  }
});

/**
 * Isolated Additive Scroll Reveal (does not alter existing functions or animations)
 */
function initAdditiveScrollReveal() {
  if (window.__ktScrollRevealInit) return;
  if (window.location.pathname.toLowerCase().includes('/admin')) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof IntersectionObserver === 'undefined') return;
  window.__ktScrollRevealInit = true;

  const isVisibleSection = (el) => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  };

  const addGroup = (selector, variant = '', staggerMs = 0, maxStagger = 5) => {
    const nodes = document.querySelectorAll(selector);
    let visibleIdx = 0;
    nodes.forEach((el) => {
      if (!isVisibleSection(el)) return;
      const hostSec = el.closest('section, footer');
      if (hostSec && !isVisibleSection(hostSec)) return;
      if (el.dataset.ktRevealBound === '1') return;
      el.dataset.ktRevealBound = '1';

      const rect = el.getBoundingClientRect();
      // Keep above-the-fold and already-passed elements visible without delay
      if (rect.top < window.innerHeight * 0.92) {
        return;
      }

      el.classList.add('kt-scroll-reveal');
      if (variant) el.classList.add(variant);
      if (staggerMs > 0) {
        const delay = Math.min(visibleIdx, maxStagger) * staggerMs;
        el.style.setProperty('--kt-reveal-delay', `${delay}ms`);
        visibleIdx += 1;
      }
    });
  };

  addGroup('.dnnknw .left h2, .dnnknw .left .imgWrap', 'kt-reveal-left', 90, 2);
  addGroup('.dnnknw .right', 'kt-reveal-right', 0, 1);

  addGroup('#press-coverage .left', 'kt-reveal-left', 0, 1);
  addGroup('#press-coverage .right', 'kt-reveal-right', 0, 1);

  addGroup('#bengaluru h2, #bengaluru .up, #bengaluru .sliderWrapper', '', 80, 3);

  addGroup('#bjym .leftTop, #bjym .leftBottom .content', 'kt-reveal-left', 90, 2);
  addGroup('#bjym .TSimage img', 'kt-reveal-scale', 0, 1);
  addGroup('#bjym .bjymRight .content', 'kt-reveal-right', 90, 2);

  addGroup('#videos h2, #videos .sliderWrapper', '', 90, 2);

  addGroup('#myBlog .left h2', '', 0, 1);
  addGroup('#myBlog .initiativesCol .content', 'kt-reveal-scale', 55, 6);

  addGroup('#reportCardId .theWrap, #reportCardId .report h4, #reportCardId .reportCardWrapper', '', 85, 3);

  addGroup('#contact-me .left h2', 'kt-reveal-left', 0, 1);
  addGroup('#contact-me .getInTouch, #contact-me .letsTalk', 'kt-reveal-right', 90, 2);

  addGroup('footer .top, footer .bottom', '', 90, 2);
  addGroup('.eduOtherTopicsSection', '', 0, 1);

  document.documentElement.classList.add('kt-scroll-anim-ready');

  const revealEl = (el) => {
    if (!el || el.classList.contains('is-revealed')) return;
    el.classList.add('is-revealed');
    const delayMs = parseFloat(el.style.getPropertyValue('--kt-reveal-delay')) || 0;
    setTimeout(() => {
      el.classList.remove('kt-scroll-reveal', 'kt-reveal-left', 'kt-reveal-right', 'kt-reveal-scale', 'is-revealed');
      el.style.removeProperty('--kt-reveal-delay');
    }, 760 + delayMs);
  };

  const targets = Array.from(document.querySelectorAll('.kt-scroll-reveal'));
  if (!targets.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight * 0.96) {
        revealEl(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.08,
    rootMargin: '0px 0px -30px 0px'
  });

  targets.forEach((el) => observer.observe(el));

  // Fallback sweep during fast scrolling so no section stays unrevealed
  let scrollSweepQueued = false;
  const sweepVisible = () => {
    scrollSweepQueued = false;
    const remaining = document.querySelectorAll('.kt-scroll-reveal:not(.is-revealed)');
    if (!remaining.length) {
      window.removeEventListener('scroll', onScrollSweep);
      return;
    }
    remaining.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        revealEl(el);
        observer.unobserve(el);
      }
    });
  };

  const onScrollSweep = () => {
    if (!scrollSweepQueued) {
      scrollSweepQueued = true;
      requestAnimationFrame(sweepVisible);
    }
  };

  window.addEventListener('scroll', onScrollSweep, { passive: true });
}

// =========================================================================
// LIGHTWEIGHT GPU SVG LOTUS OPENING LOADER (HOMEPAGE INITIAL ENTRY ONLY)
// =========================================================================
(function initOpeningLoader() {
  const loader = document.getElementById('ktSiteLoader');
  if (!loader) return;

  const hash = (window.location.hash || '').toLowerCase();
  if (hash && hash !== '#' && hash !== '#top') {
    document.documentElement.classList.remove('kt-loader-active');
    loader.classList.add('is-done');
    loader.setAttribute('aria-hidden', 'true');
    return;
  }

  const MIN_SHOW_MS = 3350;
  const MAX_WAIT_MS = 4350;
  const startTime = performance.now();
  let closed = false;
  let minTimer = null;
  let maxTimer = null;
  let exitTimer = null;
  let rafId = 0;
  let pendingX = 0;
  let pendingY = 0;
  let vw = window.innerWidth || 1;
  let vh = window.innerHeight || 1;

  const updateBounds = () => {
    vw = window.innerWidth || 1;
    vh = window.innerHeight || 1;
  };

  const applyParallax = () => {
    rafId = 0;
    if (closed) return;
    loader.style.setProperty('--mx', pendingX.toFixed(3));
    loader.style.setProperty('--my', pendingY.toFixed(3));
  };

  const onPointerMove = (e) => {
    if (closed) return;
    pendingX = Math.max(-1, Math.min(1, (e.clientX / vw - 0.5) * 2));
    pendingY = Math.max(-1, Math.min(1, (e.clientY / vh - 0.5) * 2));
    if (!rafId) rafId = requestAnimationFrame(applyParallax);
  };

  const dismissLoader = () => {
    if (closed) return;
    closed = true;

    clearTimeout(minTimer);
    clearTimeout(maxTimer);
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', updateBounds);

    document.documentElement.classList.remove('kt-loader-active');
    loader.classList.add('is-exiting');
    loader.setAttribute('aria-hidden', 'true');

    exitTimer = setTimeout(() => {
      loader.classList.add('is-done');
      loader.style.display = 'none';
    }, 980);
  };

  const scheduleReadyDismiss = () => {
    if (closed) return;
    const elapsed = performance.now() - startTime;
    const remaining = Math.max(0, MIN_SHOW_MS - elapsed);
    clearTimeout(minTimer);
    minTimer = setTimeout(dismissLoader, remaining);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      dismissLoader();
    }
  };

  loader.addEventListener('click', dismissLoader);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', updateBounds, { passive: true });

  if (document.readyState === 'complete') {
    scheduleReadyDismiss();
  } else {
    window.addEventListener('load', scheduleReadyDismiss, { once: true });
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(scheduleReadyDismiss, 250);
    }, { once: true });
  }

  // Hard fail-safe so the overlay can never stay stuck
  maxTimer = setTimeout(() => {
    clearTimeout(exitTimer);
    dismissLoader();
  }, MAX_WAIT_MS);
})();

// =========================================================================
// TOP WEBSITE SCROLL COMPLETION STATUS BAR (ALL PUBLIC PAGES)
// =========================================================================
(function initScrollProgressBar() {
  if (window.__ktScrollProgressInit) return;
  if (window.location.pathname.toLowerCase().includes('/admin')) return;
  window.__ktScrollProgressInit = true;

  const mount = () => {
    if (!document.body || document.getElementById('ktScrollProgress')) return;

    const track = document.createElement('div');
    track.id = 'ktScrollProgress';
    track.className = 'kt-scroll-progress';
    track.setAttribute('aria-hidden', 'true');

    const bar = document.createElement('div');
    bar.className = 'kt-scroll-progress-bar';
    track.appendChild(bar);
    document.body.appendChild(track);

    let rafPending = false;
    const renderProgress = () => {
      rafPending = false;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || document.body.scrollTop || 0;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
      bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const queueRender = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(renderProgress);
    };

    window.addEventListener('scroll', queueRender, { passive: true });
    window.addEventListener('resize', queueRender, { passive: true });
    window.addEventListener('load', queueRender, { once: true });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(queueRender);
      ro.observe(document.documentElement);
    }

    renderProgress();
  };

  if (document.body) {
    mount();
  } else {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  }
})();

// =========================================================================
// SLIDING ORANGE HOVER INDICATOR DOT (HERO DESKTOP SIDEBAR NAV)
// =========================================================================
(function initSlidingOrangeNavDot() {
  if (window.__ktSlidingNavDotInit) return;
  if (window.location.pathname.toLowerCase().includes('/admin')) return;
  window.__ktSlidingNavDotInit = true;

  const setup = () => {
    const navList =
      document.querySelector('.bannerLink ul, .hero-nav-list') ||
      Array.from(document.querySelectorAll('ul')).find(
        (ul) => !ul.classList.contains('mobileDrawerNav') && /TRACK\s*COMPLAINT/i.test(ul.textContent || '')
      );
    if (!navList || navList.querySelector('.oj-sliding-nav-dot')) return;

    const getItems = () => Array.from(navList.querySelectorAll('a, button'));
    const isTrackItem = (el) =>
      el.classList.contains('kt-track-link') || /TRACK\s*COMPLAINT/i.test((el.textContent || '').trim());

    let items = getItems();
    if (!items.length) return;

    let activeEl =
      items.find(
        (el) =>
          !isTrackItem(el) &&
          (el.classList.contains('active') ||
            el.querySelector('.nav-active-dot') ||
            /^\s*HOME\s*$/i.test(el.textContent || ''))
      ) || items.find((el) => !isTrackItem(el)) || items[0];

    navList.querySelectorAll('.nav-active-dot').forEach((oldDot) => {
      oldDot.style.display = 'none';
    });

    navList.classList.add('oj-sliding-nav-ready');
    navList.style.position = 'relative';

    const dot = document.createElement('span');
    dot.className = 'oj-sliding-nav-dot';
    dot.setAttribute('aria-hidden', 'true');
    navList.prepend(dot);

    const moveDotTo = (targetEl) => {
      if (!targetEl || isTrackItem(targetEl) || !navList.contains(targetEl)) return;
      const listRect = navList.getBoundingClientRect();
      const itemRect = targetEl.getBoundingClientRect();
      if (!listRect.height || !itemRect.height) return;
      const dotHalf = (dot.offsetHeight || 11) / 2;
      const offsetY = itemRect.top - listRect.top + itemRect.height / 2 - dotHalf;
      dot.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
      getItems().forEach((el) => el.classList.remove('oj-nav-dot-target'));
      targetEl.classList.add('oj-nav-dot-target');
    };

    const reposition = () => moveDotTo(activeEl);

    reposition();
    requestAnimationFrame(reposition);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(reposition);
    }

    items.forEach((el) => {
      el.addEventListener('mouseenter', () => {
        if (!isTrackItem(el)) moveDotTo(el);
      });
      el.addEventListener('focus', () => {
        if (!isTrackItem(el)) moveDotTo(el);
      });
      el.addEventListener('click', () => {
        if (!isTrackItem(el)) activeEl = el;
      });
    });

    navList.addEventListener('mouseleave', reposition);
    window.addEventListener('resize', reposition, { passive: true });
    window.addEventListener('load', reposition, { once: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  } else {
    setup();
  }
})();
