"use strict";

/*
 * Compression for machines: the reader of the file is a program, not a person.
 * Facts checked in December 2026 against the full papers (arXiv versions).
 */

defineEntry("vcm-2020", {
  short: ["给机器的视频编码", "Coding for machines"],
  tldr: [
    "很多视频拍下来主要是给程序看的：识别动作、找人、检索。过去有两套互不相干的做法：视频编码保住画面，文件大；特征编码只传识别要用的少量数字，但还原不出画面。Duan 等人在 2020 年把两者放进同一个问题，叫作“面向机器的视频编码”（VCM）：在带宽、计算等总资源有限时，让多个任务的总效果最好，并且让特征帮助预测画面。论文主要是定义、综述和初步实验。在一个 227 段的人体动作测试集上，只传人体关键点，用 5.2 kbps 得到 74.6% 的识别正确率，HEVC 用 16.2 kbps 得到 65.2%。这些实验规模小，作者自己也称为初步结果。",
    "Much video is now recorded mainly for programs: to recognise actions, find people, or search. Two separate methods existed. Video coding keeps the picture and makes large files; feature coding sends only the few numbers a recogniser needs, but cannot give the picture back. In 2020 Duan and colleagues put both into one problem, Video Coding for Machines (VCM): with limited bandwidth and computing, make many tasks work as well as possible together, and let the features help predict the picture. The paper is mostly a definition, a survey and early experiments. On 227 test clips of human actions, sending only key points of the body gave 74.6% accuracy at 5.2 kbps, against 65.2% at 16.2 kbps for HEVC. The tests are small, and the authors call them preliminary.",
  ],
  hook: ["把“给人看的画面”和“给机器用的特征”放在一起压缩。", "Compress the picture for people and the features for machines together."],
  problem: ["有两种现成的流程。“先压缩再分析”把整段视频压好传走，再解码、识别：画质压得太低，识别就会变差。“先分析再压缩”在摄像头一端提取特征，只传特征：数据很少，但人想看画面时没有画面。两边各自优化，重复的信息没有被利用。",
    "There were two routines. “Compress, then analyse” sends the whole video and decodes it before recognition; if the quality is pushed too low, recognition suffers. “Analyse, then compress” extracts features at the camera and sends only those: very little data, but no picture when a person wants one. Each side was optimised alone, so what they share went unused."],
  idea: () => [`<b>把画面也看成一种特征</b>，只是最详细的那一种。从最抽象的特征到像素排成一列，前面的可以用来预测后面的，每一级只需要传${term("residual", "残差")}，也就是没猜中的部分。机器要的少，就只取前几级；人要看画面，再补上后面的。`,
    `<b>Treat the picture as a feature too</b>, just the most detailed one. Line everything up from the most abstract feature to the pixels. Earlier items help predict later ones, so each level sends only its ${term("residual")}, the part that was not guessed. A machine that needs little takes the first levels; a person who wants the picture adds the rest.`],
  figure: () => figSvg(560, 200,
    fig.box(12, 76, 84, 44, L("视频", "video")) +
    fig.arrow(98, 88, 134, 48) + fig.arrow(98, 108, 134, 148) +
    fig.box(138, 26, 130, 42, L("提取特征", "get features"), "fig-box-blue") +
    fig.box(138, 128, 130, 42, L("减去预测", "minus prediction")) +
    fig.arrow(203, 70, 203, 124) + fig.text(212, 102, L("用特征预测画面", "features predict it"), "fig-small", "start") +
    fig.arrow(270, 47, 346, 47) + fig.text(308, 38, L("特征流", "features"), "fig-small") +
    fig.arrow(270, 149, 346, 149) + fig.text(308, 166, L("残差流", "residual"), "fig-small") +
    fig.box(350, 26, 196, 42, L("机器：识别、检索", "machine: recognise"), "fig-box-accent") +
    fig.box(350, 128, 196, 42, L("人：看完整画面", "person: full picture"), "fig-box-accent") +
    fig.arrow(318, 51, 374, 124),
    L("特征流给机器，残差流补出画面", "A feature stream for machines and a residual stream for the picture")),
  caption: ["论文方案的简化图。特征流单独可用；画面 = 用特征预测的画面 + 残差。", "The paper's scheme, simplified. The feature stream works alone; the picture is the prediction from features plus the residual."],
  how: [
    ["选出少数关键帧，用普通视频编码器压缩，提供外观。", "Pick a few key frames and compress them with an ordinary video codec; they supply the appearance."],
    ["从每一帧提取少量关键点，压缩成特征流，描述动作。", "Extract a few key points from every frame and compress them as the feature stream, which describes the motion."],
    ["机器任务直接读关键点，不需要还原画面。", "Machine tasks read the key points directly, with no picture restored."],
    ["要看画面时，生成网络按关键点让关键帧“动起来”，得到预测画面，再加上残差。", "To view the video, a generator network moves the key frame according to the key points; the residual is added to this prediction."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子，关键点的个数和取整的步长参照论文的实验。</p><ol><li>一帧 512×512 的彩色画面，每像素 24 比特，不压缩要 512×512×24 = 6,291,456 比特。</li><li>这一帧里标 20 个关键点，每个点有横、纵两个坐标，范围 0 到 511。按步长 2 取整，每个坐标有 256 种可能，用 8 比特。</li><li>所有坐标共 20×2×8 = 320 比特，约为原始画面的 1/19,661。</li></ol><p>320 比特足够说明人在怎么动，却说不出衣服的颜色和背景。要看画面，就得另外传关键帧和残差。</p>`,
        `<p>This example is ours; the number of points and the rounding step follow the paper's experiment.</p><ol><li>A 512×512 colour frame at 24 bits per pixel takes 512×512×24 = 6,291,456 bits uncompressed.</li><li>Mark 20 key points in it, each with a horizontal and a vertical position from 0 to 511. Rounded with a step of 2, each position has 256 possible values, which is 8 bits.</li><li>All positions take 20×2×8 = 320 bits, about 1/19,661 of the raw frame.</li></ol><p>320 bits can say how a person moves, but not the colour of the clothes or the background. For the picture, a key frame and a residual must be sent as well.</p>`),
    },
    {
      id: "architecture",
      title: ["问题的写法与实验里的结构", "The formulation, and the system tested"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return m("max Σ<sub>i</sub> ω<sub>i</sub> q<sub>i</sub> , &nbsp; Σ<sub>i</sub> ω<sub>i</sub> = 1 , &nbsp; S ≤ S<sub>T</sub>", L("VCM 的优化目标", "The VCM objective")) +
          L(`<ul><li><b>q<sub>i</sub></b>：第 i 个任务的效果，用压缩后还原的特征来测。编号最大的任务是“把画面还原好给人看”。</li><li><b>ω<sub>i</sub></b>：各任务的重要程度。</li><li><b>S</b>：总开销，包括压缩、传输、存储特征，更新模型，以及使用更复杂的模型。</li><li><b>S<sub>T</sub></b>：开销的上限。</li></ul><p>每个特征都可以由更抽象的特征来预测，论文规定从所有可用的预测来源里选开销最小的一个，只编码预测之后剩下的部分。这是一个问题框架。论文没有给出这个式子的求解方法，也没有证明最优性。</p><p><b>实验里的结构。</b>一个 U-Net（先缩小再放大的卷积网络）在每帧里找出 20 个关键点。每个点用 6 个数描述：2 个是位置，4 个描述它和周围像素的关系。位置按步长 2 取整，其余按步长 64 取整，再用通用的无损压缩 LZMA 压一遍。每段的第一帧作为关键帧，用 HEVC 压缩。</p>`,
            `<ul><li><b>q<sub>i</sub></b>: how well task i works, measured on the features after compression. The last task is “restore the picture well for people”.</li><li><b>ω<sub>i</sub></b>: how important each task is.</li><li><b>S</b>: the total cost of compressing, sending and storing features, updating models, and using more complex models.</li><li><b>S<sub>T</sub></b>: the limit on that cost.</li></ul><p>Any feature may be predicted from more abstract ones. The formulation takes the cheapest available source and codes only what is left after prediction. This is a framework: the paper gives no method for solving the formula and no proof of optimality.</p><p><b>The system tested.</b> A U-Net, a convolutional network that shrinks and then enlarges its input, finds 20 key points per frame. Each is described by 6 numbers: 2 for the position and 4 for how it relates to nearby pixels. Positions are rounded with a step of 2, the others with a step of 64, and the result goes through LZMA, a general lossless compressor. The first frame of each clip is the key frame, coded with HEVC.</p>`);
      },
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p><b>实验一：关键点与 HEVC。</b>数据取自 PKU-MMD 动作数据集，3317 段用于训练，227 段用于测试，每段取 32 帧。对照是用 HEVC 压缩所有帧。识别动作时，每个关键点只用了 2 个位置数。</p>",
        "<p><b>Experiment 1: key points against HEVC.</b> The data come from the PKU-MMD action dataset: 3,317 clips for training and 227 for testing, 32 frames each. The comparison compresses every frame with HEVC. Action recognition uses only the two position numbers of each key point.</p>") +
        table([L("用途", "Use"), L("方法", "Method"), L("码率（kbps）", "Rate (kbps)"), L("结果", "Result")], [
          [L("动作识别", "Action recognition"), "HEVC", "16.2", L("正确率 65.2%", "accuracy 65.2%")],
          [L("动作识别", "Action recognition"), L("只传关键点", "key points only"), "5.2", L("正确率 74.6%", "accuracy 74.6%")],
          [L("看画面", "Viewing"), "HEVC", "33.0", "SSIM 0.9008"],
          [L("看画面", "Viewing"), L("关键帧 + 关键点", "key frame + key points"), "32.1", "SSIM 0.9071"],
        ], { prose: true }) +
        L("<p>SSIM 衡量两幅图的结构有多像，最高为 1。看画面这一组的码率只算了关键帧和关键点。</p><p>论文还用关键点测了“人在画面的哪里”。检测框与真实框的重合度（IoU，最高为 1）是 0.8155，码率约 5 kbps；把 HEVC 压缩后的画面交给检测网络 YOLOv3，最好的一档是 0.7216，码率约 25 kbps。</p><p><b>实验二：直接压缩网络中间层的特征。</b>把 VGG 和 ResNet 的中间特征排成图，用现成的视频编码方法压缩，再看网络的输出变了多少。靠后的层更经得起压缩。论文提到，在检索任务上，ResNet 的 conv2 特征最多能压到千分之一左右；但同一张表显示，这时输出的吻合度也降到 0.554（1 为完全一致）。</p><p><b>这些数字没有说明的事。</b>识别实验里的 HEVC 用的是最低画质档（CRF 51），画面还先缩小到 256×256；对照只有 HEVC，数据只来自一个人体动作数据集。关键点只在两个与人体有关的任务上测过：识别动作和找出人的位置。换成别的物体或任务是否够用，论文没有测。</p>",
          "<p>SSIM measures how alike two pictures are in structure; the maximum is 1. The rate in the viewing test counts key frames and key points only.</p><p>The paper also used the key points to find where the person is. The overlap between the detected box and the true one (IoU, at most 1) is 0.8155 at about 5 kbps. Giving HEVC-compressed frames to the detector YOLOv3 reaches 0.7216 at best, at about 25 kbps.</p><p><b>Experiment 2: compressing features from inside a network.</b> Features from middle layers of VGG and ResNet are arranged as images and compressed with existing video coding, and the change in the network's output is measured. Later layers withstand compression better. The paper notes that for retrieval, ResNet's conv2 features can shrink to about a thousandth of their size; the same table shows that the agreement of the output then falls to 0.554, where 1 is identical.</p><p><b>What the numbers do not show.</b> In the recognition test HEVC ran at its lowest quality setting (CRF 51), on frames first reduced to 256×256. HEVC is the only comparison, and the data come from one set of human actions. Key points were tested on two tasks about the human body, recognising the action and locating the person. The paper does not test whether they suffice for other objects or tasks.</p>"),
    },
  ],
  parentNotes: {},
  tradeoff: ["作者说明：目前没有理论能说出某个任务至少需要多少比特；靠数据训练出来的特征，换了场景可能失灵。我们的理解：特征流越贴合某个任务，越省比特，也越难用在事先没想到的任务上；用生成网络补出的画面看起来自然，细节却不一定真实，所以仍然需要残差。",
    "Stated by the authors: no theory yet says how many bits a given task needs at least, and features learned from data may fail when the scene changes. Our reading: the closer the features fit one task, the fewer bits they take and the harder they are to use for a task nobody planned. A generated picture can look natural with wrong details, which is why the residual is still needed."],
  legacy: () => [`论文发表在 IEEE TIP 2020，写作时 MPEG 刚开始讨论同名的标准。后来的工作分成两支：一支仍然编码画面，但按机器任务分配比特；另一支只编码网络的中间特征。<a class="text-link" href="#method/scalable-hm-2021">可分层的人机编码</a>用一个学习型编码器同时照顾两者，<a class="text-link" href="#method/feature-coding-2024">大模型特征编码</a>把第二支带到大模型。多个传感器各自压缩、一起完成任务的情况见 <a class="text-link" href="#method/ndpca-2023">NDPCA</a>。`,
    `The paper appeared in IEEE TIP in 2020, when MPEG was just starting on a standard of the same name. Later work has two branches: one still codes the picture but spends bits by what machine tasks need; the other codes only a network's inner features. <a class="text-link" href="#method/scalable-hm-2021">Scalable coding for humans and machines</a> serves both readers with one learned codec, and <a class="text-link" href="#method/feature-coding-2024">feature coding for large models</a> takes the second branch to large models. For several sensors that compress separately and serve one task, see <a class="text-link" href="#method/ndpca-2023">NDPCA</a>.`],
  modules: ["learned", "prediction"],
});

defineEntry("scalable-hm-2021", {
  short: ["人机分层编码", "Human–machine layers"],
  tldr: [
    "监控这类图像多数时候只有机器在看，人偶尔才查看。如果每次都传完整图像，就浪费了比特。Choi 和 Bajić 把学习型编码器的 latent（压缩后的那组数）按通道切成几层：第一层只够做目标检测，加上后面的层才能还原图像，各层写成独立的码流。训练时要求第一层能还原出检测网络需要的中间特征，相关信息就会集中到那里。与“先压缩图像再检测”相比，在同样的检测精度下，两层版平均省 37.4% 到 47.9% 的比特，三层版（换了检测网络和测试集）省 70.5% 到 78.7%。代价在看图这一侧：同样的 PSNR 下，两层版比 VVC 多用约 10% 的比特，三层版多用约 30%。",
    "Images from uses such as surveillance are mostly read by machines, and only sometimes by a person. Sending the full picture every time wastes bits. Choi and Bajić split a learned codec's latents, the numbers it stores, by channel into layers. The first is enough for object detection; adding the rest restores the picture; each layer is its own bitstream. In training, the first layer must reproduce the inner features a detection network needs, which gathers that information there. Compared with compressing the image and then detecting, equal detection accuracy takes 37.4% to 47.9% fewer bits with two layers and 70.5% to 78.7% fewer with three, tested with a different detector and dataset. The cost is on the viewing side: at equal PSNR, two layers need about 10% more bits than VVC, and three about 30% more.",
  ],
  hook: ["第一层给机器做检测，加上后面的层才还原图像。", "The first layer lets a machine detect objects; the other layers add the picture."],
  problem: ["已有的学习型编码器也能让网络直接读 latent，但不管做什么任务，都得把全部 latent 解出来。另一些分层方案要压缩好几组 latent，或者依靠生成网络，还原的图像难以保证忠实。",
    "With earlier learned codecs a network could already read the latents, but any task needed all of them decoded. Other layered schemes compressed several sets of latents, or relied on generative networks that make it hard to guarantee a faithful picture."],
  idea: () => [`检测需要的信息，是还原整幅图像所需信息的一部分。所以只用<b>一组</b>${term("latent", "latent")}，让前面的通道装下检测要用的内容，其余通道补上画面。训练的${term("rate-distortion", "率失真")}目标里加一项“前面的通道要能算出检测网络的特征”，信息就会自己归位。`,
    `What detection needs is a part of what restoring the whole picture needs. So use <b>one</b> set of ${term("latent", "latents")}, let the first channels hold what detection uses, and let the rest add the picture. The ${term("rate-distortion")} goal gains one more term, “the first channels must yield the detector's features”, and training sorts the information accordingly.`],
  figure: () => figSvg(560, 210,
    fig.box(10, 80, 62, 44, L("图像", "image")) + fig.arrow(74, 102, 98, 102) +
    fig.box(102, 80, 76, 44, L("编码器", "encoder"), "fig-box-blue") +
    fig.arrow(180, 90, 210, 58) + fig.arrow(180, 114, 210, 146) +
    fig.box(214, 34, 122, 44, L("前 128 通道", "128 channels"), "fig-box-accent") +
    fig.box(214, 128, 122, 44, L("后 64 通道", "64 channels")) +
    fig.arrow(338, 56, 374, 56) + fig.box(378, 34, 60, 44, "LST", "fig-box-blue") + fig.arrow(440, 56, 462, 56) + fig.box(466, 34, 84, 44, L("检测", "detection"), "fig-box-accent") +
    fig.arrow(338, 70, 390, 126) + fig.arrow(338, 150, 374, 150) +
    fig.box(378, 128, 80, 44, L("解码器", "decoder"), "fig-box-blue") + fig.arrow(460, 150, 482, 150) + fig.box(486, 128, 64, 44, L("图像", "image")) +
    fig.text(275, 24, L("基础层", "base layer"), "fig-small") + fig.text(275, 190, L("增强层", "enhancement layer"), "fig-small"),
    L("一组 latent 分成基础层和增强层", "One set of latents split into a base and an enhancement layer")),
  caption: ["两层版。LST 是一个小网络，把基础层换算成检测网络能读的特征。", "The two-layer version. LST is a small network that converts the base layer into features the detector can read."],
  how: [
    ["编码网络把图像变成 192 个通道的 latent，按通道切成几层。", "The encoder network turns the image into latents with 192 channels, split by channel into layers."],
    ["每层用自己的概率模型写成独立码流，另有一小段共用的边信息。", "Each layer has its own probability model and bitstream; a small shared stream of side information goes with them."],
    ["只做检测：解开边信息和基础层，经 LST 送进检测网络的后半段。", "To detect only: decode the side information and the base layer, and pass them through LST into the second half of the detector."],
    ["要看图：再解开其余的层，用全部 latent 还原图像。", "To view: decode the other layers too and restore the picture from all the latents."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>数字是我们自己编的，只为说明分层什么时候划算。一张 100×100 的图有 10,000 个像素，压缩后：边信息 100 比特，基础层 1,500 比特，增强层 800 比特。</p><ol><li>只做检测：100 + 1,500 = 1,600 比特，即 0.16 比特每像素。</li><li>看图：1,600 + 800 = 2,400 比特，即 0.24 比特每像素。</li><li>假设 100 张图里只有 1 张需要人看：100 × 1,600 + 800 = 160,800 比特。</li><li>如果每张都传完整图像：100 × 2,400 = 240,000 比特。分层少传 33%。</li></ol><p>论文的两层版里，基础层占的比例更大（约 85% 到 93%），所以单靠“不传增强层”省下的会比这个例子少。</p><p>人看得越频繁，这个好处越小。如果每张都要看，分层就不省比特了，还要付出分层带来的额外开销。</p>`,
        `<p>These numbers are ours, to show when layers pay off. An image of 100×100 has 10,000 pixels. Compressed, it has 100 bits of side information, 1,500 bits of base layer and 800 bits of enhancement layer.</p><ol><li>Detection only: 100 + 1,500 = 1,600 bits, or 0.16 bits per pixel.</li><li>Viewing: 1,600 + 800 = 2,400 bits, or 0.24 bits per pixel.</li><li>Suppose a person looks at 1 image in 100: 100 × 1,600 + 800 = 160,800 bits.</li><li>Sending every picture in full: 100 × 2,400 = 240,000 bits. Layers send 33% less.</li></ol><p>In the paper's two-layer version the base layer takes a larger share, about 85% to 93%, so leaving out the enhancement layer alone saves less than in this example.</p><p>The more often a person looks, the smaller the gain. If every image is viewed, layers save nothing and their own overhead remains.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return L(
          `<p><b>骨架。</b>编码、解码网络取自 Cheng 等人 2020 年的编码器，去掉其中的注意力层。概率模型沿用 Minnen 等人的做法：${term("hyperprior", "超先验")}加上读已解码邻居的上下文模型，不过每一层各有一套，这样解基础层时不必碰增强层。</p>`,
          `<p><b>Backbone.</b> The encoder and decoder networks come from the 2020 codec of Cheng and colleagues, without its attention layers. The probability model follows Minnen and colleagues: a ${term("hyperprior")} plus a context model that reads neighbours already decoded. Each layer has its own copy, so the base layer can be decoded without touching the others.</p>`) +
          table([L("版本", "Version"), L("通道划分", "Channels"), L("各层用途", "What the layers serve")], [
            [L("两层", "Two layers"), "128 + 64", L("检测（YOLOv3）；图像", "detection (YOLOv3); picture")],
            [L("三层", "Three layers"), "96 + 32 + 64", L("检测（Faster R-CNN）；分割（Mask R-CNN）；图像", "detection (Faster R-CNN); segmentation (Mask R-CNN); picture")],
          ], { prose: true }) +
          L(`<p><b>LST</b>（latent space transform）由四组残差块组成。两层版里，它把基础层换算成 YOLOv3 第 13 层的特征：输入图像 512×512 时，大小是 64×64×256。YOLOv3 从这里接着算，前面的层不用运行。</p>`,
            `<p><b>LST</b>, the latent space transform, is made of four sets of residual blocks. In the two-layer version it converts the base layer into the features of YOLOv3's layer 13, which are 64×64×256 for a 512×512 image. YOLOv3 continues from there, and its earlier layers are never run.</p>`) +
          m("L = R + λ · [ MSE(X, X̂) + Σ<sub>j</sub> γ<sub>j</sub> · MSE(F<sub>j</sub>, F̃<sub>j</sub>) ]", L("训练目标", "Training objective")) +
          L(`<ul><li><b>R</b>：估计的比特数，包括 latent 和边信息。</li><li><b>MSE(X, X̂)</b>：原图与还原图的${term("mse")}。</li><li><b>F<sub>j</sub></b>：任务 j 的网络在原来的位置上算出的特征；<b>F̃<sub>j</sub></b>：LST 只用前 j 层 latent 算出的近似。</li><li><b>γ<sub>j</sub></b>：任务的权重。实际训练时比较的位置稍有调整，两层版取 0.006，三层版取 0.0015。</li><li><b>λ</b>：质量与码率的取舍，论文训练了 6 个值，得到 6 个模型。</li></ul><p>F̃<sub>j</sub> 只能从前 j 层得到，所以训练会把任务 j 需要的信息推向那里。训练分两段，先用 CLIC 和 JPEG AI 的图像，再用 VIMEO-90K。</p>`,
            `<ul><li><b>R</b>: the estimated number of bits, for the latents and the side information.</li><li><b>MSE(X, X̂)</b>: the ${term("mse")} between the original and the restored picture.</li><li><b>F<sub>j</sub></b>: the features task j's own network computes at the chosen point; <b>F̃<sub>j</sub></b>: LST's approximation from the first j layers of latents only.</li><li><b>γ<sub>j</sub></b>: the weight of a task. In practice the point of comparison is slightly adjusted; the weight is 0.006 with two layers and 0.0015 with three.</li><li><b>λ</b>: the balance of quality against rate. Six values were trained, giving six models.</li></ul><p>F̃<sub>j</sub> can only come from the first j layers, so training pushes what task j needs towards them. Training has two stages, first on CLIC and JPEG AI images, then on VIMEO-90K.</p>`);
      },
    },
    {
      id: "guarantee",
      title: ["附录里证明了什么", "What the appendix proves"],
      body: () => L(
        `<p>论文证明：如果网络的计算是确定的（同样的输入总得到同样的输出），那么任意几层输出合在一起的${term("entropy", "熵")}，不会超过输入的熵。直观地说，特征是由输入算出来的，不会凭空多出信息。论文对有损压缩也给出了相应的结论。</p><p>这说明压缩特征在原则上不会比压缩图像更费比特。它没有告诉我们怎样做到，也不保证某个实际的编码器能做到。</p>`,
        `<p>The paper proves that if a network's computation is deterministic, so that the same input always gives the same output, the joint ${term("entropy")} of any set of its layers is at most the entropy of the input. Put simply, features are computed from the input and cannot contain extra information. A matching result is given for lossy compression.</p><p>So in principle compressing features need not cost more than compressing the image. It does not say how to get there, nor promise that a particular codec does.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>对照方法都是先压缩、还原图像，再交给<b>同一个</b>预训练的识别网络。下表是 BD-rate：在同样质量下，平均比特数变化的百分比，负数表示更省。检测和分割在 COCO 上测，看图在 24 张 Kodak 图像上测。</p>",
        "<p>Each comparison method compresses and restores the image, then passes it to <b>the same</b> pretrained recognition network. The table gives BD-rate: the average change in bits at equal quality, where negative means fewer. Detection and segmentation are measured on COCO, viewing on the 24 Kodak images.</p>") +
        table([L("对照", "Compared with"), L("两层：检测", "Two layers: detection"), L("三层：检测", "Three layers: detection"), L("三层：分割", "Three layers: segmentation"), L("两层：图像 PSNR", "Two layers: picture PSNR"), L("三层：图像 PSNR", "Three layers: picture PSNR")], [
          ["VVC", "−39.8%", "−70.5%", "−71.2%", "+10.17%", "+30.43%"],
          ["HEVC", "−47.9%", "−73.2%", "−74.7%", "−14.27%", "+1.38%"],
          ["Minnen 2018", "−41.3%", "−78.7%", "−77.2%", "−3.58%", "+14.02%"],
          ["Cheng 2020", "−37.4%", "−76.6%", "−75.4%", "+4.49%", "+24.24%"],
        ], { prose: true }) +
        L("<p>数字取自论文的表 II 和表 III。正文有一处把三层版相对 HEVC 的 73.2% 写成了相对 VVC 的，这里以表格为准。</p><p>两层版和三层版的检测结果不能互相比较：两层版用 YOLOv3，在 COCO 2014 上测；三层版用 Faster R-CNN，在 COCO 2017 上测。三层版的数字更大，不等于分三层更好。看图若改用 MS-SSIM（更看重结构是否相像的指标）来衡量，两层版比 VVC 省 7.83%，三层版多用 2.14%。</p><p>基础层占了大部分比特：两层版在最低码率时超过 93%，最高码率时不到 85%。所以“只传基础层”省下的，主要不是增强层那一小份，而是因为基础层本来就为这个任务训练过。论文还估计了增强层里残留的检测信息：训练后明显下降，但没有到零，这部分就是重复。</p><p><b>这些数字没有说明的事。</b>对照方法的识别网络没有用压缩过的图像重新训练，而基础层专门配合这几个识别网络训练过。换成别的任务或别的网络，不能直接套用这些百分比。</p>",
          "<p>The numbers are from the paper's Tables II and III. One sentence in the text gives the 73.2% saving over HEVC as a saving over VVC; we follow the table.</p><p>The two detection columns cannot be compared with each other. The two-layer version uses YOLOv3 on COCO 2014, the three-layer version Faster R-CNN on COCO 2017, so the larger figures do not mean that three layers are better. If viewing is measured by MS-SSIM, which looks more at structure, two layers need 7.83% fewer bits than VVC and three need 2.14% more.</p><p>The base layer takes most of the bits: over 93% at the lowest rates and under 85% at the highest, with two layers. So sending the base layer alone does not save mainly by dropping the small enhancement layer; it saves because the base layer was trained for this task. The paper also estimates how much detection information is left in the enhancement layer. It falls clearly during training but not to zero, and what remains is duplication.</p><p><b>What the numbers do not show.</b> The recognition networks used with the other codecs were not retrained on compressed images, while the base layer was trained to fit these very networks. The percentages cannot be carried over to other tasks or networks.</p>"),
    },
  ],
  parentNotes: {
    "minnen-2018": ["概率模型来自 Minnen 等人：超先验加上下文模型。改动是给每一层单独配一套，使基础层可以单独解码。",
      "The probability model comes from Minnen and colleagues: a hyperprior plus a context model. The change is one copy per layer, so that the base layer can be decoded alone."],
    "vcm-2020": ["问题来自 VCM：一份压缩数据既给机器用，也给人看。检测和分割任务及所用网络，也参照了 MPEG VCM 工作的推荐。",
      "The problem comes from VCM: one compressed file for both machines and people. The detection and segmentation tasks and networks also follow recommendations from MPEG's VCM activity."],
  },
  tradeoff: ["论文测到的代价：看图时码率变高，层越多越明显；运行也慢，两层版在 GPU 上平均每张 Kodak 图编码 9.36 秒、解码 17.26 秒，约为所用骨架网络的两倍。作者说明：新任务如果不包含在原有任务里，要么重新训练编码器，要么读取全部 latent，码率更高。我们的理解：层的顺序在训练时就固定了，只有任务之间确实是“谁包含谁”的关系时，这种排法才自然。",
    "Costs measured in the paper: viewing needs more bits, and more so with more layers. It is also slow. With two layers, a Kodak image takes 9.36 seconds to encode and 17.26 to decode on average with a GPU, about twice the backbone codec. Stated by the authors: a new task not contained in an old one needs either a retrained encoder or all the latents, at a higher rate. Our reading: the order of the layers is fixed in training, which is natural only when one task's needs really contain another's."],
  legacy: () => [`论文后来发表在 IEEE TIP 2022。2023 年的一项研究分析了这类编码器的基础层，报告在检测和实例分割上还能再省 20% 到 40%，说明基础层并没有自动达到最省。对“哪些信息可以丢”的理论回答，见<a class="text-link" href="#method/invariant-2021">不变性压缩</a>。`,
    `The paper was later published in IEEE TIP in 2022. A 2023 study examined the base layer of such a codec and reported that a further 20% to 40% could be saved on detection and instance segmentation, so a base layer is not automatically as small as it could be. For a theoretical answer to which information may be dropped, see <a class="text-link" href="#method/invariant-2021">compression by invariance</a>.`],
  modules: ["learned", "context"],
});

defineEntry("invariant-2021", {
  short: ["为预测而压缩", "Bits for prediction"],
  tldr: [
    "如果数据只给算法做预测，压缩时能丢掉多少？事先又往往不知道会有哪些任务。Dubois 等人的办法是先说清楚什么变化不影响答案，例如猫的照片裁掉一点边，仍然是猫。只要所有任务都不受这些变化影响，就只需记住“这是哪一类图”，不必记住是这一类里的哪一张。他们证明了要支持所有这类任务最少需要多少比特，并给出两种训练方法。用现成的 CLIP 网络加一个压缩层，ImageNet 每张图只要约 1350 比特，约为 JPEG 的千分之一，分类正确率 76.3%，与直接用原图训练的 76.1% 相近。主要限制是丢掉的信息找不回来：不在约定范围内的任务，例如分割，可能做不了。",
    "If data are only used by algorithms to make predictions, how much can be dropped? And usually nobody knows all the tasks in advance. Dubois and colleagues first state which changes never affect the answer: a cat photo with its edges cropped is still a cat. If no task cares about these changes, it is enough to store which group of equivalent images this is, not which member. They prove the fewest bits needed to serve all such tasks and give two training methods. With the existing CLIP network plus a compression layer, an ImageNet image takes about 1,350 bits, roughly a thousandth of its JPEG. Classification accuracy is 76.3%, close to 76.1% for a model trained on the original images. The main limit is that dropped information is gone: tasks outside the agreement, such as segmentation, may become impossible.",
  ],
  hook: ["先说清哪些变化不影响答案，再把这些变化丢掉。", "Say which changes never affect the answer, then drop them."],
  problem: ["一般的压缩要求还原出来的图像看着像原图，可算法并不需要这么多。如果只有一个任务，压缩标签就行了；难的是任务很多，而且压缩时还不知道是哪些。",
    "Ordinary compression asks that the restored image look like the original, which is more than algorithms need. For one known task you could just compress its labels. The hard case is many tasks that are not known when the data are compressed."],
  idea: () => [`把“对所有任务都等价”的输入归成一组。最难的任务就是<b>认出它属于哪一组</b>：能答对这个，组内一致的任务就都能答对。于是最少比特数就是“组号”的${term("entropy", "熵")}。论文把组号叫作最大不变量（maximal invariant）。`,
    `Put inputs that are equivalent for every task into one group. The hardest task is then to <b>say which group an input belongs to</b>: whoever can do that can do every task that treats a group alike. So the fewest bits needed are the ${term("entropy")} of the group's label. The paper calls that label a maximal invariant.`],
  figure: () => figSvg(560, 190,
    fig.box(14, 20, 96, 34, L("原图", "original")) + fig.box(14, 66, 96, 34, L("裁剪后", "cropped")) + fig.box(14, 112, 96, 34, L("变亮后", "brighter")) +
    fig.arrow(112, 37, 166, 74) + fig.arrow(112, 83, 166, 83) + fig.arrow(112, 129, 166, 92) +
    fig.box(170, 60, 116, 46, L("同一个组号", "same group"), "fig-box-accent") +
    fig.arrow(288, 83, 330, 83) + fig.box(334, 60, 80, 46, L("比特", "bits"), "fig-box-blue") +
    fig.arrow(416, 74, 446, 44) + fig.arrow(416, 92, 446, 124) +
    fig.box(450, 22, 98, 40, L("任务 A", "task A")) + fig.box(450, 106, 98, 40, L("任务 B", "task B")) +
    fig.text(150, 174, L("丢掉：是组里的哪一张", "dropped: which member it is"), "fig-small fig-muted-text"),
    L("等价的输入共用一个组号", "Equivalent inputs share one group label")),
  caption: ["只保存组号。凡是对组内各图答案相同的任务，都能照常完成。", "Only the group label is stored. Any task that gives one answer for a whole group still works."],
  how: [
    ["选定一组不影响任务答案的变换，例如裁剪、翻转、改变亮度。", "Choose changes that do not affect the tasks' answers, such as cropping, flipping or brightness."],
    ["编码网络读入变换过的图，输出一组数 Z，并计算存 Z 要多少比特。", "The encoder network reads a changed image, outputs a set of numbers Z, and the bits needed to store Z are counted."],
    ["训练目标同时要求：Z 的比特少，又能认出它来自哪张原图。", "Training asks for two things at once: few bits for Z, and Z must reveal which original it came from."],
    ["以后的任务直接从 Z 预测，只需训练一个小网络。", "Later tasks predict straight from Z, with only a small network to train."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>论文用抛硬币说明这个道理，数字由我们代入。抛 4 次公平的硬币，记下正反。</p><ol><li>完整记录顺序：每次 1 比特，共 4 比特。</li><li>假设所有任务都不在乎顺序，例如“正面是否多于反面”。那么同一组就是“正面个数相同”的所有顺序，组号就是正面个数。</li><li>个数为 0、1、2、3、4 的概率是 1/16、4/16、6/16、4/16、1/16。</li><li>熵 = 2 × (1/16 × 4) + 2 × (1/4 × 2) + 3/8 × 1.415 ≈ 2.03 比特。</li></ol><p>所以平均约 2.03 比特就够，省掉的约 1.97 比特全是“顺序”。如果后来有人问“第一次是正面吗”，这份压缩数据就答不准了，因为这个任务在乎顺序。</p>`,
        `<p>The paper explains the idea with coin flips; the numbers here are ours. Flip a fair coin 4 times and note the results.</p><ol><li>Storing the full sequence: 1 bit each, 4 bits.</li><li>Suppose no task cares about the order, for example “are there more heads than tails?”. A group is then every sequence with the same number of heads, and its label is that number.</li><li>The numbers 0, 1, 2, 3, 4 have probabilities 1/16, 4/16, 6/16, 4/16, 1/16.</li><li>Entropy = 2 × (1/16 × 4) + 2 × (1/4 × 2) + 3/8 × 1.415 ≈ 2.03 bits.</li></ol><p>About 2.03 bits on average are enough, and the 1.97 bits saved are all “order”. If someone later asks whether the first flip was heads, these data cannot answer reliably, because that task does care about order.</p>`),
    },
    {
      id: "guarantee",
      title: ["证明了什么，条件是什么", "What is proved, and under which conditions"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return m("Rate(δ) = max( 0, H[M(X)] − δ )", L("最少比特数", "Fewest bits")) +
          L(`<ul><li><b>X</b>：输入，例如一张图。<b>M(X)</b>：它的组号。<b>H</b>：熵，单位是比特。</li><li><b>δ</b>：允许预测变差多少，用对数损失衡量（正确答案的概率越低，损失越大），单位也是比特。</li></ul><p>意思是：要让<b>每一个</b>符合约定的任务，最好情况下的损失最多增加 δ，平均至少要 H[M(X)] − δ 比特，而且这个数可以达到；δ 超过 H[M(X)] 时，不用存任何东西。取 δ = 0 就是“预测毫无损失”，需要 H[M(X)] 比特。</p><p><b>条件。</b></p><ul><li>任务必须真的不受这些变换影响：同一组里的输入，答案的概率分布要完全相同。不满足的任务没有保证。</li><li>最少比特数针对“所有符合约定的任务”，其中包括最难的那个：认出组号。如果只关心其中几个任务，需要的比特可能更少。</li><li>分组必须前后一致：A 与 B 同组、B 与 C 同组，A 与 C 就要同组。</li><li>等价组的数量是可数的，组号的熵有限。计算机里的数精度有限，通常满足。</li><li>“损失”指最好的预测器能达到的水平。实际训练的网络可能达不到。</li><li>这是编码理论意义下的平均比特数，针对一连串独立同分布的数据，不是对某一个文件的承诺。</li></ul><p>训练出来的压缩器只是逼近这个下限。论文在手写数字 MNIST 上做过检查：只要求保住“是哪个数字”时，理论值约 3.3 比特，两种方法实际用了 5.7 和 5.9 比特。</p><p>论文在附录里把 δ = 0 的结论推广到其他常用的损失，并为均方误差另外给出了一个结果，那里的公式不是上面这个简单的减法。</p>`,
            `<ul><li><b>X</b>: the input, such as an image. <b>M(X)</b>: its group label. <b>H</b>: entropy, in bits.</li><li><b>δ</b>: how much worse predictions may become, measured by log loss (larger when the right answer was given a low probability), also in bits.</li></ul><p>It says: for <b>every</b> task inside the agreement to lose at most δ in the best case, an average of H[M(X)] − δ bits is necessary, and it can be achieved; once δ exceeds H[M(X)], nothing needs to be stored. With δ = 0, prediction loses nothing and H[M(X)] bits are needed.</p><p><b>Conditions.</b></p><ul><li>The tasks must truly be unaffected by the chosen changes: for all inputs in a group, the probabilities of the answers must be exactly the same. Other tasks have no guarantee.</li><li>The minimum is for <b>all</b> tasks inside the agreement, including the hardest one, naming the group. If only a few of them matter, fewer bits may be enough.</li><li>The grouping must be consistent: if A is grouped with B, and B with C, then A is grouped with C.</li><li>The groups are countable and the label's entropy is finite. Computer numbers have limited precision, so this usually holds.</li><li>“Loss” means what the best possible predictor can reach. A trained network may do worse.</li><li>It is an average in the sense of coding theory, for a stream of independent data from one distribution, not a promise about a single file.</li></ul><p>A trained compressor only approaches this limit. The paper checked this on MNIST, handwritten digits: when only “which digit is it?” must survive, theory says about 3.3 bits, and the two methods used 5.7 and 5.9.</p><p>The appendix extends the δ = 0 case to other common losses. For squared error it gives a separate result, whose formula is not the simple subtraction above.</p>`);
      },
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return m(L("L = Z 的比特数 + β · 认不出原图的程度", "L = bits for Z + β · failure to identify the original"), L("两种方法共用的形式", "The form both methods share")) +
          L(`<p>第一项由一个学出来的概率模型 q<sub>θ</sub>(Z) 给出：−log q<sub>θ</sub>(Z)。图像实验里用的是${term("hyperprior", "超先验")}模型。β 越大，越重视预测，用的比特越多。两种方法的差别在第二项：</p><ul><li><b>VIC</b>：给编码器看变换过的图，要求解码器还原<b>没变换过</b>的原图。结构像普通的学习型编码器。</li><li><b>BINCE</b>：不还原图像。同一张图做两次不同的变换，要求从许多别的图里认出这两个是一对。这叫对比学习，好处是不需要庞大的解码器；坏处是看不到还原图，而且要拿很多别的图来对比。</li></ul><p><b>用 CLIP 的版本。</b>CLIP 是在 4 亿对图片和文字上训练好的网络，它的训练目标相当于 BINCE 的第二项，“变换”是把图片换成它的文字说明。作者固定 CLIP，它为每张图输出 512 个数；再在 MSCOCO 图像上训练一个压缩层来取整和编码。这一步用的失真是压缩前后这些数的差距。训练好以后，同一个压缩器直接用在 8 个没见过的数据集上。</p>`,
            `<p>The first term comes from a learned probability model q<sub>θ</sub>(Z) as −log q<sub>θ</sub>(Z); the image experiments use a ${term("hyperprior")} model. A larger β puts more weight on prediction and spends more bits. The methods differ in the second term:</p><ul><li><b>VIC</b>: the encoder sees a changed image, and the decoder must restore the <b>unchanged</b> original. It looks like an ordinary learned codec.</li><li><b>BINCE</b>: no image is restored. One image is changed in two ways, and the network must pick out this pair among many other images. This is contrastive learning. It needs no large decoder, but gives no picture to look at and needs many other images to compare with.</li></ul><p><b>The CLIP version.</b> CLIP is a network already trained on 400 million pairs of images and texts. Its training goal matches BINCE's second term, where the “change” swaps an image for its caption. The authors freeze CLIP, which outputs 512 numbers per image, and train a compression layer on MSCOCO images to round and code them. The distortion in this step is the difference between those numbers before and after compression. The same compressor is then used on 8 datasets it has never seen.</p>`);
      },
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p><b>CLIP 加压缩层。</b>每个数据集只另外训练一个小的分类网络。“对照”是用原图训练的分类模型，数字取自 CLIP 论文。</p>",
        "<p><b>CLIP plus a compression layer.</b> Only a small classifier is trained per dataset. “Reference” is a classification model trained on the original images, with numbers taken from the CLIP paper.</p>") +
        table([L("数据集", "Dataset"), L("JPEG（比特/图）", "JPEG (bits per image)"), L("本方法（比特/图）", "This method (bits per image)"), L("倍数", "Ratio"), L("本方法正确率", "This method's accuracy"), L("对照正确率", "Reference accuracy")], [
          ["ImageNet", "1,490,000", "1,350", "1104×", "76.3%", "76.1%"],
          ["STL10", "47,100", "1,340", "35×", "98.7%", "99.0%"],
          ["PCam", "96,000", "1,490", "64×", "80.9%", "82.6%"],
          ["CIFAR10", "10,500", "1,410", "7×", "95.2%", "96.7%"],
          ["Food", "154,000", "1,270", "109×", "88.3%", "81.8%"],
        ], { prose: true }) +
        L("<p>（8 个数据集中的 5 个。）每张图用的比特差不多，都在 1,300 上下；倍数相差很大，是因为各数据集的原图大小不同。所以不要只记“1000 倍”。CLIP 会先把图缩放、裁剪到 224×224，而 ImageNet 的 JPEG 是原始尺寸。压缩层本身的作用要看另一组数：CLIP 的 512 个数无损压缩后约 15,200 比特，加上压缩层变成约 1,350，约为原来的 1/11，ImageNet 正确率从 76.5% 变为 76.3%。下降最多的是 PCam（医学切片图），从 84.5% 变为 80.9%。</p><p><b>从头训练的版本</b>在 STL10 上测试，测试图也做了变换。以 PNG 为基准，BINCE 把大小压到 1/121，正确率没有下降；JPEG 压到 1/3，下降 0.7 个百分点；VIC 压到 1/175，但下降了 16.1 个百分点。</p><p><b>这些数字没有说明的事。</b>表里的任务都是分类。附录另外测了与网络照片很不同的星系图像：与较新的图像格式 WebP 相比，比特只省约 30%，预测误差接近。表中的比特数由概率模型估算；作者的一个简化示例里，估算约 1,400 比特，实际编码约 1,700 比特。JPEG 的目标是给人看，用在这里作对照会显得吃亏，作者也承认这一点。</p>",
          "<p>(Five of the eight datasets.) The bits per image are about the same everywhere, around 1,300. The ratios differ so much because the original images differ in size, so “1000 times” is not a number to remember alone. CLIP first scales and crops images to 224×224, while ImageNet's JPEGs are at their original size. Another comparison shows what the compression layer itself does: CLIP's 512 numbers take about 15,200 bits compressed losslessly, and about 1,350 with the layer, some 11 times less, while ImageNet accuracy goes from 76.5% to 76.3%. The largest drop is on PCam, images of medical tissue, from 84.5% to 80.9%.</p><p><b>Versions trained from scratch</b> were tested on STL10, with test images changed as well. BINCE is 121 times smaller than PNG with no loss of accuracy; JPEG is 3 times smaller and loses 0.7 points; VIC is 175 times smaller but loses 16.1 points.</p><p><b>What the numbers do not show.</b> All tasks in the table are classification. The appendix also tries galaxy images, which are unlike web photos: there the saving over WebP, a newer image format, is only about 30% at a similar prediction error. The bits in the table are estimates from the probability model; in a simplified example by the authors, the estimate was about 1,400 bits and real coding took about 1,700. JPEG is meant for human eyes, so it is at a disadvantage here, as the authors acknowledge.</p>"),
    },
  ],
  parentNotes: {
    shannon: ["最少比特数用熵来表示，证明依靠 Shannon 的率失真定理：先说明“预测变差多少”可以当作失真，再套用定理。无损预测的推广还用到了 1948 年的信源编码定理。",
      "The fewest bits are expressed as an entropy, and the proof rests on Shannon's rate–distortion theorem: it shows that “how much worse predictions get” is a valid distortion, then applies the theorem. The extension for lossless prediction also uses the 1948 source coding theorem."],
    hyperprior: ["论文的图像实验用 Ballé 等人的超先验概率模型来估计 Z 的比特数；CLIP 版本就是给固定的 CLIP 特征接上这样一个压缩层。",
      "In the image experiments the bits for Z are estimated with the hyperprior model of Ballé and colleagues; the CLIP version simply attaches such a compression layer to frozen CLIP features."],
  },
  tradeoff: ["作者列出的限制：丢掉的信息无法找回，任务变了就可能不够用，例如按图文关系压缩之后，可能无法再做图像分割，因此建议另外留一份原件；压缩后的数不容易解释；信息虽然还在，网络却可能不容易学会使用；还得先找到合适的变换，既不改变答案，又能去掉很多信息。我们的理解：保证的强弱全看“哪些变化不重要”这个假设，而用图文配对定义的等价关系，很难逐条说清楚它丢了什么。",
    "Limits listed by the authors: dropped information cannot be recovered, so a change of tasks can be a problem. After compressing by image–text relations, segmentation may be impossible, and they suggest keeping one original copy. The compressed numbers are hard to interpret. Information may be present yet hard for a network to use. And one must find changes that keep the answers but remove a lot. Our reading: the guarantee is only as good as the assumption about which changes do not matter, and when image–text pairs define the groups, it is hard to list exactly what was dropped."],
  legacy: () => [`论文发表在 NeurIPS 2021。它把“给机器压缩”变成一个可以精确提出的问题：先写明要支持哪些任务。遥感里有相近的用法：<a class="text-link" href="#method/tessera-2025">TESSERA</a> 训练出的像素特征，对“选用了哪些日期的观测”保持不变，然后以 8 比特整数发布；它的目的是做出通用特征，不是逼近最少比特数。`,
    `The paper appeared at NeurIPS 2021. It turns “compress for machines” into a question that can be asked precisely: first write down which tasks must be supported. Remote sensing has a related use. <a class="text-link" href="#method/tessera-2025">TESSERA</a> trains per-pixel features that stay the same whichever dates were observed, and releases them as 8-bit integers. Its aim is general-purpose features, not reaching a minimum number of bits.`],
  modules: ["entropy", "learned"],
});

defineEntry("coviar-2017", {
  short: ["读压缩视频识动作", "CoViAR"],
  tldr: [
    "要识别视频里的动作，通常先把视频解码成一帧帧图像，再逐帧交给网络。可是相邻帧几乎一样，大部分计算是重复的。视频编码器其实已经整理过：它只完整保存少数帧，其余的帧只记“哪块移到了哪里”（运动矢量）和“还差多少”（残差）。Wu 等人的 CoViAR 让网络直接读这三样东西：完整的帧用大网络，其余用小网络，最后把分数相加。在 UCF-101 上正确率为 90.4%，HMDB-51 上为 59.1%，平均每帧的运算量是对照的 3D 网络 Res3D 的约 1/4.6。它仍要解开熵编码，实验只用了 MPEG-4 视频，也只测了动作识别。",
    "To recognise actions in a video, one normally decodes it into frames and passes each to a network. But neighbouring frames are almost the same, so most of that work is repeated. The video codec has already sorted this out. It stores a few frames in full, and for the others only which block moved where (motion vectors) and what is still missing (the residual). CoViAR, by Wu and colleagues, lets networks read these three things directly: a large network for the full frames, small ones for the rest, and the scores are added. It reaches 90.4% accuracy on UCF-101 and 59.1% on HMDB-51, with about 4.6 times less computation per frame than the 3D network Res3D. The entropy coding must still be undone, and the tests cover only MPEG-4 video and action recognition.",
  ],
  hook: ["视频文件里本来就有运动信息，让网络直接读它。", "Video files already contain motion; let the network read it directly."],
  problem: ["当时效果好的方法要么把每帧都当图片处理，慢而重复；要么先计算光流，也就是每个像素在两帧之间怎样移动，很准，但计算很贵。压缩视频里现成的运动信息，以前主要作为人工设计的特征使用，或者只用来代替光流，仍要解码出全部图像。",
    "Good methods of the time either treated every frame as a picture, which is slow and repetitive, or first computed optical flow, how each pixel moves between two frames, which helps accuracy but is expensive. The motion already present in compressed video had been used mainly in hand-designed features, or as a stand-in for optical flow in a system that still decoded every picture."],
  idea: () => [`一段压缩视频 = 少数完整的帧（I 帧）+ 许多只记变化的帧（P 帧）。变化分两部分：<b>运动矢量</b>和${term("residual", "残差")}。难点是 P 帧一环扣一环，每帧都依赖前一帧。CoViAR 把每个像素的运动<b>一路追回 I 帧</b>并把残差累加起来，于是每个 P 帧只依赖 I 帧，可以各自单独处理。`,
    `A compressed video is a few complete frames (I-frames) plus many frames that record only changes (P-frames). The changes have two parts: <b>motion vectors</b> and the ${term("residual")}. The difficulty is that P-frames form a chain, each depending on the one before. CoViAR <b>traces every pixel back to the I-frame</b> and adds up the residuals on the way, so each P-frame depends only on the I-frame and can be handled alone.`],
  figure: () => figSvg(560, 214,
    fig.box(12, 24, 130, 42, L("I 帧（完整图像）", "I-frame (full)"), "fig-box-blue") +
    fig.box(12, 86, 130, 42, L("累计的运动", "summed motion")) +
    fig.box(12, 148, 130, 42, L("累计的残差", "summed residual")) +
    fig.arrow(144, 45, 188, 45) + fig.arrow(144, 107, 188, 107) + fig.arrow(144, 169, 188, 169) +
    fig.box(192, 24, 130, 42, "ResNet-152") + fig.box(192, 86, 130, 42, "ResNet-18") + fig.box(192, 148, 130, 42, "ResNet-18") +
    fig.arrow(324, 45, 376, 94) + fig.arrow(324, 107, 376, 107) + fig.arrow(324, 169, 376, 120) +
    fig.box(380, 84, 70, 46, L("相加", "add up"), "fig-box-blue") + fig.arrow(452, 107, 476, 107) +
    fig.box(480, 84, 70, 46, L("动作", "action"), "fig-box-accent") +
    fig.text(77, 206, L("下面两项来自 P 帧", "lower two: from P-frames"), "fig-small fig-muted-text"),
    L("三个网络分别读 I 帧、运动和残差", "Three networks read the I-frame, the motion and the residual")),
  caption: ["大网络只处理少数 I 帧，数量多的 P 帧用小网络，所以省运算。", "The large network sees only the few I-frames; the many P-frames go through small ones, which saves computation."],
  how: [
    ["从压缩视频里取出 I 帧、运动矢量和残差。", "Take the I-frames, motion vectors and residuals out of the compressed video."],
    ["把每个 P 帧的运动追回到 I 帧，并累加沿途的残差。", "Trace each P-frame's motion back to the I-frame and add up the residuals along the way."],
    ["三个卷积网络分别给三种输入打分，可以各自单独训练。", "Three convolutional networks score the three inputs; each can be trained on its own."],
    ["把分数相加，再对取样的各帧求平均，得到动作类别。", "Add the scores and average over the sampled frames to get the action."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：把运动追回 I 帧", "A small worked example: tracing motion back"],
      body: () => L(
        `<p>数字是我们自己编的。用一行 6 个像素代替一帧，位置从 0 数起。</p>`,
        `<p>The numbers are ours. A row of 6 pixels stands for a frame, with positions counted from 0.</p>`) +
        table([L("位置", "Position"), 0, 1, 2, 3, 4, 5], [
          [L("I 帧", "I-frame"), 10, 20, 30, 40, 50, 60],
          [L("第 1 帧", "Frame 1"), 10, 10, 21, 30, 40, 50],
          [L("第 2 帧", "Frame 2"), 10, 10, 10, 23, 30, 40],
        ]) +
        L(`<p>每一帧的画面都比上一帧右移 1 格（最左边重复一次）。残差只有两处不为零：第 1 帧位置 2 是 +1，第 2 帧位置 3 是 +2。</p><ol><li>看第 2 帧位置 3。它来自第 1 帧位置 2：21 + 2 = 23。</li><li>第 1 帧位置 2 又来自 I 帧位置 1：20 + 1 = 21。</li><li>累计起来：运动 = 3 − 1 = 2 格，残差 = 1 + 2 = 3。</li><li>检查：I 帧位置 1 的值加累计残差，20 + 3 = 23，与上面一致。</li></ol><p>现在不需要第 1 帧，只靠 I 帧、累计运动 2 和累计残差 3 就能说清第 2 帧的这个像素。</p>`,
          `<p>Each frame shows the previous one moved right by 1 (the leftmost value is repeated). Only two residuals are not zero: +1 at position 2 in frame 1, and +2 at position 3 in frame 2.</p><ol><li>Take position 3 of frame 2. It comes from position 2 of frame 1: 21 + 2 = 23.</li><li>That one comes from position 1 of the I-frame: 20 + 1 = 21.</li><li>Added up: motion = 3 − 1 = 2 places, residual = 1 + 2 = 3.</li><li>Check: the I-frame at position 1 plus the summed residual is 20 + 3 = 23, as above.</li></ol><p>Frame 1 is no longer needed. The I-frame, a summed motion of 2 and a summed residual of 3 fully describe this pixel of frame 2.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练", "Architecture and training"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return m("I<sup>(t)</sup>[i] = I<sup>(0)</sup>[ i − D<sup>(t)</sup>[i] ] + R<sup>(t)</sup>[i]", L("追回之后的关系", "After tracing back")) +
          L(`<ul><li><b>I<sup>(t)</sup>[i]</b>：第 t 帧位置 i 的像素；I<sup>(0)</sup> 是前面的 I 帧。</li><li><b>D<sup>(t)</sup></b>：累计的运动，大小是高 × 宽 × 2，两个数分别是横向和纵向。</li><li><b>R<sup>(t)</sup></b>：累计的残差，大小是高 × 宽 × 3，对应三种颜色。</li></ul><p>D 和 R 可以边读视频边累加，耗时与帧数成正比。</p><p><b>网络。</b>I 帧用 152 层的 ResNet，运动和残差各用一个 18 层的 ResNet，所有 P 帧共用后两个网络。它们先在 ImageNet 图片上训练，再在动作数据上微调，输入裁成 224×224。训练时每段视频取 3 小段的平均结果。</p><p><b>为什么只是相加。</b>作者比较了几种合并方法。在 UCF-101 的第一种划分上，把分数相加得到 90.8%；在网络中间合并特征，最好的一种是 89.7%。用循环网络沿着 P 帧一帧帧传递信息是 89.1%。相加还有一个好处：三个网络可以分开训练。论文没有写出单独的损失公式。</p>`,
            `<ul><li><b>I<sup>(t)</sup>[i]</b>: the pixel at position i of frame t; I<sup>(0)</sup> is the I-frame before it.</li><li><b>D<sup>(t)</sup></b>: the summed motion, of size height × width × 2, for the horizontal and vertical parts.</li><li><b>R<sup>(t)</sup></b>: the summed residual, of size height × width × 3, for the three colours.</li></ul><p>D and R are added up while the video is read, in time proportional to the number of frames.</p><p><b>Networks.</b> I-frames use a ResNet with 152 layers; motion and residual use one ResNet with 18 layers each, shared by all P-frames. They are first trained on ImageNet pictures, then fine-tuned on action data, with inputs cropped to 224×224. In training, the results of 3 segments per video are averaged.</p><p><b>Why simply add.</b> The authors compared several ways to combine. On the first split of UCF-101, adding scores gives 90.8%, and the best way of merging features inside the networks gives 89.7%. A recurrent network that passes information along the P-frames gives 89.1%. Adding also lets the three networks be trained separately. The paper does not write out a loss formula.</p>`);
      },
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>UCF-101 有 13,320 段视频、101 种动作；HMDB-51 有 6,766 段、51 种。正确率是三种训练/测试划分的平均。运算量按所有帧平均，单位是十亿次（GFLOPs）。</p>",
        "<p>UCF-101 has 13,320 videos of 101 actions; HMDB-51 has 6,766 of 51. Accuracy is the average of three training/test splits. Computation is averaged over all frames, in billions of operations (GFLOPs).</p>") +
        table([L("方法", "Method"), "GFLOPs", "UCF-101", "HMDB-51"], [
          ["ResNet-152", "11.3", "83.4%", "46.7%"],
          ["C3D", "38.5", "82.3%", "51.6%"],
          ["Res3D", "19.3", "85.8%", "54.9%"],
          ["CoViAR", "4.2", "90.4%", "59.1%"],
          [L("CoViAR + 光流网络", "CoViAR + optical flow"), "–", "94.9%", "70.2%"],
        ], { prose: true }) +
        L("<p>论文说的“比 Res3D 快 4.6 倍、比 ResNet-152 快 2.7 倍”，就是由表里的运算量相除得到的。另外还测了时间：累计运动和残差在 CPU 上每帧 2.87 毫秒（单线程），计算光流在 GPU 上每帧要 75 毫秒。</p><p><b>三种输入各有多大用处。</b>在 UCF-101 上，只用 I 帧是 87.7%，只用运动是 65.0%，只用残差是 80.9%，三者相加是 90.4%。所以 I 帧仍是主力，另外两种各补上一些。追回 I 帧的做法让单独的运动网络提高 5.6 个百分点，但整体只提高 0.4 个百分点（第一种划分）。</p><p><b>较长的视频。</b>论文还测了 Charades，视频约 30 秒，一段里可以有多个动作。CoViAR 的 mAP（综合衡量找得全不全、准不准的分数，越高越好）是 21.9%，表中只用普通画面的最好方法是 18.3%；加上光流是 24.1%。</p><p><b>这些数字没有说明的事。</b>最高的正确率仍然来自再加一个光流网络，那就回到了昂贵的计算。UCF-101 和 HMDB-51 都是 10 秒以内的短片段，结果也没有说明压缩得更狠时正确率会怎样变。</p>",
          "<p>The paper's “4.6 times faster than Res3D and 2.7 times faster than ResNet-152” are ratios of the computation in this table. Time was measured as well: adding up motion and residuals takes 2.87 ms per frame on a CPU with one thread, while optical flow takes 75 ms per frame on a GPU.</p><p><b>How useful is each input?</b> On UCF-101, I-frames alone give 87.7%, motion alone 65.0%, residuals alone 80.9%, and all three 90.4%. The I-frames still do most of the work and the other two each add something. Tracing back to the I-frame raises the motion network alone by 5.6 points, but the whole system by only 0.4 (first split).</p><p><b>Longer videos.</b> The paper also tests Charades, with videos of about 30 seconds that may contain several actions. CoViAR has an mAP, a score for finding the actions both completely and correctly, of 21.9%; the best method in the table using ordinary pictures alone has 18.3%. With optical flow added it is 24.1%.</p><p><b>What the numbers do not show.</b> The highest accuracy still comes from adding an optical flow network, which brings back the expensive step. UCF-101 and HMDB-51 consist of clips under 10 seconds, and the results do not say how accuracy changes under stronger compression.</p>"),
    },
  ],
  parentNotes: {
    "dc-image": ["同样是不完整解码就分析视频。论文把 Yeo 和 Liu 1995 年的工作列在早期例子里，并说明这些工作只把压缩数据当作人工设计的特征。CoViAR 改为让深度网络从压缩数据里学习。",
      "Both analyse video without decoding it completely. The paper lists Yeo and Liu's 1995 work among early examples and notes that these used compressed data only as non-deep features. CoViAR lets deep networks learn from the compressed data instead."],
  },
  tradeoff: ["作者说明：只处理 I 帧和 P 帧；B 帧还会参考后面的帧，不在论文范围内。我们的理解：运动矢量是编码器为了省比特选的，不一定是真实的运动，换编码器或码率都会改变输入，而实验只用了 MPEG-4 视频，平均每个 I 帧配 11 个 P 帧。熵解码仍然要做，残差也要还原成像素值，省下的主要是网络的重复计算，不是读取的数据量。",
    "Stated by the authors: only I- and P-frames are handled; B-frames, which can also refer to later frames, are outside the paper's scope. Our reading: the codec picks motion vectors to save bits, so they need not be the true motion. Another codec or bitrate would change the input, and the tests use only MPEG-4 video, with 11 P-frames per I-frame on average. Entropy decoding is still needed and the residuals must be turned back into pixel values, so the saving is mainly repeated network computation, not data read."],
  legacy: () => [`论文发表在 CVPR 2018。同一思路后来用在视频查询上：CoVA（USENIX ATC 2022）先在压缩数据里找出移动的物体，再只解码少数需要的帧。CoPE-VideoLM（NeurIPS 2026）把运动矢量和残差送进视频语言模型。图像也有对应的做法，见<a class="text-link" href="#method/latent-inference">直接在 latent 上推理</a>，那里读的是学习型编码器的输出。`,
    `The paper appeared at CVPR 2018. The same idea was later used for querying video: CoVA (USENIX ATC 2022) finds moving objects in the compressed data and then decodes only the few frames it needs. CoPE-VideoLM (NeurIPS 2026) feeds motion vectors and residuals to a video language model. Still images have a counterpart in <a class="text-link" href="#method/latent-inference">inference on latents</a>, which reads the output of a learned codec.`],
  modules: ["prediction", "dct"],
});

defineEntry("feature-coding-2024", {
  short: ["大模型特征编码", "Large-model features"],
  tldr: [
    "大模型常常分成两段运行，例如前半段在手机上，后半段在云端，中间要传的是模型算到一半的数，叫作特征。特征很占空间，以前的特征压缩研究又大多只针对较小的卷积网络。Gao 等人在 2024 年底建立了一套公开的测试：三个大模型（DINOv2、Llama3、SD3）、五个任务的特征，统一的码率单位和评测流程，外加两种基准方法。基准的做法是先截掉极端值，再当作图像压缩。以图像分类为例，每个数从 32 比特降到 1.94 比特，正确率仍有 99.8%；降到 0.23 比特时只剩 74.6%。它说明现成的图像编码器能用，但码率低时精度下降很快。",
    "Large models are often run in two parts, for example the first on a phone and the rest in the cloud. What travels between them are the model's half-finished numbers, called features. They take a lot of space, and earlier work on compressing features mostly covered smaller convolutional networks. In late 2024 Gao and colleagues built a public test: features from three large models (DINOv2, Llama3, SD3) and five tasks, one unit of bitrate, one evaluation procedure, and two baseline methods. The baselines clip extreme values and then compress the features as if they were images. For image classification, going from 32 bits per number to 1.94 keeps accuracy at 99.8%; at 0.23 bits it is 74.6%. Existing image codecs work, but accuracy falls quickly at low rates.",
  ],
  hook: ["给大模型“算到一半的数”建立统一的压缩测试。", "A common test for compressing a large model's half-finished numbers."],
  problem: ["以前的特征压缩大多针对 ResNet 这类小型卷积网络，任务以图像分类和分割为主，数据也只来自图像。大模型多用 Transformer，还会处理文字和生成图像。大家用的数据和码率算法又不统一，结果没法直接比较。",
    "Earlier feature compression mostly dealt with small convolutional networks such as ResNet, with tasks such as image classification and segmentation, and features from images only. Large models mostly use Transformers and also handle text or generate pictures. And without shared data or a shared way to count bits, results could not be compared fairly."],
  idea: () => [`把特征当作一种新的数据来研究：先收集有代表性的特征，再规定怎么量码率、怎么评判好坏。码率按<b>每个特征数用多少比特</b>计算（BPFP），不按像素，因为文字没有像素。好坏由<b>后半段模型的任务结果</b>决定，不只看数值误差。`,
    `Study features as a new kind of data: collect representative ones, then fix how to count bits and how to judge quality. Bits are counted <b>per feature number</b> (BPFP), not per pixel, because text has no pixels. Quality is judged by <b>how well the task still works</b> in the second part of the model, not by numerical error alone.`],
  figure: () => figSvg(560, 190,
    fig.box(10, 24, 104, 44, L("模型前半段", "first part"), "fig-box-blue") + fig.arrow(116, 46, 144, 46) +
    fig.box(148, 24, 110, 44, L("截断、取整", "clip, round")) + fig.arrow(260, 46, 288, 46) +
    fig.box(292, 24, 104, 44, L("排成一张图", "lay out in 2D")) + fig.arrow(398, 46, 426, 46) +
    fig.box(430, 24, 120, 44, L("图像编码器", "image codec")) +
    fig.arrow(490, 70, 490, 112) + fig.text(480, 95, L("比特", "bits"), "fig-small", "end") +
    fig.box(430, 116, 120, 44, L("图像解码器", "image decoder")) + fig.arrow(428, 138, 400, 138) +
    fig.box(292, 116, 104, 44, L("还原特征", "features back")) + fig.arrow(290, 138, 262, 138) +
    fig.box(148, 116, 110, 44, L("模型后半段", "second part"), "fig-box-blue") + fig.arrow(146, 138, 118, 138) +
    fig.box(10, 116, 104, 44, L("任务结果", "task result"), "fig-box-accent"),
    L("两种基准方法共用的流程", "The pipeline shared by both baselines")),
  caption: ["两种基准方法的流程相同，图像编码器不同：一个用 VVC 的参考软件 VTM，一个用学习型的 Hyperprior。部分任务的截断范围也不同。", "Both baselines follow the same steps with different image codecs: VTM, the reference software of VVC, or the learned Hyperprior. For some tasks the clipping range differs too."],
  how: [
    ["在模型里选一个切分点，取出那里的特征。", "Choose a split point in the model and take the features there."],
    ["把偏离太远的值截到规定范围内，再取整成 10 比特整数。", "Clip values that lie far out to a set range, then round to 10-bit integers."],
    ["把特征排成一张单色的大图，用图像编码器压缩。", "Arrange the features as one large single-channel image and compress it with an image codec."],
    ["解码、还原后送进模型的后半段，用任务结果评分。", "Decode, undo the steps, feed the second part of the model, and score the task result."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>数字是我们自己编的。五个特征数，截断范围取 [−5, 5]，取整成 0 到 1023 的整数，公式是 (x + 5) ÷ 10 × 1023。</p>`,
        `<p>The numbers are ours. Take five feature values, clip them to [−5, 5], and round to integers from 0 to 1023 with (x + 5) ÷ 10 × 1023.</p>`) +
        table([L("原值", "Original"), "−60", "−3", "0.4", "2", "7.5"], [
          [L("截断后", "Clipped"), "−5", "−3", "0.4", "2", "5"],
          [L("整数", "Integer"), 0, 205, 552, 716, 1023],
          [L("还原", "Restored"), "−5", "−2.996", "0.396", "1.999", "5"],
        ]) +
        L(`<p>范围内的值几乎没变，误差都不到 0.005；−60 却变成了 −5。如果不截断，范围要拉到 [−60, 7.5]，每一级的间隔就从约 0.01 变成约 0.066，大多数普通的值都会更粗糙。</p><p>再算大小。论文里图像分类的一份特征是 257×1536 = 394,752 个数，按 32 比特存约 1.58 MB。压到每个数 1.94 比特，约 96 kB。</p>`,
          `<p>Values inside the range hardly change, with errors below 0.005, while −60 has become −5. Without clipping the range would have to be [−60, 7.5]. One step would grow from about 0.01 to about 0.066, making most ordinary values coarser.</p><p>Now the size. One set of features for image classification in the paper has 257×1536 = 394,752 numbers, about 1.58 MB at 32 bits each. At 1.94 bits per number it is about 96 kB.</p>`),
    },
    {
      id: "architecture",
      title: ["测试集、流程与训练目标", "Test set, pipeline and training objective"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return table([L("模型", "Model"), L("任务", "Task"), L("切分点", "Split point"), L("特征大小", "Feature size"), L("样本", "Samples")], [
          ["DINOv2", L("图像分类", "image classification"), L("第 40 个 ViT 块", "40th ViT block"), "257×1536", "500"],
          ["DINOv2", L("语义分割", "semantic segmentation"), L("第 40 个 ViT 块", "40th ViT block"), "2×1370×1536", "100"],
          ["DINOv2", L("深度估计", "depth estimation"), L("第 10、20、30、40 个 ViT 块", "ViT blocks 10, 20, 30, 40"), "2×4×1611×1536", "80"],
          ["Llama3", L("常识推理", "common sense reasoning"), L("第 32 个解码层", "32nd decoder layer"), "N×4096", "500"],
          ["SD3", L("文字生成图像", "text to image"), L("VAE 解码器的输入", "input of the VAE decoder"), "16×128×128", "500"],
        ], { prose: true }) +
          L(`<p>N 是文字被切成的单元（token）的个数。</p><p><b>VTM 基准</b>用 VTM-23.3 的帧内编码，10 比特单通道，5 档质量。<b>Hyperprior 基准</b>把 ${term("hyperprior", "Hyperprior")} 编码器的输入和输出改成 1 个通道，训练目标是：</p>`,
            `<p>N is the number of tokens, the units a text is cut into.</p><p><b>The VTM baseline</b> uses VTM-23.3 in intra mode, with one 10-bit channel and 5 quality settings. <b>The Hyperprior baseline</b> changes the ${term("hyperprior", "Hyperprior")} codec to 1 input and 1 output channel and trains with:</p>`) +
          m("L = BPFP + λ · ‖F<sub>o</sub> − F̂<sub>r</sub>‖²", L("Hyperprior 基准的训练目标", "Training objective of the Hyperprior baseline")) +
          L(`<ul><li><b>BPFP</b>：总比特数除以特征数的个数。</li><li><b>F<sub>o</sub></b>：原来的特征；<b>F̂<sub>r</sub></b>：解码还原后的特征。</li><li><b>λ</b>：越大越重视准确，码率也越高。</li></ul><p>这个目标只看数值误差，不包含任务的结果。每种特征各训练一套模型。</p>`,
            `<ul><li><b>BPFP</b>: total bits divided by the number of feature values.</li><li><b>F<sub>o</sub></b>: the original features; <b>F̂<sub>r</sub></b>: the features after decoding.</li><li><b>λ</b>: the larger it is, the more accuracy counts, and the higher the bitrate.</li></ul><p>This goal looks only at numerical error and does not include the task result. Separate models are trained for different features.</p>`);
      },
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>下表各取一个较高和一个较低的码率。原始特征是每个数 32 比特。分类和推理的样本都选自模型本来就能答对的，所以原始正确率是 100%。mIoU 衡量分割区域与真实区域的重合程度。</p>",
        "<p>The table shows one higher and one lower rate for each case. The original features use 32 bits per number. Classification and reasoning samples were chosen among those the model already answers correctly, so the original accuracy is 100%. mIoU measures how well segmented regions overlap the true ones.</p>") +
        table([L("任务（原始结果）", "Task (original result)"), "VTM: BPFP", L("VTM：结果", "VTM: result"), "Hyperprior: BPFP", L("Hyperprior：结果", "Hyperprior: result")], [
          [L("分类（100%）", "Classification (100%)"), "1.94 / 0.23", "99.8% / 74.6%", "2.01 / 0.23", "93.2% / 14.6%"],
          [L("分割（mIoU 83.39）", "Segmentation (mIoU 83.39)"), "1.76 / 0.23", "80.42 / 73.47", "1.71 / 0.12", "77.96 / 62.58"],
          [L("常识推理（100%）", "Reasoning (100%)"), "2.69 / 0.16", "99.8% / 82.2%", "6.34 / 1.35", "91.4% / 34.8%"],
        ], { prose: true }) +
        L("<p>作者的总结是 VTM 基准整体更好。不过在深度估计上，表中 Hyperprior 的误差在相近码率下更小：1.51 BPFP 时为 0.4256，VTM 在 2.21 BPFP 时为 0.5021（原始为 0.3695，越小越好）。</p><p><b>数值误差不能代表任务结果。</b>作者检查了特征的均方误差与任务结果是否成直线关系。文字生成图像时几乎是直线（决定系数 0.998 以上，1 为完全成直线）；常识推理时 VTM 是 0.749，Hyperprior 只有 0.471。</p><p><b>学习型编码器换一种特征就不可靠。</b>用分割特征训练的模型去压推理特征，每个数 2.08 比特时正确率是 83.8%，降到 0.78 比特时只有 0.2%。不过也有例外：用文字生成图像的特征训练的模型，压推理特征时在 2.28 比特达到 97.6%，比专门训练的还好。</p><p><b>这些数字没有说明的事。</b>每类模型只选了一个，切分点也是固定的。分类、分割和推理的切分点很靠后，后面只剩归一化和一个线性层，所以结果不能说明从模型中间切开会怎样。样本从 80 到 500 个不等。这是起点性质的基准，不代表特征压缩能达到的最好水平。</p>",
          "<p>The authors conclude that the VTM baseline is better overall. For depth estimation, though, the table shows smaller errors for Hyperprior at similar rates: 0.4256 at 1.51 BPFP, against 0.5021 at 2.21 BPFP for VTM (the original is 0.3695; lower is better).</p><p><b>Numerical error does not stand for the task result.</b> The authors checked whether the features' squared error and the task result follow a straight line. For text to image they nearly do (coefficient of determination above 0.998, where 1 is a perfect line). For reasoning it is 0.749 with VTM and only 0.471 with Hyperprior.</p><p><b>The learned codec is unreliable on other features.</b> Models trained on segmentation features and used on reasoning features give 83.8% accuracy at 2.08 bits per number, but just 0.2% at 0.78. There are exceptions: a model trained on text-to-image features reaches 97.6% on reasoning features at 2.28 bits, better than the models trained for them.</p><p><b>What the numbers do not show.</b> There is one model of each kind, with fixed split points. For classification, segmentation and reasoning the split comes so late that only a normalisation step and one linear layer follow, so the results do not show what happens when a model is cut in the middle. Each task has between 80 and 500 samples. These are starting baselines, not the best that feature compression can reach.</p>"),
    },
  ],
  parentNotes: {
    "vcm-2020": ["论文把特征编码的来源追溯到“面向机器的编码”，并引用了 VCM：它有两支，一支编码画面，一支编码特征。这里把第二支从小型卷积网络带到大模型。",
      "The paper traces feature coding to the coding-for-machines framework and cites VCM. That field has two branches, coding the picture and coding the features. This work takes the second from small convolutional networks to large models."],
    hyperprior: ["两种基准方法之一就是 Ballé 等人的 Hyperprior 编码器，只把输入和输出改成一个通道，并用特征重新训练。",
      "One of the two baselines is the Hyperprior codec of Ballé and colleagues, changed to a single input and output channel and retrained on features."],
  },
  tradeoff: ["作者说明：两种基准在低码率下都守不住精度；VTM 编码一次要几秒到几小时；Hyperprior 多在毫秒级，但要为不同特征分别训练。我们的理解：截断范围是按任务手工设定的，换模型要重新选；论文认为传特征有助于保护隐私，但没有测试别人能否从特征反推出原始数据。",
    "Stated by the authors: neither baseline holds its accuracy at low rates. Encoding with VTM takes from a few seconds to several hours; Hyperprior mostly takes milliseconds but needs separate training for different features. Our reading: the clipping ranges are set by hand for each task, so a new model needs new ones. The paper says that sending features helps privacy, but it does not test whether the original data can be recovered from them."],
  legacy: () => [`论文发表在 ICCV 2025。2026 年的“Towards Large Model Feature Coding”（预印本，尚未同行评审）扩充了这类测试，覆盖 4 大类、16 种场景。特征也在多辆车或多架无人机之间传递，<a class="text-link" href="#method/where2comm-2022">Where2comm</a> 的办法是只传重要位置的特征。`,
    `The paper appeared at ICCV 2025. “Towards Large Model Feature Coding” (2026 preprint, not peer reviewed) widens this kind of test to 4 categories and 16 scenarios. Features are also exchanged between cars or drones, where <a class="text-link" href="#method/where2comm-2022">Where2comm</a> sends only those at important places.`],
  modules: ["learned", "quantization"],
});
