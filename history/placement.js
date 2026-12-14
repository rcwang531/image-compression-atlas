"use strict";

// Where each milestone sits in the area tree, and which earlier milestones it builds on.
// Format: id: ["area.branch", [parent ids]]. Explanations of each link live in the entries.
placeEntries({
  shannon: ["entropy.theory", []],
  huffman: ["entropy.symbol", ["shannon"]],
  arithmetic: ["entropy.stream", ["shannon", "huffman"]],
  ans: ["entropy.stream", ["arithmetic", "huffman"]],
  lz77: ["entropy.dictionary", ["shannon"]],

  fax: ["prediction.bilevel", ["huffman"]],
  png: ["prediction.fixed", ["lz77", "huffman"]],
  calic: ["prediction.adaptive", ["jpeg", "arithmetic"]],
  "jpeg-ls": ["prediction.adaptive", ["jpeg", "calic"]],
  webp: ["prediction.formats", ["png", "lz77"]],
  "jpeg-xl": ["prediction.formats", ["jpeg", "jpeg-ls", "webp", "ans"]],

  dct: ["transform.block", []],
  jpeg: ["transform.block", ["dct", "huffman", "arithmetic"]],
  bindct: ["transform.block", ["dct", "lifting"]],
  "jpeg-xr": ["transform.block", ["bindct", "jpeg"]],
  mallat: ["transform.wavelet", []],
  ezw: ["transform.wavelet", ["mallat", "arithmetic"]],
  lifting: ["transform.wavelet", ["mallat"]],
  "jpeg-2000": ["transform.wavelet", ["jpeg", "lifting", "ezw", "arithmetic"]],

  yea: ["residual.two-stage", ["ezw", "jpeg-ls"]],
  mentzer: ["residual.two-stage", ["l3c"]],
  bai: ["residual.two-stage", ["mentzer", "jpeg-ls", "hyperprior"]],

  pixelcnn: ["learned.autoregressive", ["calic", "arithmetic"]],
  l3c: ["learned.multiscale", ["pixelcnn", "hyperprior"]],
  srec: ["learned.multiscale", ["l3c"]],
  vae: ["learned.vae", []],
  "elbo-rd": ["learned.vae", ["vae", "shannon"]],
  hyperprior: ["learned.latent", ["jpeg", "arithmetic", "vae"]],
  "bits-back": ["learned.latent", ["ans", "vae"]],
  idf: ["learned.learned-transform", ["lifting", "pixelcnn"]],
  iwave: ["learned.learned-transform", ["jpeg-2000", "lifting", "pixelcnn"]],
  fitted: ["learned.fitting", ["l3c", "pixelcnn"]],
});
