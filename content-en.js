"use strict";

// The shared Chinese records supply dates, links, and lab IDs in both editions.
const englishChapters = {
  shannon: [
    "Shannon entropy",
    "A more concentrated distribution takes fewer bits to describe on average.",
    "Entropy is the theoretical lower bound on average code length under the true distribution. An event with probability p carries −log₂(p) bits of information. Image prediction and transforms expose regularities that a practical probability model can exploit.",
    ["Estimate the distribution", "Compute information content", "Average over symbols"],
  ],
  huffman: [
    "Huffman prefix codes",
    "Assign shorter tree paths to frequent symbols so the bitstream can be read unambiguously.",
    "Repeatedly merge the two least probable nodes to obtain a binary tree. The root-to-leaf path is the code for a symbol. This constructs an optimal binary prefix code for individual symbols.",
    ["Count frequencies", "Merge the lightest nodes", "Read the tree paths"],
  ],
  dct: [
    "Discrete cosine transform",
    "Describe a pixel block with weighted cosine patterns.",
    "In a smooth block, the mean and a handful of slowly varying patterns usually carry most of the energy. The transform concentrates structure spread over many pixels into a few coefficients, making the block easier to quantize and code.",
    ["Take a pixel block", "Project onto cosine bases", "Reconstruct by weighted summation"],
  ],
  lz77: [
    "LZ77 dictionary compression",
    "Represent repeated strings as references to earlier input.",
    "The encoder searches a window of previously processed data and represents matches by distance and length. DEFLATE combines such references with Huffman coding. PNG uses it after reversible row filtering.",
    ["Scan the input", "Find an earlier match", "Emit a reference or literal"],
  ],
  arithmetic: [
    "Arithmetic coding",
    "Represent a whole symbol sequence by a progressively narrower probability interval.",
    "For each symbol, subdivide the current interval by probability and keep the matching subinterval. A more probable symbol leaves a wider interval, so fewer bits are typically needed to specify a value within it.",
    ["Partition by probability", "Keep the symbol’s interval", "Encode a point inside it"],
  ],
  fax: [
    "Group 4 fax",
    "Describe black–white transitions by their positions relative to the previous line.",
    "In binary images, each sample is black or white. T.6 exploits correlated contours on adjacent scan lines, coding transition positions in relation to known transitions.",
    ["Read the reference line", "Locate color transitions", "Code relative positions"],
  ],
  mallat: [
    "Mallat’s multiresolution wavelets",
    "Split the image into a coarse approximation and details at different positions and scales.",
    "Low-pass and high-pass analysis along both rows and columns produces four subbands. Recursively decomposing the low-frequency approximation gives a hierarchy from broad shapes to local details. This supports partial reconstruction and modeling across scales.",
    ["Separate approximation and detail", "Split the approximation recursively", "Reconstruct scale by scale"],
  ],
  jpeg: [
    "Original JPEG",
    "One standard offers two paths. Baseline JPEG uses DCT and quantization. Its original lossless mode uses neighborhood prediction and exact residuals.",
    "Baseline JPEG splits image components such as luminance into 8×8 blocks. The DCT changes the representation, quantization groups nearby coefficients, and entropy coding stores the resulting symbols losslessly. In the predictive mode, the decoder adds the exact residual to the same prediction used by the encoder.",
    ["Lossy DCT", "Quantize coefficients", "Entropy code", "Lossless prediction and exact residuals"],
  ],
  ezw: [
    "EZW and SPIHT",
    "Describe wavelet significance in groups and send the most significant bits first.",
    "When a coarse coefficient is small, related coefficients at finer scales often are too. EZW represents such sets with zerotrees. SPIHT uses set partitioning to organize significance tests and bitwise refinement.",
    ["Compute the wavelet transform", "Test sets across scales", "Refine bit by bit"],
  ],
  png: [
    "PNG prediction filters",
    "Rewrite each row as prediction residuals before compressing it with DEFLATE.",
    "PNG provides None, Sub, Up, Average, and Paeth filters. Paeth picks the closest of the left, above, and upper-left neighbors to a linear estimate. The decoder repeats the prediction in the same order and adds each residual modulo 256.",
    ["Choose a row filter", "Output byte residuals", "Apply DEFLATE"],
  ],
  calic: [
    "CALIC context modeling",
    "Use gradients to recognize local structure and adapt to errors in different contexts.",
    "Prediction errors behave differently in flat regions and near edges. CALIC uses neighborhood gradients for prediction and bias correction, then codes the errors with a context model that adapts to local structure.",
    ["Measure local gradients", "Predict and correct bias", "Code the residual"],
  ],
  "jpeg-ls": [
    "JPEG-LS and LOCO-I",
    "Low-complexity predictive coding with exact reconstruction or a per-sample error bound.",
    "JPEG-LS predicts from the left, above, and upper-left samples and applies context correction and Golomb-style coding. NEAR equal to zero gives exact reconstruction. With positive NEAR, the encoder quantizes residuals and predicts from reconstructed neighbors so it stays synchronized with the decoder.",
    ["Predict the sample", "Process residuals with NEAR", "Reconstruct in sync"],
  ],
  lifting: [
    "Integer wavelets and lifting",
    "Use reversible prediction and update steps to turn integer pixels into integer wavelet coefficients.",
    "Predict odd positions from even positions and store their differences. Then update the even positions using the differences. The inverse undoes the update before adding back the prediction. Matching rounding rules make the result exact. The lab uses integer Haar, and JPEG 2000 uses the reversible 5/3 transform.",
    ["Split even and odd positions", "Predict and store differences", "Update the approximation", "Reverse the steps"],
  ],
  bindct: [
    "binDCT",
    "Approximate a block DCT with reversible integer lifting.",
    "Factor the transform into lifting steps. The forward and inverse directions use matching rounding rules, letting the integer coefficients recover the original samples exactly. This is a reversible block-transform approach alongside the original JPEG predictive mode.",
    ["Factor the transform", "Apply integer lifting", "Invert to recover samples"],
  ],
  "jpeg-2000": [
    "JPEG 2000 and EBCOT",
    "Reversible 5/3 wavelets and truncatable code blocks let a single stream progress from preview to exact reconstruction.",
    "The reversible path reconstructs each sample exactly when it retains all required information. Bit-plane coding and independent code blocks let an encoder organize quality layers for different rates. Part 1 also provides the irreversible 9/7 transform for lossy compression.",
    ["Compute integer wavelets", "Encode independent blocks", "Organize precision layers"],
  ],
  yea: [
    "Two-stage near-lossless wavelet coding",
    "Send a lossy wavelet base image, then bound pixel errors with quantized residuals.",
    "A finer base image generally costs more bits and tends to make the residual cheaper. Yea and Pearlman investigate how to choose the base-layer rate to minimize the combined cost of both streams.",
    ["Encode the base image", "Compute pixel residuals", "Quantize to a tolerance", "Code both streams"],
  ],
  "jpeg-xr": [
    "JPEG XR",
    "Use a reversible lapped block transform for exact reconstruction and high-bit-depth images.",
    "Blocks can overlap. The lifting-based integer transform supports both exact and approximate reconstruction while keeping the implementation relatively simple.",
    ["Apply a reversible color transform", "Analyze overlapping blocks", "Code coefficients"],
  ],
  webp: [
    "WebP Lossless",
    "Combine reversible prediction, color transforms, and repeated-string coding.",
    "The lossless path can exploit patterns across neighboring pixels and color channels, then refer back to repeated pixel strings with LZ77. It shows how simple reversible tools can work together in a single format.",
    ["Transform colors and predict pixels", "Find repeated strings", "Code references and residuals"],
  ],
  ans: [
    "Asymmetric numeral systems",
    "Fold symbols into an integer coding state at rates close to their ideal bit costs.",
    "ANS encodes a symbol by updating an integer state and decodes symbols in reverse order. It combines fine-grained probability coding with efficient implementation and provides the basis for BB-ANS.",
    ["Build a probability table", "Update the integer state", "Read symbols in reverse"],
  ],
  pixelcnn: [
    "PixelRNN and PixelCNN",
    "Use a neural network to estimate the full conditional distribution of the next pixel.",
    "The model assigns probabilities to possible values using pixels already decoded. An entropy coder uses those probabilities to transmit the actual pixel. Serial dependencies can make decoding expensive.",
    ["Read known context", "Predict a distribution", "Code the actual sample"],
  ],
  hyperprior: [
    "Scale hyperprior",
    "Send auxiliary information that helps the decoder estimate coefficient probabilities.",
    "Ballé and colleagues learn both the transform and the probability model. A side stream provides local scales for the latent coefficients, making the main stream cheaper to encode at the cost of extra bits. The complete system is lossy.",
    ["Learn the transform", "Send auxiliary latents", "Apply conditional entropy coding"],
  ],
  l3c: [
    "L3C multiscale probability model",
    "Predict fine-scale distributions from transmitted coarse information to reduce serial dependencies.",
    "L3C learns the multiscale features used for prediction. The decoder recovers coarse features first and uses them to decode finer features and pixels. Many positions can run probability prediction in parallel.",
    ["Send the coarsest scale", "Estimate fine-scale probabilities", "Decode actual values"],
  ],
  idf: [
    "Integer discrete flows",
    "Learn an exactly invertible integer representation.",
    "An integer discrete flow changes the image representation with a reversible map, making subsequent probability modeling easier. An integer-to-integer bijection lets the decoder recover the original pixels precisely.",
    ["Transform reversibly", "Model probabilities", "Entropy code", "Invert exactly"],
  ],
  "bits-back": [
    "BB-ANS and Bit-Swap",
    "Use ANS to recover some latent-variable coding bits while preserving exact reconstruction.",
    "BB-ANS combines a latent-variable model with a reversible entropy coder. Initial bits select latent values from the posterior, and decoding can recover those bits. Bit-Swap improves the overhead for models with multiple latent layers.",
    ["Sample latents from the posterior", "Code the data and latents", "Decode and recover bits"],
  ],
  srec: [
    "SReC lossless super-resolution",
    "Predict high-resolution pixel probabilities from a coarse image and decode each scale exactly.",
    "SReC stores the information needed to know exact averages. Given the exact mean of a 2×2 block and its first three values, the fourth can be computed. The network helps encode the true values that still need to be sent.",
    ["Send low-resolution information", "Conditionally code pixels", "Recover the image scale by scale"],
  ],
  mentzer: [
    "A lossy base with learned residual coding",
    "Store a BPG base image and losslessly coded residuals to recover the original pixels.",
    "Mentzer and colleagues condition a residual probability model on the base image. The decoder gets the same BPG image, reads the exact residual using the shared model, and adds the two values for each sample.",
    ["Decode the BPG base", "Predict residual probabilities", "Decode the exact residual", "Add back the residual"],
  ],
  bai: [
    "Neural compression with a per-pixel bound",
    "Learn base-image and residual coding together with an explicit maximum pixel error.",
    "A tolerance δ defines the quantization grid for integer residuals. Rounding to the nearest multiple of 2δ+1 changes an integer residual by at most δ. With δ=0 each residual is preserved. For 8-bit samples, 5% of the full scale of 255 permits at most 12 integer levels.",
    ["Produce a lossy base", "Compute the residual", "Set the quantization step with δ", "Reconstruct and check maximum error"],
  ],
  iwave: [
    "iWave++",
    "Learn prediction within a wavelet-like transform for lossy and lossless coding.",
    "Ma and colleagues put a neural network into the lifting design and learn probabilities for the resulting coefficients. The transform supplies the multiscale structure and reversibility, and the model adapts to the distribution of images.",
    ["Learn prediction and subbands", "Code multiscale coefficients", "Reconstruct for the chosen mode"],
  ],
  "jpeg-xl": [
    "JPEG XL",
    "Code pixels losslessly with Modular mode or recompress an existing JPEG for byte-exact recovery.",
    "Modular can combine reversible transforms, spatial prediction, and adaptive entropy modeling. To recompress an existing JPEG, the encoder can recode its information and keep the data needed to reproduce the original file. Pixel equality and file equality are distinct preservation goals.",
    ["Choose an encoding path", "Predict or transform the input", "Code symbols and reconstruction data"],
  ],
  fitted: [
    "Per-image fitted neural lossless compression",
    "Adapt a model to one image and measure whether better predictions repay the parameter bits and runtime.",
    "FNLIC combines a dataset-level prior with a model fitted to an individual image. Compare the negative log-likelihood of the pixels, total coded size, and per-image fitting time when judging the method.",
    ["Share a prior", "Fit the individual image", "Account for model bits"],
  ],
};

const englishPaperTitles = {
  "Ahmed、Natarajan 与 Rao · Discrete Cosine Transform": "Ahmed, Natarajan, and Rao · Discrete Cosine Transform",
  "Witten、Neal 与 Cleary · Arithmetic Coding for Data Compression": "Witten, Neal, and Cleary · Arithmetic Coding for Data Compression",
  "ITU‑T T.6 · Group 4 传真规范": "ITU‑T T.6 · Group 4 Fax Specification",
  "ITU‑T T.81 · 标准正文和 Annex H": "ITU‑T T.81 · JPEG Standard and Annex H",
  "Said 与 Pearlman · SPIHT": "Said and Pearlman · SPIHT",
  "W3C · PNG 规范，第 9 节": "W3C · PNG Specification, Section 9",
  "Wu 与 Memon · Context-Based, Adaptive, Lossless Image Coding": "Wu and Memon · Context-Based, Adaptive, Lossless Image Coding",
  "Weinberger 等 · LOCO-I 论文": "Weinberger et al. · LOCO-I Paper",
  "JPEG-LS 标准": "JPEG-LS Standard",
  "Calderbank 等 · Wavelet Transforms That Map Integers to Integers": "Calderbank et al. · Wavelet Transforms That Map Integers to Integers",
  "Yea 与 Pearlman · A Wavelet-Based Two-Stage Near-Lossless Coder": "Yea and Pearlman · A Wavelet-Based Two-Stage Near-Lossless Coder",
  "JPEG 委员会 · JPEG XR 技术概览": "JPEG Committee · JPEG XR Technical Overview",
  "Google · WebP 无损码流规范": "Google · WebP Lossless Bitstream Specification",
  "JPEG 委员会 · JPEG XL 白皮书": "JPEG Committee · JPEG XL White Paper",
};

const englishReferenceNotes = [
  "Find the Quantization section. Click a photo to select an 8×8 block, then drag the slider to see which coefficients go to zero.",
  "Compare the decoded image, amplified pixel errors, and 64 cosine bases. Look for ringing and block artifacts near edges.",
  "Start with Averages only and restore successive wavelet levels. Watch when outlines, edges, and textures come back.",
  "Compare RLE, LZ77, and Huffman on repeating phrases and random characters. The model displays the bit cost of each method.",
];

const englishLabLabels = {
  dct: ["DCT and quantization", "Compare an 8×8 input block, quantized coefficients, and its reconstruction."],
  predict: ["Predicting from neighbors", "Switch PNG filters to see residuals and exact reconstruction."],
  wave: ["Wavelet decomposition and inversion", "Restore integer Haar coefficients scale by scale."],
  residual: ["Bounded-error reconstruction", "Adjust the tolerance and measure the worst reconstruction error."],
  entropy: ["How probabilities become bits", "Price 100 residuals by their probability and watch the total shrink; then make the model wrong and see the extra cost."],
  bitsback: ["Borrow bits, give them back: BB-ANS and Bit-Swap", "The bits-back bill for one image, and how many bits must be on the stack up front with several latent layers."],
};
