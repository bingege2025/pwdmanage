document.addEventListener('DOMContentLoaded', () => {
  const statusMsg = document.getElementById('statusMsg');
  const dataBody = document.getElementById('dataBody');
  const searchInput = document.getElementById('searchInput');
  const historyArea = document.getElementById('historyArea');

  // 内存数据缓存
  let CACHE_DATA = [];

  // 1. 初始化：加载历史 -> 读取本地文件
  loadSearchHistory().then(() => {
    fetchAndLoadData();
  });

  // 2. 监听搜索输入
  searchInput.addEventListener('input', (e) => {
    performSearch(e.target.value);
  });

  // --- 核心逻辑 ---

  /**
   * 读取插件目录下的 pwd.txt
   */
  function fetchAndLoadData() {
    fetch('pwd.txt')
      .then(response => {
        if (!response.ok) throw new Error("未找到文件");
        return response.text();
      })
      .then(text => {
        parseAndSave(text);
      })
      .catch(err => {
        statusMsg.textContent = "❌ 错误: 请将 pwd.txt 放入插件文件夹并重载插件";
        statusMsg.style.color = "#d32f2f";
        statusMsg.style.background = "#ffebee";
      });
  }

  /**
   * 解析数据
   */
  function parseAndSave(text) {
    const lines = text.split(/\r?\n/);
    const records = [];

    lines.forEach(line => {
      line = line.trim();
      if (!line) return;
      const parts = line.split(/\s+/);
      
      // 至少5列: CustID, Name, UserID, Password, URL
      if (parts.length >= 5) {
        records.push({
          custId: parts[0],
          name: parts[1],
          userId: parts[2],
          password: parts[3],
          url: parts[4]
        });
      }
    });

    CACHE_DATA = records;
    statusMsg.textContent = `✅ 已加载 ${records.length} 条数据`;
    
    // 数据加载完毕后，应用搜索框中的内容（如果有历史自动填入的话）
    performSearch(searchInput.value);
  }

  /**
   * 加载历史记录并填入搜索框
   */
  function loadSearchHistory() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['searchHistory'], (result) => {
        const history = result.searchHistory || [];
        renderHistoryTags(history);
        
        // 如果有历史，自动填入第一个
        if (history.length > 0) {
          searchInput.value = history[0];
        }
        resolve();
      });
    });
  }

  /**
   * 执行搜索过滤
   */
  function performSearch(keyword) {
    if (!keyword) keyword = "";
    keyword = keyword.trim().toLowerCase();
    
    let filtered = CACHE_DATA;

    if (keyword) {
      filtered = CACHE_DATA.filter(item => {
        return (item.custId && item.custId.toLowerCase().includes(keyword)) ||
               (item.name && item.name.toLowerCase().includes(keyword)) ||
               (item.userId && item.userId.toLowerCase().includes(keyword));
      });
    }
    renderTable(filtered);
  }

  /**
   * 渲染表格
   */
  function renderTable(dataList) {
    dataBody.innerHTML = '';
    if (dataList.length === 0) {
      dataBody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#999;padding:20px;">无匹配数据</td></tr>';
      return;
    }

    dataList.forEach((item) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="row-cust" title="${item.custId}">${item.custId}</td>
        <td class="row-name" title="${item.name}">${item.name}</td>
        <td class="row-user" title="${item.userId}">${item.userId}</td>
      `;

      // 点击事件
      tr.addEventListener('click', () => {
        // 1. 保存搜索历史
        const currentSearch = searchInput.value;
        if (currentSearch && currentSearch.trim() !== '') {
          saveToHistory(currentSearch);
        }

        // 2. 构造URL
        let targetUrl = item.url.trim();
        if (!targetUrl.startsWith('http')) {
          targetUrl = 'http://' + targetUrl;
        }

        // 3. 获取选择器配置
        // 需要先读取 selectors.json
        fetch('selectors.json')
          .then(response => response.json())
          .then(selectorsConfig => {
             let domain = new URL(targetUrl).hostname;
             let selectors = selectorsConfig[domain] || selectorsConfig['default'];

             // 4. 发送消息给 background
             chrome.runtime.sendMessage({
               action: "smart_fill",
               data: {
                 url: targetUrl,
                 custId: item.custId,
                 userId: item.userId,
                 password: item.password,
                 selectors: selectors
               }
             });
          })
          .catch(err => {
             console.error("Failed to load selectors.json", err);
             // 如果读取失败，使用硬编码的默认值作为 fallback? 或者提示错误?
             // 这里为了健壮性，我们可以提供一个极其简单的默认值，或者直接报错
              statusMsg.textContent = "❌ 错误: 无法读取 selectors.json";
              statusMsg.style.color = "#d32f2f";
              statusMsg.style.background = "#ffebee";
          });
      });

      dataBody.appendChild(tr);
    });
  }

  /**
   * 渲染历史标签
   */
  function renderHistoryTags(history) {
    historyArea.innerHTML = '';
    history.forEach(text => {
      const tag = document.createElement('span');
      tag.className = 'history-tag';
      tag.textContent = text;
      
      tag.addEventListener('click', () => {
        searchInput.value = text;
        performSearch(text);
      });

      historyArea.appendChild(tag);
    });
  }

  /**
   * 保存历史记录 (限制7条)
   */
  function saveToHistory(keyword) {
    keyword = keyword.trim();
    chrome.storage.local.get(['searchHistory'], (result) => {
      let history = result.searchHistory || [];
      // 去重，移到最前
      history = history.filter(item => item !== keyword);
      history.unshift(keyword);
      // 截断
      if (history.length > 7) history = history.slice(0, 7);
      
      chrome.storage.local.set({ 'searchHistory': history }, () => {
        renderHistoryTags(history);
      });
    });
  }
});