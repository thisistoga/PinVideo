(function () {
  const statusEl = document.getElementById("status");
  const videoListEl = document.getElementById("video-list");
  const notPinterestEl = document.getElementById("not-pinterest");

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    const tab = tabs[0];

    if (!tab || !tab.url || !tab.url.includes("pinterest.com")) {
      statusEl.classList.add("hidden");
      notPinterestEl.classList.remove("hidden");
      return;
    }

    chrome.tabs.sendMessage(tab.id, { action: "getVideos" }, function (response) {
      if (chrome.runtime.lastError || !response || !response.videos) {
        statusEl.textContent = "No videos found on this page.";
        return;
      }

      const videos = response.videos;

      if (videos.length === 0) {
        statusEl.textContent = "No videos found on this page.";
        return;
      }

      statusEl.textContent = videos.length + " video(s) found:";

      videos.forEach(function (url, index) {
        const item = document.createElement("div");
        item.className = "video-item";

        const label = document.createElement("span");
        label.textContent = "Video " + (index + 1);
        label.title = url;

        const btn = document.createElement("button");
        btn.className = "download-btn";
        btn.textContent = "Download";
        btn.addEventListener("click", function () {
          chrome.runtime.sendMessage({ action: "download", url: url });
          btn.textContent = "Started!";
          btn.disabled = true;
          setTimeout(function () {
            btn.textContent = "Download";
            btn.disabled = false;
          }, 2000);
        });

        item.appendChild(label);
        item.appendChild(btn);
        videoListEl.appendChild(item);
      });
    });
  });
})();
