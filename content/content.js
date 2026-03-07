(function () {
  "use strict";

  const BUTTON_CLASS = "pinvideo-download-btn";
  const PROCESSED_ATTR = "data-pinvideo-processed";

  function findVideoUrl(container) {
    // 1. Look for direct .mp4 URLs in video src
    const video = container.querySelector("video");
    if (video) {
      // Check src attribute directly (not the resolved blob: URL)
      const rawSrc = video.getAttribute("src");
      if (rawSrc && rawSrc.includes(".mp4")) return rawSrc;
      if (rawSrc && !rawSrc.startsWith("blob:")) return rawSrc;
    }

    // 2. Check <source> elements
    const source = container.querySelector("video source[src]");
    if (source) {
      const rawSrc = source.getAttribute("src");
      if (rawSrc && !rawSrc.startsWith("blob:")) return rawSrc;
    }

    // 3. Look for video URL in Pinterest's embedded JSON data
    const scripts = container.querySelectorAll("script[type='application/ld+json']");
    for (const script of scripts) {
      try {
        const data = JSON.parse(script.textContent);
        if (data.contentUrl) return data.contentUrl;
      } catch (_) {}
    }

    return null;
  }

  // Extract video URL from Pinterest's page-level data
  function findVideoUrlFromPageData() {
    const urls = [];

    // Method 1: Look in __PWS_DATA__ (Pinterest's page data object)
    try {
      const scripts = document.querySelectorAll("script#__PWS_DATA__");
      for (const script of scripts) {
        const text = script.textContent;
        const matches = text.match(/https?:\/\/v[^"]*\.mp4[^"]*/g);
        if (matches) urls.push(...matches);
      }
    } catch (_) {}

    // Method 2: Scan all script tags for video URLs
    try {
      const allScripts = document.querySelectorAll("script");
      for (const script of allScripts) {
        if (!script.textContent) continue;
        // Match pinimg.com video URLs
        const matches = script.textContent.match(
          /https?:\/\/v[^"'\s]*?pinimg\.com[^"'\s]*?\.mp4[^"'\s]*/g
        );
        if (matches) {
          for (const m of matches) {
            // Clean up escaped characters
            const clean = m.replace(/\\u002F/g, "/").replace(/\\/g, "");
            if (!urls.includes(clean)) urls.push(clean);
          }
        }
      }
    } catch (_) {}

    // Method 3: Look for video URLs in JSON-LD
    try {
      const ldScripts = document.querySelectorAll(
        'script[type="application/ld+json"]'
      );
      for (const script of ldScripts) {
        const data = JSON.parse(script.textContent);
        if (data.contentUrl) urls.push(data.contentUrl);
        if (data.video && data.video.contentUrl)
          urls.push(data.video.contentUrl);
      }
    } catch (_) {}

    return [...new Set(urls)];
  }

  // Fetch a blob: URL from the page context and convert to a data URL
  function blobToDataUrl(blobUrl) {
    return fetch(blobUrl)
      .then(function (r) {
        return r.blob();
      })
      .then(function (blob) {
        return new Promise(function (resolve, reject) {
          const reader = new FileReader();
          reader.onloadend = function () {
            resolve(reader.result);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      });
  }

  function createDownloadButton(videoUrl, videoElement) {
    const btn = document.createElement("button");
    btn.className = BUTTON_CLASS;
    btn.textContent = "Download Video";
    btn.title = "Download this video";
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();

      btn.textContent = "Preparing...";
      btn.disabled = true;

      resolveDownloadUrl(videoUrl, videoElement).then(function (url) {
        chrome.runtime.sendMessage({ action: "download", url: url });
        btn.textContent = "Started!";
        setTimeout(function () {
          btn.textContent = "Download Video";
          btn.disabled = false;
        }, 2000);
      }).catch(function () {
        btn.textContent = "Failed";
        setTimeout(function () {
          btn.textContent = "Download Video";
          btn.disabled = false;
        }, 2000);
      });
    });
    return btn;
  }

  // Resolve the best downloadable URL
  function resolveDownloadUrl(videoUrl, videoElement) {
    // If we already have a direct .mp4 URL, use it
    if (videoUrl && !videoUrl.startsWith("blob:")) {
      return Promise.resolve(videoUrl);
    }

    // Try to find a real URL from page data
    const pageUrls = findVideoUrlFromPageData();
    if (pageUrls.length > 0) {
      // Pick the highest quality (usually the longest URL or first match)
      return Promise.resolve(pageUrls[0]);
    }

    // Last resort: convert blob URL to data URL
    var blobSrc = videoUrl;
    if (!blobSrc && videoElement) {
      blobSrc = videoElement.src;
    }
    if (blobSrc && blobSrc.startsWith("blob:")) {
      return blobToDataUrl(blobSrc);
    }

    return Promise.reject(new Error("No downloadable URL found"));
  }

  function processVideos() {
    const videos = document.querySelectorAll("video");

    videos.forEach(function (video) {
      const container =
        video.closest('[data-test-id="pin"]') ||
        video.closest('[data-test-id="pinWrapper"]') ||
        video.closest('[role="listitem"]') ||
        video.closest('[data-test-id="closeup-body"]') ||
        video.parentElement?.parentElement;

      if (!container || container.hasAttribute(PROCESSED_ATTR)) return;

      container.setAttribute(PROCESSED_ATTR, "true");

      // Try to find a direct URL first
      var url = findVideoUrl(container);

      // Even if no direct URL, we might resolve it later via page data or blob
      if (!url) {
        url = video.src || null;
      }

      if (!url) return;

      const style = window.getComputedStyle(container);
      if (style.position === "static") {
        container.style.position = "relative";
      }

      const btn = createDownloadButton(url, video);
      container.appendChild(btn);
    });
  }

  processVideos();

  const observer = new MutationObserver(function () {
    processVideos();
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener(function (
    message,
    _sender,
    sendResponse
  ) {
    if (message.action === "getVideos") {
      const urls = [];

      // Collect from video elements
      const videos = document.querySelectorAll("video");
      videos.forEach(function (video) {
        const container =
          video.closest('[data-test-id="pin"]') ||
          video.closest('[data-test-id="pinWrapper"]') ||
          video.closest('[role="listitem"]') ||
          video.closest('[data-test-id="closeup-body"]') ||
          video.parentElement?.parentElement;

        const url = findVideoUrl(container || video.parentElement);
        if (url && !url.startsWith("blob:") && !urls.includes(url)) {
          urls.push(url);
        }
      });

      // Also collect from page data
      const pageUrls = findVideoUrlFromPageData();
      for (const u of pageUrls) {
        if (!urls.includes(u)) urls.push(u);
      }

      sendResponse({ videos: urls });
    }
    return true;
  });
})();
