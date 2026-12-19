// ==============================================================================
// LOCALIZER SCRIPT
// Dynamically localizes steam-leimu theme settings based on Steam client language
// ==============================================================================

(() => {
  if (typeof window !== 'undefined' && window.__leimuLocalizerInit) return;
  if (typeof window !== 'undefined') window.__leimuLocalizerInit = true;

  const TRANSLATIONS = {
    ja: {
      // Tabs
      "General": "全般",
      "Style": "スタイル",
      "Glass": "ガラス",

      // Option Titles
      "Theme Switch": "テーマを切り替え",
      "Corner Radius": "角丸の設定",
      "Glass Material": "ガラス質感",
      "Liquid Opacity": "リキッド透明度",
      "Refraction": "屈折強度",
      "Liquid Blur": "リキッドぼかし",
      "Acrylic Blur": "アクリルぼかし",
      "Acrylic Opacity": "アクリル透明度",
      "Nav Menu": "ナビメニュー",

      // Descriptions
      "Switch between dark and light theme": "テーマをダークまたはライトに切り替えます",
      "Set the corner radius size for UI elements": "UI要素の角の丸みの大きさを設定します",
      "Liquid Glass refracts edges with specular rim; Acrylic is frosted blur; Off keeps classic transparent style": "リキッドガラスは縁の屈折とハイライトを表現、アクリルはすりガラス風ぼかし、オフは従来の透過スタイルを維持します",
      "Tint opacity of the liquid glass panels": "リキッドガラスパネルの色味の不透明度を設定します",
      "Edge refraction strength of the liquid glass": "リキッドガラスの縁の屈折の強さを設定します",
      "Frosted blur strength inside liquid glass": "リキッドガラス内部のすりガラスぼかしの強さを設定します",
      "Blur strength of acrylic panels": "アクリルパネルのぼかしの強さを設定します",
      "Tint opacity of acrylic panels": "アクリルパネルの色味の不透明度を設定します",
      "Morph: nav menus share one in-page glass panel; Native: Steam default popups": "モーフ：ナビメニューが1つのページ内ガラスパネルを共有；ネイティブ：Steam標準のポップアップを使用",

      // Values
      "dark": "ダーク",
      "light": "ライト",
      "small": "小",
      "medium": "中",
      "large": "大",
      "Liquid Glass": "リキッドガラス",
      "Acrylic": "アクリル",
      "Off": "オフ",
      "Morph": "モーフ",
      "Native": "ネイティブ"
    },
    zh: {
      // Tabs
      "General": "常规",
      "Style": "样式",
      "Glass": "玻璃",

      // Option Titles
      "Theme Switch": "主题切换",
      "Corner Radius": "圆角大小",
      "Glass Material": "玻璃材质",
      "Liquid Opacity": "液态玻璃不透明度",
      "Refraction": "折射强度",
      "Liquid Blur": "液态玻璃模糊",
      "Acrylic Blur": "亚克力模糊",
      "Acrylic Opacity": "亚克力不透明度",
      "Nav Menu": "导航菜单",

      // Descriptions
      "Switch between dark and light theme": "在深色和浅色主题之间切换",
      "Set the corner radius size for UI elements": "设置界面元素的圆角大小",
      "Liquid Glass refracts edges with specular rim; Acrylic is frosted blur; Off keeps classic transparent style": "液态玻璃呈现边缘折射与高光轮廓；亚克力为磨砂模糊；关闭则保留经典透明风格",
      "Tint opacity of the liquid glass panels": "液态玻璃面板的着色不透明度",
      "Edge refraction strength of the liquid glass": "液态玻璃的边缘折射强度",
      "Frosted blur strength inside liquid glass": "液态玻璃内部的磨砂模糊强度",
      "Blur strength of acrylic panels": "亚克力面板的模糊强度",
      "Tint opacity of acrylic panels": "亚克力面板的着色不透明度",
      "Morph: nav menus share one in-page glass panel; Native: Steam default popups": "变形：导航菜单共用同一个页内玻璃面板；原生：使用 Steam 默认弹出菜单",

      // Values
      "dark": "深色",
      "light": "浅色",
      "small": "小",
      "medium": "中",
      "large": "大",
      "Liquid Glass": "液态玻璃",
      "Acrylic": "亚克力",
      "Off": "关闭",
      "Morph": "变形",
      "Native": "原生"
    },
    'zh-tw': {
      // Tabs
      "General": "一般",
      "Style": "樣式",
      "Glass": "玻璃",

      // Option Titles
      "Theme Switch": "主題切換",
      "Corner Radius": "圓角大小",
      "Glass Material": "玻璃材質",
      "Liquid Opacity": "液態玻璃不透明度",
      "Refraction": "折射強度",
      "Liquid Blur": "液態玻璃模糊",
      "Acrylic Blur": "壓克力模糊",
      "Acrylic Opacity": "壓克力不透明度",
      "Nav Menu": "導覽選單",

      // Descriptions
      "Switch between dark and light theme": "在深色與淺色主題之間切換",
      "Set the corner radius size for UI elements": "設定介面元素的圓角大小",
      "Liquid Glass refracts edges with specular rim; Acrylic is frosted blur; Off keeps classic transparent style": "液態玻璃呈現邊緣折射與高光輪廓；壓克力為霧面模糊；關閉則保留經典透明風格",
      "Tint opacity of the liquid glass panels": "液態玻璃面板的著色不透明度",
      "Edge refraction strength of the liquid glass": "液態玻璃的邊緣折射強度",
      "Frosted blur strength inside liquid glass": "液態玻璃內部的霧面模糊強度",
      "Blur strength of acrylic panels": "壓克力面板的模糊強度",
      "Tint opacity of acrylic panels": "壓克力面板的著色不透明度",
      "Morph: nav menus share one in-page glass panel; Native: Steam default popups": "變形：導覽選單共用同一個頁內玻璃面板；原生：使用 Steam 預設彈出選單",

      // Values
      "dark": "深色",
      "light": "淺色",
      "small": "小",
      "medium": "中",
      "large": "大",
      "Liquid Glass": "液態玻璃",
      "Acrylic": "壓克力",
      "Off": "關閉",
      "Morph": "變形",
      "Native": "原生"
    }
  };

  // Helper to get active language
  function getSteamLanguage() {
    if (typeof window !== 'undefined') {
      if (window.g_Language) return window.g_Language.toLowerCase();
    }
    const htmlLang = document.documentElement.getAttribute('lang');
    if (htmlLang) return htmlLang.toLowerCase();
    if (typeof navigator !== 'undefined' && navigator.language) {
      return navigator.language.toLowerCase();
    }
    return 'english';
  }

  const lang = getSteamLanguage();
  let activeLang = 'en';
  if (lang.startsWith('ja') || lang === 'japanese') {
    activeLang = 'ja';
  } else if (
    lang === 'tchinese' ||
    lang.startsWith('zh-tw') ||
    lang.startsWith('zh-hk') ||
    lang.startsWith('zh-mo') ||
    lang.includes('hant')
  ) {
    activeLang = 'zh-tw';
  } else if (lang === 'schinese' || lang.startsWith('zh')) {
    activeLang = 'zh';
  }

  if (activeLang === 'en') return;

  const dict = TRANSLATIONS[activeLang];
  let isTranslating = false;

  // Helper to translate a single text node
  function translateNode(node) {
    if (isTranslating || !node.nodeValue) return;
    const text = node.nodeValue.trim();
    if (Object.prototype.hasOwnProperty.call(dict, text)) {
      isTranslating = true;
      node.nodeValue = dict[text];
      isTranslating = false;
    }
  }

  // Walk element and translate all child text nodes
  function translateElement(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      translateNode(node);
    }
  }

  // Observe and translate
  function init() {
    if (!document.body) return;
    translateElement(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          translateNode(mutation.target);
        } else if (mutation.type === 'childList') {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              translateElement(node);
            } else if (node.nodeType === Node.TEXT_NODE) {
              translateNode(node);
            }
          }
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
