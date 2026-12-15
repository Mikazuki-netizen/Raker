/**
 * RAKER 2027 — STITCH UI REMAKE ENHANCEMENTS
 * Scroll progress, live countdown, 3D ticket tilt, arcade controls + Web Audio telolet horn,
 * Auto-Play Field Map Tour, Memories Year Pills, and Raker Explorer Passport.
 */
(function () {
  "use strict";

  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TARGET_EVENT_MS = new Date("2027-01-11T06:00:00+07:00").getTime();
  const PASSPORT_KEY = "raker2027_passport_stamps_v1";
  const ALL_STAMPS = ["curtain", "memories", "convoy", "map", "wardrobe", "maestro"];

  function init() {
    setupScrollProgress();
    setupCountdown();
    setup3DTicketTilt();
    setupClickableNavigationShortcuts();
    setupArcadeControls();
    setupMapAutoTour();
    setupBackToTop();
    setupExplorerPassport();
    setupArcadeMiniGame();
    setupGamelanStudio();
    setupPostcardWall();
    setupCaptureMoments();
    setupCopyStopInfo();
  }

  /* 1. Sticky Header Scroll Progress Hairline */
  function setupScrollProgress() {
    const bar = document.getElementById("header-scroll-progress");
    if (!bar) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* 2. Live Event Countdown Ribbon */
  function setupCountdown() {
    const daysEl = document.getElementById("cd-days");
    const hoursEl = document.getElementById("cd-hours");
    const minsEl = document.getElementById("cd-mins");
    const secsEl = document.getElementById("cd-secs");
    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

    const tick = () => {
      const diff = Math.max(0, TARGET_EVENT_MS - Date.now());
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      daysEl.textContent = pad(days);
      hoursEl.textContent = pad(hours);
      minsEl.textContent = pad(mins);
      secsEl.textContent = pad(secs);
    };

    tick();
    setInterval(tick, 1000);
  }

  /* 3. 3D Cursor-Reactive Tilt & Foil Sheen on Vintage Cinema Ticket */
  function setup3DTicketTilt() {
    if (REDUCED_MOTION || window.matchMedia("(pointer: coarse)").matches) return;
    const sheet = document.querySelector(".ticket-main-sheet");
    if (!sheet) return;

    sheet.addEventListener("pointermove", (e) => {
      const rect = sheet.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const tiltY = (nx - 0.5) * 9;
      const tiltX = (0.5 - ny) * 9;

      sheet.classList.add("is-tilting");
      sheet.style.setProperty("--tilt-x", tiltX.toFixed(2) + "deg");
      sheet.style.setProperty("--tilt-y", tiltY.toFixed(2) + "deg");
      sheet.style.setProperty("--glare-x", (nx * 100).toFixed(1) + "%");
      sheet.style.setProperty("--glare-y", (ny * 100).toFixed(1) + "%");
    });

    sheet.addEventListener("pointerleave", () => {
      sheet.classList.remove("is-tilting");
      sheet.style.removeProperty("--tilt-x");
      sheet.style.removeProperty("--tilt-y");
    });
  }

  /* 4. Clickable Ticket Route Stops & Interactive Calendar Dates */
  function jumpToRouteDay(dayLabel) {
    if (window.RakerFieldMap && typeof window.RakerFieldMap.selectDay === "function") {
      window.RakerFieldMap.selectDay(dayLabel);
    }
    const mapSection = document.getElementById("peta-rute");
    if (mapSection) {
      mapSection.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth" });
    }
  }

  function setupClickableNavigationShortcuts() {
    document.querySelectorAll("[data-ticket-day]").forEach((stop) => {
      const handler = () => jumpToRouteDay(stop.getAttribute("data-ticket-day"));
      stop.addEventListener("click", handler);
      stop.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handler();
        }
      });
    });

    document.querySelectorAll("[data-cal-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dayNum = btn.getAttribute("data-cal-day");
        jumpToRouteDay("Day " + dayNum);
      });
    });
  }

  /* 5. Memories Year Jump Pills removed per user request */

  /* 6. Interactive 8-Bit Arcade Controls & Web Audio Telolet Horn */
  let audioCtx = null;
  function playTeloletHorn() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes = [
        { f: 523.25, t: 0.0, d: 0.11 },
        { f: 659.25, t: 0.12, d: 0.11 },
        { f: 783.99, t: 0.24, d: 0.14 },
        { f: 659.25, t: 0.4, d: 0.11 },
        { f: 783.99, t: 0.53, d: 0.11 },
        { f: 1046.5, t: 0.66, d: 0.26 }
      ];

      notes.forEach((n) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.001, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.08, now + n.t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      });
    } catch (_) {
      // Ignore Web Audio errors on restricted devices
    }
  }

  function setupArcadeControls() {
    const robotBtn = document.getElementById("btn-arcade-robot");
    const busBtn = document.getElementById("btn-arcade-bus");
    const hornBtn = document.getElementById("btn-arcade-horn");
    const truckRig = document.getElementById("px-truck-rig");
    const busRig = document.getElementById("px-bus-rig");
    const stage = document.getElementById("pixel-journey-stage");
    const skyTabs = document.querySelectorAll("[data-sky]");

    if (robotBtn && truckRig) {
      robotBtn.addEventListener("click", () => {
        truckRig.click();
        unlockStamp("convoy");
      });
    }

    if (busBtn && busRig) {
      busBtn.addEventListener("click", () => {
        busRig.click();
        unlockStamp("convoy");
      });
    }

    if (hornBtn) {
      hornBtn.addEventListener("click", () => {
        playTeloletHorn();
        unlockStamp("convoy");
      });
    }

    if (stage && skyTabs.length) {
      skyTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          const sky = tab.getAttribute("data-sky") || "day";
          stage.setAttribute("data-sky", sky);
          skyTabs.forEach((t) => {
            const active = t === tab;
            t.classList.toggle("is-active", active);
            t.setAttribute("aria-selected", active ? "true" : "false");
          });
        });
      });
    }
  }

  /* 7. Auto-Play Field Map Tour */
  function setupMapAutoTour() {
    const btn = document.getElementById("btn-autoplay-tour");
    const label = document.getElementById("tour-toggle-label");
    if (!btn || !label) return;

    let timer = null;

    const stopTour = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      btn.classList.remove("is-playing");
      label.textContent = "Putar Tur";
      const icon = btn.querySelector(".tour-play-icon");
      if (icon) icon.textContent = "▶";
    };

    const startTour = () => {
      stopTour();
      btn.classList.add("is-playing");
      label.textContent = "Jeda Tur";
      const icon = btn.querySelector(".tour-play-icon");
      if (icon) icon.textContent = "⏸";

      if (window.RakerFieldMap && typeof window.RakerFieldMap.stepBy === "function") {
        window.RakerFieldMap.stepBy(1);
      }
      unlockStamp("map");

      timer = setInterval(() => {
        if (window.RakerFieldMap && typeof window.RakerFieldMap.stepBy === "function") {
          window.RakerFieldMap.stepBy(1);
        }
      }, 3200);
    };

    btn.addEventListener("click", () => {
      if (timer) stopTour();
      else startTour();
    });

    const prevBtn = document.getElementById("btn-prev-stop");
    const nextBtn = document.getElementById("btn-next-stop");
    if (prevBtn) prevBtn.addEventListener("click", stopTour);
    if (nextBtn) nextBtn.addEventListener("click", stopTour);
  }

  /* 8. Back to Top */
  function setupBackToTop() {
    const btn = document.getElementById("btn-back-to-top");
    if (!btn) return;
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? "auto" : "smooth" });
    });
  }

  /* 9. Raker Explorer Passport (Collectible Stamps + Confetti) */
  let unlockedSet = new Set();

  function loadStamps() {
    try {
      const raw = localStorage.getItem(PASSPORT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((id) => {
            if (ALL_STAMPS.includes(id)) unlockedSet.add(id);
          });
        }
      }
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveStamps() {
    try {
      localStorage.setItem(PASSPORT_KEY, JSON.stringify(Array.from(unlockedSet)));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function renderPassportUI() {
    const countEl = document.getElementById("passport-count");
    const btn = document.getElementById("btn-passport");
    const fill = document.getElementById("passport-progress-fill");
    const vipBanner = document.getElementById("passport-vip-banner");
    const count = unlockedSet.size;

    if (countEl) countEl.textContent = count + "/" + ALL_STAMPS.length;
    if (btn) btn.classList.toggle("is-complete", count === ALL_STAMPS.length);
    if (fill) fill.style.width = Math.round((count / ALL_STAMPS.length) * 100) + "%";
    if (vipBanner) vipBanner.hidden = count < ALL_STAMPS.length;

    ALL_STAMPS.forEach((id) => {
      const card = document.querySelector('.passport-stamp-card[data-stamp="' + id + '"]');
      if (card) card.classList.toggle("is-unlocked", unlockedSet.has(id));
    });
  }

  function launchConfetti() {
    if (REDUCED_MOTION) return;
    const colors = ["#C82027", "#B58A53", "#FBF5E8", "#89502E", "#4B2818"];
    for (let i = 0; i < 36; i++) {
      const el = document.createElement("span");
      el.className = "raker-confetti";
      el.style.left = Math.random() * 100 + "vw";
      el.style.backgroundColor = colors[i % colors.length];
      el.style.animationDelay = (Math.random() * 0.45).toFixed(2) + "s";
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 2800);
    }
  }

  function unlockStamp(id) {
    if (!ALL_STAMPS.includes(id) || unlockedSet.has(id)) return;
    unlockedSet.add(id);
    saveStamps();
    renderPassportUI();

    const btn = document.getElementById("btn-passport");
    if (btn) {
      btn.classList.remove("is-pop");
      void btn.offsetWidth;
      btn.classList.add("is-pop");
    }

    if (unlockedSet.size === ALL_STAMPS.length) {
      launchConfetti();
    }
  }

  function setupExplorerPassport() {
    loadStamps();
    renderPassportUI();

    const passportBtn = document.getElementById("btn-passport");
    const passportModal = document.getElementById("passport-modal");
    if (passportBtn && passportModal) {
      passportBtn.addEventListener("click", () => {
        passportModal.hidden = false;
        passportModal.classList.remove("is-closing");
        requestAnimationFrame(() => passportModal.classList.add("is-open"));
      });
    }

    // Track natural user interactions for stamps
    const curtain = document.getElementById("opening-curtain");
    if (curtain) {
      curtain.addEventListener("click", () => unlockStamp("curtain"), { once: true });
    }

    const memories = document.getElementById("memories-clothesline");
    if (memories) {
      memories.addEventListener("pointerdown", () => unlockStamp("memories"), { once: true });
    }

    const truckRig = document.getElementById("px-truck-rig");
    const busRig = document.getElementById("px-bus-rig");
    if (truckRig) truckRig.addEventListener("click", () => unlockStamp("convoy"), { once: true });
    if (busRig) busRig.addEventListener("click", () => unlockStamp("convoy"), { once: true });

    const fieldMap = document.getElementById("peta-rute");
    if (fieldMap) {
      fieldMap.addEventListener("click", () => unlockStamp("map"), { once: true });
    }

    const wardrobeCards = document.querySelectorAll('[data-open-wardrobe="true"], #dc-modal-open-wardrobe');
    wardrobeCards.forEach((el) => {
      el.addEventListener("click", () => unlockStamp("wardrobe"), { once: true });
    });
  }

  /* 10. Ambient Canvas removed per user request */

  /* 11. Playable 8-Bit SIBA Arcade Mini-Game */
  function setupArcadeMiniGame() {
    const toggleBtn = document.getElementById("btn-arcade-game");
    const toggleLabel = document.getElementById("btn-arcade-game-label");
    const stage = document.getElementById("pixel-journey-stage");
    const hud = document.getElementById("arcade-game-hud");
    const canvas = document.getElementById("arcade-game-canvas");
    const scoreEl = document.getElementById("arcade-score");
    const bestEl = document.getElementById("arcade-best");
    const jumpBtn = document.getElementById("btn-arcade-jump");
    if (!toggleBtn || !stage || !hud || !canvas) return;

    const ctx = canvas.getContext("2d");
    const BEST_KEY = "raker2027_arcade_best_v1";
    let bestScore = Number(localStorage.getItem(BEST_KEY) || "0") || 0;
    if (bestEl) bestEl.textContent = String(bestScore);

    let active = false;
    let rafId = null;
    let score = 0;
    let speed = 5.2;
    let player = { x: 80, y: 0, vy: 0, w: 92, h: 42, grounded: true };
    let entities = [];
    let tickCount = 0;

    const truckImg = new Image();
    truckImg.src = "assets/siba-truck-8bit.webp";

    function playTone(freq, dur, type) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === "suspended") audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type || "square";
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dur + 0.02);
      } catch (_) { }
    }

    function resizeCanvas() {
      canvas.width = stage.clientWidth || 800;
      canvas.height = stage.clientHeight || 260;
    }

    function jump() {
      if (!active || !player.grounded) return;
      player.vy = -12.5;
      player.grounded = false;
      playTone(580, 0.12, "square");
    }

    function resetGame() {
      score = 0;
      speed = 5.2;
      entities = [];
      tickCount = 0;
      player.y = 0;
      player.vy = 0;
      player.grounded = true;
      if (scoreEl) scoreEl.textContent = "0";
    }

    function loop() {
      if (!active || !ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const groundY = h - 46;
      ctx.clearRect(0, 0, w, h);

      tickCount++;
      speed = 5.2 + Math.min(4.5, score / 140);

      // Physics
      player.vy += 0.68;
      player.y += player.vy;
      if (player.y >= 0) {
        player.y = 0;
        player.vy = 0;
        player.grounded = true;
      }

      // Spawn obstacles & coins
      if (tickCount % 62 === 0) {
        const isCoin = Math.random() > 0.45;
        entities.push({
          type: isCoin ? "coin" : "cone",
          x: w + 30,
          y: isCoin ? groundY - (Math.random() > 0.5 ? 64 : 26) : groundY - 26,
          w: isCoin ? 20 : 24,
          h: isCoin ? 20 : 26
        });
      }

      const px = Math.min(84, w * 0.12);
      if (truckImg.complete && truckImg.naturalWidth > 0) {
        const targetW = w < 520 ? 78 : 98;
        const targetH = Math.round(targetW * (truckImg.naturalHeight / truckImg.naturalWidth));
        player.w = targetW;
        player.h = targetH;
      }
      const py = groundY - player.h + player.y;

      // Draw existing 8-bit SIBA Truck sprite scaled down
      if (truckImg.complete && truckImg.naturalWidth > 0) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(truckImg, px, py, player.w, player.h);
      } else {
        ctx.fillStyle = "#C82027";
        ctx.fillRect(px, py + 6, 36, 18);
      }

      // Update & draw entities
      for (let i = entities.length - 1; i >= 0; i--) {
        const en = entities[i];
        en.x -= speed;

        if (en.type === "coin") {
          ctx.fillStyle = "#E6B86A";
          ctx.fillRect(en.x, en.y, en.w, en.h);
          ctx.fillStyle = "#B58A53";
          ctx.fillRect(en.x + 4, en.y + 4, en.w - 8, en.h - 8);
        } else {
          ctx.fillStyle = "#C82027";
          ctx.fillRect(en.x + 4, en.y, en.w - 8, en.h);
          ctx.fillStyle = "#FBF5E8";
          ctx.fillRect(en.x + 6, en.y + 8, en.w - 12, 5);
          ctx.fillStyle = "#302017";
          ctx.fillRect(en.x, en.y + en.h - 4, en.w, 4);
        }

        // Collision
        if (px < en.x + en.w && px + player.w > en.x && py < en.y + en.h && py + player.h > en.y) {
          if (en.type === "coin") {
            score += 15;
            playTone(880, 0.09, "triangle");
            entities.splice(i, 1);
            if (score > bestScore) {
              bestScore = score;
              localStorage.setItem(BEST_KEY, String(bestScore));
              if (bestEl) bestEl.textContent = String(bestScore);
            }
            if (scoreEl) scoreEl.textContent = String(score);
            continue;
          } else {
            playTone(180, 0.25, "sawtooth");
            resetGame();
            break;
          }
        }

        if (en.x < -40) entities.splice(i, 1);
      }

      if (tickCount % 12 === 0) {
        score += 1;
        if (scoreEl) scoreEl.textContent = String(score);
        if (score > bestScore) {
          bestScore = score;
          localStorage.setItem(BEST_KEY, String(bestScore));
          if (bestEl) bestEl.textContent = String(bestScore);
        }
      }

      rafId = requestAnimationFrame(loop);
    }

    function setGameMode(on) {
      active = on;
      toggleBtn.classList.toggle("is-active", on);
      if (toggleLabel) toggleLabel.textContent = on ? "Keluar Game" : "Mainkan Mini-Game";
      stage.classList.toggle("is-gaming", on);
      hud.hidden = !on;
      canvas.hidden = !on;

      if (on) {
        resizeCanvas();
        resetGame();
        unlockStamp("maestro");
        rafId = requestAnimationFrame(loop);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    toggleBtn.addEventListener("click", () => setGameMode(!active));
    if (jumpBtn) jumpBtn.addEventListener("click", jump);
    canvas.addEventListener("pointerdown", jump);
    window.addEventListener("keydown", (e) => {
      if (active && (e.code === "Space" || e.code === "ArrowUp")) {
        e.preventDefault();
        jump();
      }
    });
    window.addEventListener("resize", () => {
      if (active) resizeCanvas();
    });
  }

  /* 12. Interactive Javanese Gamelan Slendro Synthesizer */
  function setupGamelanStudio() {
    const toggleBtn = document.getElementById("btn-gamelan-toggle");
    const panel = document.getElementById("gamelan-panel");
    const melodyBtn = document.getElementById("btn-gamelan-melody");
    const keys = document.querySelectorAll(".gamelan-key");
    if (!toggleBtn || !panel || !keys.length) return;

    function strikeBronze(freq, btn) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === "suspended") audioCtx.resume();

        const now = audioCtx.currentTime;
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc1.type = "sine";
        osc1.frequency.setValueAtTime(freq, now);

        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(freq * 2.756, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(audioCtx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.15);
        osc2.stop(now + 1.15);
      } catch (_) { }

      if (btn) {
        btn.classList.add("is-struck");
        setTimeout(() => btn.classList.remove("is-struck"), 160);
      }
      unlockStamp("maestro");
    }

    toggleBtn.addEventListener("click", () => {
      const open = panel.hidden;
      panel.hidden = !open;
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });

    keys.forEach((btn) => {
      btn.addEventListener("click", () => {
        const freq = Number(btn.getAttribute("data-note")) || 261.63;
        strikeBronze(freq, btn);
      });
    });

    if (melodyBtn) {
      melodyBtn.addEventListener("click", () => {
        const sequence = [0, 1, 2, 4, 5, 4, 2, 3, 1, 0];
        sequence.forEach((idx, step) => {
          setTimeout(() => {
            const btn = keys[idx];
            if (btn) strikeBronze(Number(btn.getAttribute("data-note")), btn);
          }, step * 260);
        });
      });
    }
  }

  /* 13. Postcard Wall / Dinding Harapan Raker 2027 (Online Google Sheets Live Sync) */
  function setupPostcardWall() {
    const form = document.getElementById("postcard-composer");
    const board = document.getElementById("postcard-board");
    const stampOpts = document.querySelectorAll(".pc-stamp-opt");
    const adminBtn = document.getElementById("btn-admin-ucapan");
    if (!form || !board) return;

    let selectedTag = "🚀 Akselerasi";
    let adminPassword = "";
    let isAdminUnlocked = false;
    let cards = [];

    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function render() {
      if (!cards.length) {
        board.innerHTML =
          '<div class="pinned-postcard" style="grid-column:1/-1;transform:none;">' +
          '<p class="pc-msg" style="margin:0;text-align:center;color:#6e4e3a;">Belum ada kartu pos. Jadilah yang pertama menulis ucapan!</p>' +
          "</div>";
        return;
      }

      board.innerHTML = cards
        .map((c, i) => {
          const cardId = c.id || "ucp-" + i;
          return (
            '<article class="pinned-postcard" data-pc-id="' + esc(cardId) + '">' +
            (isAdminUnlocked
              ? '<button type="button" class="pc-delete-btn" data-delete-idx="' + i + '" data-delete-ucapan="' + esc(cardId) + '">✕ Hapus</button>'
              : "") +
            '<span class="pc-tag">' + esc(c.tag) + "</span>" +
            '<p class="pc-msg">“' + esc(c.msg) + '”</p>' +
            '<div class="pc-author"><strong>' + esc(c.name) + "</strong><span>" + esc(c.unit) + "</span></div>" +
            "</article>"
          );
        })
        .join("");

      if (isAdminUnlocked) {
        board.querySelectorAll("[data-delete-idx]").forEach((delBtn) => {
          delBtn.addEventListener("click", async () => {
            const idx = Number(delBtn.getAttribute("data-delete-idx"));
            const targetId = delBtn.getAttribute("data-delete-ucapan");
            if (Number.isNaN(idx) || idx < 0 || idx >= cards.length) return;

            cards.splice(idx, 1);
            render();

            if (targetId && window.RakerSheets && typeof window.RakerSheets.deleteUcapan === "function") {
              try {
                await window.RakerSheets.deleteUcapan(targetId, adminPassword);
                await syncFromSheet();
              } catch (err) {
                console.warn("[Ucapan] Gagal hapus di spreadsheet:", err);
              }
            }
          });
        });
      }
    }

    async function syncFromSheet() {
      if (!window.RakerSheets || typeof window.RakerSheets.loadUcapan !== "function") return;
      try {
        const res = await window.RakerSheets.loadUcapan();
        if (res && res.mode === "live" && Array.isArray(res.items)) {
          cards = res.items;
          render();
        }
      } catch (err) {
        console.warn("[Ucapan] Gagal sinkronisasi dari spreadsheet:", err);
      }
    }

    stampOpts.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedTag = btn.getAttribute("data-stamp-tag") || "🚀 Akselerasi";
        stampOpts.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });

    const ADMIN_PASSCODE = "150794";

    function openAdminPasswordModal(opts) {
      const modal = document.getElementById("admin-lock-modal");
      const form = document.getElementById("admin-lock-form");
      const kickerEl = document.getElementById("admin-lock-kicker");
      const titleEl = document.getElementById("admin-lock-title");
      const labelEl = document.getElementById("admin-lock-label");
      const inputEl = document.getElementById("input-admin-password");
      const errEl = document.getElementById("admin-lock-error");
      if (!modal || !form || !inputEl) return;

      if (kickerEl) kickerEl.textContent = (opts && opts.kicker) || "Mode Admin";
      if (titleEl) titleEl.textContent = (opts && opts.title) || "Verifikasi Sandi Admin";
      if (labelEl) labelEl.textContent = (opts && opts.label) || "Masukkan Sandi Admin";
      inputEl.value = "";
      if (errEl) errEl.hidden = true;

      modal.hidden = false;
      modal.classList.remove("is-closing");
      requestAnimationFrame(() => modal.classList.add("is-open"));
      setTimeout(() => inputEl.focus(), 60);

      form.onsubmit = (e) => {
        e.preventDefault();
        const val = String(inputEl.value || "").trim();
        if (val === ADMIN_PASSCODE) {
          modal.classList.remove("is-open");
          modal.hidden = true;
          if (errEl) errEl.hidden = true;
          if (opts && typeof opts.onSuccess === "function") {
            opts.onSuccess(val);
          }
        } else {
          if (errEl) errEl.hidden = false;
          inputEl.value = "";
          inputEl.focus();
        }
      };
    }

    if (adminBtn) {
      adminBtn.addEventListener("click", () => {
        if (isAdminUnlocked) {
          isAdminUnlocked = false;
          adminPassword = "";
          adminBtn.classList.remove("is-unlocked");
          adminBtn.title = "Mode Admin";
          render();
          return;
        }
        openAdminPasswordModal({
          kicker: "Mode Admin · Kartu Pos",
          title: "Moderasi Kartu Pos Harapan",
          label: "Masukkan Sandi Admin untuk moderasi kartu pos",
          onSuccess: (pwd) => {
            isAdminUnlocked = true;
            adminPassword = pwd;
            adminBtn.classList.add("is-unlocked");
            adminBtn.title = "Keluar Mode Admin";
            render();
          }
        });
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("pc-name").value.trim();
      const unit = document.getElementById("pc-unit").value.trim();
      const msg = document.getElementById("pc-message").value.trim();
      if (!name || !unit || !msg) return;

      const entry = {
        id: "ucp-" + Date.now(),
        waktu: new Date().toISOString(),
        name,
        unit,
        tag: selectedTag,
        msg
      };

      cards.unshift(entry);
      render();
      form.reset();

      if (window.RakerSheets && typeof window.RakerSheets.addUcapan === "function") {
        try {
          const res = await window.RakerSheets.addUcapan(entry);
          if (res && res.ok) {
            await syncFromSheet();
          }
        } catch (err) {
          console.warn("[Ucapan] Gagal simpan ke Apps Script:", err);
        }
      }
    });

    render();
    syncFromSheet();

    // Auto-sync online every 30s & when tab becomes active
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncFromSheet();
    });
    setInterval(() => {
      if (document.visibilityState === "visible") syncFromSheet();
    }, 30000);
  }

  /* 14. Capture Every Moment Raker 2027 (Hanging Photos + Camera + Drive Sync) */
  function setupCaptureMoments() {
    const stage = document.getElementById("moments-stage");
    const track = document.getElementById("moments-track");
    const countPill = document.getElementById("moments-count-pill");
    const openCamBtn = document.getElementById("btn-open-camera");
    const prevScrollBtn = document.getElementById("moments-scroll-prev");
    const nextScrollBtn = document.getElementById("moments-scroll-next");
    const adminBtn = document.getElementById("btn-admin-moments");

    const camModal = document.getElementById("camera-capture-modal");
    const video = document.getElementById("camera-video");
    const canvas = document.getElementById("camera-canvas");
    const fallbackBox = document.getElementById("camera-fallback-box");
    const fallbackInput = document.getElementById("camera-fallback-input");
    const liveControls = document.getElementById("camera-live-controls");
    const switchBtn = document.getElementById("btn-switch-camera");
    const shutterBtn = document.getElementById("btn-shutter-snap");
    const retakeBtn = document.getElementById("btn-retake-photo");
    const saveForm = document.getElementById("camera-save-form");
    const submitBtn = document.getElementById("btn-submit-moment");

    const previewModal = document.getElementById("moment-preview-modal");
    const mpImg = document.getElementById("mp-img");
    const mpAuthor = document.getElementById("mp-author");
    const mpCaption = document.getElementById("mp-caption");
    const mpCounter = document.getElementById("mp-counter");
    const mpPrev = document.getElementById("mp-prev");
    const mpNext = document.getElementById("mp-next");

    if (!stage || !track) return;

    const BATCH_SIZE = 18;
    let moments = [];
    let visibleLimit = BATCH_SIZE;
    let currentPreviewIdx = 0;
    let stream = null;
    let facingMode = "environment";
    let capturedDataUrl = "";
    let isAdminUnlocked = false;
    let adminPassword = "";
    let isUploading = false;

    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function openModalEl(el) {
      if (!el) return;
      el.hidden = false;
      el.classList.remove("is-closing");
      requestAnimationFrame(() => el.classList.add("is-open"));
    }

    function closeModalEl(el) {
      if (!el || el.hidden) return;
      el.classList.remove("is-open");
      el.hidden = true;
    }

    function renderMoments() {
      if (countPill) countPill.textContent = moments.length + " momen";

      if (!moments.length) {
        track.innerHTML =
          '<div class="moment-polaroid" style="--sway-dur:5s;cursor:default;">' +
          '<div class="moment-thumb-wrap" style="display:grid;place-items:center;color:#6e4e3a;font-size:0.76rem;padding:10px;text-align:center;">Belum ada foto</div>' +
          '<div class="moment-polaroid-meta"><strong>Raker 2027</strong><span>Klik Jepret di kiri!</span></div>' +
          "</div>";
        return;
      }

      const slice = moments.slice(0, visibleLimit);
      let html = slice
        .map((m, i) => {
          const dur = (3.8 + (i % 5) * 0.45).toFixed(2) + "s";
          const delay = ((i % 4) * -0.9).toFixed(2) + "s";
          return (
            '<article class="moment-polaroid" role="listitem" tabindex="0" data-moment-idx="' + i + '" style="--sway-dur:' + dur + ";--sway-delay:" + delay + ';">' +
            (isAdminUnlocked
              ? '<button type="button" class="pc-delete-btn" data-del-moment="' + esc(m.id) + '" data-del-idx="' + i + '">✕</button>'
              : "") +
            '<div class="moment-thumb-wrap"><img src="' + esc(m.thumbUrl || m.fullUrl) + '" alt="' + esc(m.caption) + '" loading="lazy" decoding="async" /></div>' +
            '<div class="moment-polaroid-meta"><strong>' + esc(m.nama) + "</strong><span>" + esc(m.caption) + "</span></div>" +
            "</article>"
          );
        })
        .join("");

      if (moments.length > visibleLimit) {
        const remaining = moments.length - visibleLimit;
        html +=
          '<button type="button" class="moment-load-more-card" id="btn-load-more-moments">' +
          "Muat " + Math.min(BATCH_SIZE, remaining) + " Foto Lagi<br><small>(" + remaining + " tersisa)</small>" +
          "</button>";
      }

      track.innerHTML = html;

      track.querySelectorAll("[data-moment-idx]").forEach((card) => {
        card.addEventListener("click", (e) => {
          if (e.target && e.target.closest("[data-del-moment]")) return;
          openPreview(Number(card.getAttribute("data-moment-idx")));
        });
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPreview(Number(card.getAttribute("data-moment-idx")));
          }
        });
      });

      const loadMoreBtn = document.getElementById("btn-load-more-moments");
      if (loadMoreBtn) {
        loadMoreBtn.addEventListener("click", () => {
          visibleLimit += BATCH_SIZE;
          renderMoments();
        });
      }

      if (isAdminUnlocked) {
        track.querySelectorAll("[data-del-moment]").forEach((delBtn) => {
          delBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const id = delBtn.getAttribute("data-del-moment");
            const idx = Number(delBtn.getAttribute("data-del-idx"));
            if (!Number.isNaN(idx)) moments.splice(idx, 1);
            renderMoments();
            if (id && window.RakerSheets && typeof window.RakerSheets.deleteMoment === "function") {
              try {
                await window.RakerSheets.deleteMoment(id, adminPassword);
                await syncMoments();
              } catch (err) {
                console.warn("[Moments] Gagal hapus:", err);
              }
            }
          });
        });
      }
    }

    function openPreview(idx) {
      if (!moments.length || !previewModal) return;
      currentPreviewIdx = (idx + moments.length) % moments.length;
      const m = moments[currentPreviewIdx];
      if (mpImg) mpImg.src = m.fullUrl || m.thumbUrl;
      if (mpAuthor) mpAuthor.textContent = m.nama || "Peserta Raker";
      if (mpCaption) mpCaption.textContent = m.caption || "Momen Raker 2027";
      if (mpCounter) mpCounter.textContent = currentPreviewIdx + 1 + " / " + moments.length;
      openModalEl(previewModal);
    }

    if (mpPrev) mpPrev.addEventListener("click", () => openPreview(currentPreviewIdx - 1));
    if (mpNext) mpNext.addEventListener("click", () => openPreview(currentPreviewIdx + 1));

    if (prevScrollBtn) {
      prevScrollBtn.addEventListener("click", () => track.scrollBy({ left: -340, behavior: "smooth" }));
    }
    if (nextScrollBtn) {
      nextScrollBtn.addEventListener("click", () => track.scrollBy({ left: 340, behavior: "smooth" }));
    }

    /* Pause sway animation when off-screen for zero CPU/GPU overhead */
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            stage.classList.toggle("is-paused", !entry.isIntersecting);
          });
        },
        { threshold: 0.05 }
      );
      obs.observe(stage);
    }

    /* Camera Handling */
    function stopCameraStream() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (video) video.srcObject = null;
    }

    async function startCamera() {
      stopCameraStream();
      capturedDataUrl = "";
      if (canvas) canvas.hidden = true;
      if (saveForm) saveForm.hidden = true;
      if (fallbackBox) fallbackBox.hidden = true;
      if (video) video.hidden = false;
      if (liveControls) liveControls.hidden = false;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (video) video.hidden = true;
        if (liveControls) liveControls.hidden = true;
        if (fallbackBox) fallbackBox.hidden = false;
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false
        });
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
      } catch (err) {
        console.warn("[Camera] Fallback ke file input:", err);
        if (video) video.hidden = true;
        if (liveControls) liveControls.hidden = true;
        if (fallbackBox) fallbackBox.hidden = false;
      }
    }

    function compressSourceToCanvas(sourceEl, srcW, srcH) {
      if (!canvas) return;
      const maxW = 1080;
      const scale = srcW > maxW ? maxW / srcW : 1;
      canvas.width = Math.round(srcW * scale);
      canvas.height = Math.round(srcH * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(sourceEl, 0, 0, canvas.width, canvas.height);
      capturedDataUrl = canvas.toDataURL("image/jpeg", 0.82);

      stopCameraStream();
      if (video) video.hidden = true;
      if (liveControls) liveControls.hidden = true;
      if (fallbackBox) fallbackBox.hidden = true;
      canvas.hidden = false;
      if (saveForm) saveForm.hidden = false;
    }

    if (openCamBtn && camModal) {
      openCamBtn.addEventListener("click", () => {
        openModalEl(camModal);
        startCamera();
      });
    }

    if (switchBtn) {
      switchBtn.addEventListener("click", () => {
        facingMode = facingMode === "environment" ? "user" : "environment";
        startCamera();
      });
    }

    if (shutterBtn && video) {
      shutterBtn.addEventListener("click", () => {
        if (!video.videoWidth) return;
        compressSourceToCanvas(video, video.videoWidth, video.videoHeight);
      });
    }

    if (retakeBtn) {
      retakeBtn.addEventListener("click", () => startCamera());
    }

    if (fallbackInput) {
      fallbackInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          compressSourceToCanvas(img, img.naturalWidth, img.naturalHeight);
          URL.revokeObjectURL(url);
        };
        img.src = url;
      });
    }

    // Stop camera when modal closes
    if (camModal) {
      camModal.addEventListener("click", (e) => {
        if (e.target === camModal || e.target.closest('[data-close-modal="camera-capture-modal"]')) {
          stopCameraStream();
        }
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !camModal.hidden) stopCameraStream();
      });
    }

    if (saveForm) {
      saveForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!capturedDataUrl) return;
        const nama = (document.getElementById("mom-name").value || "").trim() || "Peserta Raker";
        const caption = (document.getElementById("mom-caption").value || "").trim() || "Momen Raker 2027";
        const id = "mom-" + Date.now();

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Mengunggah...";
        }
        isUploading = true;

        const localPreviewItem = {
          id,
          waktu: localPreviewItemTime(),
          nama,
          caption,
          thumbUrl: capturedDataUrl,
          fullUrl: capturedDataUrl
        };

        function localPreviewItemTime() {
          return new Date().toISOString();
        }

        moments.unshift(localPreviewItem);
        renderMoments();

        let uploadOk = false;
        let uploadErr = "";
        if (window.RakerSheets && typeof window.RakerSheets.addMoment === "function") {
          try {
            const res = await window.RakerSheets.addMoment({
              id,
              waktu: localPreviewItem.waktu,
              nama,
              caption,
              imageBase64: capturedDataUrl
            });
            if (res && res.ok) {
              uploadOk = true;
              localPreviewItem.thumbUrl = res.thumbUrl || capturedDataUrl;
              localPreviewItem.fullUrl = res.fullUrl || capturedDataUrl;
              renderMoments();
            } else {
              uploadErr = (res && res.error) || "Apps Script tidak merespons ok:true";
            }
          } catch (err) {
            uploadErr = err && err.message ? err.message : "Gagal terhubung ke Apps Script";
            console.warn("[Moments] Gagal unggah ke Drive/Sheets:", err);
          }
        } else {
          uploadErr = "Konektor RakerSheets belum siap";
        }

        isUploading = false;

        if (!uploadOk) {
          window.alert("Foto gagal tersimpan ke Google Drive: " + uploadErr + "\n\nPastikan Apps Script sudah di-Deploy ulang dengan izin Google Drive.");
        }

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Gantungkan Foto ✦";
        }
        saveForm.reset();
        closeModalEl(camModal);
      });
    }

    if (adminBtn) {
      adminBtn.addEventListener("click", () => {
        if (isAdminUnlocked) {
          isAdminUnlocked = false;
          adminPassword = "";
          adminBtn.classList.remove("is-unlocked");
          renderMoments();
          return;
        }
        const modal = document.getElementById("admin-lock-modal");
        const form = document.getElementById("admin-lock-form");
        const kickerEl = document.getElementById("admin-lock-kicker");
        const titleEl = document.getElementById("admin-lock-title");
        const labelEl = document.getElementById("admin-lock-label");
        const inputEl = document.getElementById("input-admin-password");
        const errEl = document.getElementById("admin-lock-error");
        if (!modal || !form || !inputEl) return;

        if (kickerEl) kickerEl.textContent = "Mode Admin · Galeri Momen";
        if (titleEl) titleEl.textContent = "Moderasi Foto Momen";
        if (labelEl) labelEl.textContent = "Masukkan Sandi Admin untuk moderasi foto momen";
        inputEl.value = "";
        if (errEl) errEl.hidden = true;

        modal.hidden = false;
        modal.classList.remove("is-closing");
        requestAnimationFrame(() => modal.classList.add("is-open"));
        setTimeout(() => inputEl.focus(), 60);

        form.onsubmit = (e) => {
          e.preventDefault();
          const val = String(inputEl.value || "").trim();
          if (val === "150794") {
            modal.classList.remove("is-open");
            modal.hidden = true;
            if (errEl) errEl.hidden = true;
            isAdminUnlocked = true;
            adminPassword = val;
            adminBtn.classList.add("is-unlocked");
            renderMoments();
          } else {
            if (errEl) errEl.hidden = false;
            inputEl.value = "";
            inputEl.focus();
          }
        };
      });
    }

    async function syncMoments() {
      if (isUploading) return;
      if (!window.RakerSheets || typeof window.RakerSheets.loadMoments !== "function") return;
      try {
        const res = await window.RakerSheets.loadMoments();
        if (!isUploading && res && res.mode === "live" && Array.isArray(res.items)) {
          moments = res.items;
          renderMoments();
        }
      } catch (err) {
        console.warn("[Moments] Gagal sinkronisasi:", err);
      }
    }

    renderMoments();
    syncMoments();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncMoments();
    });
    setInterval(() => {
      if (document.visibilityState === "visible") syncMoments();
    }, 30000);
  }

  /* 15. Copy Field Map Stop Summary */
  function setupCopyStopInfo() {
    const btn = document.getElementById("btn-copy-stop");
    if (!btn) return;

    btn.addEventListener("click", async () => {
      const day = (document.getElementById("insp-day") || {}).textContent || "";
      const time = (document.getElementById("insp-time") || {}).textContent || "";
      const title = (document.getElementById("insp-title") || {}).textContent || "";
      const loc = (document.getElementById("insp-location") || {}).textContent || "";
      const text = "[RAKER 2027] " + day + " (" + time + ") — " + title + " @ " + loc;
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = "Tersalin ✓";
        setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      } catch (_) { }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
