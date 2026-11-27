# Cobalt Metal

This repository is a pure static export of [cobaltmetal.cn](https://cobaltmetal.cn), including the home page, blog, brand pages, articles, and local media assets.

Preview it from the repository root with:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. The old WordPress `/?p=` query mappings are stored in `wordpress-query-redirects.txt`. Workers and Pages `_redirects` rules cannot express these query matches: they collapse to duplicate rules for the path `/`, which Workers rejects. Known `?p=` IDs are mapped in the file, while unknown IDs can 404.

MariaDB and WordPress backups are stored off-repository on the ops box.
