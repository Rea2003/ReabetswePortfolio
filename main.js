/* ============================================================
   REABETSWE MATAKE PORTFOLIO | INTERACTIONS
   Loading screen, fade-ups, stat zoom, photo wipes,
   theme toggle, progress line, % left, back to top.
   ============================================================ */

(function () {
  "use strict";

  var hasIO = "IntersectionObserver" in window;

  /* ============================================================
     PAGE CHROME: theme toggle, "% left" readout, progress line,
     back to top. Small floating controls, not a navigation bar.
     ============================================================ */

  var progressLine = document.querySelector(".pg-line i");
  var leftPill = document.querySelector(".pg-left");
  var topBtn = document.querySelector(".to-top");
  var themeBtn = document.querySelector(".theme-btn");

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }
  function paintThemeBtn() {
    var dark = currentTheme() === "dark";
    themeBtn.innerHTML = dark ? "&#9728; Light" : "&#9790; Dark";
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }
  themeBtn.addEventListener("click", function () {
    var next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("rp-theme", next); } catch (e) {}
    paintThemeBtn();
  });
  paintThemeBtn();

  topBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  var chromeTicking = false;
  function updateChrome() {
    chromeTicking = false;
    var doc = document.documentElement;
    var max = Math.max(1, doc.scrollHeight - window.innerHeight);
    var frac = Math.min(1, Math.max(0, window.scrollY / max));
    if (progressLine) progressLine.style.transform = "scaleX(" + frac + ")";
    if (leftPill) leftPill.textContent = Math.round((1 - frac) * 100) + "% left";
    topBtn.classList.toggle("show", window.scrollY > window.innerHeight * 1.2);
  }
  window.addEventListener("scroll", function () {
    if (!chromeTicking) { chromeTicking = true; requestAnimationFrame(updateChrome); }
  }, { passive: true });
  window.addEventListener("resize", updateChrome);
  updateChrome();

  /* ============================================================
     ANIMATIONS
     ============================================================ */

  if (hasIO) {
    /* fade-up: once per element, fired a fifth of the way up the
       screen so you actually SEE the animation happen */
    var fadeIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          fadeIO.unobserve(en.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -22% 0px" });
    document.querySelectorAll(".fade-up").forEach(function (n) { fadeIO.observe(n); });

    /* stat numbers: zoom settle, once per tile */
    var statIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.querySelectorAll(".stat-num").forEach(function (n, i) {
            setTimeout(function () { n.classList.add("in"); }, i * 120);
          });
          statIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.35 });
    document.querySelectorAll(".tile-stat").forEach(function (n) { statIO.observe(n); });
  } else {
    document.querySelectorAll(".fade-up, .stat-num").forEach(function (n) { n.classList.add("in"); });
  }

  /* ---------- group photo wipe ----------
     Photo tiles wipe as a GROUP (the stats grid is one group).
     Nothing wipes until every original photo in the group has
     been on screen: scrolling down, the group wipes only once
     its bottom row has fully entered the viewport. Scrolling
     back up, it wipes back once you return to the top of the
     group. In between, it holds its state. */

  var wipeGroups = [];
  document.querySelectorAll(".stats-grid").forEach(function (grid) {
    var tiles = grid.querySelectorAll(".watch-wipe");
    if (tiles.length) wipeGroups.push({ el: grid, tiles: tiles });
  });

  var wipeLastY = window.scrollY;
  var wipeTicking = false;

  function updateWipes() {
    wipeTicking = false;
    var y = window.scrollY;
    var dir = y > wipeLastY ? 1 : (y < wipeLastY ? -1 : 0);
    wipeLastY = y;
    if (dir === 0) return;
    var vh = window.innerHeight;
    wipeGroups.forEach(function (g) {
      var r = g.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return; /* off screen, hold state */
      if (dir === 1 && r.bottom <= vh * 0.92) {
        g.tiles.forEach(function (t) { t.classList.add("wiped"); });
      } else if (dir === -1 && r.top >= -vh * 0.02) {
        g.tiles.forEach(function (t) { t.classList.remove("wiped"); });
      }
    });
  }

  window.addEventListener("scroll", function () {
    if (!wipeTicking) {
      wipeTicking = true;
      requestAnimationFrame(updateWipes);
    }
  }, { passive: true });

  /* ============================================================
     LOADING SCREEN
     Lifts once the hero image and every photo have loaded.
     Scrolling is locked until then. Hard safety timeout so it
     can never trap the page.
     ============================================================ */

  var loaderEl = document.getElementById("loader");
  var heroHint = document.querySelector(".hero-scroll-hint");
  var heroImg = document.getElementById("hero-img");
  var revealed = false;

  function revealPage() {
    if (revealed) return;
    revealed = true;
    document.body.classList.remove("loading");
    if (loaderEl) {
      loaderEl.classList.add("done");
      setTimeout(function () {
        if (loaderEl && loaderEl.parentNode) loaderEl.parentNode.removeChild(loaderEl);
      }, 800);
    }
  }

  /* absolute cap so a broken file or dead connection can never
     trap you behind the loading screen */
  setTimeout(revealPage, 15000);

  function heroReady() {
    if (heroHint && heroHint.classList.contains("wait")) {
      heroHint.classList.remove("wait");
      heroHint.textContent = "scroll";
    }
  }

  function whenAllImagesDone(cb) {
    var imgs = [].slice.call(document.querySelectorAll("img"));
    var remaining = 0;
    var done = false;
    function finish() { if (!done) { done = true; cb(); } }
    imgs.forEach(function (im) {
      if (!im.getAttribute("src") || im.complete) return;
      remaining++;
      function onSettled() {
        im.removeEventListener("load", onSettled);
        im.removeEventListener("error", onSettled);
        if (--remaining <= 0) finish();
      }
      im.addEventListener("load", onSettled);
      im.addEventListener("error", onSettled);
    });
    if (remaining === 0) finish();
    /* emergency exit: if an image never reports back, don't hang */
    setTimeout(finish, 10000);
  }

  /* once the hero has had its head start, release everything */
  function release() {
    heroReady();
    whenAllImagesDone(revealPage);
  }

  if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
    release();
  } else if (heroImg) {
    heroImg.addEventListener("load", release, { once: true });
    heroImg.addEventListener("error", release, { once: true });
    /* backstop: give the hero a real head start, then go */
    setTimeout(release, 4000);
  } else {
    release();
  }

})();
