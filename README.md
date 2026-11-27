# Cobalt Metal

This repository is a pure static export of [cobaltmetal.cn](https://cobaltmetal.cn), including the home page, blog, brand pages, articles, and local media assets.

Preview it from the repository root with:

```sh
npx wrangler dev --port 8000
```

Then open `http://localhost:8000/`. Cloudflare Workers serves standalone HTML files at extensionless, slashless URLs such as `/zh/about-cobalt`. Rules in `_redirects` forward the former directory URLs.

The old WordPress `/?p=` mappings are preserved in `wordpress-query-redirects.txt`. Cloudflare static redirect rules do not support query matching, so the mapping file is kept out of the public asset bundle.

MariaDB and WordPress backups are stored off-repository on the ops box.
