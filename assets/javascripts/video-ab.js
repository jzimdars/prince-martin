/* A/B trailer events for GoatCounter. Cookieless; assignment lives in localStorage.
 *
 * Official count.js has no event queue and is loaded async, so an impression
 * fired at page load can run before goatcounter.count exists and would be
 * dropped. We keep our own pending list and flush it with the documented
 * setInterval wait until count() is available.
 *
 * no_session: true so each page view's impression, play, 75% watch, and book
 * click is counted (totals, not once per session).
 */
(function () {
  if (window.__videoAbBound) return;
  window.__videoAbBound = true;
  window.__videoAbEvents = window.__videoAbEvents || [];

  var pending = [];
  var waiter = null;
  var WAIT_MS = 100;
  var WAIT_MAX_MS = 15000;
  var waited = 0;

  function counterReady() {
    return window.goatcounter && typeof window.goatcounter.count === "function";
  }

  function flush() {
    if (!counterReady()) return false;
    var q = pending.splice(0, pending.length);
    for (var i = 0; i < q.length; i++) {
      window.goatcounter.count(q[i]);
    }
    return true;
  }

  function startWaiter() {
    if (waiter) return;
    waited = 0;
    waiter = setInterval(function () {
      waited += WAIT_MS;
      if (flush() || waited >= WAIT_MAX_MS) {
        clearInterval(waiter);
        waiter = null;
      }
    }, WAIT_MS);
  }

  function logEvent(path, title) {
    var ev = { path: path, title: title || path, event: true };
    window.__videoAbEvents.push(ev);
    if (window.console && typeof console.debug === "function") {
      console.debug("[video-ab]", ev.path, ev.title);
    }
    var payload = {
      path: ev.path,
      title: ev.title,
      event: true,
      no_session: true
    };
    if (counterReady()) {
      window.goatcounter.count(payload);
    } else {
      pending.push(payload);
      startWaiter();
    }
  }

  function isBookOrBuyLink(href) {
    return /\/products\/|amazon\.com|bookshop\.org|barnesandnoble\.com|walmart\.com/i.test(href || "");
  }

  function inSeriesContent(link) {
    if (!link.closest) return false;
    if (!link.closest(".series-page")) return false;
    if (link.closest(".site-header, .footer, footer")) return false;
    return true;
  }

  function clickLabel(link, href) {
    var aria = (link.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
    if (aria) return aria.slice(0, 80);
    var img = link.querySelector && link.querySelector("img[alt]");
    if (img) {
      var alt = (img.getAttribute("alt") || "").replace(/\s+/g, " ").trim();
      if (alt) return alt.slice(0, 80);
    }
    var m = (href || "").match(/\/products\/([^\/?#]+)/i);
    if (m) {
      try {
        return decodeURIComponent(m[1]).replace(/-/g, " ").slice(0, 80);
      } catch (e) {
        return m[1].replace(/-/g, " ").slice(0, 80);
      }
    }
    return (link.textContent || href || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
  }

  function setup(video) {
    if (video.getAttribute("data-video-ab-ready")) return;
    var test = video.getAttribute("data-video-ab");
    if (!test) return;
    var variant = video.getAttribute("data-variant");
    if (!variant) {
      var dataEl = video.parentElement && video.parentElement.querySelector(".js-video-ab-variants");
      if (dataEl) {
        try {
          var variants = JSON.parse(dataEl.textContent);
          if (variants && variants[0]) {
            variant = variants[0].id;
            video.setAttribute("data-variant", variant);
          }
        } catch (e) {}
      }
    }
    if (!variant) return;
    video.setAttribute("data-video-ab-ready", "1");

    var prefix = "video-ab/" + test + "/" + variant + "/";
    logEvent(prefix + "impression", "Video shown: " + test + " / " + variant);

    var played = false;
    var watched = false;
    video.addEventListener("play", function () {
      if (played) return;
      played = true;
      logEvent(prefix + "play", "Video play: " + test + " / " + variant);
    });
    function checkWatch() {
      if (watched) return;
      if (video.duration && video.currentTime / video.duration >= 0.75) {
        watched = true;
        logEvent(prefix + "watch75", "Video 75%: " + test + " / " + variant);
      }
    }
    video.addEventListener("timeupdate", checkWatch);
    video.addEventListener("seeked", checkWatch);
    video.addEventListener("ended", checkWatch);

    document.addEventListener("click", function (event) {
      var link = event.target && event.target.closest && event.target.closest("a[href]");
      if (!link) return;
      if (!inSeriesContent(link)) return;
      var href = link.getAttribute("href") || "";
      if (!isBookOrBuyLink(href)) return;
      logEvent(prefix + "click", "Book/buy click (" + variant + "): " + clickLabel(link, href));
    }, true);
  }

  function init() {
    var videos = document.querySelectorAll("video[data-video-ab]");
    for (var i = 0; i < videos.length; i++) setup(videos[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
