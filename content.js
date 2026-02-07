chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "fill_form") {
    const d = request.data;
    console.log("正在自动填充...");

    // =======================================================
    // ⚠️ 使用传入的 selectors 配置，如果未传入则使用默认（虽然 popup.js 应该总是传入）
    // =======================================================
    const selectors = d.selectors || {
      // Fallback 默认值，防止旧版 popup 调用
      custId: "#custId, input[name='khh'], input[placeholder*='客户']",
      userId: "#userId, input[name='yhb'], input[placeholder*='用户']",
      password: "input[type='password'], #password"
    };

    let count = 0;
    count += fillInput(selectors.custId, d.custId);
    count += fillInput(selectors.userId, d.userId);
    count += fillInput(selectors.password, d.password);
  }
});

function fillInput(selector, value) {
  const el = document.querySelector(selector);
  if (el) {
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  }
  return 0;
}