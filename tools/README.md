# georgesequeira.com

Plain HTML, CSS and JavaScript in `site/`. Hugo is no longer used; Netlify runs `node tools/build.mjs` and publishes `site/`.

## Look at it locally

    open site/index.html

or, from the repo root, `python3 -m http.server 8000 --directory site` and open http://localhost:8000.

## Writing a post

Posts stay in Markdown in `content/writing/`, with front matter `title`, `date`, `draft`, and optionally `dek` (a one-line standfirst). Then run:

    node tools/build.mjs

That needs Node 18 or newer and nothing else; the Markdown library is vendored in `tools/vendor/`. It regenerates everything under `site/writing/`, `site/js/posts.js`, `site/img/` (copied from `static/img/`), the RSS feed (`site/index.xml` and `site/writing/index.xml`) and the three-piece list between the `posts:start` and `posts:end` comments on Home and About. Do not edit those by hand. Netlify runs the same command on every deploy.

## What is hand-written

- `site/index.html`: Home. The typed log, then the simulation, then the three latest pieces.
- `site/about/index.html`: everything except the list between the `posts:start` and `posts:end` comments.
- `site/css/site.css`: all styling.
- `site/js/site.js`: the Find panel (F), the menu (M, arrows, Enter, 1 to 3, Esc) and arrow-key movement through lists of pieces.
- `site/js/home.js`: the typed log. Edit the `LINES` list to change the text.
- `site/js/play.js`: the simulation. The database write limit is `DB_LIMIT` near the top.
- Favicons and `site.webmanifest` at the top of `site/`.

The page header and the tags in `<head>` are repeated in `site/index.html`, `site/about/index.html` and the template inside `tools/build.mjs`. Change them in all three.

## Parked

`redesign/` holds work that is not published and is ignored by git: the nine project pages and their scripts, the interview draft of About, and earlier design files.

## Not carried over from Hugo

- Tags and the `/tags` pages.
- The sitemap.
- Google Analytics.
- Automatic curly quotes and dashes; posts render exactly as typed.
