'use strict';
/*
 * scripts/test-render.js —— Markdown 渲染器单元测试（无浏览器依赖）。
 * 从 site/app.js 中提取同一套渲染逻辑的独立副本，读取任意章节 md 文件，
 * 校验：代码围栏、表格、标题锚点、行内格式是否正确转换，无残留 Markdown 语法。
 * 用法：node scripts/test-render.js <md文件...>
 */
const fs = require('fs');

/* ==== 与 site/app.js 相同的渲染逻辑副本 ==== */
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
    const fence = /^ {0,3}```(.*)$/.exec(line);
    if (fence) {
      flushPara();
      const lang = fence[1].trim() || 'text';
      const buf = []; i++;
      while (i < lines.length && !/^ {0,3}```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      out.push('<pre class="code"><div class="code-head"><span class="lang">' + lang +
        '</span></div><code>' + buf.join('\n') + '</code></pre>');
      continue;
    }
    const h = /^(#{1,6})[ \t]+(.*)$/.exec(line);
    if (h) {
      flushPara();
      const level = h[1].length;
      const text = h[2].replace(/[ \t]+#+[ \t]*$/, '').trim();
      const id = slugify(stripInline(text));
      out.push('<h' + level + ' id="' + id + '">' + inline(text) + '</h' + level + '>');
      i++; continue;
    }
    if (/^[ \t]*((\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/.test(line)) {
      flushPara(); out.push('<hr>'); i++; continue;
    }
    if (/^[ \t]*>[ \t]?/.test(line)) {
      flushPara();
      const buf = [];
      while (i < lines.length && /^[ \t]*>[ \t]?/.test(lines[i])) {
        buf.push(lines[i].replace(/^[ \t]*>[ \t]?/, '')); i++;
      }
      out.push('<blockquote>' + md2html(buf.join('\n')) + '</blockquote>');
      continue;
    }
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
    if (line.trim() === '') { flushPara(); i++; continue; }
    para.push(line); i++;
  }
  flushPara();
  return out.join('\n');
}

/* ==== 校验 ==== */
function checkFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const body = src.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const html = md2html(body);
  const htmlNoCode = html.replace(/<pre class="code">[\s\S]*?<\/pre>/g, '');
  const problems = [];
  if (/```/.test(htmlNoCode)) problems.push('残留代码围栏标记');
  if (/\*\*[^*]+\*\*/.test(htmlNoCode)) problems.push('残留加粗标记');
  if (/^\s*\|/m.test(htmlNoCode.replace(/<td>/g, '').replace(/<th>/g, ''))) problems.push('疑似残留表格管道符');
  if (!/<h1/.test(html)) problems.push('缺少 h1 标题');
  if (!/<h2/.test(html)) problems.push('缺少 h2 小节');
  if (/<table>/.test(html) && !/<\/table>/.test(html)) problems.push('表格未闭合');
  return {
    problems,
    html,
    summary: {
      chars: html.length,
      h1: (html.match(/<h1/g) || []).length,
      h2: (html.match(/<h2/g) || []).length,
      tables: (html.match(/<table>/g) || []).length,
      codeblocks: (html.match(/<pre class="code"/g) || []).length
    }
  };
}

module.exports = { md2html, inline, escapeHtml, checkFile };

if (require.main === module) {
const files = process.argv.slice(2);
if (!files.length) {
  console.error('用法: node scripts/test-render.js <md文件...>');
  process.exit(2);
}
let failed = 0;
for (const f of files) {
  const { problems, summary } = checkFile(f);
  if (problems.length) {
    failed++;
    console.log('FAIL ' + f);
    problems.forEach(p => console.log('   - ' + p));
  } else {
    console.log('PASS ' + f + '  (HTML ' + summary.chars + ' chars, h1=' + summary.h1 +
      ', h2=' + summary.h2 + ', tables=' + summary.tables + ', codeblocks=' + summary.codeblocks + ')');
  }
}
process.exit(failed ? 1 : 0);
}
