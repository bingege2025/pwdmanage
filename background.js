chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "smart_fill") {
    handleSmartFill(request.data);
  }
});

async function handleSmartFill(data) {
  const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // 判断网址是否一致（忽略末尾斜杠）
  if (currentTab && isStrictlySame(currentTab.url, data.url)) {
    console.log("网址匹配，直接填充");
    sendMessageToTab(currentTab.id, data);
  } else {
    console.log("网址不匹配，打开新标签页");
    chrome.tabs.create({ url: data.url }, (newTab) => {
      // 监听加载完成
      const listener = (tabId, changeInfo) => {
        if (tabId === newTab.id && changeInfo.status === 'complete') {
          // 延迟800ms确保页面渲染完成
          setTimeout(() => {
            sendMessageToTab(tabId, data);
          }, 800);
          chrome.tabs.onUpdated.removeListener(listener);
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });
  }
}

function sendMessageToTab(tabId, data) {
  chrome.tabs.sendMessage(tabId, {
    action: "fill_form",
    data: data
  }).catch(err => console.log("发送失败，可能页面未加载content script", err));
}

function isStrictlySame(url1, url2) {
  try {
    if (!url1 || !url2) return false;
    const s1 = new URL(url1).href.replace(/\/$/, "");
    const s2 = new URL(url2).href.replace(/\/$/, "");
    return s1 === s2;
  } catch (e) { return false; }
}