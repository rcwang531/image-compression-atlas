"use strict";

/* Learned lossy codecs: Toderici RNN codecs (2016), end-to-end optimized compression (2017),
 * joint autoregressive + hierarchical priors (2018), HiFiC (2020), and the JPEG AI standard (2025).
 * Facts were checked against the papers, jpeg.org and itu.int; see content.js for the sources. */

// Math labels in figures: a serif font keeps combining hats (x̂) and ẑ on their letters.
const lossyMath = t => '<tspan style="font-family:\'Times New Roman\',\'STIX Two Text\',serif">' + t + "</tspan>";

defineEntry("toderici-rnn", {
  short: ["循环网络逐轮编码", "RNN residual codec"],
  parentNotes: {
    jpeg: ["它的码流是渐进的，和 JPEG 渐进模式类似：读得越多，图越清晰。JPEG 也是它主要的比较对象。", "Its stream is progressive, like JPEG's progressive mode: reading more of it gives a sharper picture. JPEG is also the main baseline it was compared against."],
    pixelcnn: ["2016 年的全分辨率论文用一个名为 BinaryRNN 的熵模型给每个比特估概率，它的结构（只看已处理位置的“掩码”卷积，加上逐行扫描的循环层）取自 PixelRNN，也就是提出 PixelCNN 的那篇论文里的另一个模型。", "The 2016 full-resolution paper estimates each bit's probability with an entropy model called BinaryRNN, whose design (“masked” convolutions that only see already-processed positions, plus a recurrent layer that scans row by row) comes from PixelRNN, the sister model in the paper that introduced PixelCNN."],
  },
  hook: [
    "先传一张粗图，再一轮轮只传“还差多少”；想停在哪里，文件就有多大。",
    "Send a rough picture first, then in each pass send only what is still wrong; stop whenever you like, and that sets the file size.",
  ],
  problem: () => [
    `JPEG 和 <a class="text-link" href="#method/webp">WebP</a> 这类${term("codec", "编解码器")}是人手设计的，规则固定。本页讲 Google 团队的两篇论文：2015 年那篇只处理 32×32 的缩略图；2016 年的“全分辨率”续作处理整张图，并加上了学习型熵编码。2015 年那篇指出：大量网络流量来自带宽很紧的手机，网页又常先加载小缩略图，所以把缩略图压小对手机用户有用。用${term("neural-network", "神经网络")}来学压缩，最直接的做法是自编码器（把图压成短码再还原的网络），但它有个毛病：训练好一个模型，只对应一种码率。想要另一种文件大小，就得再训练一个。团队想要的是<b>一个</b>模型就能压到任意大小，而且码流可以渐进地发送，比特越多图越清晰。<br><br>常听到“Google 用自编码器帮手机省流量”的说法，需要分开看。这篇论文确实以手机带宽和缩略图为动机，但它是研究，不是产品。2017 年初真正在 Google+（Google 当时的社交网站）上帮用户省流量的是 RAISR：手机先下载一张低分辨率图，再用学到的滤波器把它放大变清晰（超分辨率）。Google 称它在部分安卓设备上每张图最多省 75% 带宽。我们没有找到 Google 曾上线自编码器图像编码器的证据。`,
    `${term("codec", "Codecs")} like JPEG and <a class="text-link" href="#method/webp">WebP</a> are designed by hand and follow fixed rules. This page covers two Google papers: a 2015 one that handles only 32×32 thumbnails, and a 2016 “full-resolution” follow-up that works on whole images and adds a learned entropy coder. The 2015 paper points out that much web traffic comes from phones with tight bandwidth, and that websites often load small thumbnails first, so shrinking thumbnails helps mobile users. The obvious way to learn compression with a ${term("neural-network", "neural network")} is an autoencoder (a network that squeezes an image into a short code and rebuilds it), but it has a catch: one trained model gives one bit rate. For another file size you must train another model. The team wanted <b>one</b> model that could compress to any size, with a stream that can be sent progressively, so more bits give a sharper picture.<br><br>A common story says “Google uses autoencoders to save phone data.” It mixes two things. This paper is indeed motivated by mobile bandwidth and thumbnails, but it is research, not a product. What actually saved data for users of Google+ (Google's social network at the time) in early 2017 was RAISR: the phone downloads a low-resolution image and learned filters scale it up sharply (super-resolution). Google said it used up to 75% less bandwidth per image on a subset of Android devices. We found no evidence that Google ever shipped an autoencoder image codec.`,
  ],
  idea: () => [
    `像画家先打草稿，再一遍遍修改看着不对的地方。编码器看一眼图像，吐出一小块比特；解码器把这些比特变成第一张粗糙的重建图。然后算出${term("residual", "残差")}：原图减去重建图，也就是“还差多少”。残差再送回<b>同一个</b>循环编码器，它再吐出一小块比特，专门描述这些误差。编码器和解码器都是循环神经网络（recurrent neural network，简称 RNN）：这种网络每一步都带着一份“记忆”，记着前几步看过什么。两篇论文用到了 LSTM、GRU 等几种常见的循环单元。因为有记忆，每一轮都知道前面已经传过什么。整个${term("bitstream", "码流")}就是各轮比特块按顺序拼起来。少跑几轮，文件小、图模糊；多跑几轮，文件大、图清晰。一个模型就覆盖了多种码率。`,
    `Think of an artist who sketches a picture and then keeps fixing whatever still looks wrong. The encoder looks at the image and emits a small block of bits; the decoder turns those bits into a first rough reconstruction. Then the ${term("residual")} is computed: the original minus the reconstruction, that is, what is still wrong. The residual goes back into the <b>same</b> recurrent encoder, which emits another small block of bits describing that error. Encoder and decoder are recurrent neural networks (RNNs): networks that carry a memory of earlier steps from one step to the next. The two papers use several common kinds of recurrent unit, such as LSTM and GRU. Thanks to this memory, each pass knows what earlier passes already sent. The whole ${term("bitstream")} is just the blocks from each pass joined in order. Fewer passes give a small, blurry file; more passes give a larger, sharper one. One model covers many bit rates.`,
  ],
  figure: () => figSvg(640, 272,
    fig.text(150, 20, L("记得前几轮", "keeps memory"), "fig-small fig-muted-text") +
    fig.text(374, 12, L("每轮 128 比特", "128 bits per pass"), "fig-small fig-accent-text") +
    fig.text(374, 26, L("（每 32×32 区域）", "(per 32×32 area)"), "fig-small fig-accent-text") +
    fig.text(488, 20, L("记得前几轮", "keeps memory"), "fig-small fig-muted-text") +
    fig.text(594, 20, L("重建图", "rebuilt image"), "fig-small fig-muted-text") +
    fig.box(8, 30, 70, 42, L("图像 x", "image x")) +
    fig.text(48, 88, L("第一轮：r₀ = x", "pass 1: r₀ = x"), "fig-small fig-muted-text", "start") +
    fig.arrow(78, 51, 98, 51) +
    fig.box(100, 30, 100, 42, L("循环编码器", "RNN encoder"), "fig-box-blue") +
    fig.arrow(200, 51, 218, 51) +
    fig.box(220, 30, 92, 42, L("二值化", "binarizer")) +
    fig.arrow(312, 51, 330, 51) +
    fig.box(332, 30, 84, 42, L("比特块 bₜ", "bits bₜ"), "fig-box-accent") +
    fig.arrow(416, 51, 434, 51) +
    fig.box(436, 30, 104, 42, L("循环解码器", "RNN decoder"), "fig-box-blue") +
    fig.arrow(540, 51, 554, 51) +
    fig.box(556, 30, 76, 42, lossyMath("x̂ₜ")) +
    fig.arrow(594, 72, 594, 100) +
    fig.circle(594, 115, 14, "fig-box-warn") +
    fig.text(594, 120, "−", "fig-strong") +
    fig.path("M43 72 L43 150 L594 150") +
    fig.arrow(594, 150, 594, 131) +
    fig.text(318, 166, L("原图 x 也送来做减法", "the original x is sent along for the subtraction"), "fig-small fig-muted-text") +
    fig.path("M580 115 L150 115") +
    fig.arrow(150, 115, 150, 74) +
    fig.text(370, 108, L("残差 rₜ = x − " + lossyMath("x̂ₜ") + "，送回去做下一轮", "residual rₜ = x − " + lossyMath("x̂ₜ") + ", fed back for the next pass"), "fig-small fig-strong") +
    fig.text(8, 196, L("文件 = 各轮比特块按顺序拼接：", "the file = the blocks of every pass, in order:"), "fig-small", "start") +
    ["b₁", "b₂", "b₃", "b₄"].map((t, i) => fig.box(8 + i * 56, 206, 50, 28, t, "fig-box-accent")).join("") +
    fig.text(242, 225, "…", "fig-strong") +
    fig.arrow(254, 220, 276, 220) +
    fig.box(278, 206, 232, 28, L("BinaryRNN + 算术编码", "BinaryRNN + arithmetic coder")) +
    fig.arrow(510, 220, 530, 220) +
    fig.box(532, 206, 100, 28, L("压缩文件", "file"), "fig-box-muted") +
    fig.text(8, 258, L("在任意一轮停下都能解码：轮数少，文件小、图模糊；轮数多，文件大、图清晰",
      "Stop after any pass: fewer passes = smaller and blurrier; more = larger and sharper"), "fig-small", "start"),
    L("循环残差编码：每一轮只传上一轮还没画对的部分", "Recurrent residual coding: each pass sends only what the previous pass got wrong")),
  caption: [
    "上排是一轮编码：循环编码器读入这一轮的残差（第一轮的残差 r₀ 就是图像 x 本身），经二值化变成一小块比特 bₜ（2016 年那篇里，每轮每 32×32 区域 128 比特，即每像素 1/8 比特），循环解码器再把它变回重建图 x̂ₜ。圆圈处用原图减去重建图，得到残差，残差沿中间那条线送回编码器，开始下一轮。下排说明文件就是各轮比特块按顺序拼起来，再经过学习型熵编码进一步压小；读到哪一块为止，就得到对应清晰度的图。",
    "The top row is one pass: the recurrent encoder reads this pass's residual (in the first pass the residual r₀ is the image x itself), and the binarizer turns the result into a small block of bits bₜ (in the 2016 paper, 128 bits per 32×32 area per pass, i.e. 1/8 bit per pixel); the recurrent decoder turns it back into a reconstruction x̂ₜ. At the circle the reconstruction is subtracted from the original; the residual travels along the middle line back to the encoder for the next pass. The bottom row shows that the file is just these blocks in order, shrunk further by a learned entropy coder; wherever you stop reading, you get a picture of matching sharpness.",
  ],
  how: [
    ["2016 年那篇的网络是全卷积的（同一组小滤波器滑过图像各处，所以能处理任意尺寸），用 32×32 的小块训练；测试时直接处理整张图，每轮每像素 1/8 比特（每 32×32 区域 128 比特）。第一轮的“残差”就是图像本身，重建图从全 0 开始。", "In the 2016 paper the networks are fully convolutional (the same small filters slide over every part of the image, so any size works) and are trained on 32×32 patches; at test time they run on the whole image, producing 1/8 bit per pixel per pass (128 bits for each 32×32 area). In the first pass the “residual” is the image itself, and the reconstruction starts at all zeros."],
    ["每一轮，循环编码器读入上一轮的残差，二值化器把结果变成 +1/−1 的比特。训练时按概率随机取 +1 或 −1，这样训练算法仍能算出“参数该往哪调”的梯度信号；训练好之后，改成固定的阈值判断（小于 0 取 −1，否则取 +1）。", "In each pass, the recurrent encoder reads the previous residual and a binarizer turns the result into +1/−1 bits. During training each bit is drawn at random as +1 or −1, so the training algorithm can still compute gradients (signals telling each parameter which way to move); after training, a fixed threshold decides instead (−1 below zero, +1 otherwise)."],
    ["循环解码器把这一轮的比特变成重建图。两篇论文试了几种方式：每轮直接重画整张图，或者每轮只画残差、再把各轮结果加起来。新的残差 = 原图 − 重建图，送入下一轮。", "The recurrent decoder turns this pass's bits into a reconstruction. The two papers tried several modes: redraw the whole image each pass, or draw only the residual and add the passes together. The new residual = original − reconstruction goes into the next pass."],
    ["2016 年那篇训练时把循环展开成 16 轮，让每一轮的残差都尽量小（用 L1 损失，即误差绝对值之和）。", "The 2016 paper's training unrolls the loop for 16 passes and makes every pass's residual small (an L1 loss, the sum of absolute errors)."],
    () => [`2016 年那篇最后加了一步：用 BinaryRNN 预测每个比特是 +1 的${term("probability", "概率")}，再交给${term("arithmetic-coding", "算术编码")}无损压小。作者报告，对最好的模型，这一步在每像素 2 比特时省约 5%，在每像素 0.25 比特时省约 32%。`, `As a last step, the 2016 paper uses a network called BinaryRNN to predict the ${term("probability")} that each bit is +1, and hands it to ${term("arithmetic-coding")} for lossless shrinking. For their best models the authors report savings of about 5% at 2 bits per pixel and about 32% at 0.25 bits per pixel.`],
  ],
  tradeoff: () => [
    `一个模型覆盖多种码率、码流可以渐进发送，这是真正的优点。代价是每一轮都要完整跑一遍循环编码和解码，应该比 JPEG 慢得多（两篇论文都没有给出速度测试，这一点是我们的推断）。领先幅度也不大。2016 年那篇用一组常用的柯达（Kodak）测试照片评比：先画出“文件大小—画质”曲线，即${term("rate-distortion", "率失真")}曲线，再比较曲线下的面积，面积越大说明各种码率下画质整体越好。画质用的是模仿人眼感受的“感知指标”。2016 年那篇称，按这个面积比之前的工作好 4.3%–8.8%，具体多少取决于用哪种感知指标；并谨慎地表示（原话是“据我们所知”），它是第一个在柯达图上多数码率胜过 JPEG 的神经网络。但换一种指标，领先的模型就会换人，同一个模型也可能落到 JPEG 之下。2016 年那篇只和 JPEG 比过，没有和 WebP 或 <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> 比（2015 年的缩略图论文比过，见下文）。Google 的博客也承认，胡须、纹理这类细节会丢。最后，比特固定为 +1/−1，${term("quantization", "量化")}方式不随码率一起优化，后来的方法在这一点上做得更多。`,
    `One model covering many bit rates, with a stream that can be sent progressively, is a real advantage. The price is a full recurrent encode and decode on every pass, which should make it much slower than JPEG (neither paper gives a speed test, so this is our inference). The gains were also modest. The 2016 paper scores codecs on the Kodak set, a widely used collection of test photos. It draws a curve of file size against picture quality, called a ${term("rate-distortion", "rate–distortion")} curve, and compares the area under it; a larger area means better quality across bit rates overall. Quality is measured with "perceptual metrics", scores designed to track what the eye notices. The 2016 paper reports a 4.3%–8.8% larger area than earlier work, depending on the metric, and says, hedged with "as far as we know", that it is the first neural network to beat JPEG at most bit rates on the Kodak images. But a different metric picks a different winning model, and the same model can fall below JPEG. The 2016 paper compared only with JPEG, not with WebP or <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> (the 2015 thumbnail paper did include them; see below). Google's blog also notes that detail such as whiskers and texture is lost. Finally, the bits are fixed at +1/−1, so ${term("quantization")} is not tuned together with the bit rate; later methods did much more here.`,
  ],
  legacy: [
    "2016 年那篇谨慎地称（原话是“据我们所知”），自己是第一个在柯达图上多数码率胜过 JPEG 的神经网络。2015 年那篇只做 32×32 的缩略图，在作者自己收集的缩略图测试集上，用“结构相似度”（SSIM，一个 0 到 1 之间、越接近 1 说明两张图结构越像的分数）打分：目标 64 字节时，它得 0.77；去掉文件头的 JPEG、JPEG 2000、WebP 分别得 0.70、0.66、0.62，而且它们平均仍用了约 73–81 字节。Google 博客举的一个例子里，在差不多的画质下，JPEG 文件要 33 KB，残差 GRU 模型只要 24 KB；模型也通过 TensorFlow（Google 的开源机器学习软件）公开了。后来的学习型编码器大多放弃了这种逐轮循环，改成一次完成的卷积自编码器，再配一个学习出来的概率模型来做熵编码，例如 Ballé 等人 2017 年的工作和<a class=\"text-link\" href=\"#method/hyperprior\">超先验</a>。本文作者 Minnen 和 Toderici 后来也都参与了这条路线。不过，“同一个码流，读得越多图越清晰”这个目标，仍值得记住。",
    "The 2016 paper claims, with a hedge (“as far as we know”), to be the first neural network to beat JPEG at most bit rates on the Kodak images. The 2015 paper handled only 32×32 thumbnails, tested on a thumbnail set the authors collected, and scored them with structural similarity (SSIM, a score from 0 to 1 where values near 1 mean two images have very similar structure). At a 64-byte target it scored 0.77, against 0.70 for JPEG, 0.66 for JPEG 2000 and 0.62 for WebP, all with file headers removed and still using about 73–81 bytes on average. In one example from Google's blog, at about the same quality JPEG needed 33 KB and the residual GRU model only 24 KB; the model was also released through TensorFlow (Google's open-source machine-learning software). Later learned codecs mostly dropped the pass-by-pass loop. They switched to single-pass convolutional autoencoders paired with a learned probability model for entropy coding, such as Ballé et al. 2017 and the <a class=\"text-link\" href=\"#method/hyperprior\">hyperprior</a>. Minnen and Toderici, both authors here, later worked in that line too. Still, the goal of one stream that gets sharper the more you read is worth remembering.",
  ],
  modules: ["learned", "quantization", "arithmetic", "entropy"],
});


defineEntry("balle-2017", {
  short: ["端到端学习压缩", "End-to-end learned"],
  parentNotes: {
    jpeg: ["保留 JPEG 的“变换 → 量化 → 熵编码”三段式，但把手工设计的线性变换换成训练出来的非线性网络，三段一起优化。", "It keeps JPEG's transform → quantize → entropy-code pipeline, but swaps the hand-designed linear transform for trained nonlinear networks and optimizes all three stages together."],
    vae: () => [
      `作者指出：失真用均方误差时，加噪声训练的损失在数学上就是一个 VAE 的目标（见 <a class="text-link" href="#method/elbo-rd">ELBO 与率失真理论</a>）。但和生成模型不同，编码器必须真正量化并传输 y，所以最终算数的是真实取整下的码率。`,
      `The authors point out that with mean squared error as the distortion, the noisy training loss is mathematically a VAE objective (see <a class="text-link" href="#method/elbo-rd">The ELBO and rate–distortion theory</a>). But unlike a generative model, the codec must really quantize and transmit y, so what finally counts is the rate under true rounding.`,
    ],
  },
  hook: [
    "把整个编码器当成一个神经网络，直接按“比特数 + 权重 × 误差”来训练。",
    "Treat the whole codec as one neural network and train it directly on “bits + weight × error”.",
  ],
  problem: () => [
    `JPEG 和 JPEG 2000 先用一个固定的、人工设计的线性${term("transform", "变换")}（${term("dct", "离散余弦变换")}或${term("wavelet", "小波")}）把图像换成一组${term("coefficient", "系数")}，再${term("quantization", "量化")}（把数取整到粗糙的格点上），最后${term("entropy-coding", "熵编码")}成比特。每一段都是分开调的。码率很低时，量化线性系数会留下方块、振铃（边缘旁的波纹）和锯齿。Ballé、Laparra 和 Simoncelli 想换一种做法：让数据来决定整个编码器，变换、量化后的数值空间、${term("probability-model", "概率模型")}（估计每个数值出现可能性的模型，它决定每个数要花多少比特）和逆变换一起学。`,
    `JPEG and JPEG 2000 first apply a fixed, hand-designed linear ${term("transform")} (the ${term("dct", "discrete cosine transform")} or a ${term("wavelet")}) to turn the image into ${term("coefficient", "coefficients")}. They then apply ${term("quantization")} (rounding numbers to a coarse grid), and finally ${term("entropy-coding", "entropy-code")} the result into bits. Each stage is tuned on its own. At low bit rates, quantizing linear coefficients leaves blocks, ringing (ripples next to edges) and jagged edges. Ballé, Laparra and Simoncelli wanted a different approach: let data shape the whole codec, learning the transform, the space of quantized values, the ${term("probability-model")} (which estimates how likely each value is, and so how many bits it costs) and the inverse transform together.`,
  ],
  idea: () => [
    `难点在取整。取整函数是一级一级的台阶，几乎处处导数为 0，梯度下降（顺着导数一点点调参数）推不动它。作者的办法是：<b>训练时不取整，而是给每个数加上一个在 −½ 到 +½ 之间均匀随机的噪声。</b>取整带来的误差本来就落在这个范围里，而且大致均匀，所以加噪声和取整“看起来差不多”，但加噪声是平滑的，梯度能穿过去。测试时再换回真正的取整。编码器和解码器都是卷积网络：卷积网络把同一个学出来的小滤波器滑过图像的每个位置；每个滤波器产生一层数字，叫一个通道（就像照片的 R、G、B 是三个通道）。网络中的非线性用的是 GDN（广义除法归一化）：在每个位置，把每个通道的值除以一个由该位置所有通道强度加权算出的数。通俗地说，周围的总响应越强，单个值就被压得越多，有点像相机的自动增益，让明暗不同的区域落到相近的范围；它模仿的是生物神经元的增益控制。比特数则由一个学出来的概率模型来估计，于是整个系统可以直接最小化 <b>码率 + λ × 失真</b>，其中 λ 是人为选定的权重。在这种${term("rate-distortion", "率失真")}权衡里，λ 越大，越看重画质、越不在乎比特。`,
    `The hard part is rounding. Rounding is a staircase whose derivative is 0 almost everywhere, so gradient descent (nudging parameters along the derivative) cannot push through it. The authors' fix: <b>during training, do not round; add random noise drawn uniformly between −½ and +½ instead.</b> Rounding error already lies in that range and is roughly uniform, so noise “looks about the same” as rounding, yet it is smooth and gradients pass through. At test time real rounding comes back. Encoder and decoder are convolutional networks. A convolutional network slides the same small learned filter over every position of the image; each filter produces one layer of numbers, called a channel (just as R, G and B are three channels of a photo). The nonlinearity in the network is GDN (generalized divisive normalization): at each position, every channel's value is divided by a number computed from a weighted sum of the strengths of all channels at that position. Put plainly, the stronger the overall response, the more each value is turned down, a bit like a camera's automatic gain that brings bright and dim regions into a similar range; it is modeled on gain control in biological neurons. A learned probability model estimates the bit count, so the whole system can directly minimize <b>rate + λ × distortion</b>, where λ (lambda) is a weight chosen by hand. In this ${term("rate-distortion")} trade-off, a larger λ cares more about image quality and less about bits.`,
  ],
  figure: () => figSvg(640, 300,
    fig.box(8, 40, 64, 40, L("图像 x", "image x")) +
    fig.arrow(72, 60, 90, 60) +
    fig.box(90, 40, 104, 40, L("分析 g_a", "analysis g_a"), "fig-box-blue") +
    fig.text(142, 96, L("卷积 + GDN，3 层", "convolution + GDN, ×3"), "fig-small fig-muted-text") +
    fig.arrow(194, 60, 212, 60) +
    fig.box(212, 40, 40, 40, "y", "fig-box-accent") +
    fig.curve(252, 60, 282, 39) +
    fig.curve(252, 60, 282, 79) +
    fig.box(282, 26, 176, 26, "", "fig-dash") +
    fig.text(370, 43, L("训练：y + 均匀噪声", "train: y + uniform noise"), "fig-small") +
    fig.box(282, 66, 176, 26, "") +
    fig.text(370, 83, L("测试：取整 round(y)", "test: round(y)"), "fig-small") +
    fig.curve(458, 39, 486, 60) +
    fig.curve(458, 79, 486, 60) +
    fig.text(538, 20, L("学习的分布 p(y)", "learned model p(y)"), "fig-small fig-accent-text") +
    fig.arrow(538, 25, 538, 40) +
    fig.box(486, 40, 104, 40, L("熵编码器", "entropy coder")) +
    fig.arrow(538, 80, 538, 118) +
    fig.text(546, 103, L("比特", "bits"), "fig-small fig-strong", "start") +
    fig.box(486, 118, 104, 40, L("合成 g_s", "synthesis g_s"), "fig-box-blue") +
    fig.text(538, 174, L("IGDN + 上采样，3 层", "IGDN + upsample, ×3"), "fig-small fig-muted-text") +
    fig.arrow(486, 138, 402, 138) +
    fig.box(320, 118, 80, 40, L("重建 x̂", "recon x̂")) +
    fig.text(20, 112, L("例：y = 1.3 → 取整得 1（实心点）", "e.g. y = 1.3 → round: 1 (dot)"), "fig-small", "start") +
    fig.text(20, 128, L("→ 加噪声：落在 0.8–1.8 任意处（色带）", "→ noise: anywhere in 0.8–1.8 (band)"), "fig-small", "start") +
    fig.box(140, 140, 100, 12, "", "fig-box-blue") +
    fig.line(30, 146, 290, 146) +
    fig.line(190, 136, 190, 156, "fig-dashed") +
    fig.circle(160, 146, 4, "fig-box-accent") +
    fig.text(60, 172, "0", "fig-small fig-muted-text") +
    fig.text(160, 172, "1", "fig-small fig-muted-text") +
    fig.text(260, 172, "2", "fig-small fig-muted-text") +
    fig.text(8, 226, L("损失 =", "loss ="), "fig-strong", "start") +
    fig.box(62, 206, 260, 30, "", "fig-box-accent") +
    fig.text(192, 226, L("码率 R：按 p(y) 算出的比特数", "rate R: bits under p(y)"), "fig-small") +
    fig.text(346, 226, "+ λ ×", "fig-strong") +
    fig.box(372, 206, 260, 30, "", "fig-box-warn") +
    fig.text(502, 226, L("失真 D：x 与 x̂ 的均方误差", "distortion D: mean squared error"), "fig-small") +
    fig.text(8, 262, L("λ 大：画质好、比特多；λ 小：比特少、更模糊。每个 λ 单独训练一个模型。",
      "Large λ: sharper image, more bits. Small λ: fewer bits, blurrier. One model per λ."), "fig-small", "start") +
    fig.text(8, 284, L("VAE 视角：g_a = 编码网络，加噪的 y = 潜变量样本，p(y) = 先验，g_s = 解码网络",
      "VAE view: g_a = encoder, noisy y = latent sample, p(y) = prior, g_s = decoder"), "fig-small fig-muted-text", "start"),
    L("端到端优化的图像压缩：训练时用均匀噪声代替取整，按码率 + λ × 失真训练", "End-to-end optimized compression: uniform noise replaces rounding in training, and the loss is rate + λ × distortion")),
  caption: [
    "上方是编码流程：分析网络 g_a 把图像变成潜变量 y；y 在训练时加均匀噪声（虚线框），测试时真正取整（实线框）；熵编码器按学到的分布 p(y) 把它变成比特。合成网络 g_s 再把解出的 y 变回图像 x̂；其中 IGDN 是 GDN 的近似逆运算。左侧数轴说明噪声为什么能代替取整：取整把 1.3 变成 1，误差在 ±½ 以内；噪声让它落在同样宽的色带里任意一处。下方是训练损失的两项：码率 R 和失真 D（x 与 x̂ 之间逐像素误差平方的平均）。最后一行把同一张图对应到 VAE 的术语。",
    "The top row is the coding pipeline: the analysis network g_a turns the image into latents y; y gets uniform noise during training (dashed box) and is truly rounded at test time (solid box); the entropy coder turns it into bits using the learned distribution p(y). The synthesis network g_s turns the decoded y back into an image x̂; IGDN in it is an approximate inverse of GDN. The number line on the left shows why noise can stand in for rounding: rounding moves 1.3 to 1, an error within ±½; noise puts it anywhere in a band of the same width. The bottom row shows the two terms of the training loss: the rate R and the distortion D (the average squared pixel error between x and x̂). The last line maps the same picture onto VAE terms.",
  ],
  how: [
    () => [`分析变换 g_a 由三级“卷积 + 下采样 + GDN”组成，把图像变成一张更小的${term("latent", "潜变量")}网格 y。`, `The analysis transform g_a has three stages of convolution, downsampling and GDN, turning the image into a smaller grid of ${term("latent", "latents")} y.`],
    ["量化：测试时把 y 取整成整数；训练时改成加上 −½ 到 +½ 的均匀噪声，好让梯度能传回去。", "Quantization: at test time y is rounded to integers; in training, uniform noise between −½ and +½ is added instead, so gradients can flow back."],
    () => [`概率模型假设 y 的各个元素彼此独立，每个元素的分布是一条学出来的折线（像一张很细的直方图）。真正写文件时，用的是一个基于 CABAC 的简单编码器。CABAC 是 H.264 视频标准里的“上下文自适应二进制${term("arithmetic-coding", "算术编码")}”。图像尺寸、λ 等附加信息也都计入了比特数。`, `The probability model assumes the elements of y are independent, and gives each one a learned piecewise-linear density (like a very fine histogram). Real files are written by a simple coder based on CABAC, the “context-adaptive binary ${term("arithmetic-coding")}” of the H.264 video standard. Extra information such as the image size and λ is counted in the bits too.`],
    ["合成变换 g_s 是 g_a 的镜像：上采样代替下采样，IGDN（GDN 的近似逆运算）代替 GDN。", "The synthesis transform g_s mirrors g_a: upsampling replaces downsampling, and IGDN (an approximate inverse of GDN) replaces GDN."],
    () => [`损失 = 码率 + λ × ${term("mse", "均方误差")}。每个 λ（论文中取 32 到 2048）单独训练一个模型，训练集是 6507 张来自 ImageNet（一个大型公开照片库）的图像，先缩小再裁成 256×256 像素。`, `Loss = rate + λ × ${term("mse", "mean squared error")}. A separate model is trained for each λ (32 to 2048 in the paper), on 6507 images from ImageNet (a large public photo collection), downsampled and cropped to 256×256 pixels.`],
  ],
  tradeoff: () => [
    `代价首先在训练：每个码率都要单独训练一个模型。好处是训练完成后，编码和解码都只是把数据在网络里正向算一遍。其次，概率模型是完全分解的：各个元素被当作互相独立，而且所有图像都用同一组固定的分布，所以抓不住某一张图自己的空间结构。作者也承认，CABAC 的自适应用得很粗糙，带来的收益很小。网络只按均方误差训练。效果方面，论文用两种分数和 JPEG、JPEG 2000 比较。一种是多尺度结构相似度（在几种缩放尺寸上比较局部结构，通常比逐像素误差更接近人眼感受），论文报告在所有测试图像和码率上都明显更好。另一种是峰值信噪比（由均方误差换算的分数，越高越好），论文说只在“大多数（但不是全部）”图像上更好，低码率时更明显。论文没有和当时更强的编码器比较。`,
    `The first cost is training: each bit rate needs its own trained model. Once trained, though, encoding and decoding are a single forward pass through the network. Second, the probability model is fully factorized: the elements are treated as independent, and every image uses the same fixed distributions, so the model cannot capture the spatial structure of a particular image. The authors also admit that their use of CABAC's adaptivity is crude and gains little. The networks were trained for mean squared error only. On results, the paper compares against JPEG and JPEG 2000 with two scores. One is multi-scale structural similarity, which compares local structure at several image sizes and usually tracks human judgment better than pixel error; here the paper reports clear gains on all test images and bit rates. The other is peak signal-to-noise ratio, a score derived from mean squared error where higher is better; here the paper says it wins on “most (but not all)” images, more so at low bit rates. The paper does not compare against stronger codecs of its time.`,
  ],
  legacy: () => [
    `这篇论文定下了学习型图像压缩的基本配方：卷积分析/合成网络、用均匀噪声代替取整来训练、学出来的概率模型，以及“码率 + λ × 失真”的损失。它也把率失真优化和 VAE 正式联系了起来。直接的后继是 2018 年 Ballé 与 Google 同事的<a class="text-link" href="#method/hyperprior">超先验</a>：多传一小段${term("side-information", "边信息")}，让每张图、每个位置都有自己的分布，正好补上这里“分布固定”的短板。同年，Minnen、Ballé 和 Toderici 又加入了自回归上下文模型（见 <a class="text-link" href="#method/minnen-2018">Minnen 2018</a>）。后来 JPEG 委员会推出 <a class="text-link" href="#method/jpeg-ai">JPEG AI</a>（ISO/IEC 6048-1:2025），委员会称它是第一个基于端到端学习的国际图像编码标准；不过委员会的官网并没有说明它的设计是否直接沿袭自这篇论文。`,
    `This paper set the basic recipe for learned image compression: convolutional analysis and synthesis networks, uniform noise in place of rounding during training, a learned probability model, and a “rate + λ × distortion” loss. It also formally linked rate–distortion optimization with VAEs. Its direct successor is the 2018 <a class="text-link" href="#method/hyperprior">hyperprior</a> by Ballé and colleagues at Google. It sends a little ${term("side-information", "side information")} so that each image and each position gets its own distribution, fixing exactly the “one fixed distribution” weakness here. The same year, Minnen, Ballé and Toderici added an autoregressive context model (see <a class="text-link" href="#method/minnen-2018">Minnen 2018</a>). Later the JPEG committee released <a class="text-link" href="#method/jpeg-ai">JPEG AI</a> (ISO/IEC 6048-1:2025), which the committee calls the first international image coding standard based on end-to-end learning; its website does not say whether the design descends directly from this paper.`,
  ],
  modules: ["learned", "quantization", "entropy", "arithmetic", "dct"],
});


defineEntry("minnen-2018", {
  short: ["全局 + 局部提示", "Global + local hints"],
  parentNotes: {
    hyperprior: () => [
      `沿用超先验的边码流：先传一张小摘要 z，由它算出每个潜变量的分布。不同的是，过去 z 只给出宽度（尺度）σ；现在它和上下文模型一起，同时给出中心 μ 和宽度 σ。`,
      `It keeps the hyperprior's side stream: a small summary z is sent first, and the distribution of every latent is computed from it. The difference is that z used to give only the width (scale) σ; now, together with the context model, it gives both the center μ and the width σ.`,
    ],
    pixelcnn: () => [
      `借用 PixelCNN 的掩码卷积：只看已经解码的邻居来预测当前值。区别是这里预测的对象不是像素，而是潜变量。`,
      `It borrows PixelCNN's masked convolution, which predicts the current value only from neighbors already decoded. Here the values being predicted are latents instead of pixels.`,
    ],
  },
  hook: [
    "解码器同时听两种提示：一张全图摘要给出大致情况，已解码的邻居给出附近的细节。",
    "The decoder listens to two hints at once: a whole-image summary for the big picture, and already-decoded neighbors for the nearby detail.",
  ],
  problem: () => [
    `学习型编码器把图像变成一小格一小格的${term("latent", "潜变量")}，再做${term("entropy-coding", "熵编码")}。文件能压多小，取决于解码器在读比特之前把每个潜变量“猜”得有多准，也就是${term("prior", "先验")}有多准。<a class="text-link" href="#method/hyperprior">超先验</a>先传一点${term("side-information", "边信息")}，告诉解码器每个位置的分布有多宽，但分布的中心固定为 0。它也没有利用另一条线索：相邻的潜变量往往相似，而左边和上边的那些，解码器其实已经拿到了。`,
    `A learned codec turns an image into a small grid of ${term("latent", "latents")} and then ${term("entropy-coding", "entropy-codes")} them. How small the file gets depends on how well the decoder can “guess” each latent before reading its bits, that is, on how good the ${term("prior")} is. The <a class="text-link" href="#method/hyperprior">hyperprior</a> sends a little ${term("side-information", "side information")} that tells the decoder how wide each distribution is, but the center of every distribution stays fixed at 0. It also ignores a second clue: neighboring latents tend to be alike, and the decoder already holds the ones to the left and above.`,
  ],
  idea: () => [
    `把两种提示合起来用。<b>全局提示</b>来自超先验：一张很小的全图摘要，说明每一块区域大致是什么情况。<b>局部提示</b>来自${term("context-model", "上下文模型")}：一个 5×5 的小窗口在潜变量网格上滑动，还没解码的位置都被遮住，只剩左边和上边已经解码的邻居，这叫掩码卷积。这和 <a class="text-link" href="#method/pixelcnn">PixelCNN</a> 预测像素的做法一样，所以这一部分是${term("autoregressive-model", "自回归")}的：每个值都靠前面已经得到的值来预测。一个小网络把两种提示合在一起，为每个潜变量给出一条钟形的高斯分布，包括中心 μ 和宽度（也叫尺度）σ。中心猜得越准、宽度越窄，要花的${term("bit", "比特")}就越少。作者报告，平均文件大小比此前最好的学习型方法小 15.8%。他们还说，据他们所知，这是第一个在两种常用画质指标上都胜过 BPG 的学习型方法；这两种指标一种看逐像素误差，一种看结构相似度。BPG 是一种借用视频编码技术的静态图像格式，当时被看作很强的传统对手。论文还报告了一个去掉上下文模型的轻量版本：只靠超先验同时预测均值和宽度，称为“均值-尺度超先验”（mean-scale hyperprior）。`,
    `Use both hints together. The <b>global hint</b> comes from the hyperprior: a tiny summary of the whole image that says roughly what is going on in each region. The <b>local hint</b> comes from a ${term("context-model", "context model")}: a 5×5 window slides over the grid of latents with every not-yet-decoded position blanked out, so it sees only the decoded neighbors to the left and above. This is called a masked convolution. It is the same trick <a class="text-link" href="#method/pixelcnn">PixelCNN</a> uses for pixels, so this part is ${term("autoregressive-model", "autoregressive")}: each value is predicted from the values already obtained. A small network merges the two hints into a bell-shaped Gaussian for each latent, with a center μ and a width (scale) σ. A better-centered, narrower bell costs fewer ${term("bit", "bits")}. The authors report files 15.8% smaller on average than the previous best learned method. They also state that, to the best of their knowledge, it is the first learned method to beat BPG on both of two common quality measures, one based on pixel-by-pixel error and one on structural similarity. BPG is a still-image format that borrows video-coding technology, and it was then seen as a strong traditional rival. The paper also reports a lighter variant without the context model, where the hyperprior alone predicts both mean and width; it is called the mean-scale hyperprior.`,
  ],
  figure: () => {
    const s = 18, gx = 182, gy = 24;
    let grid = "";
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const done = j < 2 || (j === 2 && i < 2);
      const now = j === 2 && i === 2;
      const cls = now ? "fig-box-accent" : done ? "fig-box-blue" : "fig-box-muted fig-dash";
      grid += fig.box(gx + i * s, gy + j * s, s, s, "", cls);
    }
    let raster = "", checker = "";
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      raster += fig.box(56 + i * 12, 268 + j * 12, 12, 12, "", "fig-box-muted");
      checker += fig.box(396 + i * 12, 268 + j * 12, 12, 12, "", (i + j) % 2 === 0 ? "fig-box-blue" : "fig-box-warn");
    }
    const zig = "M62 274 H98 L62 286 H98 L62 298 H98 L62 310 H98";
    let slices = "";
    for (let k = 3; k >= 0; k--) slices += fig.box(206 + k * 6, 264 + k * 6, 40, 40, "", k === 0 ? "fig-box-blue" : "fig-box-muted");
    return figSvg(640, 378,
      // main path
      fig.box(8, 51, 60, 36, L("图像 x", "image x")) +
      fig.arrow(68, 69, 84, 69) +
      fig.box(86, 51, 76, 36, L("编码网络", "encoder"), "fig-box-dark") +
      fig.arrow(162, 69, 180, 69) +
      fig.text(227, 16, L("潜变量 " + lossyMath("ŷ"), "latents " + lossyMath("ŷ")), "fig-small fig-muted-text") +
      grid +
      fig.text(8, 116, L("蓝 = 已解码", "blue = decoded"), "fig-small", "start") +
      fig.text(8, 132, L("高亮 = 正在解码", "highlight = now"), "fig-small", "start") +
      fig.text(8, 148, L("虚线 = 还没解码", "dashed = not yet"), "fig-small", "start") +
      // local hint
      fig.arrow(272, 69, 298, 69) +
      fig.box(300, 51, 128, 36, L("掩码卷积 5×5", "masked conv 5×5")) +
      fig.arrow(364, 87, 364, 110) +
      fig.text(358, 103, L("局部提示 φ", "local hint φ"), "fig-small fig-accent-text", "end") +
      // global hint
      fig.arrow(227, 114, 227, 178) +
      fig.box(172, 180, 104, 30, L("超编码器", "hyper-encoder")) +
      fig.arrow(276, 195, 296, 195) +
      fig.box(298, 180, 50, 30, lossyMath("ẑ"), "fig-box-accent") +
      fig.text(323, 226, L("取整后的 z，先发送", "rounded z, sent first"), "fig-small fig-muted-text") +
      fig.arrow(348, 195, 366, 195) +
      fig.box(368, 180, 110, 30, L("超解码器", "hyper-decoder")) +
      fig.arrow(423, 180, 423, 150) +
      fig.text(430, 168, L("全局提示 ψ", "global hint ψ"), "fig-small fig-accent-text", "start") +
      // merge
      fig.box(330, 112, 150, 36, L("熵参数网络", "entropy parameters"), "fig-box-dark") +
      fig.arrow(480, 130, 518, 130) +
      fig.path("M522 140 C548 140 552 104 561 104 C570 104 574 140 600 140", "fig-strong") +
      fig.text(561, 96, "N(μ, σ²)", "fig-small fig-strong") +
      fig.arrow(565, 144, 565, 178) +
      fig.box(500, 180, 130, 30, L("算术编码器", "arithmetic coder")) +
      fig.arrow(565, 210, 565, 230) +
      fig.text(565, 243, L("比特", "bits"), "fig-small fig-strong") +
      // later speed-ups
      fig.line(8, 248, 470, 248, "fig-dashed") +
      fig.text(8, 262, L("后来的提速：换一种解码顺序", "Later speed-ups: a different decoding order"), "fig-small fig-strong", "start") +
      raster + '<path class="fig-line" style="stroke:#4670a7;stroke-width:1.6" d="' + zig + '"/>' +
      fig.text(80, 334, L("逐个位置（2018）", "one by one, 2018"), "fig-small") +
      fig.text(80, 350, L("每个位置一步", "one step per position"), "fig-small fig-muted-text") +
      slices +
      fig.text(234, 334, L("按通道分组（2020）", "channel slices, 2020"), "fig-small") +
      fig.text(234, 350, L("每组一步", "one step per slice"), "fig-small fig-muted-text") +
      checker +
      fig.text(420, 334, L("棋盘格（2021）", "checkerboard, 2021"), "fig-small") +
      fig.text(420, 350, L("两遍，快 40 倍以上", "2 passes, >40× faster"), "fig-small fig-muted-text") +
      fig.text(420, 366, L("蓝 = 第 1 遍，橙 = 第 2 遍", "blue = pass 1, orange = pass 2"), "fig-small") +
      fig.box(500, 268, 130, 36, "JPEG AI", "fig-box-accent") +
      fig.text(565, 322, L("保留超先验", "keeps the hyperprior"), "fig-small") +
      fig.text(565, 338, L("+ 分阶段上下文模型", "+ staged context model"), "fig-small") +
      fig.text(565, 354, L("（不逐点串行）", "(not one by one)"), "fig-small fig-muted-text"),
      L("两种提示合成每个潜变量的均值和宽度；下方是后来的解码顺序", "Two hints merge into each latent's mean and width; below, later decoding orders"));
  },
  caption: [
    "上半部分：左边的格子是潜变量 ŷ。掩码卷积只看蓝色（已解码）的邻居，给出局部提示 φ；下面的超先验支路先发送取整后的摘要 z（图中绿色方框），给出全局提示 ψ。熵参数网络把两者合成高斯分布 N(μ, σ²)，算术编码器按它编码当前位置。下半部分：2018 年的做法只能一个位置接一个位置地解码；按通道分组每组一步；棋盘格分两遍解码（蓝色格子第 1 遍，橙色格子第 2 遍），都减少了必须依次完成的步数。右下：JPEG AI 标准保留超先验和分阶段（非逐点串行）的上下文模型。",
    "Top: the grid on the left is the latents ŷ. The masked convolution looks only at the blue (decoded) neighbors and gives the local hint φ; the hyperprior branch below first sends the rounded summary z (the green box) and gives the global hint ψ. The entropy-parameters network merges both into a Gaussian N(μ, σ²), and the arithmetic coder codes the current position with it. Bottom: the 2018 model decodes one position after another; channel slices take one step per slice, and the checkerboard decodes in two passes (blue cells first, orange cells second), so both cut the number of steps that must run one after another. Bottom right: the JPEG AI standard keeps the hyperprior and a staged (non-serial) context model.",
  ],
  how: [
    ["编码网络把图像变成潜变量 y，取整后得到 ŷ。超编码器再把 y 压成很小的 z，取整后作为边码流先发送。", "The encoder network turns the image into latents y, rounded to ŷ. A hyper-encoder squeezes y into a much smaller z, which is rounded and sent first as the side stream."],
    ["超解码器从取整后的 z 算出一组特征 ψ，这是全局提示。", "A hyper-decoder computes features ψ from the rounded z. This is the global hint."],
    ["上下文模型按从左到右、从上到下的顺序，只看已解码的潜变量，用一层 5×5 掩码卷积算出 φ，这是局部提示。", "Going left to right and top to bottom, a context model looks only at latents already decoded and computes φ with one 5×5 masked convolution. This is the local hint."],
    () => [`熵参数网络（几层只看单个位置的 1×1 卷积）把 ψ 和 φ 合成每个位置的 μ 和 σ。${term("arithmetic-coding", "算术编码")}用这个高斯分布来编码或解码当前的潜变量。`, `An entropy-parameters network (a few 1×1 convolutions, which look at one position at a time) merges ψ and φ into μ and σ for each position. ${term("arithmetic-coding", "Arithmetic coding")} uses that Gaussian to code or decode the current latent.`],
    () => [`所有网络一起训练（称为端到端训练），目标是让“码率 + λ × ${term("distortion", "失真")}”尽量小。码率是比特数，失真是重建图像与原图的差距，λ 是一个权重：调大 λ 就更看重画质，文件也更大。这就是${term("rate-distortion", "率失真")}权衡。`, `All the networks are trained together (end to end) to make “rate + λ × ${term("distortion")}” as small as possible. Rate is the number of bits, distortion is how far the rebuilt image is from the original, and λ is a weight: a larger λ favors quality and gives bigger files. This is the ${term("rate-distortion")} trade-off.`],
  ],
  tradeoff: [
    "代价是速度。每个位置的局部提示要等它左边和上边的潜变量解码完，所以解码只能一步一步地走，没法交给图形处理器并行计算。作者自己也说这类模型“本质上是串行的”。他们没有实现完整的解码器，报告的文件大小是直接从概率算出的理论比特数（香农熵），并核对过它与真正编码出的码流只差不到百分之一。把上下文缩小成一维（只看一个邻居，或只看上一行的三个）可以更好地并行，但码率会分别上升 2.1% 和 3.1%。",
    "The cost is speed. Each position's local hint must wait for the latents to its left and above, so decoding has to go one step at a time and cannot be spread across a graphics processor in parallel. The authors themselves call such models “inherently serial”. They did not build a full decoder; the file sizes they report are theoretical bit counts computed straight from the probabilities (the Shannon entropy), which they checked are within a fraction of a percent of really coded bitstreams. Shrinking the context to one dimension (a single neighbor, or three neighbors from the row above) allows more parallelism, but raises the rate by 2.1% and 3.1% respectively.",
  ],
  legacy: [
    "“超先验 + 上下文模型 + 均值与宽度都预测的高斯”后来常被称为联合模型，成了学习型有损编码的标准基线。之后很多工作都在解决串行解码的问题：潜变量分成很多通道（每个通道是一层数字，见 <a class=\"text-link\" href=\"#method/balle-2017\">Ballé 2017</a> 页）。Minnen 与 Singh（2020）把通道分成几组，改为一组接一组地做自回归，必须依次完成的步数大大减少，码率也更低；He 等人（2021）提出棋盘格上下文，分两遍解码，解码快 40 倍以上，率失真表现几乎不变。<a class=\"text-link\" href=\"#method/jpeg-ai\">JPEG AI</a> 是 JPEG 委员会制定的学习型图像编码标准。它保留了 Minnen 式的组成部分（分析/合成网络、超先验、利用已解码邻居的上下文），但结构是自己的：亮度和色度分两路，各有超先验；只有亮度一路用上下文模型，而且分四步、按类似棋盘格的分组进行，而不是逐个位置（Esenlik 等，arXiv 2510.13867）。",
    "“Hyperprior + context model + a Gaussian with both mean and width predicted” became known as the joint model and the standard baseline for learned lossy coding. Much later work went after the serial decoding. Recall that the latents come in many channels, each one a layer of numbers (see <a class=\"text-link\" href=\"#method/balle-2017\">Ballé 2017</a>). Minnen and Singh (2020) split the channels into a few groups and ran the autoregression group by group, which cuts the number of serial steps and also lowers the rate. He et al. (2021) introduced a checkerboard context decoded in two passes, decoding more than 40 times faster with almost the same rate-distortion performance. <a class=\"text-link\" href=\"#method/jpeg-ai\">JPEG AI</a> is the learned image-coding standard from the JPEG committee. It keeps the Minnen-style ingredients (analysis and synthesis networks, a hyperprior, and context from already-decoded neighbors), but in its own arrangement. Luma (brightness) and chroma (color) have separate branches with their own hyperpriors. Only the luma branch uses a context model, and it runs in four checkerboard-like stages rather than one position at a time (Esenlik et al., arXiv 2510.13867).",
  ],
  modules: ["learned", "arithmetic", "entropy", "bayes"],
});


defineEntry("hific", {
  short: ["HiFiC 生成式压缩", "HiFiC generative"],
  parentNotes: {
    "minnen-2018": () => [
      `给 y 计比特的概率模型 P，就是 Minnen 等 2018 年论文中的“均值-尺度”${term("hyperprior", "超先验")}版本，即去掉自回归上下文的那一版；HiFiC 的编码器和生成器则是它自己设计的、更深的网络。同一个均值-尺度模型只按均方误差训练的版本（论文称 M&S Hyperprior）是人工评测里的主要对照之一。`,
      `The probability model P that counts the bits of y is the mean-scale ${term("hyperprior")} variant of Minnen et al. 2018, i.e. that model without its autoregressive context part; HiFiC's encoder and generator are deeper networks of its own. The same mean-scale model trained only on mean squared error (the paper calls it M&S Hyperprior) is one of HiFiC's main baselines in the human study.`,
    ],
    "elbo-rd": () => [
      `沿用“码率加加权失真”的训练目标（HiFiC 把权重写在码率一侧），再加上第三项：真实感。Blau 与 Michaeli 在 2019 年提出的率–失真–感知理论指出，这第三项和失真之间存在真正的取舍，不是白捡的好处。`,
      `It keeps the rate-plus-weighted-distortion training objective (HiFiC writes the weight on the rate) and adds a third term: realism. The rate–distortion–perception theory of Blau and Michaeli (2019) shows that this third term trades off against distortion; it is not a free gain.`,
    ],
  },
  hook: [
    "让解码器学会“画得像真图”，低码率下也不再一片模糊。",
    "Teach the decoder to draw images that look real, so low bitrates no longer mean blur.",
  ],
  problem: () => [
    `码率很低时，任何${term("codec", "编解码器")}都得丢掉大量信息，丢法不同，毛病也不同。经典的 BPG 格式（一种建立在视频标准 HEVC 之上的图像格式）会出现方块。只用${term("mse", "均方误差（MSE，逐像素误差平方的平均）")}训练的学习型编码器则会发糊。常见的解释是：同一串比特往往对应许多张都说得通的清晰图像，比如一根头发可能在这里，也可能偏一点点。MSE 最小的那张图，接近它们的<b>平均</b>；而许多张清晰图的平均，就是一张模糊图。</p><p>更早已有人用“生成式”方法对付模糊，例如 Agustsson 等人（2019）在低于 0.08 ${term("bpp", "比特每像素（bpp）")}的极低码率下做出了看着逼真的图，但它们只保留了画面的大意，细节和原图差得很远。HiFiC（High-Fidelity Generative Image Compression，“高保真生成式图像压缩”，Mentzer、Toderici、Tschannen、Agustsson，2020 年发表于机器学习会议 NeurIPS）想要两者兼顾：在实用码率下，图要清晰逼真，同时贴近原图。`,
    `At low bitrates every ${term("codec")} has to throw away a lot, and each kind fails in its own way. The classical BPG format (an image format built on the HEVC video standard) shows blocks. Learned codecs trained only on ${term("mse", "mean squared error (MSE, the average squared pixel error)")} look blurry. The usual explanation: one bitstream often fits many plausible sharp images. A strand of hair could be here, or a little to the side. The image with the lowest MSE is close to their <b>average</b>, and the average of many sharp images is a blurry one.</p><p>Earlier "generative" codecs already attacked blur. For example, Agustsson et al. (2019) produced realistic-looking images below 0.08 ${term("bpp", "bits per pixel (bpp)")}, but they kept only the gist of the scene and drifted far from the input. HiFiC (High-Fidelity Generative Image Compression; Mentzer, Toderici, Tschannen and Agustsson, published at the machine-learning conference NeurIPS in 2020) aimed for both: at practical bitrates, images that are sharp and realistic and also stay close to the original.`,
  ],
  idea: () => [
    `把解码器看成一个“按条件作画”的生成器 G：给它潜变量 y，它画出一张图。再加一个裁判，叫<b>判别器</b> D。D 是另一个${term("neural-network", "神经网络")}，它看一张图，猜这是真照片还是解码出来的。G 想骗过 D，就不能交出模糊的平均图，只能画出带清晰纹理、像真实照片的图。这种让生成器和判别器互相对抗的训练方式，叫生成对抗网络（GAN）。HiFiC 的 D 还能看到 y，所以它也在检查“这张图和这串比特对不对得上”。</p><p>这不是免费的。Blau 与 Michaeli 证明：码率固定时，要求重建图在统计上更像真图，可达到的最小${term("distortion", "失真")}（重建图和原图逐点比的差距）不会降低，一般还会升高。HiFiC 有意接受稍大一些的失真，换取明显更好的真实感。还有一层代价：G 补出的细节纹理是“画”出来的，并不在码流里。`,
    `Treat the decoder as a generator G that draws from a condition: give it the latents y and it draws an image. Then add a referee, the <b>discriminator</b> D. D is another ${term("neural-network")} that looks at an image and guesses whether it is a real photo or a decoded one. To fool D, G cannot hand back a blurry average; it has to draw sharp texture that looks like a real photo. Training a generator against a discriminator like this is called a generative adversarial network (GAN). In HiFiC, D also sees y, so it also checks whether the image fits the bits.</p><p>This is not free. Blau and Michaeli proved that at a fixed rate, demanding outputs that are statistically closer to real images can never lower the best achievable ${term("distortion")} (the point-by-point gap between output and original), and in general raises it. HiFiC deliberately accepts somewhat more distortion to get clearly better realism. There is a second cost: the fine texture G adds is drawn, not transmitted in the bitstream.`,
  ],
  figure: () => {
    const c1 = [40, 230, 230, 230], c2 = [40, 40, 230, 230], c3 = [40, 40, 40, 230], avg = [40, 103, 167, 230];
    const patch = (x, row) => fig.pixels(x, 216, [row, row, row, row], 12);
    return figSvg(640, 314,
      // Top: the pipeline.
      fig.box(8, 30, 62, 36, L("图像 x", "image x")) +
      fig.arrow(70, 48, 88, 48) +
      fig.box(90, 30, 84, 36, L("编码器 E", "encoder E"), "fig-box-blue") +
      fig.arrow(174, 48, 192, 48) +
      fig.text(240, 20, L("码率：由模型 P 计比特", "rate: bits counted by P"), "fig-small fig-accent-text") +
      fig.box(194, 30, 92, 36, L("潜变量 y", "latents y"), "fig-box-accent") +
      fig.arrow(286, 48, 304, 48) +
      fig.box(306, 30, 96, 36, L("生成器 G", "generator G"), "fig-box-blue") +
      fig.arrow(402, 48, 420, 48) +
      fig.box(422, 30, 72, 36, L("重建 x′", "output x′")) +
      fig.text(504, 40, L("失真：与 x 比", "distortion vs x"), "fig-small", "start") +
      fig.text(504, 56, L("（MSE + LPIPS）", "(MSE + LPIPS)"), "fig-small fig-muted-text", "start") +
      fig.arrow(458, 66, 458, 108) +
      fig.box(392, 110, 132, 36, L("判别器 D", "discriminator D"), "fig-box-warn") +
      fig.path("M240 66 L240 128", "fig-dashed") +
      fig.arrow(240, 128, 390, 128, "fig-dashed") +
      fig.text(316, 121, L("D 也看 y", "D also sees y"), "fig-small fig-muted-text") +
      fig.arrow(524, 128, 540, 128) +
      fig.text(544, 132, L("真图还是重建？", "real or fake?"), "fig-small fig-strong", "start") +
      fig.text(458, 166, L("逼 G 画出像真照片的细节", "pushes G toward realistic detail"), "fig-small fig-accent-text") +
      fig.line(8, 184, 632, 184, "fig-dashed") +
      // Bottom left: why MSE alone blurs.
      fig.text(8, 204, L("为什么只用 MSE 会糊", "Why MSE alone blurs"), "fig-small fig-strong", "start") +
      patch(8, c1) + patch(64, c2) + patch(120, c3) +
      fig.arrow(174, 240, 194, 240) +
      patch(200, avg) +
      fig.text(8, 282, L("几张都说得通的清晰图", "plausible sharp images"), "fig-small", "start") +
      fig.text(200, 282, L("MSE 的答案：", "MSE's answer:"), "fig-small", "start") +
      fig.text(200, 298, L("它们的模糊平均", "their blurry average"), "fig-small fig-accent-text", "start") +
      // Bottom right: the distortion–realism tradeoff at a fixed rate.
      fig.text(350, 204, L("码率固定时：失真与真实感不能兼得", "At a fixed rate: distortion vs realism"), "fig-small fig-strong", "start") +
      fig.arrow(420, 290, 630, 290) +
      fig.arrow(420, 290, 420, 222) +
      fig.text(426, 222, L("↑ 越不像真图", "↑ less realistic"), "fig-small fig-muted-text", "start") +
      fig.text(630, 306, L("失真越大 →", "more distortion →"), "fig-small fig-muted-text", "end") +
      fig.path("M428 228 C450 270, 520 282, 620 286") +
      fig.circle(436, 240, 5, "fig-box-blue") +
      fig.text(446, 240, L("只用 MSE：糊", "MSE only: blurry"), "fig-small", "start") +
      fig.circle(516, 276, 5, "fig-box-accent") +
      fig.text(524, 268, L("HiFiC：清晰", "HiFiC: sharp"), "fig-small fig-strong", "start"),
      L("HiFiC：带判别器的学习型编码器，以及失真与真实感的取舍", "HiFiC: a learned codec with a discriminator, and the distortion–realism tradeoff"));
  },
  caption: [
    "上半部分是 HiFiC 的流程：编码器把图像变成潜变量 y，按模型 P 计码率并编码；生成器 G 从 y 画出重建图 x′。x′ 要同时满足两件事：和原图的失真小（按 MSE 加 LPIPS 计；LPIPS 是用神经网络特征计算、更贴近人眼感受的距离），并且让判别器 D（它也看 y）分不出真假。左下：边缘位置不同的三张清晰小图，平均之后变成一条渐变，这就是只用 MSE 训练时模糊的来源。右下是示意图：码率固定时，越往右失真越大，越往上越不像真图；两个点的位置只表示方向，不是实测数据。",
    "The top shows the HiFiC pipeline: the encoder turns the image into latents y, which are coded with bits counted by the model P; the generator G draws the output x′ from y. x′ must do two things at once: stay close to the original (low distortion, measured as MSE plus LPIPS; LPIPS is a distance computed from neural-network features that tracks human judgment), and fool the discriminator D, which also sees y. Bottom left: three sharp tiles with the edge in different places average into a smooth ramp, the source of blur under MSE-only training. Bottom right is a sketch: at a fixed rate, further right means more distortion and higher means less realistic; the two dots show the direction only, not measured data.",
  ],
  how: [
    () => [`编码器 E 把图像 x 变成潜变量 y，取整，再用“均值 + 尺度”超先验模型 P 做熵编码（P 给每个潜变量一个分布，用均值和尺度两个数描述）；按 P 算出的比特数就是码率。生成器 G 把取整后的 y 解码成 x′。`, `The encoder E turns image x into latents y, which are rounded and entropy-coded with the mean-scale hyperprior model P (P gives each latent a distribution described by a mean and a scale); the bits counted under P are the rate. The generator G decodes the rounded y into x′.`],
    () => [`E 和 G 一起最小化三项之和：λ×码率 + 失真 + β×“被 D 识破的程度”。这里的失真 = MSE 加上 LPIPS（Learned Perceptual Image Patch Similarity，一种借助神经网络特征比较两张图、更贴近人眼感受的距离）。λ 和 β 是调节各项轻重的权重。注意：HiFiC 论文把权重 λ 乘在码率上，而不是像本站其他页那样乘在失真上，所以这里 λ 越大比特越少，方向和 Ballé、Minnen 两页正好相反。`, `E and G jointly minimize a sum of three terms: λ × rate + distortion + β × “how easily D spots the fake”. Here distortion = MSE plus LPIPS (Learned Perceptual Image Patch Similarity, a distance that compares images through neural-network features and tracks human judgment more closely). λ and β are weights that set how much each term counts. Note: the HiFiC paper puts its weight λ on the rate instead of on the distortion, as the other pages of this site do, so here a larger λ means fewer bits, the opposite direction from the Ballé and Minnen pages.`],
    ["判别器 D 同时训练，目标相反：分清（原图, y）和（重建, y）这两种配对。具体做法是把 y 放大到图像的尺寸，和图像叠在一起交给 D。论文发现，如果 D 不看 y，得到的图没那么清晰。", "The discriminator D is trained at the same time with the opposite goal: tell (original, y) pairs from (output, y) pairs. D receives an upscaled copy of y stacked with the image. The paper found that a discriminator that does not see y gives less sharp images."],
    ["训练时给码率设一个目标值：超过目标就用很大的 λ 狠罚，低于目标就用小的 λ。这样，β 等权重不同的模型也能落在差不多的码率上，便于公平比较。", "Training uses a rate target: above it, a large λ punishes the rate hard; below it, a small λ is used. This lets models with different weights such as β land at similar bitrates, so they can be compared fairly."],
    () => [`评估以人为准：受试者看着原图，在两张重建图中选出“更接近原图”的一张。结果是，HiFiC 中档模型用 0.237 bpp，受试者对它的偏好超过了 0.504 bpp（约 2.1 倍比特）的 BPG，也超过了用 1.7 倍比特、只按 MSE 训练的超先验模型。低档模型用 0.120 bpp，得分和约 3.3 倍比特的 BPG 相近。`, `Evaluation relies on people: raters see the original and pick which of two reconstructions looks closer to it. HiFiC's middle model at 0.237 bpp was preferred to BPG at 0.504 bpp (about 2.1× the bits) and to the MSE-only hyperprior model at 1.7× the bits. The low model at 0.120 bpp scored about the same as BPG at about 3.3× the bits.`],
  ],
  tradeoff: [
    "证据主要来自一个不大的人工评测：14 名受试者，CLIC2020 测试集里随机抽的 20 张图（各取一块 768×768 的区域），每次和原图并排显示，问“哪张更接近原图”，共 4876 次两选一比较。BPG 用的是让 PSNR（峰值信噪比，一种按像素误差算的分数）最高的设置，码率约为 HiFiC 中档模型的 1.5 倍和 2 倍（上文的 0.504 bpp 实为约 2.1 倍）。作者也说，没有哪个自动指标能完整预测这次人工排名。按设计，HiFiC 的 PSNR 和 MS-SSIM（多尺度结构相似度，一种比较局部结构的分数）都更低。更要紧的是，它补出的纹理是画出来的，看着合理，却可能和真实像素不同。论文自己列出的失败例子是：很小的文字被画得像另一种文字；画面里很小的人脸会出现高频噪点。所以在文档、人脸、医学或取证图像这类必须忠实于原内容的场合，要格外小心。另外，GAN 训练要靠失真项来稳定：作者试过去掉 MSE 和感知失真、只用 GAN 损失，编码器也一起训练时就崩溃了。解码器是一个很大的卷积神经网络，应当比经典解码器慢得多（论文没有给出速度测试，这是我们的推断）。",
    "The evidence comes mainly from a small human study: 14 raters, 20 random images from the CLIC2020 test set (a 768×768 crop of each), always shown next to the original with the question “which looks closer to the original”, 4876 two-way comparisons in total. BPG ran at its highest-PSNR setting (PSNR, peak signal-to-noise ratio, is a score based on pixel error), at about 1.5× and 2× the bitrate of HiFiC's middle model (the 0.504 bpp above is about 2.1×). The authors also note that no automatic metric would have predicted the full human ranking. By design, HiFiC scores lower on PSNR and on MS-SSIM (multi-scale structural similarity, a score that compares local structure). More importantly, the texture it adds is drawn: it looks plausible but can differ from the true pixels. The paper's own failure cases are very small text that comes out looking like a different script, and faces that are small in the frame, which can show high-frequency noise. So documents, faces, medical or forensic images, where content must be faithful, call for great care. GAN training also relies on the distortion terms for stability: when the authors dropped both MSE and the perceptual distortion and kept only the GAN loss, training collapsed whenever the encoder was trained too. The decoder is a large convolutional neural network and should be much slower than classical decoders (the paper gives no speed test, so this is our inference).",
  ],
  legacy: [
    "HiFiC 成了“生成式”或“感知型”学习图像压缩的参照基线。它表明：在实用码率下，给“码率 + 失真”的训练加上对抗项，并用率–失真–感知理论来解读，在人眼评判中可以胜过经典编码器和只用 MSE 训练的编码器。代码和模型公开在开源库 TensorFlow Compression 里。后来基于扩散模型（一类通过逐步去噪来生成图像的模型）的压缩方法，有的就拿这类 GAN 编码器作对照，例如 Yang 与 Mandt（2022）。至于是否有某个标准或产品直接采用了 HiFiC，目前没有找到可靠记录。",
    "HiFiC became a reference baseline for “generative” or “perceptual” learned image compression. It showed that at practical bitrates, adding an adversarial term to rate + distortion training, read through rate–distortion–perception theory, can beat both classical codecs and MSE-trained codecs in human judgment. The code and models were released in the open-source TensorFlow Compression library. Some later codecs based on diffusion models (models that generate an image by removing noise step by step) compare against GAN codecs of this kind, for example Yang and Mandt (2022). No reliable record was found of a standard or product adopting HiFiC directly.",
  ],
  modules: ["learned", "quantization", "entropy"],
});


defineEntry("jpeg-ai", {
  short: ["JPEG AI 标准", "JPEG AI standard"],
  parentNotes: {
    "minnen-2018": ["组成部分和 Minnen 等人 2018 年的模型相同：分析网络、合成网络、超先验，再加一个利用已解码邻居的上下文模型，但上下文模型改成分四步进行，并且放在熵解码之后。Jia 等人一篇介绍 JPEG AI 可变码率编码的论文（arXiv 2503.16288）把这个模型作为 JPEG AI 熵模型所沿袭的经典框架来介绍。", "Its ingredients are those of Minnen et al.'s 2018 model: an analysis network, a synthesis network, a hyperprior, and a context model that uses already-decoded neighbors, though here the context model runs in four stages and after entropy decoding. A paper by Jia et al. on JPEG AI's variable-rate coding (arXiv 2503.16288) describes this model as the classic framework that JPEG AI's entropy model builds on."],
    jpeg: ["同一个 JPEG 委员会，同样的“变换 → 量化 → 熵编码”流程，同样的目标：一个任何厂商都能解码的公共格式。不同的是，变换不再是人工设计的离散余弦变换，而是从数据中训练出来的网络。", "The same JPEG committee, the same transform → quantize → entropy-code pipeline, and the same goal: a common format that any vendor can decode. The difference is that the transform is no longer the hand-designed discrete cosine transform but a network trained on data."],
  },
  hook: [
    "JPEG 委员会称它是第一个基于端到端学习的国际图像编码标准：训练好的网络权重本身就是标准的一部分。",
    "The JPEG committee calls it the first international image coding standard based on end-to-end learning: the trained network weights are part of the standard itself.",
  ],
  problem: () => [
    `研究论文已经表明，学习型图像${term("codec", "编解码器")}可以胜过 JPEG 等传统编码器（例如 <a class="text-link" href="#method/minnen-2018">Minnen 等，2018</a> 这一类模型）。但没有人能真正把它们用起来。每个研究组的网络不同，${term("bitstream", "码流")}（压缩后那串比特）的格式也不同：一家的网络编出的文件，另一家的解码器读不了。一种格式要进入相机、手机和网页，必须有人把两件事<b>固定下来</b>：码流里每个比特的含义，以及解码器的每一步计算。对学习型编码器来说，“每一步计算”包括网络结构、训练好的全部权重，甚至概率计算的数值精度。编码端和解码端算出的概率只要差一点点，${term("entropy-coding", "熵解码")}就会出错。`,
    `Research papers had shown that learned image ${term("codec", "codecs")} could beat classical coders such as JPEG (for example, models like <a class="text-link" href="#method/minnen-2018">Minnen et al., 2018</a>). But nobody could actually ship one. Each research group had its own network and its own ${term("bitstream")} format (the string of bits a compressed file is made of): a file made by one group's network could not be read by another group's decoder. For a format to reach cameras, phones and web pages, someone has to <b>fix</b> two things: what every bit in the stream means, and every step the decoder computes. For a learned coder, "every step" includes the network layout, all of its trained weights, and even the numeric precision of the probability calculations. If the encoder and the decoder compute even slightly different probabilities, ${term("entropy-coding", "entropy decoding")} breaks.`,
  ],
  idea: () => [
    `JPEG AI 把研究中已经成熟的学习型结构写成国际标准。它由 JPEG 委员会与两个标准组织合作制定：ISO/IEC（国际标准化组织与国际电工委员会）和 ITU-T（国际电信联盟的电信标准部门）。编码端用分析网络把图像变成一小格一小格的数字，叫${term("latent", "潜变量")}；潜变量取整后做熵编码。解码端用合成网络把潜变量变回图像。和 <a class="text-link" href="#method/hyperprior">超先验</a> 及 Minnen 模型一样，它也传一小段${term("side-information", "辅助信息")}，也用${term("context-model", "上下文模型")}，但分工不同：熵解码只用辅助信息算出的分布宽度来确定每个符号的${term("probability", "概率")}；上下文模型放在熵解码之后，用来预测潜变量的值（见下面第 2 步）。标准真正新做的是<b>规范化</b>：码流语法固定，解码过程和训练好的权重固定；熵解码用整数运算，所以所有设备解出的符号完全相同；之后的网络计算只需在一致性允许的误差范围内，不要求逐比特相同。`,
    `JPEG AI turns a learned design that had matured in research into an international standard. The JPEG committee wrote it together with two standards bodies: ISO/IEC (the International Organization for Standardization and the International Electrotechnical Commission) and ITU-T (the telecom standards arm of the International Telecommunication Union). On the encoder side, an analysis network turns the image into a small grid of numbers called ${term("latent", "latents")}; the latents are rounded and entropy-coded. On the decoder side, a synthesis network turns the latents back into an image. As in the <a class="text-link" href="#method/hyperprior">hyperprior</a> and Minnen models, it sends a little ${term("side-information", "side information")} and uses a ${term("context-model")}, but the jobs are split differently: entropy decoding sets each symbol's ${term("probability")} only from distribution widths computed from the side information, and the context model works after entropy decoding, predicting the latent values (see step 2 below). What is new is <b>making it normative</b> (binding on every conforming decoder): the bitstream syntax is fixed, and the decoding process and its trained weights are fixed; entropy decoding uses integer arithmetic, so every device recovers exactly the same decoded symbols; the later network steps must stay within the conformance tolerance but need not be bit-identical.`,
  ],
  figure: () => {
    const dates = [
      [70, L("2019 年 1 月", "Jan 2019"), L("项目启动", "project starts"), ""],
      [195, L("2022 年 1 月", "Jan 2022"), L("征集技术提案", "call for proposals"), ""],
      [320, L("2024 年 4 月", "Apr 2024"), L("国际标准草案", "draft standard"), ""],
      [445, L("2025 年 3 月", "Mar 2025"), L("ITU-T 批准", "ITU-T approves"), "T.840.1"],
      [570, L("2025 年 9 月", "Sep 2025"), L("ISO/IEC 发布", "ISO/IEC publishes"), "6048-1"],
    ];
    return figSvg(640, 266,
      // Top row: the coding pipeline.
      fig.box(10, 40, 60, 40, L("图像", "image")) +
      fig.arrow(70, 60, 84, 60) +
      fig.box(86, 40, 100, 40, L("分析网络", "analysis net"), "fig-box-blue") +
      fig.arrow(186, 60, 198, 60) +
      fig.box(200, 40, 72, 40, L("潜变量 y", "latents y")) +
      fig.arrow(272, 60, 284, 60) +
      fig.box(286, 40, 144, 40, L("取整 + 熵编码", "round + entropy code")) +
      fig.arrow(430, 60, 444, 60) +
      fig.box(446, 40, 78, 40, L("码流", "bitstream"), "fig-box-accent") +
      fig.text(485, 30, L("格式固定", "fixed format"), "fig-small fig-strong") +
      // One stream, three decoders.
      fig.curve(524, 60, 544, 31) +
      fig.arrow(524, 60, 544, 59) +
      fig.curve(524, 60, 544, 87) +
      fig.box(546, 20, 84, 22, L("简单档", "Simple"), "fig-box-muted") +
      fig.box(546, 48, 84, 22, L("基础档", "Base"), "fig-box-muted") +
      fig.box(546, 76, 84, 22, L("高复杂度档", "High"), "fig-box-muted") +
      fig.text(632, 114, L("三档解码器", "3 decoder levels"), "fig-small fig-strong", "end") +
      fig.text(632, 128, "13–215 kMAC/px", "fig-small fig-accent-text", "end") +
      // Color note under the analysis network.
      fig.text(10, 100, L("亮度 Y、色度 UV 两路并行", "Y and UV: parallel branches"), "fig-small fig-muted-text", "start") +
      // Bottom row: the probability model for entropy coding.
      fig.arrow(236, 80, 236, 104) +
      fig.box(196, 104, 88, 26, L("超先验", "hyperprior"), "fig-box-warn") +
      fig.text(240, 146, L("辅助比特 z", "side bits z"), "fig-small fig-muted-text") +
      fig.arrow(284, 117, 302, 117) +
      fig.box(304, 104, 104, 26, L("残差方差", "variances"), "fig-box-warn") +
      fig.arrow(356, 104, 356, 82, "fig-dash") +
      fig.text(304, 146, L("熵解码之后，上下文模型才重建潜变量", "after entropy decoding, a context model"), "fig-small fig-muted-text", "start") +
      fig.text(304, 160, L("（仅亮度，分 4 步，非逐点串行）", "rebuilds the latents (luma only, 4 stages)"), "fig-small fig-muted-text", "start") +
      // Timeline.
      fig.text(10, 180, L("标准化时间线（不按比例）", "Standardization timeline (not to scale)"), "fig-small fig-strong", "start") +
      fig.line(40, 214, 610, 214) +
      dates.map(([x, d, e, n]) => fig.circle(x, 214, 4, "fig-box-accent") +
        fig.text(x, 202, d, "fig-small fig-strong") +
        fig.text(x, 236, e, "fig-small") +
        (n ? fig.text(x, 250, n, "fig-small fig-muted-text") : "")).join(""),
      L("JPEG AI 的编解码流程与标准化时间线", "JPEG AI coding pipeline and standardization timeline"));
  },
  caption: [
    "上半部分从左往右读。分析网络把图像变成潜变量 y：亮度 Y 和两个色度通道 UV 分两路、各有码流、并行编码，色度一路额外以亮度作为输入。潜变量（准确说是它与预测值之差，即残差）取整后，由熵编码器写进码流；熵编码用的分布只来自下方的超先验：它从辅助比特 z 算出每个残差的方差（虚线箭头）。上下文模型不参与熵解码，而是在熵解码之后才用来重建亮度潜变量，分 4 步进行。因为码流格式是固定的，同一种码流可以交给三档复杂度不同的解码器中的任意一个。kMAC/px 指每个像素要做多少千次“乘加”（一次乘法加一次加法），按 Esenlik 等人的标准概述（arXiv 2510.13867），三档分别约为 1.3 万、2.8 万和 21.5 万次。下半部分是标准化的主要节点；最后两步分别是 ITU-T 批准和 ISO/IEC 发布，编号为 T.840.1 和 6048-1。",
    "Read the top from left to right. The analysis network turns the image into latents y: brightness Y and the two color channels UV take separate branches with separate streams, coded in parallel, and the color branch also takes brightness as an extra input. The latents (strictly, their differences from a prediction, the residuals) are rounded and written into the bitstream by the entropy coder. Its distributions come only from the hyperprior below, which turns the side bits z into a variance for each residual (dashed arrow). The context model plays no part in entropy decoding; only afterwards does it rebuild the brightness latents, in 4 stages. Because the bitstream format is fixed, the same kind of stream can go to any of three decoders of different cost. kMAC/px means thousands of multiply-adds (one multiplication plus one addition) per pixel; according to the overview by Esenlik et al. (arXiv 2510.13867), the three levels need about 13, 28 and 215 thousand. The bottom shows the main standardization steps; the last two are ITU-T's approval and ISO/IEC's publication, numbered T.840.1 and 6048-1.",
  ],
  how: [
    ["分析网络把图像变成潜变量网格，每个潜变量对应原图一个 16×16 的区域。亮度 Y 和色度 UV 分两路、各有码流、并行编码；色度一路在分析和合成的开头额外以亮度作为输入条件。", "An analysis network turns the image into a grid of latents; each latent covers a 16×16 block of the image. Luma (brightness, Y) and chroma (color, UV) go through separate branches with separate streams coded in parallel; the chroma branch also takes luma as an extra input at the start of its analysis and synthesis networks."],
    () => [`编码端从每个潜变量减去一个预测值，差值即${term("residual", "残差")}，经${term("quantization", "量化")}（取整）后做熵编码。解码时，超尺度解码器从辅助信息算出每个残差（以 0 为中心）的分布宽度，即方差；熵解码只用它，并且用整数运算，所以所有设备解出的符号完全相同。熵解码完成后，再由超解码器加一个上下文模型预测潜变量的值，与残差相加。这个上下文模型只用于亮度，利用已重建的邻居，按类似棋盘格的分组分四步进行，同一步里的位置一起处理，所以不像 Minnen 2018 那样一个位置接一个位置地串行。熵解码与上下文模型因此是分开的。`, `The encoder subtracts a prediction from each latent, and the difference, the ${term("residual")}, is ${term("quantization", "quantized")} (rounded) and entropy-coded. When decoding, a hyper-scale decoder turns the side information into the width (variance) of a zero-centered distribution for each residual; entropy decoding uses only that, with integer arithmetic, so every device recovers exactly the same symbols. After entropy decoding, a hyper decoder plus a context model predicts the latent values, and the residuals are added to them. The context model is used for luma only: it uses already-reconstructed neighbors and runs in four checkerboard-like stages, with all positions in a stage handled together, so unlike Minnen 2018 it does not go one position at a time. Entropy decoding is thus kept separate from the context model.`],
    ["参考设计有两个编码器（只是示例，不属于规范内容，厂商可以自己设计编码器）和三个规范解码器，它们一起训练，可组成 6 种兼容搭配。按 Esenlik 等人的概述（arXiv 2510.13867），三个解码器每像素分别约需 1.3 万、2.8 万和 21.5 万次乘加。三个解码档次叫 Main@Simple、Main@Base 和 Main@High，分别允许使用最简单的一个、前两个和全部三个解码器。", "The reference design has two encoders (examples only, not normative; vendors may build their own) and three normative decoders, trained together, giving 6 compatible pairings. According to the overview by Esenlik et al. (arXiv 2510.13867), the three decoders need about 13, 28 and 215 thousand multiply-adds per pixel. The three decoder profiles, Main@Simple, Main@Base and Main@High, allow the simplest decoder, the first two, and all three decoders respectively."],
    ["码率可调：标准带有四套训练好的模型，对应四个码率点，先从中选一套；再用一张按通道的“增益图”微调整体质量；一张空间质量图可以给感兴趣的区域多分比特。系统层面还支持分块（可以只解码图像的一部分）、渐进解码（先出粗图再变清晰）、8 位和 10 位色深，以及宽色域和高动态范围。", "The rate is adjustable: the standard comes with four trained models for four rate points, and the encoder first picks one; a per-channel gain map then fine-tunes the overall quality, and a spatial quality map can give more bits to a region of interest. At the system level it supports tiles (so part of an image can be decoded alone), progressive decoding (a rough image first, then sharper), 8- and 10-bit depth, wide color gamut and high dynamic range."],
    ["训练好的权重是标准的组成部分。ITU 说明，因为体积太大，这些权重不放在规范正文里，而是单独提供。整个标准分五部分：核心编码系统、档次与级别、参考软件、一致性测试、文件格式。", "The trained weights are part of the standard. The ITU notes that, because of their size, they are not included in the specification text but provided separately. The standard has five parts: core coding system, profiles and levels, reference software, conformance testing, and file format."],
  ],
  tradeoff: [
    "收益多大要看条件。比较两个编码器时常用 BD-rate（Bjøntegaard 差值码率）：画出两条“码率–质量”曲线，算出在相同质量下平均少用百分之几的比特。比较对象是 VVC（又名 H.266，一个视频编码标准）的帧内模式，即每帧只用自身信息压缩，相当于把它当图像编码器用。2024 年 4 月第 1 部分进入国际标准草案阶段时，委员会报告：不同配置相对 VVC 帧内节省 12.5% 到 27.9%。Jia 等人一篇介绍 JPEG AI 可变码率编码的论文（arXiv 2503.16288）把 7 种感知质量指标（模拟人眼判断的打分方法）的结果平均：低复杂度的主档（main profile）节省 13.1%，高复杂度档（high profile）节省 19.2%。论文只用了这两个名称，没有说明它们与上面的 Main@Simple、Main@Base、Main@High 如何对应。JPEG 官网则称“相同主观质量下约省 30% 码率”，对比的是“目前最好的传统标准”，没有点名具体编码器；这是委员会自己的说法。这些结果主要用感知指标衡量，而不是 PSNR（峰值信噪比，只看逐像素误差）。代价是算力：即使最便宜的一档，每个像素也要上万次乘加，远多于 JPEG 的逆余弦变换。委员会提到已有两种手机实现，其中包括在手机上解码 4K 图像的演示；但在所查资料中，没有找到浏览器、操作系统或硬件解码器支持它的证据。第一版只面向人眼观看；直接在压缩数据上做机器视觉任务仍是目标。",
    "How much it gains depends on the conditions. Codecs are often compared by BD-rate (Bjøntegaard delta rate): draw two rate–quality curves and compute the average percentage of bits saved at equal quality. The reference is VVC (also called H.266, a video coding standard) in intra mode, where each frame is compressed on its own, so it acts as an image coder. When Part 1 reached the draft international standard stage in April 2024, the committee reported savings of 12.5% to 27.9% over VVC intra across configurations. A paper by Jia et al. on JPEG AI's variable-rate coding (arXiv 2503.16288) averages 7 perceptual quality metrics (scores designed to mimic human judgment): 13.1% for the low-complexity \"main profile\" and 19.2% for the high-complexity \"high profile\". The paper uses only these two names and does not say how they map onto Main@Simple, Main@Base and Main@High above. The JPEG website claims about 30% lower rate at the same subjective quality, compared with the \"current best-performing conventional standards\" without naming one; that is the committee's own claim. These results are measured mostly with perceptual metrics rather than PSNR (peak signal-to-noise ratio, which looks only at pixel-by-pixel error). The price is computation: even the cheapest level needs more than ten thousand multiply-adds per pixel, far more than JPEG's inverse cosine transform. The committee mentions two smartphone implementations, including a demo decoding 4K images on a phone, but the sources checked show no browser, operating-system or hardware-decoder support. Version 1 targets human viewing only; running machine-vision tasks directly on the compressed data is a stated goal.",
  ],
  legacy: [
    "JPEG 官网称它是第一个基于端到端学习的国际图像编码标准。项目于 2019 年 1 月启动，2022 年 1 月征集技术提案，2024 年 4 月成为国际标准草案，2025 年 1 月获批送交出版；2025 年 3 月由 ITU-T 批准为 T.840.1，2025 年 9 月由 ISO/IEC 发布为 6048-1。它把学习型压缩从论文带进了可互操作的正式格式，训练好的权重也像码流语法一样，成为标准的规范内容。委员会表示，该标准“旨在支持免版税的基础许可”；这是设计目标，不是保证。",
    "The JPEG website calls it the first international image coding standard based on end-to-end learning. The project started in January 2019, the call for proposals went out in January 2022, the draft international standard came in April 2024, and the text was approved for publication in January 2025; ITU-T approved it as T.840.1 in March 2025, and ISO/IEC published it as 6048-1 in September 2025. It moves learned compression out of papers and into an interoperable, formal format, and trained weights become binding content of the standard, just like bitstream syntax. The committee says it is designed to support a royalty-free licensing baseline; that is a design aim, not a guarantee.",
  ],
  modules: ["learned", "quantization", "arithmetic", "entropy", "dct"],
});


