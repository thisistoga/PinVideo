(function () {
  "use strict";

  const BUTTON_CLASS = "pinvideo-download-btn";
  const PROCESSED_ATTR = "data-pinvideo-processed";

  function findVideoUrl(container) {
    // Look for <video> elements with a src
    const video = container.querySelector("video[src]");
    if (video && video.src) return video.src;

    // Check <video> source children
    const source = container.querySelector("video source[src]");
    if (source && source.src) return source.src;

    return null;
  }

  function createDownloadButton(videoUrl) {
    const btn = document.createElement("button");
    btn.className = BUTTON_CLASS;
    btn.textContent = "Download Video";
    btn.title = "Download this video";
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime.sendMessage({ action: "download", url: videoUrl });
    });
    return btn;
  }

  function processVideos() {
    const videos = document.querySelectorAll("video");

    videos.forEach(function (video) {
      // Find the closest pin container
      const container =
        video.closest('[data-test-id="pin"]') ||
        video.closest('[data-test-id="pinWrapper"]') ||
        video.closest('[role="listitem"]') ||
        video.parentElement?.parentElement;

      if (!container || container.hasAttribute(PROCESSED_ATTR)) return;

      const url = findVideoUrl(container);
      if (!url) return;

      container.setAttribute(PROCESSED_ATTR, "true");

      // Make the container position-relative so we can overlay the button
      const style = window.getComputedStyle(container);
      if (style.position === "static") {
        container.style.position = "relative";
      }

      const btn = createDownloadButton(url);
      container.appendChild(btn);
    });
  }

  // Run on page load and watch for dynamic content
  processVideos();

  const observer = new MutationObserver(function () {
    processVideos();
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
    if (message.action === "getVideos") {
      const videos = document.querySelectorAll("video");
      const urls = [];

      videos.forEach(function (video) {
        const container =
          video.closest('[data-test-id="pin"]') ||
          video.closest('[data-test-id="pinWrapper"]') ||
          video.closest('[role="listitem"]') ||
          video.parentElement?.parentElement;

        const url = findVideoUrl(container || video.parentElement);
        if (url && !urls.includes(url)) {
          urls.push(url);
        }
      });

      sendResponse({ videos: urls });
    }
    return true;
  });
})();
