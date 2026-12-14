"use strict";

/*
 * Introduction · Why compress? — a storage-pressure monitor.
 * Numbers, facts and dated news only. Every figure links to its source (checked 2026-12-14).
 */

(() => {
  // Sectors: "global" is neutral gray; the rest follow the categorical palette's fixed order (colors in style.css).
  const sectors = {
    global: ["全球总量", "Global totals"],
    ai: ["AI 与机器学习", "AI & machine learning"],
    climate: ["气象与气候", "Weather & climate"],
    eo: ["遥感与对地观测", "Remote sensing"],
    physics: ["物理与天文", "Physics & astronomy"],
    life: ["生命科学", "Life sciences"],
    web: ["网络、图书馆与个人云", "Web, libraries & consumer cloud"],
    hardware: ["存储硬件市场", "Storage hardware market"],
  };

  const IDC26 = "https://www.idc.com/resource-center/blog/beyond-the-prompt-the-hidden-data-and-storage-implications-of-generative-ai/";
  const SEAGATE26 = "https://s24.q4cdn.com/101481333/files/doc_financials/2026/q4/STX-US-CORRECTED-TRANSCRIPT-Seagate-Technology-Holdings-PlcSTXUS-Q4-2026-Earnings-Call-28-ET-PM-27-07-2026-2026-07-27-0.pdf";
  const ECMWF26 = "https://www.ecmwf.int/en/about/media-centre/focus/2026/mars-exabyte-scale-meteorological-data";
  const NASA26 = "https://www.earthdata.nasa.gov/about/data-metrics";
  const IA26 = "https://www.digitalpreservation.gov/meetings/DSA2026/0117_jonah_edwards_ia_dsa_2026.pdf";
  const RUBIN = "https://www6.slac.stanford.edu/news/2025-06-23-ever-changing-universe-revealed-first-imagery-nsf-doe-vera-c-rubin-observatory";
  const CERN_TAPE = "https://home.cern/cern-hits-one-exabyte-stored-experimental-data-lhc/";

  // Headline gauges.
  const kpis = [
    { value: "274.4 ZB", label: ["2026 年全球产生的数据", "Data generated worldwide, 2026"], src: "IDC · 2026-11", url: IDC26 },
    { value: "≈13 ZB", label: ["2026 年全球已装机存储容量", "Installed storage capacity worldwide, 2026"], src: "IDC · 2026-11", url: IDC26 },
    { value: "< 2%", label: ["2020 年产生的数据中留存到 2021 年的比例", "Share of 2020's data still stored in 2021"], src: "IDC · 2021-03",
      url: "https://www.businesswire.com/news/home/20210324005175/en" },
    { value: "2028", label: ["希捷大容量硬盘产能已分配到的年份", "Year Seagate's high-capacity drive output is allocated into"], src: "Seagate · 2026-07", url: SEAGATE26 },
    { value: "+85–90%", label: ["2026 年一季度闪存价格环比涨幅（预测）", "Flash-memory price rise, Q1 2026 over Q4 2025 (forecast)"], src: "TrendForce · 2026-03",
      url: "https://www.trendforce.com/presscenter/news/20260303-12943.html" },
    { value: "77%", label: ["2026 年底视频占移动数据流量的比例", "Video's share of mobile data traffic, end of 2026"], src: "Ericsson · 2026-11",
      url: "https://www.ericsson.com/en/reports-and-papers/mobility-report/dataforecasts/mobile-traffic-update" },
  ];

  // Who holds the data: published archive sizes, in PB (1 PB = 1,000 TB).
  const holdings = [
    { pb: 1000, shown: "≈1 EB", sector: "climate", name: ["ECMWF 气象档案 MARS", "ECMWF weather archive (MARS)"], asOf: "2026-03", note: ["“艾字节级”", "“exabyte-scale”"], url: ECMWF26 },
    { pb: 1000, shown: "1 EB", sector: "physics", name: ["CERN 大型强子对撞机实验数据", "CERN LHC experimental data"], asOf: "2025-12", note: ["约 60,000 盘磁带", "≈60,000 tapes"], url: CERN_TAPE },
    { pb: 225.7, shown: "225.7 PB", sector: "eo", name: ["NASA 地球科学档案 EOSDIS", "NASA Earth science archive (EOSDIS)"], asOf: "2026-09", note: ["云上 152.1 PB", "152.1 PB in the cloud"], url: NASA26 },
    { pb: 210, shown: "210 PB", sector: "web", name: ["互联网档案馆（去重后）", "Internet Archive (unique data)"], asOf: "2025-12", note: ["湾区数据中心原始容量超过 400 PB", "> 400 PB raw capacity (Bay Area)"], url: IA26 },
    { pb: 125, shown: "> 125 PB", sector: "eo", name: ["Vantor（原 Maxar）卫星影像", "Vantor (ex-Maxar) satellite imagery"], asOf: "2026-02", note: ["1999 年至今", "since 1999"], url: "https://science.nasa.gov/science-research/earth-science/vantor-archive-imagery-added-to-satellite-data-explorer/" },
    { pb: 123, shown: "123 PB", sector: "life", name: ["EMBL-EBI 生物数据", "EMBL-EBI biological data"], asOf: "2024-12", note: ["2024 年新增超过 16 PB", "> 16 PB deposited in 2024"], url: "https://academic.oup.com/nar/article/54/D1/D10/8322703" },
    { pb: 78, shown: "78 PB", sector: "eo", name: ["哥白尼 Sentinel 卫星档案", "Copernicus Sentinel archive"], asOf: "2024-12", note: ["欧盟 / 欧空局", "EU / ESA"], url: "https://dataspace.copernicus.eu/node/2872" },
    { pb: 60, shown: "60 PB", sector: "climate", name: ["NOAA 环境信息中心 NCEI", "NOAA NCEI environmental archive"], asOf: "2026-12", note: ["含备份", "with backup"], url: "https://ncei.noaa.gov/about" },
    { pb: 43, shown: "> 43 PB", sector: "life", name: ["NCBI 测序数据库 SRA", "NCBI Sequence Read Archive"], asOf: "2021-05", note: ["DNA 测序数据", "DNA sequencing data"], url: "https://ncbiinsights.ncbi.nlm.nih.gov/2021/05/27/nih-open-access-cloud-sra/" },
    { pb: 33.4, shown: "33.4 PB", sector: "web", name: ["美国国会图书馆数字保存库", "Library of Congress preservation store"], asOf: "2026-03", note: ["12.5 亿个对象", "1.25 billion objects"], url: "https://www.digitalpreservation.gov/meetings/DSA2026/0101_0102_watts_barr_DSA2026-LOC.pdf" },
    { pb: 30, shown: "> 30 PB", sector: "ai", name: ["Hugging Face 模型与数据集仓库", "Hugging Face Hub"], asOf: "2024-11", note: ["模型与数据集", "models and datasets"], url: "https://huggingface.co/blog/from-files-to-chunks" },
    { pb: 16, shown: "16 PB", sector: "climate", name: ["CMIP6 气候模式输出", "CMIP6 climate-model output"], asOf: "2025-11", note: ["IPCC 报告所用的模拟", "the runs behind IPCC reports"], url: "https://gmd.copernicus.org/articles/19/8977/2026/" },
    { pb: 11.3, shown: "> 10 PiB", sector: "ai", name: ["Common Crawl 网页语料", "Common Crawl web corpus"], asOf: "2026-12", note: ["2019–23 年 47 个大模型中至少 64% 用它训练", "used by ≥ 64% of 47 LLMs studied (2019–23)"], url: "https://commoncrawl.org/about" },
    { pb: 9, shown: "9 PB", sector: "climate", name: ["NCAR 研究数据档案 GDEX", "NCAR research data archive (GDEX)"], asOf: "2025-09", note: ["原 Research Data Archive", "formerly the Research Data Archive"], url: "https://commons.ucar.edu/discussion/a-major-milestone-for-nsf-ncar-the-gdex-transition-is-complete" },
    { pb: 1.18, shown: "1.18 PB", sector: "web", name: ["维基共享资源（维基百科的媒体库）", "Wikimedia Commons (Wikipedia's media)"], asOf: "2026-12", note: ["1.51 亿个文件", "151 million files"], url: "https://commons.wikimedia.org/wiki/Special:MediaStatistics" },
  ];

  // How fast it fills: published intake rates, TB per day.
  const intake = [
    { tb: 4300, shown: "4,300 TB", sector: "web", name: ["Gmail + Drive + Google Photos", "Gmail + Drive + Google Photos"], asOf: "2020-11", url: "https://blog.google/products/photos/storage-policy-update/" },
    { tb: 480, shown: "480 TB", sector: "climate", name: ["ECMWF 气象档案", "ECMWF weather archive"], asOf: "2026-03", url: ECMWF26 },
    { tb: 174, shown: "174 TB", sector: "eo", name: ["NASA 地球科学档案", "NASA Earth science archive"], asOf: "2026-09", url: NASA26 },
    { tb: 123, shown: "123 TB", sector: "web", name: ["互联网档案馆", "Internet Archive"], asOf: "2025", url: IA26 },
    { tb: 80, shown: "80 TB", sector: "eo", name: ["NISAR 雷达卫星", "NISAR radar satellite"], asOf: "2025-07", url: "https://www.jpl.nasa.gov/press-kits/nisar/" },
    { tb: 20, shown: "20 TB", sector: "physics", name: ["鲁宾天文台（每晚）", "Rubin Observatory (per night)"], asOf: "2025-06", url: RUBIN },
  ];

  // Dated news, oldest first. fig = the headline number.
  const news = [
    { date: "2018-11-01", img: "https://c1.staticflickr.com/5/4385/36270211363_ba4a3f7c96_b.jpg",
      sector: "web", org: "Flickr", fig: "1 TB → 1,000",
      text: ["免费账户从 1 TB 空间改为最多 1,000 张照片；称存储数百亿张照片“贵得惊人”。", "Free accounts cut from 1 TB to 1,000 photos; storing tens of billions of photos called “staggeringly expensive”."],
      url: "https://blog.flickr.net/en/2018/11/01/changing-flickr-free-accounts-1000-photos/" },
    { date: "2019-04-10", img: "https://news.mit.edu/sites/default/files/images/201904/01-eso1907a.jpg",
      sector: "physics", org: "Event Horizon Telescope", fig: "≈350 TB/day",
      text: ["第一张黑洞照片：每台望远镜每天记录约 350 TB 到硬盘上，硬盘用飞机运回，因为比网络传输快得多。", "First black-hole image: each telescope recorded ≈350 TB a day to hard drives, which were flown home because that beat sending the data over the internet."],
      url: "https://news.mit.edu/2019/mit-haystack-first-image-black-hole-0410" },
    { date: "2020-02-24", img: "https://ncbiinsights.ncbi.nlm.nih.gov/wp-content/uploads/2021/05/iStock-1126214325.jpg",
      sector: "life", org: "NIH / NCBI", fig: "> 14 PB",
      text: ["测序数据库 SRA 全部迁到 Google Cloud 和 AWS，已迁移超过 14 PB。", "The Sequence Read Archive moved entirely to Google Cloud and AWS: more than 14 PB moved."],
      url: "https://datascience.nih.gov/news/all-sra-data-now-available-in-the-cloud" },
    { date: "2020-03-03", sector: "eo", org: "NASA OIG", fig: "32 → 247 PB",
      text: ["NASA 监察长报告：地球科学档案将从 32 PB（2019 财年）涨到约 247 PB（2025 财年），云端下载费用可能被低估。", "NASA's Inspector General: the Earth science archive would grow from 32 PB (FY2019) to ≈247 PB (FY2025); cloud egress costs may be underestimated."],
      url: "https://oig.nasa.gov/docs/IG-20-011.pdf" },
    { date: "2020-11-11", sector: "web", org: "Google", fig: "4.3M GB/day",
      text: ["Google Photos 结束无限免费备份（2021-06-01 生效）；Gmail、Drive、Photos 每天新增超过 430 万 GB。", "Google Photos ended unlimited free backup (from 2021-06-01); Gmail, Drive and Photos were taking in over 4.3 million GB a day."],
      url: "https://blog.google/products/photos/storage-policy-update/" },
    { date: "2021-02-17", sector: "web", org: "Google Workspace for Education", fig: "∞ → 100 TB",
      text: ["学校和大学的无限免费存储改为每个机构共享 100 TB。", "Unlimited free storage for schools and universities replaced by 100 TB pooled per institution."],
      url: "https://workspaceupdates.googleblog.com/2021/02/introducing-google-workspace-for-education.html" },
    { date: "2021-03-24", sector: "global", org: "IDC", fig: "64.2 ZB · < 2%",
      text: ["2020 年全球产生或复制 64.2 ZB 数据，不到 2% 留存到 2021 年；全球装机存储容量 6.7 ZB。", "64.2 ZB created or replicated in 2020; less than 2% kept into 2021; installed storage worldwide 6.7 ZB."],
      url: "https://www.businesswire.com/news/home/20210324005175/en" },
    { date: "2021-10-01", img: "https://cisl.ucar.edu/sites/default/files/styles/extra_large/public/2021-10/NCAR-hpss-full-res.jpg?itok=FBNLFh0q",
      sector: "climate", org: "NCAR", fig: "> 93 PB",
      text: ["NCAR 关停 HPSS 磁带档案（峰值超过 93 PB、3 亿个文件）；用户须在此前自行迁走数据。", "NCAR powered off its HPSS tape archive (peak >93 PB, 300 million files); users had to move their data off first."],
      url: "https://cisl.ucar.edu/news/the-end-of-archive-ncar-powers-hpss" },
    { date: "2021-10-13", img: "https://d2pn8kiwq2w21t.cloudfront.net/original_images/1_-_city_lights_namerica_8k.jpg",
      sector: "eo", org: "NASA JPL", fig: "100 TB/day",
      text: ["SWOT 和 NISAR 两颗卫星每天合计约 100 TB；JPL 机房装不下，数据改存云端。", "SWOT and NISAR would produce ≈100 TB a day combined; JPL lacked server space, so the data went to the cloud."],
      url: "https://www.jpl.nasa.gov/news/nasa-turns-to-the-cloud-for-help-with-next-generation-earth-missions" },
    { date: "2022-12-15", img: "https://ncbiinsights.ncbi.nlm.nih.gov/wp-content/uploads/2022/11/SRA_Storage_Model-1-e1671036235553.png",
      sector: "life", org: "NCBI", fig: "SRA Lite",
      text: ["为降低存储成本，SRA 默认改为精简格式 SRA Lite（去掉逐碱基质量分数），原始提交文件改从冷存储提供。", "To cut storage costs, SRA switched its default to the smaller SRA Lite format (per-base quality scores dropped); original submitted files are served from cold storage."],
      url: "https://ncbiinsights.ncbi.nlm.nih.gov/2022/12/15/sra-data-distribution/" },
    { date: "2023-08-24", sector: "web", org: "Dropbox", fig: "∞ → 15 TB",
      text: ["Advanced 套餐取消无限存储，改为 3 人共享 15 TB、每加 1 人 5 TB；部分用户曾用来挖 Chia 币和转售空间。", "Advanced plan ended unlimited storage: 15 TB for 3 licences plus 5 TB per extra licence; some users had been mining Chia or reselling space."],
      url: "https://blog.dropbox.com/topics/product/updates-to-our-storage-policy-on-dropbox-advanced" },
    { date: "2023-09-29", img: "https://home.cern/wp-content/uploads/2026/04/Exabyte1.png.webp",
      sector: "physics", org: "CERN", fig: "1 EB disk",
      text: ["CERN 的 EOS 磁盘存储突破 1 EB（100 万 TB），用了 111,000 块设备。", "CERN's EOS disk storage passed 1 EB (one million TB) across 111,000 devices."],
      url: "https://home.cern/exabyte-disk-storage-cern/" },
    { date: "2024-06-05", img: "https://acxngcvroo.cloudimg.io/v7/https://content.embl.org/sites/default/files/06-2024/2024-FIRE-technical-paper-1000x600-v3.jpg?w=600&h=360",
      sector: "life", org: "EMBL-EBI", fig: "100 PB",
      text: ["FIRE 档案突破 100 PB：2012 年 1 PB，2016 年 10 PB，2018 年 20 PB。", "FIRE archive passed 100 PB: 1 PB in 2012, 10 PB in 2016, 20 PB in 2018."],
      url: "https://www.ebi.ac.uk/about/news/technology-and-innovation/fire-archive-100-petabytes" },
    { date: "2024-08-08", img: "https://huggingface.co/blog/assets/xethub-joins-hf/thumbnail.png",
      sector: "ai", org: "Hugging Face", fig: "12 PB",
      text: ["收购 XetHub 以替换 Git LFS 存储后端；当时仓库有 12 PB、2.8 亿个文件。改 10 GB 文件里的一行，就要重传整整 10 GB。", "Acquired XetHub to replace its Git LFS backend; the Hub held 12 PB in 280 million files. Changing one row of a 10 GB file meant re-uploading all 10 GB."],
      url: "https://huggingface.co/blog/xethub-joins-hf" },
    { date: "2024-11-20", img: "https://huggingface.co/blog/assets/from-files-to-chunks/thumbnail.png",
      sector: "ai", org: "Hugging Face", fig: "> 30 PB",
      text: ["仓库超过 30 PB；微调模型和检查点之间有 30–85% 的重复，计划按数据块去重。", "Hub passed 30 PB; fine-tuned models and checkpoints were 30–85% duplicate, so it planned chunk-level deduplication."],
      url: "https://huggingface.co/blog/from-files-to-chunks" },
    { date: "2024-12-10", sector: "ai", org: "Hugging Face", fig: "100 GB / 1 TB",
      text: ["私有存储设上限：免费账户 100 GB，付费账户 1 TB，超出收费。", "Private storage capped: 100 GB for free accounts, 1 TB for paid accounts, billed above that."],
      url: "https://huggingface.co/posts/julien-c/388331843225875" },
    { date: "2025-02-19", img: "https://techcrunch.com/wp-content/uploads/2022/02/GettyImages-1037023406.jpeg?resize=600,400",
      sector: "web", org: "Twitch", fig: "100 h",
      text: ["每个频道的精彩片段和上传视频限 100 小时，理由是存储成本高；超出部分自动删除观看最少的。", "Highlights and uploads capped at 100 hours per channel because storage is costly; least-viewed content over the cap deleted automatically."],
      url: "https://techcrunch.com/2025/02/20/twitch-caps-streamers-storage-at-100-hours-of-highlights-and-uploads" },
    { date: "2025-06-23", img: "https://www6.slac.stanford.edu/sites/default/files/styles/extra_large_card/public/2025-06/lm4-Trifid-4k%20%281%29.png?h=12c8a5da&itok=TpoS-ibA",
      sector: "physics", org: "Vera C. Rubin Observatory", fig: "500 PB",
      text: ["发布首批图像：10 年巡天每晚约 20 TB，总计约 500 PB。", "First images released: the 10-year survey will take ≈20 TB a night, ≈500 PB in total."],
      url: RUBIN },
    { date: "2025-07-15", img: "https://huggingface.co/blog/assets/migrating-the-hub-to-xet/thumbnail.png",
      sector: "ai", org: "Hugging Face", fig: "20 PB",
      text: ["6 个月内把 50 万个仓库、约 20 PB 从 Git LFS 迁到 Xet；单个上传者就占 6.1 PB。", "Moved ≈20 PB in 500,000 repos from Git LFS to Xet in six months; a single uploader accounted for 6.1 PB."],
      url: "https://huggingface.co/blog/migrating-the-hub-to-xet" },
    { date: "2025-07-30", img: "https://d2pn8kiwq2w21t.cloudfront.net/original_images/Nisar-Artwork-v4.jpg",
      sector: "eo", org: "NASA–ISRO NISAR", fig: "≈100 PB",
      text: ["NISAR 雷达卫星发射：每天约 80 TB，3 年主任务约 100 PB。", "NISAR radar satellite launched: ≈80 TB a day, ≈100 PB over its 3-year prime mission."],
      url: "https://www.jpl.nasa.gov/press-kits/nisar/" },
    { date: "2025-10-22", img: "https://blog.archive.org/wp-content/uploads/2025/10/2025-10-22-Internet-Archive-1-Trillion-web-pages-919.jpg",
      sector: "web", org: "Internet Archive", fig: "1 trillion",
      text: ["互联网档案馆庆祝 Wayback Machine 存档网页突破 1 万亿个。", "The Internet Archive celebrated the Wayback Machine passing 1 trillion archived web pages."],
      url: "https://blog.archive.org/2025/10/31/one-trillion-web-pages-archived-internet-archive-celebrates-a-civilization-scale-milestone/" },
    { date: "2025-12-03", sector: "hardware", org: "Micron", fig: "29 years",
      text: ["美光退出做了 29 年的 Crucial 消费级内存和 SSD 业务，产能转供数据中心，理由是 AI 带来的需求激增。", "Micron exited its 29-year-old Crucial consumer memory and SSD business to supply data centers, citing an AI-driven surge in demand."],
      url: "https://micron.gcs-web.com/node/49841" },
    { date: "2025-12-16", img: "https://eos.org/wp-content/uploads/2025/12/imagegallery_28800crop.png",
      sector: "climate", org: "NCAR", fig: "NCAR",
      text: ["白宫预算办公室宣布将拆分美国国家大气研究中心 NCAR；NSF 随后考虑把其怀俄明超算中心（Derecho 超算所在地）移交他方运营。", "The White House budget office announced it would break up NCAR; NSF then explored handing its Wyoming supercomputing center (home of Derecho) to another operator."],
      url: "https://eos.org/research-and-developments/trump-administration-plans-to-break-up-ncar" },
    { date: "2025-12-17", img: "https://home.cern/wp-content/uploads/2026/04/Data-Centre-GIF_1-1_3-1.gif",
      sector: "physics", org: "CERN", fig: "1 EB tape",
      text: ["LHC 实验数据存满 1 EB，约 60,000 盘磁带；CERN 说这只是未来十年所需的十分之一。", "LHC data reached 1 EB on ≈60,000 tapes; CERN says that is only a tenth of what it must store in the next decade."],
      url: CERN_TAPE },
    { date: "2026-01-29", sector: "hardware", org: "Western Digital", fig: "Sold out 2026",
      text: ["西部数据：2026 年产能“基本卖完”；当季出货 215 EB 硬盘，同比 +22%。", "Western Digital “pretty much sold out for calendar ’26”; shipped 215 EB of drives in the quarter, +22% year over year."],
      url: "https://www.fool.com/earnings/call-transcripts/2026/01/30/western-digital-wdc-q2-2026-earnings-transcript/" },
    { date: "2026-03-03", img: "https://img.trendforce.com/News/2026/03/20260303_161733_3.jpg",
      sector: "hardware", org: "TrendForce", fig: "+85–90%",
      text: ["预测 2026 年一季度闪存价格环比上涨 85–90%：AI 服务器的 SSD 需求加上硬盘短缺。", "Forecast flash prices up 85–90% in Q1 2026 over the previous quarter: AI-server SSD demand plus the hard-drive shortage."],
      url: "https://www.trendforce.com/presscenter/news/20260303-12943.html" },
    { date: "2026-03-09", sector: "web", org: "Library of Congress", fig: "33.4 PB",
      text: ["数字保存库 12.5 亿个对象、33.4 PB（单份），预计今后每年增长约 13%（目前 7%）；新建起步 40 PB 的磁带系统。", "Preservation store: 1.25 billion objects, 33.4 PB (one copy), growth projected at ≈13% a year (7% now); building a new tape system starting at 40 PB."],
      url: "https://www.digitalpreservation.gov/meetings/DSA2026/0101_0102_watts_barr_DSA2026-LOC.pdf" },
    { date: "2026-03-23", img: "https://www.ecmwf.int/sites/default/files/2025-09/ECMWF%20Atos%20high-performance%20computing%20facility.jpg",
      sector: "climate", org: "ECMWF", fig: "480 TB/day",
      text: ["气象档案 MARS 达到艾字节级、6,700 亿个气象场，每天增长约 480 TB；整体复制到商业云“贵得无法承受”。", "MARS archive is exabyte-scale with 670 billion weather fields, growing ≈480 TB a day; replicating it in commercial cloud would be “prohibitively expensive”."],
      url: ECMWF26 },
    { date: "2026-06-01", sector: "climate", org: "UCAR / NCAR", fig: "Injunction",
      text: ["联邦法官颁布初步禁令，暂停把 NCAR 怀俄明超算中心移交出 UCAR。", "A federal judge granted a preliminary injunction blocking transfer of the NCAR-Wyoming Supercomputing Center away from UCAR."],
      url: "https://news.ucar.edu/133071/ucar-statement-order-granting-preliminary-injunction" },
    { date: "2026-07-28", sector: "hardware", org: "Seagate", fig: "→ 2028",
      text: ["希捷：数据中心占出货容量约 90%；大容量硬盘的绝大部分产能已分配到 2028 年。当季出货 218 EB，同比 +34%。", "Seagate: data centers take ≈90% of its shipped capacity; most high-capacity drive output allocated into 2028. Shipped 218 EB in the quarter, +34% year over year."],
      url: SEAGATE26 },
    { date: "2026-09-30", img: "https://earthdata.nasa.gov/s3fs-public/2024-09/earthdata-default-12-th.jpg?VersionId=Pj2cIr8BvlKFST86HOkFfBcdzqvTVrL0",
      sector: "eo", org: "NASA EOSDIS", fig: "225.7 PB",
      text: ["2026 财年地球科学档案 225.7 PB（云上 152.1 PB），平均每天增长 174 TB。", "FY2026 Earth science archive: 225.7 PB (152.1 PB in the cloud), growing 174 TB a day on average."],
      url: NASA26 },
    { date: "2026-11-09", sector: "global", org: "IDC", fig: "274.4 vs 13 ZB",
      text: ["2026 年全球将产生超过 274.4 ZB 数据；装机存储容量约 13 ZB，2030 年超过 26 ZB。", "More than 274.4 ZB of data generated worldwide in 2026; installed storage ≈13 ZB, passing 26 ZB by 2030."],
      url: IDC26 },
  ];

  const swatch = key => `<i class="mon-dot" data-sector="${key}" aria-hidden="true"></i>`;
  const ext = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;

  function bars(rows, value) {
    const max = Math.max(...rows.map(value));
    return `<ol class="mon-bars">${rows.map(row => `
      <li data-sector="${row.sector}">
        <span class="mon-name">${swatch(row.sector)}${ext(row.url, pick(row.name))}<small>${row.asOf}${row.note ? " · " + pick(row.note) : ""}</small></span>
        <span class="mon-track"><span class="mon-fill" style="width:${Math.max(0.6, value(row) / max * 100).toFixed(2)}%"></span></span>
        <b class="mon-value">${row.shown}</b>
      </li>`).join("")}</ol>`;
  }

  function page() {
    const share = 13 / 274.4 * 100;
    let year = "";
    const feed = news.map(item => {
      const y = item.date.slice(0, 4);
      const head = y !== year ? `<li class="mon-year">${(year = y)}</li>` : "";
      return head + `<li class="mon-item" data-sector="${item.sector}">
        <time>${item.date}</time>
        <b class="mon-fig">${item.fig}</b>
        <div><span class="mon-org">${swatch(item.sector)}<b>${esc(item.org)}</b> · ${pick(sectors[item.sector])}</span>
          <p>${pick(item.text)} ${ext(item.url, L("来源", "Source"))}</p></div>
      </li>`;
    }).join("");
    return `
      <div class="monitor" data-monitor>
        <p class="mon-stamp">${L("数据核对于 2026-12-14 · 每个数字都链接到原始来源", "Figures checked 2026-12-14 · every number links to its source")}</p>

        <section class="mon-panel">
          <h2>${L("全局读数", "Global readings")}</h2>
          <div class="mon-kpis">${kpis.map(k => `
            <a class="mon-kpi" href="${k.url}" target="_blank" rel="noopener"><b>${k.value}</b><span>${pick(k.label)}</span><small>${k.src}</small></a>`).join("")}
          </div>
          <div class="mon-meter">
            <div class="mon-meter-head"><span>${L("装机存储 ÷ 当年产生的数据（2026）", "Installed storage ÷ data generated (2026)")}</span><b>13 / 274.4 ZB = ${share.toFixed(1)}%</b></div>
            <div class="mon-meter-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share.toFixed(1)}" aria-label="${L("装机存储占当年产生数据的比例", "Installed storage as a share of data generated")}"><span style="width:${share.toFixed(2)}%"></span></div>
          </div>
        </section>

        <div class="mon-filters" role="group" aria-label="${L("按领域筛选", "Filter by sector")}">
          <button type="button" aria-pressed="true" data-filter="all">${L("全部领域", "All sectors")}</button>
          ${Object.keys(sectors).map(key => `<button type="button" aria-pressed="false" data-filter="${key}">${swatch(key)}${pick(sectors[key])}</button>`).join("")}
        </div>

        <section class="mon-panel">
          <h2>${L("谁在分这块蛋糕：已公布的数据档案规模", "Who holds the cake: published archive sizes")}</h2>
          <p class="mon-axis">PB · 1 PB = 1,000 TB · 1 EB = 1,000 PB</p>
          ${bars(holdings, row => row.pb)}
        </section>

        <section class="mon-panel">
          <h2>${L("灌入速度：每天新增的数据", "Fill rate: new data per day")}</h2>
          <p class="mon-axis">TB / ${L("天", "day")}</p>
          ${bars(intake, row => row.tb)}
        </section>

        <section class="mon-panel">
          <h2>${L("即将到来", "Coming next")}</h2>
          <ul class="mon-coming">
            <li data-sector="physics">${swatch("physics")}<b>10×</b><span>${L("高亮度 LHC 的数据量是现在的 10 倍；CERN 现有 1 EB 只是未来十年所需的约 10%", "High-Luminosity LHC: 10× today's data; CERN's 1 EB is ≈10% of the next decade's need")}</span>${ext(CERN_TAPE, "CERN")}</li>
            <li data-sector="physics">${swatch("physics")}<b>&gt; 700 PB / ${L("年", "yr")}</b><span>${L("平方公里阵列射电望远镜（SKA）每年归档量", "Square Kilometre Array, archived per year")}</span>${ext("https://www.skao.int/en/explore/big-data", "SKAO")}</li>
            <li data-sector="physics">${swatch("physics")}<b>500 PB</b><span>${L("鲁宾天文台 10 年巡天总量", "Rubin Observatory, 10-year survey total")}</span>${ext(RUBIN, "SLAC")}</li>
            <li data-sector="global">${swatch("global")}<b>&gt; 26 ZB</b><span>${L("2030 年全球装机存储容量（IDC 预测）", "Installed storage worldwide in 2030 (IDC forecast)")}</span>${ext(IDC26, "IDC")}</li>
            <li data-sector="hardware">${swatch("hardware")}<b>2027</b><span>${L("TrendForce 预计闪存转为供过于求、价格下跌", "TrendForce expects flash oversupply and falling prices")}</span>${ext("https://www.trendforce.com/presscenter/news/20261119-13314.html", "TrendForce")}</li>
          </ul>
        </section>

        <section class="mon-panel">
          <h2>${L("新闻时间线", "News timeline")}</h2>
          <ol class="mon-feed">${feed}</ol>
        </section>
      </div>`;
  }

  registerModule({
    id: "why-compress",
    part: "intro",
    order: 1,
    track: "foundation",
    title: ["为什么要压缩？", "Why compress?"],
    summary: [
      "存储压力监控：数字、事实和新闻。",
      "A storage-pressure monitor: numbers, facts and news.",
    ],
    page,

    render() {
      // The smoke test and the glossary scan read this.
      return { idea: page() };
    },

    mount(root) {
      const monitor = root.querySelector("[data-monitor]");
      const buttons = [...monitor.querySelectorAll("[data-filter]")];
      monitor.addEventListener("click", event => {
        const button = event.target.closest("[data-filter]");
        if (!button) return;
        const key = button.dataset.filter;
        buttons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        monitor.querySelectorAll(".mon-bars li, .mon-item, .mon-coming li").forEach(el => {
          el.hidden = key !== "all" && el.dataset.sector !== key;
        });
        // Hide a year heading when none of its items is shown.
        monitor.querySelectorAll(".mon-year").forEach(yearEl => {
          let next = yearEl.nextElementSibling, any = false;
          while (next && !next.classList.contains("mon-year")) { if (!next.hidden) any = true; next = next.nextElementSibling; }
          yearEl.hidden = !any;
        });
      });
    },
  });
})();
