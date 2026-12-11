(function(){var h=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark",g=localStorage.getItem("theme")??h;document.documentElement.setAttribute("saved-theme",g);var d=l=>{let i=new CustomEvent("themechange",{detail:{theme:l}});document.dispatchEvent(i)};document.addEventListener("nav",()=>{let l=()=>{let u=document.documentElement.getAttribute("saved-theme")==="dark"?"light":"dark";document.documentElement.setAttribute("saved-theme",u),localStorage.setItem("theme",u),d(u)},i=u=>{let s=u.matches?"dark":"light";document.documentElement.setAttribute("saved-theme",s),localStorage.setItem("theme",s),d(s)};for(let u of document.getElementsByClassName("darkmode"))u.addEventListener("click",l),window.addCleanup(()=>u.removeEventListener("click",l));let c=window.matchMedia("(prefers-color-scheme: dark)");c.addEventListener("change",i),window.addCleanup(()=>c.removeEventListener("change",i))})})();


/* 运行时相对链接修复：Quartz 的 explorer/搜索按"无尾斜杠"语义生成 ../ 链接，
   GitHub Pages 会 301 到带尾斜杠 URL 导致层数错位。此处按 body[data-slug]
   把运行时生成的相对链接解析为子站绝对路径。 */
(function () {
  var PREFIX = "/yinhangzhe-shixiknowledge";
  function resolveRel(href) {
    var slug = (document.body && document.body.dataset && document.body.dataset.slug) || "";
    var parts = slug.split("/").filter(function (x) { return x; });
    if (parts.length) parts.pop();
    var rest = href, ups = 0;
    while (rest.indexOf("../") === 0) { rest = rest.slice(3); ups += 1; }
    if (rest.indexOf("./") === 0) { rest = rest.slice(2); }
    else if (rest === "..") { rest = ""; ups += 1; }
    else if (rest === ".") { rest = ""; }
    if (ups > parts.length) ups = parts.length;
    var segs = parts.slice(0, parts.length - ups);
    if (rest) segs.push(rest);
    return PREFIX + "/" + segs.join("/");
  }
  function fixAll() {
    var nodes = document.querySelectorAll('a[href^="./"], a[href^="../"]');
    for (var i = 0; i < nodes.length; i++) {
      var h = nodes[i].getAttribute("href");
      if (!h) continue;
      try { nodes[i].setAttribute("href", resolveRel(h)); } catch (e) {}
    }
    if (!SLUGSET) return;
    /* Quartz 搜索用 location 绝对化链接，绕过了 <base>，会多叠一层路径。
       用 contentIndex 的 slug 集合做后缀匹配修正。 */
    var all = document.querySelectorAll("a[href]");
    for (var j = 0; j < all.length; j++) {
      var raw = all[j].getAttribute("href") || "";
      var hash = "", p = raw, q = p.indexOf("#");
      if (q >= 0) { hash = p.slice(q); p = p.slice(0, q); }
      var path = p;
      if (p.indexOf("http://") === 0 || p.indexOf("https://") === 0) {
        try {
          var u = new URL(p);
          if (u.origin !== location.origin) continue;
          path = u.pathname;
        } catch (e) { continue; }
      }
      try { path = decodeURIComponent(path); } catch (e) {}
      if (path.indexOf(PREFIX + "/") !== 0) continue;
      while (path.length > 1 && path.charAt(path.length - 1) === "/") path = path.slice(0, -1);
      if (SLUGSET[path]) continue;
      var segs = path.split("/");
      for (var k = 1; k < segs.length; k++) {
        var cand = segs.slice(k).join("/");
        if (SLUGSET[PREFIX + "/" + cand]) {
          all[j].setAttribute("href", PREFIX + "/" + cand + hash);
          break;
        }
      }
    }
  }
  var SLUGSET = null, SLUG_LOADING = false;
  /* 搜索只在用户真正打开时才需要全量 slug 表（约 1.5MB），避免每页无谓拉取 */
  function loadSlugs() {
    if (SLUGSET || SLUG_LOADING) return;
    SLUG_LOADING = true;
    try {
      fetch(PREFIX + "/static/contentIndex.json")
        .then(function (r) { return r.json(); })
        .then(function (d) {
          SLUGSET = {};
          Object.keys(d).forEach(function (k) { SLUGSET[PREFIX + "/" + k] = 1; });
          fixAll();
        })
        .catch(function () { SLUG_LOADING = false; });
    } catch (e) { SLUG_LOADING = false; }
  }
  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; fixAll(); }, 60);
  }
  /* 搜索交互出现时再绑定：slug 表只在用户真正搜索时才加载 */
  function bindSearch() {
    var bar = document.getElementById("search-bar");
    if (bar && !bar.dataset.slugBound) {
      bar.dataset.slugBound = "1";
      bar.addEventListener("focus", loadSlugs);
      bar.addEventListener("input", loadSlugs);
    }
    var btns = document.querySelectorAll(".search-button");
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].dataset.slugBound) continue;
      btns[i].dataset.slugBound = "1";
      btns[i].addEventListener("pointerdown", loadSlugs);
      btns[i].addEventListener("focus", loadSlugs);
    }
  }
  function boot() {
    fixAll();
    injectBackLink();
    bindSearch();
    if (window.MutationObserver) {
      /* 只观察节点增删：搜索与 explorer 渲染新链接时才需要修正；
         不再监听 href 属性，避免自身改写回调与输入时反复全量扫描。 */
      new MutationObserver(schedule).observe(document.body, {
        childList: true, subtree: true
      });
    }
  }
  /* SPA 导航后同步 <base>，保证运行时相对链接按"无尾斜杠"语义解析 */
  function syncBase() {
    var slug = (document.body && document.body.dataset && document.body.dataset.slug) || "";
    var parts = slug.split("/").filter(function (x) { return x; });
    if (parts.length) parts.pop();
    var href = PREFIX + "/" + (parts.length ? parts.join("/") + "/" : "");
    var b = document.querySelector("base");
    if (!b) { b = document.createElement("base"); document.head.appendChild(b); }
    b.setAttribute("href", href);
  }
  document.addEventListener("nav", syncBase);
  /* 侧边栏注入「返回主站」入口（主站首页已有进入本子站的卡片） */
  function injectBackLink() {
    var sidebar = document.querySelector(".left.sidebar");
    if (!sidebar || sidebar.querySelector(".back-to-main")) return;
    var title = sidebar.querySelector(".page-title");
    if (!title) return;
    var a = document.createElement("a");
    a.className = "back-to-main";
    a.href = "https://1234k-lang.github.io/langjian-knowledge/";
    a.textContent = "← 返回引航者主站";
    a.style.cssText = "display:inline-block;margin:.15rem 0 .7rem;padding:.28rem .6rem;"
      + "border:1px solid var(--lightgray);border-radius:.4rem;font-size:.78rem;"
      + "line-height:1.5;color:var(--darkgray);text-decoration:none;background:var(--light);";
    a.addEventListener("mouseenter", function () { a.style.borderColor = "var(--secondary)"; });
    a.addEventListener("mouseleave", function () { a.style.borderColor = "var(--lightgray)"; });
    title.insertAdjacentElement("afterend", a);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  document.addEventListener("nav", function () { schedule(); injectBackLink(); bindSearch(); });
  /* 强制整页跳转到主站：Quartz router 会把同域跨目录链接当站内页做 SPA 替换，
     导致目标站点的脚本不执行。捕获阶段截断事件，交给浏览器默认导航。 */
  document.addEventListener("click", function (e) {
    var t = e.target;
    var a = t && t.closest ? t.closest('a[href*="langjian-knowledge"]') : null;
    if (!a) return;
    e.stopImmediatePropagation();
  }, true);
})();
