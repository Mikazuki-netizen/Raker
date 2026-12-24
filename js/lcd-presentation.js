/* ==========================================================================
   Fullscreen LCD 19:6 Presentation Controller
   Self-contained initializer — zero edits to existing app logic
   ========================================================================== */
(function () {
  "use strict";

  function initLcdMode() {
    var openBtn = document.getElementById("btn-lcd-fullscreen");
    var exitBtn = document.getElementById("btn-lcd-exit");
    var simBtn = document.getElementById("btn-lcd-sim");
    var simLabel = document.getElementById("lcd-sim-label");
    var overlay = document.getElementById("lcd-overlay");
    if (!openBtn || !overlay) return;

    function openLcd() {
      overlay.classList.add("is-open");
      overlay.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";

      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    }

    function closeLcd() {
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
    }

    function toggleSimLed() {
      var active = overlay.classList.toggle("is-sim-led");
      if (simBtn) simBtn.setAttribute("aria-pressed", active ? "true" : "false");
      if (simLabel) simLabel.textContent = active ? "FULL" : "SIM";
    }

    openBtn.addEventListener("click", openLcd);
    if (exitBtn) exitBtn.addEventListener("click", closeLcd);
    if (simBtn) simBtn.addEventListener("click", toggleSimLed);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay.classList.contains("is-open")) {
        closeLcd();
      }
    });

    document.addEventListener("fullscreenchange", function () {
      if (!document.fullscreenElement && overlay.classList.contains("is-open")) {
        closeLcd();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLcdMode);
  } else {
    initLcdMode();
  }
})();
