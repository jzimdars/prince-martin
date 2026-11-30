# prince-martin
Princemartin.com website

## Local Jekyll build
1. First-time setup (trusts the repo for mise):
   - `bin/setup`
2. Run the site:
   - `bin/dev`
   - Open `http://127.0.0.1:4000/`.
3. Deploy to GitHub Pages:
   - `bin/deploy`

## Share images
Open Graph and Twitter card images live in `assets/images/share/`. Regenerate them after changing covers, the hero art, or the wordmark:

    python3 -m pip install cairosvg Pillow PyYAML
    python3 bin/generate-share-images

To use a different image on a page, set `share_image` (and optionally `share_image_alt`) in the page’s front matter. Paths should start with `/assets/…`.
