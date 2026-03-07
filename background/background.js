chrome.runtime.onMessage.addListener(function (message, _sender, _sendResponse) {
  if (message.action === "download" && message.url) {
    var url = message.url;
    var filename = "pinterest_video_" + Date.now() + ".mp4";

    // For data: URLs, download directly
    if (url.startsWith("data:")) {
      chrome.downloads.download(
        { url: url, filename: filename, saveAs: true },
        handleDownloadResult
      );
      return;
    }

    // For regular URLs, fetch with proper headers first to avoid "offline" errors
    fetch(url, {
      headers: {
        Referer: "https://www.pinterest.com/",
        Origin: "https://www.pinterest.com",
      },
    })
      .then(function (response) {
        return response.blob();
      })
      .then(function (blob) {
        // Convert to object URL for reliable downloading
        var reader = new FileReader();
        reader.onloadend = function () {
          chrome.downloads.download(
            { url: reader.result, filename: filename, saveAs: true },
            handleDownloadResult
          );
        };
        reader.readAsDataURL(blob);
      })
      .catch(function () {
        // Fallback: try direct download anyway
        chrome.downloads.download(
          { url: url, filename: filename, saveAs: true },
          handleDownloadResult
        );
      });
  }
});

function handleDownloadResult(downloadId) {
  if (chrome.runtime.lastError) {
    console.error("Download failed:", chrome.runtime.lastError.message);
  } else {
    console.log("Download started with ID:", downloadId);
  }
}
