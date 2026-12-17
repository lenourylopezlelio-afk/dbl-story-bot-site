// DBL Story Bot — interactions du site (aucune dépendance externe)
(function () {
  "use strict";

  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove("show"); }, 3200);
  }

  // En-tête : filet au défilement + menu mobile
  var hdr = document.getElementById("hdr");
  var nav = document.getElementById("nav");
  var burger = document.getElementById("burger");
  function onScroll() { if (hdr) hdr.classList.toggle("scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  function closeMenu() {
    if (nav) nav.classList.remove("open");
    if (burger) { burger.setAttribute("aria-expanded", "false"); burger.setAttribute("aria-label", "Ouvrir le menu"); }
    if (dd && ddBtn) { dd.classList.remove("open"); ddBtn.setAttribute("aria-expanded", "false"); }
  }
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    });
    nav.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a") : null;
      if (a) closeMenu();
    });
    window.addEventListener("resize", function () { if (window.innerWidth > 920) closeMenu(); });
  }

  // Menu déroulant « Jeux » : clic pour ouvrir, clic à l'extérieur ou Échap pour fermer
  var dd = document.getElementById("dd");
  var ddBtn = document.getElementById("dd-btn");
  if (dd && ddBtn) {
    function closeDd() { dd.classList.remove("open"); ddBtn.setAttribute("aria-expanded", "false"); }
    ddBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = dd.classList.toggle("open");
      ddBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", function (e) { if (!dd.contains(e.target)) closeDd(); });
    // Un lien du menu referme le menu.
    Array.prototype.forEach.call(dd.querySelectorAll("a.dd-item"), function (a) { a.addEventListener("click", closeDd); });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    closeMenu();
    if (dd && ddBtn) { dd.classList.remove("open"); ddBtn.setAttribute("aria-expanded", "false"); }
  });

  // FAQ : une seule question ouverte à la fois
  var faqItems = Array.prototype.slice.call(document.querySelectorAll(".faq details"));
  faqItems.forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (!d.open) return;
      faqItems.forEach(function (other) { if (other !== d) other.open = false; });
    });
  });

  // Taille réelle du ZIP (HEAD) — garde la valeur statique en cas d'échec
  fetch("download/dbl-story-bot-portable.zip", { method: "HEAD" }).then(function (r) {
    if (!r.ok) return null;
    var len = r.headers.get("content-length");
    if (!len) return null;
    var mo = Number(len) / (1024 * 1024);
    if (!isFinite(mo) || mo <= 0) return null;
    var txt = "≈ " + mo.toFixed(mo >= 10 ? 1 : 2).replace(".", ",") + " Mo";
    ["file-size", "file-size-2"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = txt;
    });
    return null;
  }).catch(function () { /* fichier absent ou file:// : texte statique conservé */ });

  // Année du pied de page
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  // Partager le lien : feuille de partage native sur mobile, copie sur ordinateur
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = txt;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) resolve(); else reject(new Error("copie impossible"));
      } catch (e) { reject(e); }
    });
  }
  var shareBtn = document.getElementById("share-btn");
  if (shareBtn) {
    shareBtn.addEventListener("click", function () {
      var url = location.href.split("#")[0];
      var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      if (coarse && typeof navigator.share === "function") {
        navigator.share({
          title: "DBL Story Bot — Dragon Ball Legends",
          text: "DBL Story Bot : le bot pour Dragon Ball Legends (Histoire et œuvre originale).",
          url: url
        }).catch(function () { /* partage annulé */ });
        return;
      }
      copyText(url).then(function () {
        toast("Lien copié : ouvre-le sur ton autre appareil.");
      }).catch(function () {
        toast("Copie le lien de la page : " + url);
      });
    });
  }

  // Installer le site comme application quand le navigateur le propose
  // (bouton du haut de page « Installer l'application » + bouton du menu Questions)
  var installBtns = [document.getElementById("install-btn-hero"), document.getElementById("install-btn")].filter(Boolean);
  var deferredPrompt = null;
  function showInstall() { installBtns.forEach(function (b) { b.hidden = false; }); }
  function hideInstall() { installBtns.forEach(function (b) { b.hidden = true; }); }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showInstall();
  });
  installBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      if (!deferredPrompt) { hideInstall(); return; }
      var p = deferredPrompt;
      deferredPrompt = null;
      try {
        var call = p.prompt();
        if (call && typeof call.then === "function") call.catch(function () { /* invite refusée */ });
        if (p.userChoice && typeof p.userChoice.then === "function") p.userChoice.then(hideInstall, hideInstall);
        else hideInstall();
      } catch (e) { hideInstall(); }
    });
  });
  window.addEventListener("appinstalled", function () {
    hideInstall();
    toast("Site ajouté à tes appareils.");
  });

  // Hors connexion : service worker (HTTPS ou local uniquement)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* ignore */ });
    });
  }
})();
