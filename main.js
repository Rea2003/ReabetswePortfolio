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

  /* ---------- phonograph: background beats (tap to start, stop anytime) ---------- */
  var phonoPlay = document.getElementById("phono-play");
  if (phonoPlay) {
    var beats = {
      ids: ["FwinPCLH4JI", "WARZpewlA1w"],
      titles: ["Chords of the City", "I forgave you"],
      subs: ["Reah23 \u00b7 official music visual", "Reah23 \u00b7 official visualizer \u00b7 sadbeats"],
      marks: ["A", "B"],
      idx: 0,
      on: false
    };
    var stage = document.getElementById("phono-stage");
    var deck = document.getElementById("phono-deck");
    var hint = document.getElementById("phono-hint");
    var icon = phonoPlay.querySelector(".phono-icon");

    var failTimer = null;

    function beatStart() {
      beatStop(true);
      var id = beats.ids[beats.idx];
      var f = document.createElement("iframe");
      f.src = "https://www.youtube.com/embed/" + id + "?autoplay=1&playsinline=1&loop=1&playlist=" + id;
      f.title = "Background beats \u2014 " + beats.titles[beats.idx];
      f.allow = "autoplay; encrypted-media; picture-in-picture";
      stage.appendChild(f);
      beats.on = true;
      deck.classList.add("playing");
      phonoPlay.setAttribute("aria-pressed", "true");
      icon.innerHTML = "&#9632;";
      hint.textContent = "Starting the beats\u2026";
      var attempts = 0;
      function settle() {
        if (!beats.on) return;
        fetch("https://www.youtube.com/robots.txt", { mode: "no-cors", cache: "no-store" })
          .then(function () {
            if (beats.on) hint.textContent = "Playing in the background \u2014 press stop anytime";
          })
          .catch(function () {
            if (!beats.on) return;
            if (attempts < 1) {
              attempts += 1;
              failTimer = setTimeout(settle, 3000);
              return;
            }
            beatStop(true);
            hint.textContent = "Streaming blocked here \u2014 ";
            var a = document.createElement("a");
            a.href = "https://www.youtube.com/watch?v=" + id;
            a.target = "_blank";
            a.rel = "noopener";
            a.textContent = "open the beats on YouTube \u2197";
            hint.appendChild(a);
          });
      }
      clearTimeout(failTimer);
      failTimer = setTimeout(settle, 2500);
    }
    function beatStop(quiet) {
      clearTimeout(failTimer);
      failTimer = null;
      stage.innerHTML = "";
      beats.on = false;
      deck.classList.remove("playing");
      phonoPlay.setAttribute("aria-pressed", "false");
      icon.innerHTML = "&#9654;";
      if (!quiet) hint.textContent = "Stopped \u2014 tap play to bring the beats back";
    }
    phonoPlay.addEventListener("click", function () {
      if (beats.on) beatStop(false); else beatStart();
    });
    document.getElementById("phono-next").addEventListener("click", function () {
      beats.idx = (beats.idx + 1) % beats.ids.length;
      document.getElementById("phono-title").textContent = beats.titles[beats.idx];
      document.getElementById("phono-sub").textContent = beats.subs[beats.idx];
      document.getElementById("phono-label").textContent = beats.marks[beats.idx];
      if (beats.on) beatStart();
      else hint.textContent = "Loaded: " + beats.titles[beats.idx] + " \u2014 tap play";
    });
  }

  /* ---------- shorts: tap to play inline, tap \u00d7 to stop ---------- */
  document.querySelectorAll(".short-card").forEach(function (card) {
    function openShort() {
      if (card.classList.contains("playing")) return;
      var media = card.querySelector(".short-media");
      var f = document.createElement("iframe");
      f.src = "https://www.youtube.com/embed/" + card.getAttribute("data-vid") + "?autoplay=1&playsinline=1";
      f.title = card.querySelector(".short-title").textContent.trim();
      f.allow = "autoplay; encrypted-media; picture-in-picture";
      media.appendChild(f);
      card.classList.add("playing");
    }
    card.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".short-stop")) return;
      e.preventDefault();
      openShort();
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openShort(); }
    });
    var stopBtn = card.querySelector(".short-stop");
    if (stopBtn) {
      stopBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var fr = card.querySelector(".short-media iframe");
        if (fr) fr.remove();
        card.classList.remove("playing");
      });
    }
  });

})();
