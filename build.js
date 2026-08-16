'use strict';
/*
 * build.js — 硬件学习助手构建脚本
 * 将 docs/ 下的 Markdown 教材打包成 site/data.js，供纯静态网站（site/index.html）读取。
 * 用法：node build.js
 * 输出：site/data.js，并在控制台打印各模块体量占比（用于审计"一生一芯 ≤ 20%"约束）。
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'manifest.json'), 'utf8'));
const SITE_DIR = path.join(ROOT, 'site');

function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const raw of m[1].split(/\r?\n/)) {
    const i = raw.indexOf(':');
    if (i < 0) continue;
    const key = raw.slice(0, i).trim();
    let val = raw.slice(i + 1).trim();
    if (/^\[.*\]$/.test(val)) {
      val = val.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else {
      val = val.replace(/^["']|["']$/g, '');
    }
    if (key) meta[key] = val;
  }
  return { meta, body: text.slice(m[0].length) };
}

function listMd(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.md') && f !== '_template.md' && !f.startsWith('_'))
    .map(f => path.join(dir, f))
    .sort();
}

function countChars(text) {
  const cjk = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9]+/g) || []).reduce((n, w) => n + w.length, 0);
  return cjk + latin;
}

const modules = [];
const warnings = [];
let total = 0;

for (const mod of MANIFEST.modules) {
  const chapters = [];
  for (const file of listMd(path.join(ROOT, mod.dir))) {
    const { meta, body } = parseFrontMatter(fs.readFileSync(file, 'utf8'));
    if (!meta.title) warnings.push('缺少 front matter: ' + file);
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const words = countChars(body);
    total += words;
    chapters.push({
      id: meta.chapter || rel.replace(/\.md$/, ''),
      file: rel,
      title: meta.title || path.basename(file, '.md'),
      title_en: meta.title_en || '',
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      level: meta.level || '基础',
      weight: Number(meta.weight) || 0,
      words,
      body
    });
  }
  chapters.sort((a, b) => a.weight - b.weight);
  const modWords = chapters.reduce((n, c) => n + c.words, 0);
  modules.push({ id: mod.id, title: mod.title, title_en: mod.title_en, words: modWords, chapters });
}

const appendix = [];
for (const ap of MANIFEST.appendix) {
  const { body } = parseFrontMatter(fs.readFileSync(path.join(ROOT, ap.file), 'utf8'));
  appendix.push({ id: ap.id, title: ap.title, title_en: ap.title_en, words: countChars(body), body });
}

const homeRaw = fs.readFileSync(path.join(ROOT, 'docs', 'README.md'), 'utf8');
const home = {
  body: homeRaw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ''),
  words: countChars(homeRaw)
};

const data = {
  meta: { title: MANIFEST.title, title_en: MANIFEST.title_en, builtAt: new Date().toISOString() },
  home, modules, appendix
};

const json = JSON.stringify(data).replace(/<\//g, '<\\/');
const out = '/* 自动生成，请勿手改；运行 node build.js 重新生成。 */\nwindow.HW_DATA = ' + json + ';\n';
if (!fs.existsSync(SITE_DIR)) fs.mkdirSync(SITE_DIR, { recursive: true });
fs.writeFileSync(path.join(SITE_DIR, 'data.js'), out, 'utf8');

console.log('== 构建完成 / Build OK ==');
const chCount = modules.reduce((n, m) => n + m.chapters.length, 0);
console.log('章节数 / chapters:', chCount, ' 附录 / appendix:', appendix.length);
console.log('');
console.log('模块体量占比（按字符量计 / by character count）:');
for (const m of modules) {
  const pct = (m.share = m.words / total * 100).toFixed(1);
  let flag = '';
  if (m.id.startsWith('07')) flag = parseFloat(pct) > 20 ? '  !! 超过 20% 限制' : '  OK ≤20%';
  console.log('  ' + m.id + '  ' + m.title + '  ' + pct + '%  (' + m.words + ' chars)' + flag);
}
console.log('');
console.log('总字符量 / total chars:', total);
if (warnings.length) { console.log('\n警告 / warnings:'); warnings.forEach(w => console.log('  ' + w)); }
