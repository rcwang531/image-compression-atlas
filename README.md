# Image Compression Atlas

An interactive atlas of image compression, from Shannon entropy and JPEG to
integer wavelets, near-lossless codecs, and learned compression. The site is
available in English and Simplified Chinese.

[Open the live site](https://rcwang531.github.io/image-compression-atlas/) ·
[Open the English edition](https://rcwang531.github.io/image-compression-atlas/?lang=en)

The timeline links to original papers and standards. Five browser-based labs
cover DCT quantization, PNG prediction filters, integer Haar wavelets, bounded
reconstruction error, and entropy.

## Run locally

Open `index.html` in a browser, or run a static server from the repository root.

```sh
python3 -m http.server 8000
```

## Edit and publish

- `content.js` contains the Chinese chapters and the shared dates, lab IDs, and sources.
- `content-en.js` contains the English chapter and reference copy.
- `i18n.js` contains interface text and the language preference.
- `labs.js` contains the lab interactions and compression calculations.

GitHub Pages publishes from the root of `main`. Push a commit to `main`, or
merge a pull request into it, to trigger a new deployment. The repository's
**Actions** tab shows the deployment status.
