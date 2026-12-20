#!/usr/bin/env node
/*
 * Turns the Markdown posts in content/writing/ into pages under site/writing/.
 * No install step: the only dependency (marked) is vendored in tools/vendor/.
 *
 *   node tools/build.mjs
 *
 * It writes:
 *   site/writing/<slug>/index.html   one page per post
 *   site/writing/index.html          the list of posts
 *   site/js/posts.js                 the post list used by Find
 *   site/img/                        a copy of static/img/
 * and refreshes the three-piece list between the posts:start and posts:end comments on the home page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from './vendor/marked/marked.esm.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(REPO, 'content', 'writing');
const IMG = path.join(REPO, 'static', 'img');
const OUT = path.join(REPO, 'site');
const FEATURED = 3;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/* 2022-04-11 -> April 11, 2022 */
const longDate = (d) => { const [y, m, day] = d.split('-').map(Number); return y ? `${MONTHS[m - 1]} ${day}, ${y}` : d; };
const AUTHOR = 'George Sequeira';
const ENDNOTE = 'George Sequeira is a Staff Engineer at Datadog in New York.';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---- front matter: the small subset of YAML these posts use ---- */
function parsePost(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('No front matter in ' + file);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^\[.*\]$/.test(v)) {
      v = v.slice(1, -1).split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    } else if (/^'.*'$/.test(v)) {
      v = v.slice(1, -1).replace(/''/g, "'");
    } else if (/^".*"$/.test(v)) {
      v = v.slice(1, -1).replace(/\\"/g, '"');
    }
    meta[kv[1]] = v;
  }
  return { meta, body: m[2] };
}

/* ---- page shell, matching the hand-written pages in site/ ---- */
function shell({ title, root, main }) {
  const nav = [['Home', 'index.html'], ['Writing', 'writing/index.html'], ['About', 'about/index.html']]
    .map(([name, href], i) => {
      const on = name === 'Writing';
      return `<a href="${root}${href}"${on ? ' aria-current="page"' : ''}><span class="k">[${i + 1}]</span><span class="t">${name}</span></a>`;
    }).join('\n');
  return `<!doctype html>
<html lang="en" data-root="${root}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="${root}css/site.css">
<link rel="icon" href="${root}favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="${root}favicon.svg">
<link rel="icon" type="image/png" sizes="96x96" href="${root}favicon-96x96.png">
<link rel="icon" type="image/png" sizes="32x32" href="${root}favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="${root}favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="${root}apple-touch-icon.png">
<link rel="manifest" href="${root}site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="George Sequeira" href="${root}index.xml">
</head>
<body>
<header class="hd">
<span class="sp" aria-hidden="true"></span>
<div class="name"><a href="${root}index.html">George Sequeira</a><span> / Writing</span></div>
<details class="menu">
<summary>Menu [M]</summary>
<nav class="nav" aria-label="Primary">
${nav}
</nav>
</details>
</header>
${main}
<div class="foot"><span class="copy">© ${new Date().getFullYear()} George Sequeira</span></div>
<script src="${root}js/posts.js"></script>
<script src="${root}js/site.js"></script>
</body>
</html>
`;
}

/* ---- Markdown, rendered the way the old Hugo theme did ---- */
function renderBody(md, root) {
  const local = (href) => {
    if (!href || !href.startsWith('/') || href.startsWith('//')) return href;
    if (href.startsWith('/img/')) return root + href.slice(1);
    const clean = href.replace(/^\/|\/$/g, '');
    return root + (clean ? clean + '/index.html' : 'index.html');
  };
  const renderer = {
    /* Posts use "#" for section headings; the page title is the only h1. */
    heading({ tokens, depth }) {
      const d = Math.min(6, depth + 1);
      return `<h${d}>${this.parser.parseInline(tokens)}</h${d}>\n`;
    },
    /* ![caption](src 'credit url') becomes a figure; the title slot holds the credit link. */
    image({ href, title, text }) {
      const cap = text ? (title ? `<a href="${esc(title)}">${esc(text)}</a>` : esc(text)) : '';
      return `<figure><img src="${esc(local(href))}" alt="${esc(text || '')}" loading="lazy">${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
    },
    link({ href, title, tokens }) {
      return `<a href="${esc(local(href))}"${title ? ` title="${esc(title)}"` : ''}>${this.parser.parseInline(tokens)}</a>`;
    }
  };
  const m = new Marked({ gfm: true, renderer });
  let html = m.parse(md);
  /* A figure cannot sit inside a paragraph: lift it out. */
  html = html.replace(/<p>\s*(<figure>[\s\S]*?<\/figure>)\s*/g, '$1\n<p>').replace(/<p>\s*<\/p>\n?/g, '');
  return html;
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return 0;
  let n = 0;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) n += copyDir(a, b);
    else if (!fs.existsSync(b) || fs.statSync(b).size !== fs.statSync(a).size) { fs.copyFileSync(a, b); n++; }
  }
  return n;
}

/* ---- build ---- */
const posts = fs.readdirSync(SRC).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((f) => {
  const { meta, body } = parsePost(path.join(SRC, f));
  return { slug: f.replace(/\.md$/, ''), title: meta.title || f, date: String(meta.date || '').slice(0, 10), dek: meta.dek || '', draft: String(meta.draft) === 'true', body };
}).filter((p) => !p.draft).sort((a, b) => (a.date < b.date ? 1 : -1));
/* Pieces are numbered in the order they were written: the oldest is No. 1. */
posts.forEach((p, i) => { p.no = posts.length - i; });

for (const p of posts) {
  const root = '../../';
  const main = `<main class="page post">
<article>
<header>
<span class="no">No. ${p.no}</span>
<h1>${esc(p.title)}</h1>
<p class="by">By ${AUTHOR}</p>
<time datetime="${p.date}">${longDate(p.date)}</time>
</header>
${p.dek ? `<p class="dek">${esc(p.dek)}</p>\n` : ''}<div class="prose">
${renderBody(p.body, root)}</div>
<p class="endnote">${ENDNOTE}</p>
</article>
<a class="back" href="../index.html">All writing</a>
</main>`;
  write(path.join(OUT, 'writing', p.slug, 'index.html'), shell({ title: p.title + ' | George Sequeira', root, main }));
}

const row = (p, href) => `<li><a href="${href}"><small>No. ${p.no} \u00B7 <time datetime="${p.date}">${longDate(p.date)}</time></small><span>${esc(p.title)}</span>${p.dek ? `<em>${esc(p.dek)}</em>` : ''}</a></li>`;

write(path.join(OUT, 'writing', 'index.html'), shell({
  title: 'Writing | George Sequeira',
  root: '../',
  main: `<main class="page">
<h1 class="sr">Writing</h1>
<ul class="posts">
${posts.map((p) => row(p, p.slug + '/index.html')).join('\n')}
</ul>
</main>`
}));

write(path.join(OUT, 'js', 'posts.js'),
  '/* Generated by tools/build.mjs. Do not edit. */\nwindow.POSTS = ' +
  JSON.stringify(posts.map((p) => ({ t: p.title, d: p.date, slug: p.slug })), null, 2) + ';\n');

/* The three newest pieces are stamped between the posts:start and posts:end comments, wherever a page has them. */
for (const [file, prefix] of [[path.join(OUT, 'index.html'), 'writing/'], [path.join(OUT, 'about', 'index.html'), '../writing/']]) {
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const list = posts.slice(0, FEATURED).map((p) => row(p, prefix + p.slug + '/index.html')).join('\n');
  const next = html.replace(/(<!-- posts:start -->)[\s\S]*?(<!-- posts:end -->)/, `$1\n${list}\n$2`);
  if (next !== html) fs.writeFileSync(file, next);
}

/* RSS, at the two addresses the old Hugo site used, so existing subscribers keep working. */
const SITE = 'https://www.georgesequeira.com';
const rfc822 = (d) => new Date(d + 'T12:00:00Z').toUTCString();
const feed = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>George Sequeira</title>
<link>${SITE}/</link>
<description>Writing by George Sequeira</description>
<language>en-us</language>
<atom:link href="${SITE}/index.xml" rel="self" type="application/rss+xml"/>
${posts.map((p) => `<item>
<title>${esc(p.title)}</title>
<link>${SITE}/writing/${p.slug}/</link>
<guid>${SITE}/writing/${p.slug}/</guid>
<pubDate>${rfc822(p.date)}</pubDate>${p.dek ? `\n<description>${esc(p.dek)}</description>` : ''}
</item>`).join('\n')}
</channel>
</rss>
`;
write(path.join(OUT, 'index.xml'), feed);
write(path.join(OUT, 'writing', 'index.xml'), feed);

const copied = copyDir(IMG, path.join(OUT, 'img'));
console.log(`Built ${posts.length} posts into site/writing/ and copied ${copied} image file(s) into site/img/.`);
