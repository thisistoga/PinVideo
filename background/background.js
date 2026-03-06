chrome.runtime.onMessage.addListener(function (message, _sender, _sendResponse) {
  if (message.action === "download" && message.url) {
    const url = message.url;
    const filename = "pinterest_video_" + Date.now() + ".mp4";

    chrome.downloads.download(
      {
        url: url,
        filename: filename,
        saveAs: true,
      },
      function (downloadId) {
        if (chrome.runtime.lastError) {
          console.error("Download failed:", chrome.runtime.lastError.message);
        } else {
          console.log("Download started with ID:", downloadId);
        }
      }
    );
  }
});
