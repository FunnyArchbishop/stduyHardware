'use strict';
/*
 * scripts/final-audit.js —— 最终验收（全部原生 Node 计算，不依赖子进程）。
 * 1) 体量审计：各模块字符量占比，校验模块 07（一生一芯式）≤ 20%；
 * 2) 章节完整度：对照期望章数；
 * 3) 结构检查（check-chapters）与渲染测试（test-render）。
 * 用法：node scripts/final-audit.js
 */
const fs = require('fs');
const path = require('path');
const { checkChapters } = require('./check-chapters');
const { checkFile } = require('./test-render');

const ROOT = path.join(__dirname, '..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'manifest.json'), 'utf8'));

const EXPECTED = { '00': 4, '01': 3, '02': 5, '03': 5, '04': 6, '05': 5, '06': 4, '07': 4, '08': 4, '09': 4, '10': 5 };

function countChars(text) {
  const cjk = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9]+/g) || []).reduce((n, w) => n + w.length, 0);
  return cjk + latin;
}

function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const raw of m[1].split(/\r?\n/)) {
    const i = raw.indexOf(':');
    if (i < 0) continue;
    let val = raw.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    meta[raw.slice(0, i).trim()] = val;
  }
  return { meta, body: text.slice(m[0].length) };
}

const failures = [];
let total = 0;
const shares = [];

console.log('===== [1/3] 体量审计与章节完整度 / volume & completeness =====');
let grandTotal = 0;
for (const mod of MANIFEST.modules) {
  const dir = path.join(ROOT, mod.dir);
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('_') && f !== '_template.md')
    : [];
  const modChars = files.reduce((n, f) => {
    const { body } = parseFrontMatter(fs.readFileSync(path.join(dir, f), 'utf8'));
    return n + countChars(body);
  }, 0);
  grandTotal += modChars;
  const id = mod.id.split('-')[0];
  const exp = EXPECTED[id] || 0;
  const mark = files.length === exp ? '✓' : '✗ 缺 ' + (exp - files.length) + ' 章';
  console.log('  ' + mod.id + ' ' + mod.title + ': ' + files.length + '/' + exp + ' 章  ' + mark + '  (' + modChars + ' chars)');
  if (files.length !== exp) failures.push('模块 ' + mod.id + ' 章节不全: ' + files.length + '/' + exp);
  shares.push({ id: mod.id, title: mod.title, chars: modChars });
}

console.log('\n各模块体量占比（按字符量计）:');
for (const s of shares) {
  const pct = (s.chars / grandTotal * 100).toFixed(1);
  let flag = '';
  if (s.id.startsWith('07')) {
    if (parseFloat(pct) > 20) { flag = '  ✗ 超过 20% 限制'; failures.push('模块07占比 ' + pct + '% > 20%'); }
    else flag = '  ✓ ≤20%';
  }
  console.log('  ' + s.id + '  ' + s.title + '  ' + pct + '%' + flag);
}
console.log('  总字符量 / total: ' + grandTotal);

console.log('\n===== [2/3] 章节结构检查 / structure check =====');
const { problems, stats } = checkChapters();
console.log('  文件数:', stats.files, ' 总行数:', stats.totalLines);
if (problems.length) {
  problems.forEach(p => console.log('  ✗ ' + p));
  failures.push('章节结构检查未通过 (' + problems.length + ' 项)');
} else {
  console.log('  ✓ 全部通过');
}

console.log('\n===== [3/3] Markdown 渲染测试 / render test =====');
const mdFiles = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.md') && f !== '_template.md' && !f.startsWith('_')) mdFiles.push(p);
  }
})(path.join(ROOT, 'docs'));
let renderFail = 0;
for (const f of mdFiles) {
  const r = checkFile(f);
  if (r.problems.length) {
    renderFail++;
    console.log('  ✗ ' + f + ': ' + r.problems.join('; '));
  }
}
if (renderFail) failures.push('渲染测试未通过 (' + renderFail + ' 个文件)');
else console.log('  ✓ ' + mdFiles.length + ' 个文件全部通过');

console.log('\n===== 结果 / result =====');
if (failures.length) {
  console.log('✗ 验收未通过，共 ' + failures.length + ' 项：');
  failures.forEach(f => console.log('  - ' + f));
  process.exit(1);
} else {
  console.log('✓ 全部验收通过（含一生一芯 ≤20% 约束）');
}
