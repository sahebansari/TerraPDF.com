/**
 * TerraPDF.com — Main JavaScript
 * Handles interactive features: copy buttons, mobile menu, smooth scroll
 */

(function() {
  'use strict';

  // ===========================
  // Copy Button Functionality
  // ===========================
  function initCopyButtons() {
    document.addEventListener('click', async function(e) {
      const button = e.target.closest('.copy-btn, .copy-code-btn, [data-copy], [data-copy-target]');
      if (!button) return;

      e.preventDefault();

      const targetId = button.getAttribute('data-copy') || button.getAttribute('href');
      let textToCopy = '';

      // Auto-generated code-block buttons live inside their <pre>: read that
      // block directly instead of going through an id.
      const targetSelector = button.getAttribute('data-copy-target');
      const ownCode = button.classList.contains('copy-code-btn')
        ? button.closest('pre')?.querySelector('code')
        : null;
      if (ownCode) {
        textToCopy = ownCode.textContent.trim();
      } else if (targetSelector) {
        let targetEl = null;
        try { targetEl = document.querySelector(targetSelector); } catch (err) { /* invalid selector */ }
        if (targetEl) {
          textToCopy = targetEl.textContent.trim();
        }
      } else if (targetId && targetId.startsWith('#')) {
        // Copy from element with matching ID
        let targetEl = null;
        try { targetEl = document.querySelector(targetId); } catch (err) { /* invalid selector */ }
        if (targetEl) {
          textToCopy = targetEl.textContent.trim();
        }
      } else {
        // Copy button's code instance (inline code block)
        const codeEl = button.closest('pre')?.querySelector('code') ||
                      button.closest('.install-box')?.querySelector('code');
        if (codeEl) {
          textToCopy = codeEl.textContent.trim();
        }
      }

      if (!textToCopy) {
        console.warn('No content found to copy');
        return;
      }

      try {
        await navigator.clipboard.writeText(textToCopy);
        showCopyFeedback(button, 'Copied!');
      } catch (err) {
        console.error('Copy failed:', err);
        // Fallback for older browsers
        fallbackCopy(textToCopy, button);
      }
    });
  }

  // ===========================
  // Sample Page Modals
  // ===========================
  function initSampleModals() {
    const openButtons = document.querySelectorAll('[data-sample-modal-open]');
    if (!openButtons.length) return;

    let activeModal = null;
    let lastFocused = null;
    const sampleCodeCache = new Map();

    async function loadSampleCode() {
      const output = document.querySelector('#sample-code-output');
      if (!output) return;

      const sourceUrl = output.getAttribute('data-sample-code-src');
      const inlineSource = output.textContent.trim();

      if (inlineSource && !inlineSource.startsWith('// Loading') && !inlineSource.startsWith('// Unable')) {
        sampleCodeCache.set(sourceUrl, inlineSource);
        return;
      }

      if (!sourceUrl) {
        setSampleCode(output, '// No sample source file configured for this page.');
        return;
      }

      if (sampleCodeCache.has(sourceUrl)) {
        setSampleCode(output, sampleCodeCache.get(sourceUrl));
        return;
      }

      setSampleCode(output, '// Loading sample source code...');

      try {
        const response = await fetch(sourceUrl, { cache: 'force-cache' });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const source = await response.text();
        sampleCodeCache.set(sourceUrl, source);
        setSampleCode(output, source);
      } catch (err) {
        console.error('Sample source code load failed:', err);
        setSampleCode(output, `// Unable to load sample source code from ${sourceUrl}.`);
      }
    }

    function setSampleCode(output, source) {
      output.textContent = source;

      if (typeof hljs !== 'undefined') {
        delete output.dataset.highlighted;
        hljs.highlightElement(output);
      }
    }

    // While a dialog is open, make everything outside it inert. A keydown
    // handler alone can't trap focus once it moves into the PDF <iframe>
    // (its key events never reach this document), so inert is what actually
    // keeps Tab from escaping to the page behind the dialog.
    let inertedEls = [];

    function inertOutside(modal) {
      for (let node = modal; node && node !== document.body; node = node.parentElement) {
        for (const sibling of node.parentElement.children) {
          if (sibling !== node && !sibling.inert && sibling.tagName !== 'SCRIPT') {
            sibling.inert = true;
            inertedEls.push(sibling);
          }
        }
      }
    }

    function restoreInert() {
      inertedEls.forEach(el => { el.inert = false; });
      inertedEls = [];
    }

    function openModal(modal) {
      if (!modal) return;

      if (modal.id === 'sample-code-modal') {
        loadSampleCode();
      }

      lastFocused = document.activeElement;
      activeModal = modal;
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('sample-modal-open');
      inertOutside(modal);

      const firstFocusable = modal.querySelector('button, a, iframe, [tabindex]:not([tabindex="-1"])');
      if (firstFocusable) {
        firstFocusable.focus();
      }
    }

    function closeModal(modal) {
      const targetModal = modal || activeModal;
      if (!targetModal) return;

      targetModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('sample-modal-open');
      restoreInert();
      activeModal = null;

      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    openButtons.forEach(button => {
      button.addEventListener('click', function() {
        const modal = document.getElementById(this.getAttribute('data-sample-modal-open'));
        openModal(modal);
      });
    });

    document.querySelectorAll('[data-sample-modal-close]').forEach(button => {
      button.addEventListener('click', function() {
        closeModal(this.closest('.sample-modal'));
      });
    });

    document.addEventListener('keydown', function(e) {
      if (!activeModal) return;
      if (e.key === 'Escape') {
        closeModal(activeModal);
        return;
      }
      if (e.key !== 'Tab') return;

      // Keep Tab / Shift+Tab inside the open dialog.
      const focusable = Array.from(activeModal.querySelectorAll(
        'button:not([disabled]), a[href], iframe, [tabindex]:not([tabindex="-1"])'
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!activeModal.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  // Fallback copy method for browsers without Clipboard API
  function fallbackCopy(text, button) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();

    try {
      document.execCommand('copy');
      showCopyFeedback(button, 'Copied!');
    } catch (err) {
      console.error('Fallback copy failed:', err);
      showCopyFeedback(button, 'Failed');
    }

    document.body.removeChild(textarea);
  }

  // Show temporary feedback message on button
  function showCopyFeedback(button, message) {
    // Remember the real label once, so rapid repeat clicks can't capture the
    // temporary "Copied!" text as the original.
    if (button.dataset.originalLabel === undefined) {
      button.dataset.originalLabel = button.textContent;
    }
    button.textContent = message;
    button.classList.add('copied');

    clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(() => {
      button.textContent = button.dataset.originalLabel;
      delete button.dataset.originalLabel;
      button.classList.remove('copied');
    }, 2000);
  }

  // ===========================
  // Theme Toggle
  // ===========================
  function initThemeToggle() {
    const toggle = document.getElementById('theme-toggle');
    const icon = toggle?.querySelector('.theme-toggle-icon');
    if (!toggle || !icon) return;

    function applyState(theme) {
      icon.textContent = theme === 'dark' ? '☀️' : '🌙';
      toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }

    // theme.js already set data-theme on <html> before this script ran
    applyState(document.documentElement.getAttribute('data-theme'));

    toggle.addEventListener('click', function () {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('terrapdf-theme', next); } catch (err) { /* storage blocked */ }
      applyState(next);
    });

    // Keep an unmodified toggle in sync with OS-level theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      try { if (localStorage.getItem('terrapdf-theme')) return; } catch (err) { /* storage blocked */ }
      const theme = e.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', theme);
      applyState(theme);
    });
  }

  // ===========================
  // Mobile Menu Toggle
  // ===========================
  function initMobileMenu() {
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    const navLinks = document.querySelector('.nav-links');

    if (!menuToggle || !navLinks) return;

    // Toggle menu on button click
    menuToggle.addEventListener('click', function() {
      const isExpanded = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', !isExpanded);
      navLinks.classList.toggle('active');
    });

    // Close menu when clicking a link (mobile UX)
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Close menu when clicking outside
    document.addEventListener('click', function(e) {
      if (!menuToggle.contains(e.target) && !navLinks.contains(e.target)) {
        navLinks.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Close menu on Escape key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && navLinks.classList.contains('active')) {
        navLinks.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.focus();
      }
    });
  }

  // ===========================
  // Documentation Sidebar Toggle (mobile)
  // ===========================
  function initDocsSidebar() {
    const sidebarToggle = document.querySelector('.docs-sidebar-toggle');
    const sidebar = document.querySelector('.docs-sidebar');

    if (!sidebarToggle || !sidebar) return;

    sidebarToggle.addEventListener('click', function() {
      const isExpanded = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', !isExpanded);
      sidebar.classList.toggle('active');
    });

    // Close sidebar when a link is chosen (mobile UX)
    sidebar.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        sidebar.classList.remove('active');
        sidebarToggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Close sidebar when clicking outside
    document.addEventListener('click', function(e) {
      if (!sidebarToggle.contains(e.target) && !sidebar.contains(e.target)) {
        sidebar.classList.remove('active');
        sidebarToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Close sidebar on Escape key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
        sidebarToggle.setAttribute('aria-expanded', 'false');
        sidebarToggle.focus();
      }
    });
  }

  // ===========================
  // Smooth Scrolling
  // ===========================
  function initSmoothScroll() {
    // Handle all anchor links with hash
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const targetId = this.getAttribute('href');
        if (targetId === '#') return;

        const targetEl = document.querySelector(targetId);
        if (targetEl) {
          e.preventDefault();
          targetEl.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });

          // Update URL without triggering scroll
          history.pushState(null, '', targetId);
        }
      });
    });
  }

  // ===========================
  // Keyboard Navigation
  // ===========================
  function initKeyboardNav() {
    // Add visible focus styles for keyboard users
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Tab') {
        document.body.classList.add('keyboard-nav');
      }
    });

    document.addEventListener('mousedown', function() {
      document.body.classList.remove('keyboard-nav');
    });

    // Trap focus in the mobile menu while it is open. One delegated listener,
    // registered once, instead of new ones on every menu open.
    const navLinks = document.querySelector('.nav-links');
    if (navLinks) {
      navLinks.addEventListener('keydown', function(e) {
        if (e.key !== 'Tab' || !navLinks.classList.contains('active')) return;
        const links = navLinks.querySelectorAll('a');
        if (!links.length) return;
        const first = links[0];
        const last = links[links.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      });
    }
  }

  // ===========================
  // Scroll to Top Button
  // ===========================
  function initScrollToTop() {
    // Create scroll-to-top button
    const scrollBtn = document.createElement('button');
    scrollBtn.className = 'scroll-to-top';
    scrollBtn.setAttribute('aria-label', 'Scroll to top');
    scrollBtn.innerHTML = '↑';
    document.body.appendChild(scrollBtn);

    // Show/hide button based on scroll position
    window.addEventListener('scroll', function() {
      if (window.pageYOffset > 300) {
        scrollBtn.classList.add('visible');
      } else {
        scrollBtn.classList.remove('visible');
      }
    }, { passive: true });

    // Scroll to top on click
    scrollBtn.addEventListener('click', function() {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  // ===========================
  // Code Block Actions
  // ===========================
  function initCodeBlocks() {
    // Add copy button to each code block if not present
    document.querySelectorAll('pre code').forEach(codeBlock => {
      // The sample-code modal already has its own "Copy Code" button in its
      // toolbar (a sibling of <pre>, so the .copy-code-btn check below can't
      // see it) — skip it to avoid a redundant button floating over the code.
      if (codeBlock.id === 'sample-code-output') return;

      const pre = codeBlock.parentElement;
      if (!pre.querySelector('.copy-code-btn')) {
        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-code-btn';
        copyBtn.setAttribute('aria-label', 'Copy code');
        copyBtn.textContent = 'Copy';
        pre.appendChild(copyBtn);
      }
    });
  }

  // ===========================
  // Docs "On this page" outline: highlight the section being read
  // ===========================
  function initDocsToc() {
    const toc = document.querySelector('.docs-toc');
    if (!toc) return;

    const byHeading = new Map();
    toc.querySelectorAll('a[href^="#"]').forEach(link => {
      const heading = document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
      if (heading) byHeading.set(heading, link);
    });
    if (!byHeading.size) return;

    const headings = Array.from(byHeading.keys());
    let current = null;
    let ticking = false;

    function update() {
      ticking = false;
      let active = null;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= 120) active = heading; else break;
      }
      const link = active ? byHeading.get(active) : null;
      if (link === current) return;
      if (current) current.classList.remove('active');
      current = link;
      if (current) current.classList.add('active');
    }

    window.addEventListener('scroll', function() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // ===========================
  // Samples: filter cards by level
  // ===========================
  function initSampleFilters() {
    const bar = document.querySelector('.sample-filters');
    if (!bar) return;
    bar.hidden = false; // hidden by default so the page is complete without JS

    const cards = Array.from(document.querySelectorAll('.sample-card[data-level]'));
    bar.addEventListener('click', function(e) {
      const button = e.target.closest('button[data-filter]');
      if (!button) return;
      bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      const filter = button.dataset.filter;
      cards.forEach(card => { card.hidden = filter !== 'all' && card.dataset.level !== filter; });
    });
  }

  // ===========================
  // Initialize Everything
  // ===========================
   function init() {
     initThemeToggle();
     initCopyButtons();
     initMobileMenu();
     initDocsSidebar();
     initSmoothScroll();
     initKeyboardNav();
     initScrollToTop();
     initCodeBlocks();
     initSampleModals();
     initSyntaxHighlighting();
     initDocsToc();
     initSampleFilters();
   }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ===========================
  // Syntax Highlighting (Highlight.js)
  // ===========================
  function initSyntaxHighlighting() {
    if (typeof hljs === 'undefined') return;

    // Highlighting every block up front blocks the main thread on pages with
    // many code samples (the features page has dozens). Highlight each block
    // when it is about to scroll into view instead.
    const blocks = Array.from(document.querySelectorAll('pre code:not([data-highlighted])'));
    if (!blocks.length) return;

    if (!('IntersectionObserver' in window)) {
      blocks.forEach(block => hljs.highlightElement(block));
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        hljs.highlightElement(entry.target);
      });
    }, { rootMargin: '600px 0px' });

    blocks.forEach(block => observer.observe(block));
  }

})();
