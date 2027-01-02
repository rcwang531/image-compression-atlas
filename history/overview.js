"use strict";

/*
 * The big-picture page (#overview): the whole atlas as problems and insights.
 *
 * A problem says what is hard, what has been achieved, and what stays hard. An insight says why a
 * mechanism works, when it holds and when it fails, and lists the milestones that support it.
 * A problem names the insights that answer it. Every milestone must support at least one insight;
 * tools/history-test.js checks that. In texts, [[id]] or [[id|label zh|label en]] links a milestone.
 * Keep to what the linked pages say: this page adds the grouping, not new claims.
 */
const overviewFields = [
  { key: "coding", track: "entropy", name: ["编码", "Coding"], gist: ["把已经知道的概率变成最短的比特串。", "Turn known probabilities into the shortest string of bits."] },
  { key: "compression", track: "transform", name: ["压缩", "Compression"], gist: ["改写数据，决定留下什么、丢掉什么，让剩下的容易猜。", "Rewrite the data and decide what to keep, so that what remains is easy to guess."] },
  { key: "computing", track: "compute", name: ["压缩域计算", "Computing on compressed data"], gist: ["不完全还原数据，就得到答案。", "Get the answer without fully restoring the data."] },
];

const overviewProblems = [
  { key: "probability", field: "coding", name: ["概率从哪里来，才算准？", "Where do accurate probabilities come from?"],
    insights: ["predict", "known", "side-info"],
    hard: ["熵只给出下限，不告诉你概率。猜得不准，就要按偏差多付比特。上下文分得细，猜得更准，但每一类见到的样本变少，学得就慢。", "Entropy gives the limit but not the probabilities, and every wrong guess costs extra bits. Finer contexts guess better, but each one sees fewer samples and learns more slowly."],
    now: ["从手工规则（[[calic]]）、随文件发送的决策树（[[jpeg-xl]]），一直走到神经网络（[[pixelcnn]]）。", "The path runs from hand-made rules ([[calic]]) through decision trees sent in the file ([[jpeg-xl]]) to neural networks ([[pixelcnn]])."],
    still: ["模型本身也有代价。[[lmic-2023|大语言模型|A large language model]]压得很小，但把模型大小算进去就输了。", "The model has a cost too. [[lmic-2023|大语言模型|A large language model]] compresses very well, but loses once its own size is counted."] },
  { key: "speed", field: "coding", name: ["贴近熵和跑得快，怎样兼得？", "How to be close to entropy and fast?"],
    insights: ["whole-message", "rounds", "move-work"],
    hard: ["最准的概率要参考刚解出的邻居，于是解码只能一个接一个地排队，显卡帮不上忙。", "The best probabilities depend on neighbors just decoded, so decoding must queue one by one and a GPU cannot help."],
    now: ["[[ans]] 让熵编码本身变快。[[checkerboard-2021]] 把排队改成两遍，[[fmt-2026]] 固定为 72 步，[[perlic-2026]] 把解码网络缩到能在处理器上跑。", "[[ans]] made the entropy coder itself fast. [[checkerboard-2021]] turned the queue into two passes, [[fmt-2026]] fixes it at 72 steps, and [[perlic-2026]] shrinks the decoder network until a CPU can run it."],
    still: ["并行的那一半看不到彼此，会损失一点压缩率。速度也依赖具体硬件，不同论文的时间不能直接相比。", "Symbols decoded in parallel cannot see each other, which costs some compression. Speed also depends on the hardware, so times from different papers are not directly comparable."] },
  { key: "latent-cost", field: "coding", name: ["隐藏变量也要付费，怎样少付？", "Hidden variables cost bits. How to pay less?"],
    insights: ["bits-back", "side-info"],
    hard: ["用一段隐藏编码来解释图像，能让像素更好猜，但这段编码也得发给解码器。", "A hidden code that explains the image makes its pixels easier to guess, but the code must be sent as well."],
    now: ["两种办法：直接付，只要省下的更多（[[hyperprior]]）；或者随机选编码，再把选择用掉的比特拿回来（[[bits-back]]）。", "There are two ways: pay for it, as long as it saves more ([[hyperprior]]), or pick the code at random and get the bits of that choice back ([[bits-back]])."],
    still: ["拿回比特要先有比特可借，只压一张小图时不划算。速度也慢：[[hilloc]] 压一张约 500×374 的图约需 29 秒。", "Getting bits back needs bits to borrow first, so it does not pay for a single small image. It is slow too: [[hilloc]] takes about 29 seconds on an image of about 500×374."] },

  { key: "discard", field: "compression", name: ["哪些信息可以丢？", "Which information can go?"],
    insights: ["rate-distortion", "task", "basis"],
    hard: ["“不重要”取决于谁来用。人眼、检测网络和气候模型在乎的东西不一样，而丢掉的找不回来。", "What is unimportant depends on the user. Eyes, detectors and climate models care about different things, and what is dropped cannot be recovered."],
    now: ["[[jpeg]] 按人眼来丢，[[bitinfo-2021]] 按数据里有没有真实信息来丢，[[invariant-2021]] 按任务会不会受影响来丢。", "[[jpeg]] drops what eyes miss, [[bitinfo-2021]] drops bits that carry no real information, and [[invariant-2021]] drops what cannot change a task's answer."],
    still: ["判断错了没有补救。孤立的极端值看起来像噪声，换一个任务，原来的取舍也可能不再合适。", "A wrong judgment cannot be repaired. An isolated extreme can look like noise, and a new task may need what was dropped."] },
  { key: "patterns", field: "compression", name: ["没有一组图样适合所有画面", "No single set of patterns suits every picture"],
    insights: ["basis", "reversible", "move-work"],
    hard: ["平滑的区域只要几个波纹就能描述，边缘和文字却要很多个。分块处理快，但会露出方块。", "A few waves describe a smooth area, but edges and text need many. Working in blocks is fast but leaves visible block borders."],
    now: ["[[mallat|小波|Wavelets]]让边缘只影响附近几个数；[[balle-2017]] 从数据里学图样；[[cool-chic-2023]] 干脆为每张图学一个小解码器。", "[[mallat|小波|Wavelets]] keep an edge's effect local, [[balle-2017]] learns the patterns from data, and [[cool-chic-2023]] learns a small decoder for each picture."],
    still: ["越贴合画面，计算越重：要么解码网络大（[[tcm-2023]]），要么每张图编码很久。", "The better the fit, the heavier the computing: either the decoder network is large ([[tcm-2023]]) or each picture takes long to encode."] },
  { key: "guarantee", field: "compression", name: ["平均误差小，不等于每个值都可靠", "A small average error does not make every value reliable"],
    insights: ["bounded", "reversible"],
    hard: ["有损压缩通常只管平均误差，少数像素可能错得很厉害。医学和科学数据不能接受这一点。", "Lossy codecs usually control only the average error, so a few pixels can be badly wrong. Medical and scientific data cannot accept that."],
    now: ["[[jpeg-ls]] 和 [[sz3-2021]] 用“先预测、再按上限取整”保证每个值。[[bai]] 让一个神经网络模型支持多种误差上限。", "[[jpeg-ls]] and [[sz3-2021]] guarantee every value by predicting and then rounding within a bound. [[bai]] lets one neural model serve several error bounds."],
    still: ["保证要付比特。同样的码率下，[[bai]] 的平均画质不如 JPEG 2000。逐个依赖的预测也难以并行。", "A guarantee costs bits. At the same rate, the average quality of [[bai]] is below JPEG 2000. Predictions that depend on each other are also hard to run in parallel."] },
  { key: "realism", field: "compression", name: ["码率极低时，像真的和忠于原图不能兼得", "At very low rates, realistic and faithful pull apart"],
    insights: ["generative", "rate-distortion"],
    hard: ["比特不够描述细节时，只追求误差小，画面会模糊；要看着真实，就得让解码器自己画。", "When there are too few bits for detail, aiming for small error gives blur, and looking real means the decoder must draw the detail itself."],
    now: ["[[hific]] 用对抗训练，[[cdc-2023]] 用扩散模型，[[perco-2024]] 只传一张极小的布局码和一句话。", "[[hific]] uses adversarial training, [[cdc-2023]] uses a diffusion model, and [[perco-2024]] sends only a tiny layout code and a sentence."],
    still: ["画出来的细节可能是错的：小字变形，人脸不像本人。", "Drawn detail can be wrong: small text changes, a face stops looking like the person."] },
  { key: "one-file", field: "compression", name: ["一份文件，怎样满足不同的需要？", "How can one file serve different needs?"],
    insights: ["coarse-first", "tiles"],
    hard: ["有人只要预览，有人只看一角，有人要精确的原图。为每种需要各存一份太浪费。", "Some want a preview, some want one corner, some want the exact original. Storing a version for each wastes space."],
    now: ["[[jpeg-2000]] 读前一段就是预览；用可逆模式编码时，读完就是无损。[[cog]] 让人只下载需要的图块。[[ipcomp-2025]] 按需要的精度来读。", "In [[jpeg-2000]] the first part is a preview, and with reversible coding the whole file is lossless. [[cog]] lets readers download only the tiles they need. [[ipcomp-2025]] reads to the precision needed."],
    still: ["每多一种灵活性都有代价：切块后用不上块之间的相似，概览图是重复存储，学习型的分层文件每次刷新都要重跑网络。", "Each kind of flexibility costs something: tiles cannot use what they share, overviews are stored twice, and a learned layered file must rerun its network for each refresh."] },
  { key: "weak-sender", field: "compression", name: ["采集的一端算力弱、链路窄", "The sender is weak and the link is narrow"],
    insights: ["move-work", "side-info", "reference", "task"],
    hard: ["卫星产生数据比发回地面快，星上芯片又做不了重的计算。雷达回波还像噪声，根本没法预测。", "Satellites produce data faster than they can send it, and their chips cannot do heavy work. Radar echoes even look like noise, so prediction fails."],
    now: ["用简单的码（[[rice]]）、按块调整量化（[[baq]]）、把重活留给地面（[[onboard-cnn-2019]]），或者只发变化和结果（[[earthplus-2024]]、[[swot-obp]]）。", "Use simple codes ([[rice]]), fit the quantizer to each block ([[baq]]), leave the heavy work to the ground ([[onboard-cnn-2019]]), or send only changes or results ([[earthplus-2024]], [[swot-obp]])."],
    still: ["在星上做的选择无法撤回：[[lidar-window|窗口选错|If the window is wrong]]，真实的回波就永远丢了。", "A choice made on board cannot be undone. [[lidar-window|窗口选错|If the window is wrong]], the real echo is lost for good."] },
  { key: "similar", field: "compression", name: ["几份相似的数据，怎样只付一次钱？", "Several similar sources: how to pay only once?"],
    insights: ["reference", "known"],
    hard: ["同一地点反复拍摄，内容大多重复。放在一起压最省，但以后增删一份、单独读一份都麻烦；分开压，又看不到彼此。", "Repeated views of one place are mostly the same. Coding them together is smallest, but adding, removing or reading one becomes awkward. Coded apart, they cannot see each other."],
    now: ["[[centroid]] 存平均图加差图。[[terracodec]] 用前两个日期来猜下一个。[[wyner-ziv]] 证明了编码端看不到参考时也能省，[[ldmic-2023]] 让网络学着这样做。", "[[centroid]] stores an average plus differences. [[terracodec]] guesses a date from the two before it. [[wyner-ziv]] proved that savings are possible even if the encoder cannot see the reference, and [[ldmic-2023]] trains a network to do so."],
    still: ["都要靠“确实相似”。没对齐、被云遮住或者变化太大时，参考就帮不上忙，甚至更费比特。", "All of this relies on real similarity. With misalignment, cloud or large changes, a reference does not help and can even cost bits."] },

  { key: "which-operations", field: "computing", name: ["哪些运算不解压也能做？", "Which operations work without decompressing?"],
    insights: ["linear", "stop-early", "counting"],
    hard: ["压缩把数据改写了。加法能穿过线性变换，比较大小却不能；熵编码之后，连对齐的数字都没有了。", "Compression rewrites the data. Addition passes through a linear transform, but comparison does not, and after entropy coding there are no aligned numbers left."],
    now: ["求和、求均值最成熟（[[smith-rowe]]、[[hzccl]]）。比较类的运算改用计数或摘要（[[q-digest]]）。网络可以直接读压缩后的特征（[[latent-inference]]）。", "Sums and means are the most mature ([[smith-rowe]], [[hzccl]]). Operations that compare use counts or summaries instead ([[q-digest]]). A network can read the compressed features directly ([[latent-inference]])."],
    still: ["好算和压得小常常冲突：[[hzccl]] 和 [[hsz-2026]] 为了能直接计算，用的编码比较简单，压缩率较低。学习型的 latent 也不能直接相加平均（[[latent-ops-2025]]）。", "Easy to compute on and small often conflict: [[hzccl]] and [[hsz-2026]] use simple codes so they can compute directly, and compress less. Learned latents cannot simply be averaged either ([[latent-ops-2025]])."] },
  { key: "how-much", field: "computing", name: ["读多少才够回答？", "How much must be read to answer?"],
    insights: ["bounds", "coarse-first", "tiles"],
    hard: ["很多问题不需要每个数都准确，但要停得早，又要能证明没有停错。", "Many questions do not need every number exactly, but stopping early must come with proof that the answer is right."],
    now: ["[[sma]] 用最小值和最大值跳过整桶数据。[[threshold-algorithm]] 证明了何时可以停。[[bitweaving-2013]] 把同样的道理用到比特上。", "[[sma]] skips whole buckets using their minimum and maximum. [[threshold-algorithm]] proves when it is safe to stop. [[bitweaving-2013]] applies the same idea to bits."],
    still: ["候选彼此接近时，范围一直重叠，省不了多少。这是问题本身的难度，不只是算法不好。", "When candidates are close, their ranges keep overlapping and little is saved. That difficulty lies in the question itself, not only in the algorithm."] },
  { key: "error-to-answer", field: "computing", name: ["数据的误差，怎样传到答案里？", "How does error in the data reach the answer?"],
    insights: ["bounded", "bounds", "linear"],
    hard: ["每个值都有误差上限，不等于算出来的结果也够准。公式越长，误差越难估计。", "A bound on every value does not make the computed result accurate enough. The longer the formula, the harder the error is to estimate."],
    now: ["均值最简单：[[hzccl|N 份相加|Adding N arrays]]，误差上限变成 N 倍，除以 N 又回到原来。[[qoi-retrieval]] 边读边算结果的误差上限，够准就停。", "The mean is simplest: [[hzccl|N 份相加|adding N arrays]] multiplies the bound by N, and dividing by N restores it. [[qoi-retrieval]] tracks the bound on the result while reading and stops when it is small enough."],
    still: ["上限按最坏情况推导，往往偏保守，于是会多读。学习型方法大多没有逐点保证。", "Bounds assume the worst case and are often cautious, so more is read than needed. Most learned methods give no guarantee for each value."] },
  { key: "unknown-task", field: "computing", name: ["压缩时，还不知道以后要算什么", "The future task is unknown when compressing"],
    insights: ["task", "coarse-first"],
    hard: ["按一个任务来压最省，但换了任务就可能不够用。什么都保留，又省不下来。", "Compressing for one task saves the most, but may fail the next task. Keeping everything saves little."],
    now: ["[[scalable-hm-2021]] 先给机器一层，看图时再加几层。[[tessera-2025]] 训练通用的像素特征，由使用者再接小模型。", "[[scalable-hm-2021]] gives machines a first layer and adds more for viewing. [[tessera-2025]] trains general pixel features to which users attach a small model."],
    still: ["新任务如果不在原来的范围里，就要重新训练或读取全部数据。[[invariant-2021]] 的作者建议另外留一份原件。", "A task outside the original range needs retraining or all the data. The authors of [[invariant-2021]] advise keeping an original as well."] },
];

const insightGroups = [
  { key: "fewer-bits", name: ["怎样少花比特", "Spending fewer bits"] },
  { key: "loss", name: ["怎样控制丢掉什么", "Controlling what is lost"] },
  { key: "layout", name: ["怎样安排文件和计算量", "Arranging the file and the work"] },
  { key: "compute", name: ["怎样直接得到答案", "Getting answers directly"] },
];

const overviewInsights = [
  { key: "predict", group: "fewer-bits", name: ["猜得越准，比特越少", "Better guesses cost fewer bits"],
    why: ["概率为 p 的符号值 log₂(1/p) 比特。所以“建模”和“编码”可以分开：任何能给出概率的模型都能当压缩器。", "A symbol of probability p is worth log₂(1/p) bits. So modeling and coding can be separated: anything that outputs probabilities can be a compressor."],
    holds: ["两端能算出完全相同的概率。", "Both sides compute exactly the same probabilities."],
    fails: ["模型太大或数据太少时，模型的开销会超过省下的比特。", "With a large model or little data, the model costs more than it saves."],
    ids: ["shannon", "huffman", "arithmetic", "calic", "pixelcnn", "elbo-rd", "jpeg-xl", "lmic-2023"] },
  { key: "whole-message", group: "fewer-bits", name: ["把整条消息编成一个数", "Code the whole message as one number"],
    why: ["一个码字至少要 1 比特，很常见的符号因此吃亏。整条消息合成一个数，每个符号就能只花零点几个比特。", "A codeword takes at least 1 bit, which wastes space on very common symbols. As one number, each symbol can cost a fraction of a bit."],
    holds: ["分布很偏时收益最大；分布平缓时，Huffman 和 Rice 这样的简单码就够了。", "Gains are largest when one symbol dominates; otherwise simple codes such as Huffman and Rice are enough."],
    fails: ["编码是一步接一步的。ANS 后进先出，编码器还要倒着写。", "Coding goes step by step, and ANS is last in, first out, so its encoder works backwards."],
    ids: ["arithmetic", "ans", "calic", "jpeg-xl"] },
  { key: "known", group: "fewer-bits", name: ["解码器已经有的，不必再发", "Never resend what the decoder has"],
    why: ["邻居、上一行、前一个波段和出现过的片段，解码器都有。用它们来猜，只发猜错的部分，规则本身几乎不用发。", "The decoder already has neighbors, the row above, earlier bands and earlier pieces. Guess from these, send only the miss, and the rule itself needs almost no bits."],
    holds: ["数据有局部的相似或重复，并且只用已经解码的内容。", "The data has local similarity or repeats, and only decoded content is used."],
    fails: ["噪声猜不到。每一步依赖前一步，所以难并行，一处出错会传下去。", "Noise cannot be guessed. Each step depends on the last, so it is hard to parallelize and errors spread."],
    ids: ["lz77", "fax", "png", "calic", "jpeg-ls", "kodak-adpcm", "hdf5-shuffle", "webp", "ccsds-123", "pixelcnn", "minnen-2018", "terracodec"] },
  { key: "side-info", group: "fewer-bits", name: ["先花几个比特，说明“这里怎么样”", "Spend a few bits to describe the area first"],
    why: ["平坦和杂乱的地方需要不同的概率或步长。先说明一小块的强弱，后面每个值都编得更省。", "Flat and busy areas need different probabilities or steps. Stating a block's strength first makes every later value cheaper."],
    holds: ["同一块里的数值强弱相近，而且省下的比特多于说明的开销。", "Values within a block have similar strength, and the savings exceed the cost of the description."],
    fails: ["块里有离群值，或者变化比块更快。", "The block has outliers, or things change faster than the blocks."],
    ids: ["rice", "baq", "fdbaq", "bfpq", "hyperprior", "minnen-2018", "jpeg-xl"] },
  { key: "bits-back", group: "fewer-bits", name: ["随机的选择，可以把比特还回来", "A random choice can refund its bits"],
    why: ["如果隐藏变量有很多合理的取法，就用已有的比特来“随机”挑一个。接收方能还原这个选择，也就拿回了这些比特。", "If many hidden values would do, let existing bits pick one at random. The receiver can recover the choice and so gets those bits back."],
    holds: ["一次压很多数据，并且用 ANS 这种后进先出的编码器。", "Many items are compressed together with a last-in, first-out coder such as ANS."],
    fails: ["隐藏变量由图像唯一决定时，没有可还的比特；开头还要预付一笔。", "If the image fixes the hidden variable, nothing is refunded, and the start needs bits up front."],
    ids: ["vae", "bits-back", "local-bits-back", "hilloc", "mcbits"] },
  { key: "basis", group: "fewer-bits", name: ["换一组图样，信息就集中了", "New patterns gather the information"],
    why: ["相邻像素很像。改用波纹、小波或学出来的图样描述，大部分数接近 0，后面就容易取整和编码。", "Neighboring pixels are alike. Described with waves, wavelets or learned patterns, most numbers are near 0 and easy to round and code."],
    holds: ["图样和内容相配。变换本身不省比特，要靠后面的步骤。", "The patterns match the content. The transform saves nothing itself; later steps do."],
    fails: ["边缘、文字和噪声会散到很多系数上。", "Edges, text and noise spread over many coefficients."],
    ids: ["dct", "mallat", "jpeg", "mctf", "ccsds-122-1", "balle-2017", "iwave", "tcm-2023"] },
  { key: "reference", group: "fewer-bits", name: ["有相似的参考，只传差别", "With a similar reference, send only the difference"],
    why: ["另一天、另一个视角的图已经说明了大部分内容。即使只有解码端有参考，也能省比特。", "Another date or view already tells most of the story. Savings are possible even if only the decoder has the reference."],
    holds: ["几份数据对齐而且相似，双方对参考的理解一致。", "The sources are aligned and similar, and both sides agree about the reference."],
    fails: ["相似程度比预想的低时，会更费比特，甚至解出错误的值。", "If they are less alike than expected, it costs more bits or even decodes wrong values."],
    ids: ["wyner-ziv", "centroid", "mctf", "ldmic-2023", "earthplus-2024", "terracodec"] },

  { key: "rate-distortion", group: "loss", name: ["把误差放到最不要紧的地方", "Put the error where it matters least"],
    why: ["丢信息是一笔交换：每省一个比特，误差增加多少。把两者写进同一个目标，就能统一地调，也能直接训练网络。", "Losing information is a trade: how much error for each bit saved. One goal that holds both can be tuned, or used to train a network."],
    holds: ["误差的量法符合真正的用途。", "The way error is measured fits the real use."],
    fails: ["换了用途，原来“不要紧”的可能变得重要。", "With a new use, what did not matter may now matter."],
    ids: ["jpeg", "dove-jpeg", "balle-2017", "elbo-rd", "bitinfo-2021", "clear-weighted-2026"] },
  { key: "bounded", group: "loss", name: ["先近似，再补差值，误差就有硬上限", "Approximate, then correct: a hard error limit"],
    why: ["底图或预测可以很粗糙，因为差值会按固定步长取整。步长为 2δ+1 时，每个值最多错 δ。", "The base or prediction may be rough, because the difference is rounded with a fixed step. With a step of 2δ+1, no value is off by more than δ."],
    holds: ["编码器和解码器用同一份预测：用解码后的值来预测，或者先取整、再对整数做无损预测。", "Encoder and decoder make the same prediction: either from decoded values, or by rounding first and predicting the integers losslessly."],
    fails: ["它保证的是每个值，不是平均画质，也不是由数据算出的结果。", "It guarantees each value, not average quality and not results computed from the data."],
    ids: ["jpeg-ls", "yea", "ccsds-123", "onboard-cnn-2019", "mentzer", "bai", "sz3-2021"] },
  { key: "reversible", group: "loss", name: ["拆成能撤销的小步，取整也能还原", "Undoable small steps survive rounding"],
    why: ["每一步只用一半数据去修改另一半。解码器能算出同样的修改量，再减掉，所以中间取整也不丢信息。", "Each step uses one half of the data to change the other. The decoder computes the same change and subtracts it, so rounding inside loses nothing."],
    holds: ["一个编码器要同时支持有损和无损时最有用。", "Most useful when one codec must be both lossy and lossless."],
    fails: ["取整使变换只是近似；这种结构也限制了网络的形状。", "Rounding makes the transform approximate, and the structure limits the shape of a network."],
    ids: ["lifting", "bindct", "jpeg-2000", "jpeg-xr", "idf", "iwave"] },
  { key: "generative", group: "loss", name: ["缺的细节，可以由解码器画出来", "The decoder can draw missing detail"],
    why: ["见过大量图像的网络知道真实纹理是什么样。只传内容，纹理由它补上，低码率下也不模糊。", "A network trained on many images knows what real texture looks like. Send the content, let it add the texture, and low rates stop looking blurry."],
    holds: ["只要求看着自然，不要求每个细节都对。", "The goal is a natural look, not correct detail."],
    fails: ["文字、人脸、医学和取证图像必须忠于原图。", "Text, faces, medical and forensic images must stay faithful."],
    ids: ["hific", "cdc-2023", "perco-2024"] },
  { key: "task", group: "loss", name: ["先说清用途，才知道该留什么", "Name the use to know what to keep"],
    why: ["如果只要一个答案，就只需保留会影响答案的部分，常常远少于还原图像所需的。", "If only an answer is needed, keep only what affects it, often far less than restoring the image would take."],
    holds: ["任务在压缩之前就知道，而且变化不大。", "The task is known before compressing and does not change much."],
    fails: ["任务变了，丢掉的信息找不回来；网络认错时，也不知道漏了什么。", "If the task changes, the lost information is gone, and when the network is wrong nobody knows what was missed."],
    ids: ["lidar-window", "latent-inference", "v2vnet", "vcm-2020", "scalable-hm-2021", "invariant-2021", "swot-obp", "where2comm-2022", "ndpca-2023", "feature-coding-2024", "alphaearth", "tessera-2025"] },

  { key: "coarse-first", group: "layout", name: ["由粗到细，重要的先发", "Coarse to fine, most important first"],
    why: ["先发轮廓或最高位，再逐步补精度。按这种顺序排好的文件，读到一半也能用；粗的部分还能帮着猜细的部分。", "Send the outline or the top bits first, then add precision. A file stored in this order is usable when only part of it has been read, and the coarse part helps guess the fine part."],
    holds: ["不同的人需要不同的精度，或者链路随时会断。", "Readers need different precision, or the link may break at any time."],
    fails: ["后面的层依赖前面的层，前面出错，后面就都不对。", "Later layers depend on earlier ones, so an early error ruins the rest."],
    ids: ["mallat", "ezw", "jpeg-2000", "icer", "ccsds-122", "toderici-rnn", "l3c", "srec", "dpict-2021", "ipcomp-2025"] },
  { key: "rounds", group: "layout", name: ["把依赖分成几轮，每轮内并行", "Group dependencies into parallel rounds"],
    why: ["不必让每个数都等前一个。先解一组，再用它来猜下一组，步数从“像素那么多”变成固定的几步或几十步。", "Not every number must wait for the previous one. Decode one group, use it to guess the next, and the number of steps falls from one per pixel to a fixed few or few dozen."],
    holds: ["有显卡这样能并行的硬件，图也足够大。", "Parallel hardware such as a GPU is available and the image is large enough."],
    fails: ["同一轮里看不到彼此，概率会差一点。", "Values in the same round cannot see each other, so the guesses are slightly worse."],
    ids: ["l3c", "srec", "checkerboard-2021", "elic-2022", "jpeg-ai", "fmt-2026"] },
  { key: "move-work", group: "layout", name: ["计算量可以搬到另一端", "The work can move to the other side"],
    why: ["编码和解码不必一样重。可以为每份数据训练一个小网络，让解码很轻；也可以让发送端很简单，由接收端来补。", "Encoding and decoding need not weigh the same. Train a small network for each item and decoding is light, or keep the sender simple and let the receiver make up for it."],
    holds: ["一端明显更强，或者压一次、看很多次。", "One side is much stronger, or data is encoded once and viewed often."],
    fails: ["两端都弱，或者数据常常更新：逐份训练可能要几分钟到一个多小时。", "Both sides are weak, or the data changes often: training per item can take minutes to over an hour."],
    ids: ["wyner-ziv", "onboard-cnn-2019", "siren-2020", "coin-2021", "cool-chic-2023", "c3-2024", "gaussianimage-2024", "fitted", "geondc", "perlic-2026"] },
  { key: "tiles", group: "layout", name: ["切成独立的块，才能只读一部分", "Independent pieces allow partial reading"],
    why: ["每块都能单独解码，就能只取需要的一块，也能并行；一块坏了，不影响别的块。", "If each piece decodes alone, a reader can fetch just one, decode in parallel, and lose only the piece that is damaged."],
    holds: ["每次只用到一小部分数据。", "Only a small part of the data is used at a time."],
    fails: ["块与块之间的相似用不上；总要读全部时没有好处。", "Similarity between pieces goes unused, and there is no gain if everything is read anyway."],
    ids: ["sma", "jpeg-2000", "icer", "ccsds-122", "cog", "seacow-2022"] },

  { key: "linear", group: "compute", name: ["加法能穿过线性的压缩", "Addition passes through linear compression"],
    why: ["如果编码是线性的，“先相加、再解码”等于“先解码、再相加”。N 份数据只需解码一次。", "If the code is linear, adding then decoding equals decoding then adding. N sources need only one decode."],
    holds: ["大家用同样的变换和分块，步长相同或先换算到一致，而且内容对齐。", "All sources use the same transform and blocks, their step sizes match or are scaled to match first, and the content is aligned."],
    fails: ["取中位数、取最大值这类要比较的运算不行；神经网络的 latent 一般也不行。", "It fails for operations that compare, such as medians and maxima, and in general for neural latents."],
    ids: ["korner-marton", "smith-rowe", "thc", "pyblaz", "hzccl", "latent-ops-2025"] },
  { key: "stop-early", group: "compute", name: ["压缩时已经算过的，直接拿来用", "Reuse what compression already computed"],
    why: ["块均值、运动、平均图、特征，在压缩时就算好了，躺在文件里。解压到够用的那一步就停，不必还原像素。", "Block means, motion, average images and features were computed during compression and sit in the file. Decode only as far as needed, not to pixels."],
    holds: ["需要的量正好是编码的中间结果。", "The quantity needed happens to be an intermediate result of the codec."],
    fails: ["每种运算要针对每种编码器单独设计；熵解码通常仍然要做。", "Each operation must be designed for each codec, and entropy decoding is usually still needed."],
    ids: ["mctf", "dc-image", "centroid", "sma", "coviar-2017", "latent-inference", "szops", "hsz-2026"] },
  { key: "counting", group: "compute", name: ["要比较的运算，换成计数或选择", "Turn comparisons into counting or choosing"],
    why: ["中位数不能由各组的中位数合出来，但“每个区间有多少个数”可以直接相加。另一条路是不混合，直接选一个真实的观测。", "Medians of groups do not combine into the overall median, but counts per interval simply add. The other way is not to mix at all, but to choose one real observation."],
    holds: ["能接受名次或数值上的一点误差，或者能看到每个数。", "A small error in rank or value is acceptable, or every number can be seen."],
    fails: ["只有几十个数时，直接排序更快；逐处选择会带来接缝和颗粒感。", "For a few dozen numbers sorting is faster, and choosing place by place leaves seams and grain."],
    ids: ["bit-median", "wavelet-fusion", "q-digest", "dct-background", "binmedian", "range-quantile", "medoid", "ddsketch"] },
  { key: "bounds", group: "compute", name: ["知道上下限，就能提前下结论", "Upper and lower limits can settle it early"],
    why: ["不必知道每个数的准确值。只要范围已经分开，剩下的数据就不会改变答案，可以不读。", "Exact values are not required. Once the ranges are apart, the remaining data cannot change the answer and need not be read."],
    holds: ["上下限可靠，而且候选之间差距明显。", "The limits are reliable and the candidates are clearly apart."],
    fails: ["范围大量重叠时，几乎要全部读完，还白付了记账的开销。", "If many ranges overlap, almost everything is read and the bookkeeping is wasted."],
    ids: ["sma", "median-uncertainty", "threshold-algorithm", "selection-queries", "bitweaving-2013", "seacow-2022", "qoi-retrieval", "certify-topk-2026"] },
];

// Which insights each lesson teaches. The introduction and the closing test teach no single insight.
const lessonInsights = {
  pipeline: ["predict", "known", "basis"], entropy: ["predict"], huffman: ["predict"], arithmetic: ["whole-message", "predict"],
  ans: ["whole-message", "bits-back"], lz77: ["known"], prediction: ["known"], context: ["known", "predict"],
  dct: ["basis"], quantization: ["rate-distortion"], wavelet: ["basis", "coarse-first", "reversible"], nearlossless: ["bounded"],
  jpeg: ["basis", "rate-distortion"], bayes: ["bits-back"], learned: ["predict", "side-info", "rounds"], trees: ["predict", "rate-distortion"],
  reference: ["reference"], asymmetric: ["move-work"], generative: ["generative"],
  satellite: ["side-info", "task", "tiles"], fusion: ["linear", "counting", "bounds", "stop-early"],
};

// Findings that seem to disagree, and the condition that decides which one applies.
const overviewTensions = [
  { name: ["分块好，还是整张图一起变换好？", "Blocks, or one transform for the whole picture?"],
    a: ["[[jpeg-2000]] 用小波代替 [[jpeg]] 的 8×8 方块，去掉了方块痕迹。", "[[jpeg-2000]] replaced the 8×8 blocks of [[jpeg]] with wavelets and removed block marks."],
    b: ["[[jpeg-xl]] 又回到分块的 DCT。", "[[jpeg-xl]] went back to a DCT in blocks."],
    when: ["看码率和速度。小波在低码率下优势明显，中高画质时差别不大，却慢得多。JPEG XL 让方块大小随内容变化，减轻了老问题。", "It depends on rate and speed. Wavelets are clearly better at low rates, but at medium and high quality the gain is small and they are much slower. JPEG XL lets the block size follow the content, which eases the old problem."] },
  { name: ["熵编码是必需的吗？", "Is entropy coding necessary?"],
    a: ["[[sz3-2021]] 靠它把文件压得更小。", "[[sz3-2021]] relies on it for smaller files."],
    b: ["[[hzccl]] 和 [[hsz-2026]] 有意不用它。", "[[hzccl]] and [[hsz-2026]] leave it out on purpose."],
    when: ["看文件拿来做什么。主要是存储和传输，就用；要反复直接计算，对齐的定长数字更合适。", "It depends on what the file is for. For storage and transfer, use it. For repeated direct computing, aligned fixed-length numbers fit better."] },
  { name: ["压缩后的特征能不能直接平均？", "Can compressed features be averaged directly?"],
    a: ["[[v2vnet]] 把几辆车发来的特征解码、对齐后取平均，检测效果明显提高。", "[[v2vnet]] decodes and aligns the features sent by several cars, then averages them, and detection improves clearly."],
    b: ["[[latent-ops-2025]] 指出，直接混合 latent，解码出来往往不对。", "[[latent-ops-2025]] finds that latents blended directly often decode wrongly."],
    when: ["看要什么输出。前者只要检测结果，平均的是解码后的特征，前后还有一起训练的网络；后者要求解码后的像素和在像素上操作一样。", "It depends on the output. The first needs only detections, averages features after decoding them, and trains the networks around that step together with it. The second requires pixels equal to those from operating on pixels."] },
  { name: ["隐藏变量的比特能不能拿回来？", "Can the bits of a hidden variable be refunded?"],
    a: ["[[bits-back]] 可以拿回大部分。", "[[bits-back]] gets most of them back."],
    b: ["[[hyperprior]] 一个比特也拿不回来。", "[[hyperprior]] gets none back."],
    when: ["看隐藏变量是不是随机选的。由图像唯一算出来的，就没有选择，也就没有可还的比特。", "It depends on whether the hidden variable is chosen at random. If the image fixes it, there was no choice and so nothing to refund."] },
  { name: ["神经网络压得更小吗？", "Do neural networks compress better?"],
    a: ["[[elic-2022]] 在 Kodak 上比 VVC 平均少用约 7.9% 的比特。", "[[elic-2022]] uses about 7.9% fewer bits than VVC on Kodak."],
    b: ["[[lmic-2023]] 里的大语言模型，在论文的测试数据上把模型大小算进去就输了；[[fitted]] 在小图上只和 JPEG XL 持平。", "the large language model in [[lmic-2023]] loses on the paper's test data once its size is counted, and [[fitted]] only ties with JPEG XL on small images."],
    when: ["看怎么比：模型算不算进文件、图有多大、用什么量画质、对手是哪个版本。这些没写清楚的数字，不能直接相比。", "It depends on the comparison: whether the model counts, how large the images are, how quality is measured, and which version of the rival is used. Numbers that leave these out cannot be compared directly."] },
  { name: ["参考图要放在哪一端？", "Which side needs the reference?"],
    a: ["[[earthplus-2024]] 把参考图传给卫星，让编码端先比较。", "[[earthplus-2024]] uploads the reference so that the satellite can compare first."],
    b: ["[[wyner-ziv]] 证明，只有解码端有参考也能省。", "[[wyner-ziv]] proves that savings are possible with the reference only at the decoder."],
    when: ["看链路和相似程度是否清楚。编码端看得到参考，就能确定哪里变了，但要占用上行；看不到时，就得事先估计两份数据有多像，估错会解出错误的值。", "It depends on the link and on how well the similarity is known. An encoder that sees the reference knows what changed, but this uses the uplink. Without it, the similarity must be estimated beforehand, and a wrong estimate decodes wrong values."] },
];

// How a piece of knowledge is admitted to this page. Shown to readers and checked by tools/history-test.js.
const overviewStandards = [
  [["从难题出发", "Start from the obstacle"], ["先写障碍和它为什么难，再写方法。", "State the obstacle and why it is hard, then the methods."]],
  [["提炼到机制", "Reduce to the mechanism"], ["换了名字、做法相同的论文，合并成一条洞见。", "Papers that do the same thing under other names become one insight."]],
  [["写明条件", "State the conditions"], ["每条洞见都写何时成立、何时失效。", "Every insight says when it holds and when it fails."]],
  [["保留分歧", "Keep disagreements"], ["结论相反时，找出决定差别的条件，不挑一边。", "When findings conflict, find the condition that decides, instead of picking a side."]],
  [["能查到来源", "Keep the source"], ["每条都链接到里程碑，里程碑再链接到原论文。", "Each entry links to milestones, which link to the original papers."]],
  [["分清证据宽窄", "Show how broad the evidence is"], ["标出一条洞见是反复出现，还是只有少数方法用到。", "Mark whether an insight recurs or appears in only a few methods."]],
];

const insightByKey = key => overviewInsights.find(i => i.key === key);
const problemByKey = key => overviewProblems.find(p => p.key === key);
const insightsOf = id => overviewInsights.filter(i => i.ids.includes(id));
const lessonsFor = key => orderedModules().filter(m => lessonInsights[m.id]?.includes(key));
const recurring = i => i.ids.length >= 6;

const overviewLink = key => "#overview/" + key;
const overviewShort = id => historyEntries[id] ? say(historyEntries[id].short) : named(id).name;

// Turn [[id]] and [[id|zh|en]] in a text into links to that milestone.
const overviewText = pair => pick(pair).replace(/\[\[([\w-]+)(?:\|([^|\]]+)\|([^\]]+))?\]\]/g, (_, id, zh, en) =>
  '<a class="text-link" href="' + methodLink(id) + '">' + (zh ? L(zh, en) : overviewShort(id)) + "</a>");

const overviewChips = items => items.map(item => `<a class="ov-chip" href="${overviewLink(item.key)}">${pick(item.name)}</a>`).join("");

// Under the one-minute summary of a lesson or a milestone: the insights it belongs to.
function insightLine(insights) {
  return insights.length ? `<p class="ov-line"><span>${L("洞见", insights.length > 1 ? "Insights" : "Insight")}</span>${overviewChips(insights)}</p>` : "";
}

// The conditions of each insight, and on a milestone's page the other methods that share it.
function insightConditions(insights, id) {
  return insights.length ? '<div class="ov-conditions">' + insights.map(i => {
    const others = id ? i.ids.filter(x => x !== id).sort((a, b) => Math.abs(chapterById(a).year - chapterById(id).year) - Math.abs(chapterById(b).year - chapterById(id).year))
      .slice(0, 4).sort((a, b) => chapterById(a).year - chapterById(b).year) : [];
    return `<div><h3><a class="text-link" href="${overviewLink(i.key)}">${pick(i.name)}</a></h3>
      <dl><dt>${L("何时成立", "Holds when")}</dt><dd>${pick(i.holds)}</dd><dt>${L("何时失效", "Fails when")}</dt><dd>${pick(i.fails)}</dd>
      ${others.length ? `<dt>${L("同类方法", "Also used by")}</dt><dd>${others.map(x => `<a class="text-link" href="${methodLink(x)}">${overviewShort(x)}</a>`).join(L("、", ", "))}</dd>` : ""}</dl></div>`;
  }).join("") + "</div>" : "";
}

// On the home page: every problem, by field.
function homeProblemsMarkup() {
  return '<div class="ov-home">' + overviewFields.map(f => `<div data-track="${f.track}"><h3><a href="${overviewLink(f.key)}">${pick(f.name)}</a></h3><p>${pick(f.gist)}</p>
    <ul>${overviewProblems.filter(p => p.field === f.key).map(p => `<li><a href="${overviewLink(p.key)}">${pick(p.name)}</a></li>`).join("")}</ul></div>`).join("") + "</div>";
}

// On the research page: the problems a direction works on, and what is still hard about each.
function directionProblemsMarkup(direction) {
  return `<h3>${L("这个方向在攻的难题", "The problems this direction works on")}</h3><ul class="ov-open">${direction.problems.map(problemByKey).map(p =>
    `<li><a class="text-link" href="${overviewLink(p.key)}">${pick(p.name)}</a><p>${overviewText(p.still)}</p></li>`).join("")}</ul>`;
}

// Problems on the left, insights on the right, a line for each answer.
function overviewMapMarkup() {
  const row = 29, top = 40, width = 900, leftEnd = 372, rightStart = 548;
  const insights = insightGroups.flatMap(g => overviewInsights.filter(i => i.group === g.key));
  const height = top + Math.max(overviewProblems.length, insights.length) * row + 8;
  const place = (list, key) => { const step = (height - top - 8) / list.length; return top + (list.findIndex(x => x.key === key) + .5) * step; };
  const track = p => overviewFields.find(f => f.key === p.field).track;
  const lines = overviewProblems.flatMap(p => p.insights.map(key => {
    const a = place(overviewProblems, p.key), b = place(insights, key), mid = (leftEnd + rightStart) / 2;
    return `<path data-track="${track(p)}" data-from="${p.key}" data-to="${key}" d="M${leftEnd} ${a}C${mid} ${a} ${mid} ${b} ${rightStart} ${b}"/>`;
  })).join("");
  const node = (item, x, y, anchor, trackName) => `<a href="${overviewLink(item.key)}" data-node="${item.key}"${trackName ? ` data-track="${trackName}"` : ""}>
    <rect x="${anchor === "end" ? 0 : x - 8}" y="${y - 13}" width="${anchor === "end" ? x + 8 : width - x + 8}" height="26" rx="5"/>
    <circle cx="${anchor === "end" ? leftEnd : rightStart}" cy="${y}" r="4"/>
    <text x="${x}" y="${y + 4.5}" text-anchor="${anchor}">${pick(item.name)}</text></a>`;
  return `<div class="ov-scroll" tabindex="0" role="group" aria-label="${L("难题与洞见的对应图", "Map of problems and insights")}"><svg class="ov-map" viewBox="0 0 ${width} ${height}">
    <text class="ov-head" x="${leftEnd - 14}" y="20" text-anchor="end">${L("难题", "Problems")}</text><text class="ov-head" x="${rightStart + 14}" y="20">${L("洞见", "Insights")}</text>
    <g class="ov-lines">${lines}</g>
    ${overviewProblems.map(p => node(p, leftEnd - 14, place(overviewProblems, p.key), "end", track(p))).join("")}
    ${insights.map(i => node(i, rightStart + 14, place(insights, i.key), "start")).join("")}
  </svg></div>`;
}

function mountOverviewMap(root) {
  const map = root.querySelector(".ov-map");
  const focus = key => {
    const lines = [...map.querySelectorAll(".ov-lines path")];
    const near = new Set([key]);
    for (const line of lines) {
      const on = line.dataset.from === key || line.dataset.to === key;
      line.classList.toggle("on", Boolean(key) && on);
      if (on) near.add(line.dataset.from).add(line.dataset.to);
    }
    map.classList.toggle("focused", Boolean(key));
    for (const node of map.querySelectorAll("[data-node]")) node.classList.toggle("on", near.has(node.dataset.node));
  };
  for (const node of map.querySelectorAll("[data-node]")) {
    for (const event of ["mouseenter", "focus"]) node.addEventListener(event, () => focus(node.dataset.node));
    for (const event of ["mouseleave", "blur"]) node.addEventListener(event, () => focus(null));
  }
}

function showOverview() {
  document.title = L("全貌", "Big picture") + " · " + brand();
  const directions = p => {
    const list = frontierDirections.filter(d => d.problems.includes(p.key));
    return list.length ? `<p class="ov-evidence"><span>${L("正在研究它的方向", "Research directions")}</span>${list.map(d => `<a href="#frontier/${d.key}">${pick(d.name)}</a>`).join("")}</p>` : "";
  };
  const problem = p => `<article class="ov-card" id="overview-${p.key}" tabindex="-1">
      <h3>${pick(p.name)}</h3>
      <dl><dt>${L("难在哪", "Why it is hard")}</dt><dd>${overviewText(p.hard)}</dd>
      <dt>${L("做到哪了", "What works now")}</dt><dd>${overviewText(p.now)}</dd>
      <dt>${L("仍然难的", "What stays hard")}</dt><dd>${overviewText(p.still)}</dd></dl>
      <p class="ov-chips"><span>${L("用到的洞见", "Insights used")}</span>${overviewChips(p.insights.map(insightByKey))}</p>
      ${directions(p)}
    </article>`;
  const insight = i => {
    const ids = [...i.ids].sort((a, b) => chapterById(a).year - chapterById(b).year);
    const lessons = lessonsFor(i.key);
    return `<article class="ov-card" id="overview-${i.key}" tabindex="-1">
      <h3>${pick(i.name)}</h3>
      <p>${pick(i.why)}</p>
      <dl><dt>${L("何时成立", "Holds when")}</dt><dd>${pick(i.holds)}</dd><dt>${L("何时失效", "Fails when")}</dt><dd>${pick(i.fails)}</dd></dl>
      <p class="ov-chips"><span>${L("回答的难题", "Problems it answers")}</span>${overviewChips(overviewProblems.filter(p => p.insights.includes(i.key)))}</p>
      <p class="ov-evidence"><span>${L("在哪一课学", "Lessons")}</span>${lessons.length ? lessons.map(m => `<a href="${learnLink(m.id)}">${pick(m.title)}</a>`).join("") : L("还没有专门的课，请直接读下面的里程碑。", "No lesson yet. Read the milestones below.")}</p>
      <p class="ov-evidence"><span>${L(`依据：${ids.length} 个里程碑，${recurring(i) ? "反复出现" : "较少见"}`, `Evidence: ${ids.length} milestones, ${recurring(i) ? "recurring" : "less common"}`)}</span>${ids.map(id => `<a href="${methodLink(id)}" title="${esc(named(id).name)}">${overviewShort(id)} <time>${chapterById(id).year}</time></a>`).join("")}</p>
    </article>`;
  };
  main.innerHTML = `<article class="chapter overview-page">
    <h1>${L("全貌：难题与洞见", "The big picture: problems and insights")}</h1>
    <p class="lead">${L(
      `${chapters.length} 个里程碑，其实在反复回答 ${overviewProblems.length} 个难题，用的是 ${overviewInsights.length} 条洞见。`,
      `The ${chapters.length} milestones keep answering the same ${overviewProblems.length} problems with ${overviewInsights.length} insights.`)}</p>
    <section>
      <h2>${L("先记住一条主线", "One thread to remember")}</h2>
      <div class="ov-fields">${overviewFields.map(f => `<a href="#overview/${f.key}" data-track="${f.track}"><b>${pick(f.name)}</b><span>${pick(f.gist)}</span></a>`).join("")}</div>
      <p>${overviewText([
        "三个领域都围着同一件事转：<strong>数据之间的依赖</strong>。利用依赖能省比特，因为知道了一部分，就能猜到另一部分。但依赖也把数据捆在一起：解码要排队，不能只读一角，一处出错会传下去，也很难直接计算。",
        "All three fields turn on one thing: <strong>dependence within the data</strong>. Using it saves bits, because knowing one part helps guess another. But it also ties the data together: decoding must queue, one corner cannot be read alone, errors spread, and direct computing gets hard."])}</p>
      <p>${overviewText([
        "所以很多方法可以看成在选择“捆多紧”。[[pixelcnn]] 捆得最紧，猜得准，解码却极慢。[[cog]] 切成独立的块，能只读一部分。[[hzccl]] 省去熵编码，换来直接相加。读到一个新方法时，先问它用了哪些依赖，又放弃了哪些。",
        "So many methods can be seen as choosing how tightly to tie. [[pixelcnn]] ties most tightly: it guesses well but decodes very slowly. [[cog]] cuts independent tiles, so a part can be read alone. [[hzccl]] skips entropy coding and in return can add directly. For any new method, first ask which dependence it uses and which it gives up."])}</p>
    </section>
    <section>
      <h2>${L("一张图看对应关系", "The whole map")}</h2>
      <p>${L("左边是难题，颜色表示领域；右边是洞见。把鼠标停在一项上，看它连到哪里；点击可以跳到说明。", "Problems are on the left, colored by field; insights are on the right. Point at an item to see its links, or select it to read more.")}</p>
      ${overviewMapMarkup()}
    </section>
    ${overviewFields.map(f => `<section id="overview-${f.key}" data-track="${f.track}"><h2>${L("难题 · ", "Problems · ")}${pick(f.name)}</h2><p>${pick(f.gist)}</p><div class="ov-cards">${overviewProblems.filter(p => p.field === f.key).map(problem).join("")}</div></section>`).join("")}
    ${insightGroups.map(g => `<section><h2>${L("洞见 · ", "Insights · ")}${pick(g.name)}</h2><div class="ov-cards two">${overviewInsights.filter(i => i.group === g.key).map(insight).join("")}</div></section>`).join("")}
    <section id="overview-tensions"><h2>${L("看似矛盾，其实条件不同", "Seeming contradictions, different conditions")}</h2>
      <p>${L("两篇论文说法相反时，常常是前提不一样。", "When two papers disagree, their starting conditions often differ.")}</p>
      <div class="ov-cards">${overviewTensions.map(t => `<article class="ov-card"><h3>${pick(t.name)}</h3><dl><dt>${L("一边", "One side")}</dt><dd>${overviewText(t.a)}</dd><dt>${L("另一边", "Other side")}</dt><dd>${overviewText(t.b)}</dd><dt>${L("由什么决定", "What decides")}</dt><dd>${overviewText(t.when)}</dd></dl></article>`).join("")}</div>
    </section>
    <section class="ov-about" id="overview-standards">
      <h2>${L("整理的标准", "The standards behind this site")}</h2>
      <ol class="ov-standards">${overviewStandards.map(([name, text]) => `<li><b>${pick(name)}</b><span>${pick(text)}</span></li>`).join("")}</ol>
      <p>${L(
        '“洞见”和“难题”的分法借鉴了 <a class="text-link" href="https://arxiv.org/abs/2611.40962" target="_blank" rel="noopener noreferrer">InsightPro</a>（2026 年预印本）：洞见要写明为什么有效、在什么条件下成立，难题要写明障碍和现有方法的局限，两者都能查到来源。以上标准由本站参照它写成。分组、命名和“主线”是本站的归纳，不是这些论文的原话。“反复出现”指站内至少 6 个里程碑用到它，不代表它更正确；“仍然难的”说的是所链接的方法，不表示至今没有人解决。',
        'The split into insights and problems follows <a class="text-link" href="https://arxiv.org/abs/2611.40962" target="_blank" rel="noopener noreferrer">InsightPro</a> (a 2026 preprint): an insight states why something works and when it holds, a problem states the obstacle and the limits of existing methods, and both can be traced to sources. The standards above are this site\'s own, written with it as a model. The grouping, the names and the “one thread” are this site\'s own summary, not the words of the papers. “Recurring” means at least 6 milestones here use the insight, not that it is more correct. “What stays hard” describes the linked methods and does not mean that nobody has solved it.')}</p>
    </section>
  </article>`;
  mountOverviewMap(main);
}
