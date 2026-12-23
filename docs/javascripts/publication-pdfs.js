/* Direct PDF links are curated separately from the publications and Scholar data. */
(function () {
  "use strict";

  var activeRoot = null;

  function doiKey(value) {
    return value.toLowerCase().replace(/[.,;]+$/, "").replace(/\.abstract$/, "");
  }

  function canonicalLink(item) {
    return item.querySelector(".jw-pub-item__link[href]") ||
      Array.prototype.find.call(item.querySelectorAll("a[href]"), function (link) {
        return link.textContent.trim().toLowerCase() === "website";
      });
  }

  function manifestKeys(item, source) {
    var keys = [];
    var canonicalDoi = null;
    if (source) {
      keys.push(source.getAttribute("href"), source.href);
      var sourceUrl = new URL(source.href, document.baseURI);
      if (["doi.org", "dx.doi.org"].includes(sourceUrl.hostname)) {
        canonicalDoi = doiKey(decodeURIComponent(sourceUrl.pathname.slice(1)));
        keys.push(canonicalDoi);
      }
    }
    if (!canonicalDoi) {
      var printedDoi = item.textContent.match(/\bdoi\s*:\s*(10\.\d{4,9}\/[^\s\])"'<>]+)/i);
      if (printedDoi) keys.push(doiKey(printedDoi[1]));
    }
    return keys.filter(Boolean);
  }

  function verifiedHref(value, base) {
    if (typeof value !== "string" || value !== value.trim()) return null;
    try {
      var url;
      if (value.startsWith("https://")) {
        url = new URL(value);
        return url.username || url.password ? null : url.href;
      }
      if (!/^pdfs\/(?:[\w.-]+\/)*[\w.-]+\.pdf$/i.test(value)) return null;
      if (value.split("/").some(function (part) { return part === "." || part === ".."; })) return null;
      url = new URL(value, base);
      return url.origin === base.origin && url.pathname.startsWith(base.pathname + "pdfs/") ? url.href : null;
    } catch (_) {
      return null;
    }
  }

  function addButtons(entries, base) {
    document.querySelectorAll(".jw-pub-item").forEach(function (item) {
      if (item.querySelector(".jw-pub-pdf")) return;
      var source = canonicalLink(item);
      var key = manifestKeys(item, source).find(function (candidate) {
        return Object.prototype.hasOwnProperty.call(entries, candidate);
      });
      if (!key) return;
      var href = verifiedHref(entries[key], base);
      if (!href) return;

      var title = item.querySelector("strong");
      var button = document.createElement("a");
      button.className = "jw-pub-pdf";
      button.textContent = "PDF";
      button.setAttribute("aria-label", title
        ? "Open PDF: " + title.textContent.trim() + " (opens in a new tab)"
        : "Open publication PDF (opens in a new tab)");
      button.href = href;
      button.target = "_blank";
      button.rel = "noopener noreferrer";

      var target = item.querySelector("li") || item.querySelector("p") || item;
      target.appendChild(button);
    });
  }

  function init() {
    var root = document.querySelector("[data-jw-pdf-src]");
    if (!root || activeRoot === root) return;
    activeRoot = root;
    var manifest = new URL(root.getAttribute("data-jw-pdf-src"), document.baseURI);

    fetch(manifest.href, { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load the publication PDF list");
        return response.json();
      })
      .then(function (entries) {
        if (document.querySelector("[data-jw-pdf-src]") !== root) return;
        if (!entries || Array.isArray(entries) || typeof entries !== "object") return;
        addButtons(entries, new URL("../", manifest));
      })
      .catch(function (error) {
        if (window.console) console.warn(error);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
  if (typeof document$ !== "undefined") {
    document$.subscribe(init);
  } else {
    document.addEventListener("DOMContentSwitch", init);
  }
}());
