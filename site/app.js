/* 硬件学习助手 前端逻辑（纯静态、零依赖） */
(function () {
  'use strict';

  const DATA = window.HW_DATA;
  if (!DATA) {
    document.title = '缺少数据文件';
    document.body.innerHTML =
      '<div style="padding:48px;font-family:sans-serif"><h1>缺少 site/data.js</h1>' +
      '<p>请先在项目根目录运行 <code>node build.js</code> 生成数据，再打开本页面。</p></div>';
    return;
  }

  const STORE_KEY = 'hw-study-progress-v1';
  const $ = sel => document.querySelector(sel);

  /* ---------- 目录与进度 ---------- */
  const flat = [];
  for (const m of DATA.modules) {
    for (const c of m.chapters) {
      flat.push({
        kind: 'chapter', id: c.id, file: c.file,
        title: c.title, title_en: c.title_en,
        moduleId: m.id, moduleTitle: m.title, moduleTitleEn: m.title_en,
        level: c.level, tags: c.tags || [], words: c.words, body: c.body
      });
    }
  }
  for (const a of DATA.appendix) {
    flat.push({
      kind: 'appendix', id: a.id, title: a.title, title_en: a.title_en,
      moduleId: 'appendix', moduleTitle: '附录', moduleTitleEn: 'Appendix',
      level: '参考', tags: [], words: a.words, body: a.body
    });
  }
  const HOME = { kind: 'home', id: 'home', title: '主页', title_en: 'Home', body: DATA.home.body };

  let progress = {};
  try { progress = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) { progress = {}; }
  const saveProgress = () => localStorage.setItem(STORE_KEY, JSON.stringify(progress));

  /* ---------- Markdown 渲染器 ---------- */
  const inlineTokens = [];
  const escapeHtml = s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function inline(t) {
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/(^|[^*\w])\*([^*\n]+?)\*/g, '$1<em>$2</em>');
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    t = t.replace(/\u0001(\d+)\u0001/g, (m, n) => '<code>' + escapeHtml(inlineTokens[+n]) + '</code>');
    return t;
  }

  function stripInline(t) {
    return t.replace(/[*_`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  }
  function slugify(t) {
    return t.toLowerCase().replace(/[^\w\u4e00-\u9fff]+/g, '-').replace(/^-+|-+$/g, '') || 'sec';
  }

  function renderList(items) {
    let idx = 0;
    function render(indent) {
      let html = '<ul>';
      while (idx < items.length && items[idx].indent === indent) {
        html += '<li>' + inline(items[idx].text);
        idx++;
        if (idx < items.length && items[idx].indent > indent) html += render(items[idx].indent);
        html += '</li>';
      }
      return html + '</ul>';
    }
    return items.length ? render(items[0].indent) : '';
  }

  function md2html(src) {
    inlineTokens.length = 0;
    let s = src.replace(/`([^`\n]+)`/g, (m, c) => {
      inlineTokens.push(c);
      return '\u0001' + (inlineTokens.length - 1) + '\u0001';
    });
    s = escapeHtml(s);
    const lines = s.split(/\r?\n/);
    const out = [];
    let i = 0, para = [];
    const flushPara = () => {
      if (para.length) { out.push('<p>' + para.map(inline).join('<br>\n') + '</p>'); para = []; }
    };

    while (i < lines.length) {
      const line = lines[i];

      // 围栏代码块
      const fence = /^ {0,3}```(.*)$/.exec(line);
      if (fence) {
        flushPara();
        const lang = fence[1].trim() || 'text';
        const buf = []; i++;
        while (i < lines.length && !/^ {0,3}```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++; // 关闭围栏
        out.push('<pre class="code"><div class="code-head"><span class="lang">' + lang +
          '</span></div><code>' + buf.join('\n') + '</code></pre>');
        continue;
      }
      // 标题
      const h = /^(#{1,6})[ \t]+(.*)$/.exec(line);
      if (h) {
        flushPara();
        const level = h[1].length;
        const text = h[2].replace(/[ \t]+#+[ \t]*$/, '').trim();
        const id = slugify(stripInline(text));
        out.push('<h' + level + ' id="' + id + '">' + inline(text) + '</h' + level + '>');
        i++; continue;
      }
      // 水平线
      if (/^[ \t]*((\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/.test(line)) {
        flushPara(); out.push('<hr>'); i++; continue;
      }
      // 引用块
      if (/^[ \t]*>[ \t]?/.test(line)) {
        flushPara();
        const buf = [];
        while (i < lines.length && /^[ \t]*>[ \t]?/.test(lines[i])) {
          buf.push(lines[i].replace(/^[ \t]*>[ \t]?/, '')); i++;
        }
        out.push('<blockquote>' + md2html(buf.join('\n')) + '</blockquote>');
        continue;
      }
      // 表格
      if (line.indexOf('|') >= 0 && i + 1 < lines.length &&
          /^[ \t]*\|?[\s:|-]+\|?[ \t]*$/.test(lines[i + 1]) && lines[i + 1].indexOf('-') >= 0) {
        flushPara();
        const splitCells = l => l.split('|').map(c => c.trim()).filter((c, idx, arr) => {
          if (c === '' && idx === 0) return false;
          if (c === '' && idx === arr.length - 1) return false;
          return true;
        });
        const head = splitCells(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].indexOf('|') >= 0 && lines[i].trim() !== '') {
          rows.push(splitCells(lines[i])); i++;
        }
        let html = '<div class="table-wrap"><table><thead><tr>';
        head.forEach(c => { html += '<th>' + inline(c) + '</th>'; });
        html += '</tr></thead><tbody>';
        rows.forEach(r => { html += '<tr>'; r.forEach(c => { html += '<td>' + inline(c) + '</td>'; }); html += '</tr>'; });
        html += '</tbody></table></div>';
        out.push(html);
        continue;
      }
      // 列表
      const li = /^([ \t]*)([-*+]|\d+[.)])[ \t]+(.*)$/.exec(line);
      if (li) {
        flushPara();
        const items = [];
        while (i < lines.length) {
          const m = /^([ \t]*)([-*+]|\d+[.)])[ \t]+(.*)$/.exec(lines[i]);
          if (!m) break;
          items.push({ indent: m[1].replace(/\t/g, '  ').length, text: m[3] });
          i++;
        }
        out.push(renderList(items));
        continue;
      }
      // 空行
      if (line.trim() === '') { flushPara(); i++; continue; }

      para.push(line); i++;
    }
    flushPara();
    return out.join('\n');
  }

  /* ---------- DOM ---------- */
  const tocEl = $('#toc'), contentEl = $('#content'), searchEl = $('#search'),
        resultsEl = $('#search-results'), crumbsEl = $('#crumbs'),
        prevBtn = $('#prev-btn'), nextBtn = $('#next-btn'),
        progressInfo = $('#progress-info'), mainScroll = $('#scroll');

  let cur = HOME;

  function idxOf(item) { return flat.findIndex(f => f.id === item.id); }

  function renderArticle(item) {
    if (item.kind === 'home') {
      contentEl.innerHTML = md2html(item.body);
      crumbsEl.textContent = DATA.meta.title + ' / ' + DATA.meta.title_en;
      prevBtn.disabled = true;
      nextBtn.disabled = !flat.length;
      if (flat.length) nextBtn.textContent = flat[0].title + ' →'; else nextBtn.textContent = '下一章 →';
      prevBtn.textContent = '← 上一章';
      return;
    }
    const done = !!progress[item.id];
    const chips = [];
    if (item.kind === 'chapter') chips.push('<span class="chip chip-module">' + escapeHtml(item.moduleTitle) + ' / ' + escapeHtml(item.moduleTitleEn) + '</span>');
    chips.push('<span class="chip lvl-' + escapeHtml(item.level) + '">' + escapeHtml(item.level) + '</span>');
    chips.push('<span class="chip">' + item.words + ' 字符</span>');
    if (item.tags && item.tags.length) chips.push('<span class="chip">' + item.tags.map(escapeHtml).join(' · ') + '</span>');

    contentEl.innerHTML =
      '<div class="article-head">' +
        '<h1>' + escapeHtml(item.title) +
          (item.title_en ? ' <span class="en">/ ' + escapeHtml(item.title_en) + '</span>' : '') + '</h1>' +
        '<div class="meta">' + chips.join('') + '</div>' +
        '<div class="article-actions"><label class="done-toggle">' +
          '<input type="checkbox" id="done-cb" ' + (done ? 'checked' : '') + '>' +
          '标记为已学 / Mark as learned</label></div>' +
      '</div>' +
      md2html(item.body);

    const cb = $('#done-cb');
    if (cb) cb.addEventListener('change', e => {
      if (e.target.checked) progress[item.id] = true; else delete progress[item.id];
      saveProgress(); renderSidebar(); updateProgressInfo();
    });

    const i = idxOf(item);
    crumbsEl.textContent = (item.kind === 'chapter' ? item.moduleTitle + ' › ' : '附录 › ') + item.title;
    prevBtn.disabled = false;
    if (i === 0) { prevBtn.textContent = '← 主页'; prevBtn.dataset.home = '1'; }
    else { prevBtn.textContent = '← ' + flat[i - 1].title; delete prevBtn.dataset.home; }
    if (i + 1 < flat.length) { nextBtn.textContent = flat[i + 1].title + ' →'; nextBtn.disabled = false; }
    else { nextBtn.textContent = '下一章 →'; nextBtn.disabled = true; }
  }

  function showItem(item) {
    cur = item;
    renderArticle(item);
    renderSidebar();
    mainScroll.scrollTop = 0;
  }

  function renderSidebar() {
    let h = '<div class="toc-item home' + (cur.id === 'home' ? ' active' : '') + '" data-id="home">' +
      '<span class="toc-title">🏠 主页 / Home</span></div>';

    for (const m of DATA.modules) {
      const doneCount = m.chapters.filter(c => progress[c.id]).length;
      const open = cur.kind === 'chapter' && cur.moduleId === m.id;
      h += '<details class="toc-mod"' + (open ? ' open' : '') + '>';
      h += '<summary><span class="en">' + escapeHtml(m.title_en) + '</span>' +
        escapeHtml(m.title) + '<span class="toc-count">' + doneCount + '/' + m.chapters.length + '</span></summary>';
      for (const c of m.chapters) {
        const active = cur.id === c.id;
        const done = !!progress[c.id];
        h += '<div class="toc-item' + (active ? ' active' : '') + '" data-id="' + escapeHtml(c.id) + '">' +
          '<span class="toc-ch">' + escapeHtml(c.id) + '</span>' +
          '<span class="toc-title">' + escapeHtml(c.title) + '</span>' +
          (done ? '<span class="tick">✓</span>' : '') + '</div>';
      }
      h += '</details>';
    }

    h += '<details class="toc-mod"' + (cur.kind === 'appendix' ? ' open' : '') + '>';
    h += '<summary><span class="en">Appendix</span>附录</summary>';
    for (const a of DATA.appendix) {
      const active = cur.id === a.id;
      h += '<div class="toc-item' + (active ? ' active' : '') + '" data-id="' + escapeHtml(a.id) + '">' +
        '<span class="toc-title">' + escapeHtml(a.title) + ' / ' + escapeHtml(a.title_en) + '</span></div>';
    }
    h += '</details>';

    tocEl.innerHTML = h;
    tocEl.querySelectorAll('.toc-item').forEach(el => {
      el.addEventListener('click', () => {
        if (el.dataset.id === 'home') showItem(HOME);
        else {
          const f = flat.find(x => x.id === el.dataset.id);
          if (f) showItem(f);
        }
        closeSidebar();
      });
    });
    updateProgressInfo();
  }

  function updateProgressInfo() {
    const total = flat.length;
    const done = flat.filter(f => progress[f.id]).length;
    const pct = total ? Math.round(done / total * 100) : 0;
    progressInfo.innerHTML = '学习进度 / Progress: <b>' + done + '</b> / ' + total +
      ' 章 · <b>' + pct + '%</b>' +
      '<div style="height:6px;background:#eef1f6;border-radius:3px;margin-top:6px;overflow:hidden">' +
      '<div style="height:100%;width:' + pct + '%;background:var(--ok);border-radius:3px"></div></div>';
  }

  /* ---------- 搜索 ---------- */
  function hideResults() { resultsEl.classList.add('hidden'); }
  function showResults() { resultsEl.classList.remove('hidden'); }

  searchEl.addEventListener('input', () => {
    const q = searchEl.value.trim().toLowerCase();
    if (!q) { hideResults(); return; }
    const terms = q.split(/\s+/).filter(Boolean);
    const results = [];
    for (const item of flat) {
      const hay = (item.title + ' ' + (item.title_en || '') + ' ' + (item.tags || []).join(' ') + '\n' + item.body).toLowerCase();
      if (!terms.every(t => hay.indexOf(t) >= 0)) continue;
      let score = 0;
      const ttl = (item.title + ' ' + (item.title_en || '')).toLowerCase();
      terms.forEach(t => { if (ttl.indexOf(t) >= 0) score += 10; });
      const pos = hay.indexOf(terms[0]);
      let snip = '';
      if (pos >= 0) {
        const start = Math.max(0, pos - 45), end = Math.min(hay.length, pos + 130);
        snip = (start > 0 ? '…' : '') + hay.slice(start, end) + (end < hay.length ? '…' : '');
      }
      results.push({ item, snip, score });
    }
    results.sort((a, b) => b.score - a.score);
    if (!results.length) {
      resultsEl.innerHTML = '<div class="sr-empty">没有匹配内容 / No results</div>';
    } else {
      resultsEl.innerHTML = results.slice(0, 25).map(r =>
        '<div class="sr-item" data-id="' + escapeHtml(r.item.id) + '">' +
        '<div class="sr-title">' + escapeHtml(r.item.title) +
        (r.item.title_en ? ' <span style="font-weight:400">' + escapeHtml(r.item.title_en) + '</span>' : '') + '</div>' +
        '<div class="sr-mod">' + escapeHtml(r.item.kind === 'chapter' ? r.item.moduleTitle : '附录') + '</div>' +
        '<div class="sr-snip">' + escapeHtml(r.snip) + '</div>' +
        '</div>').join('');
      resultsEl.querySelectorAll('.sr-item').forEach(el => {
        el.addEventListener('click', () => {
          const f = flat.find(x => x.id === el.dataset.id);
          if (f) { showItem(f); searchEl.value = ''; hideResults(); }
        });
      });
    }
    showResults();
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.searchbox')) hideResults();
  });
  searchEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !resultsEl.classList.contains('hidden')) {
      const first = resultsEl.querySelector('.sr-item');
      if (first) first.click();
    }
  });

  /* ---------- 导航 ---------- */
  prevBtn.addEventListener('click', () => {
    if (cur.kind === 'home') return;
    const i = idxOf(cur);
    if (i === 0) showItem(HOME);
    else if (i > 0) showItem(flat[i - 1]);
  });
  nextBtn.addEventListener('click', () => {
    if (cur.kind === 'home') { if (flat.length) showItem(flat[0]); return; }
    const i = idxOf(cur);
    if (i + 1 < flat.length) showItem(flat[i + 1]);
  });

  $('#reset-progress').addEventListener('click', () => {
    if (confirm('确定清除全部学习进度？ / Clear all progress?')) {
      progress = {}; saveProgress(); renderSidebar();
    }
  });

  /* ---------- 移动端侧栏 ---------- */
  const sidebar = $('#sidebar'), overlay = $('#overlay');
  const closeSidebar = () => { sidebar.classList.remove('open'); overlay.classList.remove('show'); };
  $('#menu-btn').addEventListener('click', () => {
    sidebar.classList.toggle('open'); overlay.classList.toggle('show');
  });
  overlay.addEventListener('click', closeSidebar);

  /* ---------- 启动 ---------- */
  document.title = DATA.meta.title + ' / ' + DATA.meta.title_en;
  showItem(HOME);
})();
