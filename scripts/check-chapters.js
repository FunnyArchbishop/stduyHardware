'use strict';
/*
 * scripts/check-chapters.js —— 章节结构与 front matter 完整性检查（可被 final-audit 复用）。
 * 作为主模块运行时：node scripts/check-chapters.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MODULES_DIR = path.join(ROOT, 'docs', 'modules');
const REQUIRED_SECTIONS = ['Abstract', '核心术语', '实例', '论文精读', '练习', '参考资料'];
const REQUIRED_META = ['module', 'module_title', 'module_title_en', 'chapter', 'title', 'title_en', 'tags', 'level', 'weight'];

function walk(dir, out) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith('.md') && f !== '_template.md' && !f.startsWith('_')) out.push(p);
  }
  return out;
}

function checkChapters() {
  const problems = [];
  const stats = { files: 0, totalLines: 0 };
  const files = walk(MODULES_DIR, []);

  for (const file of files) {
    stats.files++;
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split(/\r?\n/);
    stats.totalLines += lines.length;

    const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
    if (!fm) { problems.push(rel + ': 缺少 front matter'); continue; }
    const meta = {};
    for (const raw of fm[1].split(/\r?\n/)) {
      const i = raw.indexOf(':');
      if (i < 0) continue;
      meta[raw.slice(0, i).trim()] = raw.slice(i + 1).trim();
    }
    for (const k of REQUIRED_META) {
      if (meta[k] === undefined) problems.push(rel + ': front matter 缺少 ' + k);
    }
    const weight = Number(meta.weight);
    if (!Number.isFinite(weight)) problems.push(rel + ': weight 非法');

    const body = text.slice(fm[0].length);
    const h2s = (body.match(/^##\s+(.*)$/gm) || []).map(h => h.replace(/^##\s+/, '').trim());
    for (const sec of REQUIRED_SECTIONS) {
      if (!h2s.some(h => h.includes(sec))) problems.push(rel + ': 缺少小节「' + sec + '」');
    }
    const h1 = /^#\s+(.*)$/m.exec(body);
    if (h1 && !/\//.test(h1[1])) problems.push(rel + ': h1 疑似未使用「中文 / English」双语格式');
    if (lines.length < 150) problems.push(rel + ': 行数过少 (' + lines.length + ')');
    if (lines.length > 600) problems.push(rel + ': 行数过多 (' + lines.length + ')');
  }

  for (const dir of fs.readdirSync(MODULES_DIR)) {
    const d = path.join(MODULES_DIR, dir);
    if (!fs.statSync(d).isDirectory()) continue;
    const seenCh = {}, seenW = {};
    for (const f of fs.readdirSync(d)) {
      if (!f.endsWith('.md')) continue;
      const t = fs.readFileSync(path.join(d, f), 'utf8');
      const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(t);
      if (!fm) continue;
      const meta = {};
      for (const raw of fm[1].split(/\r?\n/)) {
        const i = raw.indexOf(':');
        if (i >= 0) meta[raw.slice(0, i).trim()] = raw.slice(i + 1).trim();
      }
      if (meta.chapter && seenCh[meta.chapter]) problems.push(dir + ': chapter 编号重复 ' + meta.chapter);
      if (meta.chapter) seenCh[meta.chapter] = true;
      if (meta.weight && seenW[meta.weight]) problems.push(dir + ': weight 重复 ' + meta.weight);
      if (meta.weight) seenW[meta.weight] = true;
    }
  }
  return { problems, stats };
}

module.exports = { checkChapters };

if (require.main === module) {
  const { problems, stats } = checkChapters();
  console.log('检查文件数 / files:', stats.files, ' 总行数 / total lines:', stats.totalLines);
  if (problems.length) {
    console.log('\n发现问题 ' + problems.length + ' 条：');
    problems.forEach(p => console.log('  ✗ ' + p));
    process.exit(1);
  } else {
    console.log('✓ 全部章节结构与 front matter 检查通过');
  }
}
