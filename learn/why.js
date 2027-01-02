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
    hpc: ["科研超算", "Research computing"],
  };

  // Who owns the data or the money: public bodies, universities and non-profits vs companies.
  const owners = {
    public: ["公共与科研", "Public & research"],
    commercial: ["商业公司", "Commercial"],
  };

  // News kinds: the problem, the build-out answer, and the compression answer.
  const kinds = {
    pressure: ["存储压力", "Pressure"],
    build: ["扩建投资", "Build-out"],
    save: ["压缩节省", "Compression savings"],
  };

  const IDC26 = "https://www.idc.com/resource-center/blog/beyond-the-prompt-the-hidden-data-and-storage-implications-of-generative-ai/";
  const SEAGATE26 = "https://s24.q4cdn.com/101481333/files/doc_financials/2026/q4/STX-US-CORRECTED-TRANSCRIPT-Seagate-Technology-Holdings-PlcSTXUS-Q4-2026-Earnings-Call-28-ET-PM-27-07-2026-2026-07-27-0.pdf";
  const ECMWF26 = "https://www.ecmwf.int/en/about/media-centre/focus/2026/mars-exabyte-scale-meteorological-data";
  const NASA26 = "https://www.earthdata.nasa.gov/about/data-metrics";
  const IA26 = "https://guides.loc.gov/ld.php?content_id=86792382";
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

  const S3 = "https://aws.amazon.com/blogs/storage/aws-named-a-leader-in-idc-marketscape-for-public-cloud-object-storage/";
  const COLOSSUS = "https://cloud.google.com/blog/products/storage-data-transfer/how-colossus-optimizes-data-placement-for-performance";
  const BACKBLAZE = "https://www.backblaze.com/company/about";
  const NETFLIX_DW = "https://trino.io/assets/blog/trino-summit-2024/trino-summit-2024-netflix.pdf";
  const TEMPUS = "https://www.sec.gov/Archives/edgar/data/1717115/000119312526066961/tem-20251231.htm";
  const UBER_LAKE = "https://www.uber.com/blog/apache-hudi-at-uber/";
  const PLANET = "https://breakingdefense.com/2023/09/earths-a-big-world-with-secrets-to-reveal-to-those-who-can-sense-and-make-sense-of-it/";
  const GPHOTOS = "https://blog.google/products/photos/google-photos-10-years-tips-tricks/";
  const SNAP = "https://newsroom.snap.com/2trillion-snaps-in-2025";
  const YOUTUBE = "https://digiday.com/marketing/as-youtube-turns-20-here-are-the-numbers-you-need-to-know";
  const META_STORAGE = "https://engineering.fb.com/2026/07/01/data-infrastructure/metas-ai-storage-blueprint-at-scale/";
  const WAYMO = "https://waymo.com/blog/shorts/safetydata-september26/";
  const PLANET_DAY = "https://www.planet.com/products/planet-imagery/";
  const GE_IMAGING = "https://www.gehealthcare.com/en/about/newsroom/press-releases/ge-healthcare-and-nvidia-reimagine-diagnostic-imaging-with-autonomous-x-ray-and-ultrasound-solutions";
  const DROPBOX_MP = "https://www.infoq.com/articles/dropbox-magic-pocket-exabyte-storage";

  // Who holds the data: published archive sizes, in PB (1 PB = 1,000 TB). Commercial and public together, log scale.
  const holdings = [
    { pb: 100000, shown: "100s of EB", sector: "web", owner: "commercial", name: ["亚马逊 S3 云存储", "Amazon S3 cloud storage"], asOf: "2026-11", note: ["“数百 EB”、超过 700 万亿个对象（条形取下限 100 EB）", "“hundreds of exabytes”, 700+ trillion objects (bar drawn at the 100 EB floor)"], url: S3 },
    { pb: 20000, shown: "> 2 × 10 EB", sector: "web", owner: "commercial", name: ["谷歌 Colossus 最大的两套文件系统", "Google's two largest Colossus file systems"], asOf: "2025-03", note: ["每套都超过 10 EB", "each over 10 EB"], url: COLOSSUS },
    { pb: 6120, shown: "6.12 EB", sector: "web", owner: "commercial", name: ["Backblaze 备份与云存储", "Backblaze backup & cloud storage"], asOf: "2026-12", note: ["官网实时计数器", "live counter on its website"], url: BACKBLAZE },
    { pb: 1000, shown: "> 1 EB", sector: "web", owner: "commercial", name: ["Netflix 数据仓库", "Netflix data warehouse"], asOf: "2024-12", note: ["日志和遥测，不含影片本身", "logs and telemetry, not the films"], url: NETFLIX_DW },
    { pb: 1000, shown: "≈1 EB", sector: "climate", name: ["ECMWF 气象档案 MARS", "ECMWF weather archive (MARS)"], asOf: "2026-03", note: ["“艾字节级”", "“exabyte-scale”"], url: ECMWF26 },
    { pb: 1000, shown: "1 EB", sector: "physics", name: ["CERN 大型强子对撞机实验数据", "CERN LHC experimental data"], asOf: "2025-12", note: ["约 60,000 盘磁带", "≈60,000 tapes"], url: CERN_TAPE },
    { pb: 450, shown: "> 450 PB", sector: "life", owner: "commercial", name: ["Tempus AI 癌症检测与临床数据", "Tempus AI cancer-testing & clinical data"], asOf: "2026-02", note: ["一家公司，约为 EMBL-EBI 的 3.7 倍", "one company, ≈3.7× EMBL-EBI"], url: TEMPUS },
    { pb: 350, shown: "350 PB", sector: "web", owner: "commercial", name: ["Uber 数据湖", "Uber data lake"], asOf: "2026-01", note: ["HDFS 与 Google Cloud Storage", "HDFS and Google Cloud Storage"], url: UBER_LAKE },
    { pb: 225.7, shown: "225.7 PB", sector: "eo", name: ["NASA 地球科学档案 EOSDIS", "NASA Earth science archive (EOSDIS)"], asOf: "2026-09", note: ["云上 152.1 PB", "152.1 PB in the cloud"], url: NASA26 },
    { pb: 210, shown: "210 PB", sector: "web", name: ["互联网档案馆（去重后）", "Internet Archive (unique data)"], asOf: "2025-12", note: ["湾区数据中心原始容量超过 400 PB", "> 400 PB raw capacity (Bay Area)"], url: IA26 },
    { pb: 125, shown: "> 125 PB", sector: "eo", owner: "commercial", name: ["Vantor（原 Maxar）卫星影像", "Vantor (ex-Maxar) satellite imagery"], asOf: "2026-02", note: ["1999 年至今", "since 1999"], url: "https://science.nasa.gov/science-research/earth-science/vantor-archive-imagery-added-to-satellite-data-explorer/" },
    { pb: 50, shown: "> 50 PB", sector: "eo", owner: "commercial", name: ["Planet 卫星影像档案（PlanetScope 等）", "Planet satellite imagery archive (PlanetScope etc.)"], asOf: "2023-09", note: ["赞助文章中引述 Planet 高管", "Planet executive quoted in a sponsored article"], url: PLANET },
    { pb: 123, shown: "123 PB", sector: "life", name: ["EMBL-EBI 生物数据", "EMBL-EBI biological data"], asOf: "2024-12", note: ["2024 年新增超过 16 PB", "> 16 PB deposited in 2024"], url: "https://academic.oup.com/nar/article/54/D1/D10/8322703" },
    { pb: 78, shown: "78 PB", sector: "eo", name: ["哥白尼 Sentinel 卫星档案", "Copernicus Sentinel archive"], asOf: "2024-12", note: ["欧盟 / 欧空局", "EU / ESA"], url: "https://dataspace.copernicus.eu/node/2872" },
    { pb: 60, shown: "60 PB", sector: "climate", name: ["NOAA 环境信息中心 NCEI", "NOAA NCEI environmental archive"], asOf: "2026-12", note: ["含备份", "with backup"], url: "https://ncei.noaa.gov/about" },
    { pb: 43, shown: "> 43 PB", sector: "life", name: ["NCBI 测序数据库 SRA", "NCBI Sequence Read Archive"], asOf: "2021-05", note: ["DNA 测序数据", "DNA sequencing data"], url: "https://ncbiinsights.ncbi.nlm.nih.gov/2021/05/27/nih-open-access-cloud-sra/" },
    { pb: 33.4, shown: "33.4 PB", sector: "web", name: ["美国国会图书馆数字保存库", "Library of Congress preservation store"], asOf: "2026-03", note: ["12.5 亿个对象", "1.25 billion objects"], url: "https://guides.loc.gov/ld.php?content_id=86791977" },
    { pb: 30, shown: "> 30 PB", sector: "ai", owner: "commercial", name: ["Hugging Face 模型与数据集仓库", "Hugging Face Hub"], asOf: "2024-11", note: ["模型与数据集", "models and datasets"], url: "https://huggingface.co/blog/from-files-to-chunks" },
    { pb: 16, shown: "16 PB", sector: "climate", name: ["CMIP6 气候模式输出", "CMIP6 climate-model output"], asOf: "2025-11", note: ["IPCC 报告所用的模拟", "the runs behind IPCC reports"], url: "https://gmd.copernicus.org/articles/19/8977/2026/" },
    { pb: 11.3, shown: "> 10 PiB", sector: "ai", name: ["Common Crawl 网页语料", "Common Crawl web corpus"], asOf: "2026-12", note: ["2019–23 年 47 个大模型中至少 64% 用它训练", "used by ≥ 64% of 47 LLMs studied (2019–23)"], url: "https://commoncrawl.org/about" },
    { pb: 9, shown: "9 PB", sector: "climate", name: ["NCAR 研究数据档案 GDEX", "NCAR research data archive (GDEX)"], asOf: "2025-09", note: ["原 Research Data Archive", "formerly the Research Data Archive"], url: "https://commons.ucar.edu/discussion/a-major-milestone-for-nsf-ncar-the-gdex-transition-is-complete" },
    { pb: 1.18, shown: "1.18 PB", sector: "web", name: ["维基共享资源（维基百科的媒体库）", "Wikimedia Commons (Wikipedia's media)"], asOf: "2026-12", note: ["1.51 亿个文件", "151 million files"], url: "https://commons.wikimedia.org/wiki/Special:MediaStatistics" },
  ];

  // How fast it fills: published intake rates, TB per day.
  const intake = [
    { tb: 10000, shown: "> 10 PB", sector: "web", owner: "commercial", name: ["Netflix 数据仓库", "Netflix data warehouse"], asOf: "2024-12", note: ["日志和遥测", "logs and telemetry"], url: NETFLIX_DW },
    { tb: 10000, shown: "10 PB", sector: "web", owner: "commercial", name: ["Uber 数据湖（接收）", "Uber data lake (ingested)"], asOf: "2026-01", note: ["其中 3 PB 写入", "3 PB of it written"], url: UBER_LAKE },
    { tb: 4300, shown: "4,300 TB", sector: "web", owner: "commercial", name: ["Gmail + Drive + Google Photos", "Gmail + Drive + Google Photos"], asOf: "2020-11", url: "https://blog.google/products/photos/storage-policy-update/" },
    { tb: 480, shown: "480 TB", sector: "climate", name: ["ECMWF 气象档案", "ECMWF weather archive"], asOf: "2026-03", url: ECMWF26 },
    { tb: 174, shown: "174 TB", sector: "eo", name: ["NASA 地球科学档案", "NASA Earth science archive"], asOf: "2026-09", url: NASA26 },
    { tb: 123, shown: "123 TB", sector: "web", name: ["互联网档案馆", "Internet Archive"], asOf: "2025", url: IA26 },
    { tb: 30, shown: "> 30 TB", sector: "eo", owner: "commercial", name: ["Planet 卫星群下传", "Planet constellation downlink"], asOf: "2023-09", url: PLANET },
    { tb: 80, shown: "80 TB", sector: "eo", name: ["NISAR 雷达卫星", "NISAR radar satellite"], asOf: "2025-07", url: "https://www.jpl.nasa.gov/press-kits/nisar/" },
    { tb: 20, shown: "20 TB", sector: "physics", name: ["鲁宾天文台（每晚）", "Rubin Observatory (per night)"], asOf: "2025-06", url: RUBIN },
  ];

  // Commercial scale that no byte chart shows: counts, per-minute rates, fleets.
  const counts = [
    { value: "700T+", sector: "web", label: ["亚马逊 S3 存的对象（文件）数，约合地球上每人 8.5 万个", "Objects (files) in Amazon S3: ≈85,000 for every person on Earth"], src: "AWS · 2026-11", url: S3 },
    { value: "9T+", sector: "web", label: ["Google Photos 里的照片和视频，每人 1,000 多个", "Photos and videos in Google Photos: over 1,000 per person on Earth"], src: "Google · 2025-05", url: GPHOTOS },
    { value: "500 h / min", sector: "web", label: ["每分钟上传到 YouTube 的视频（35% 为 4K）", "Video uploaded to YouTube every minute (35% of it 4K)"], src: ["Digiday 引述 YouTube · 2025-03", "Digiday citing YouTube · 2025-03"], url: YOUTUBE },
    { value: "63,000 / s", sector: "web", label: ["2025 年每秒创作的 Snap（全年近 2 万亿）", "Snaps created per second in 2025 (nearly 2 trillion that year)"], src: "Snap · 2026-03", url: SNAP },
    { value: "100s × EB", sector: "web", label: ["Meta：“数百个艾字节级存储集群”支撑所有产品", "Meta: “hundreds of exabyte-scale storage clusters” behind all its products"], src: "Meta · 2026-07", url: META_STORAGE },
    { value: "600,000+", sector: "web", label: ["Dropbox 自建存储里的硬盘数", "Hard drives in Dropbox's own storage system"], src: "Dropbox / InfoQ · 2023-05", url: DROPBOX_MP },
    { value: "300M km² / day", sector: "eo", label: ["PlanetScope 每天可拍面积，约为全球陆地的两倍", "Area PlanetScope can image per day: ≈2× Earth's land area"], src: "Planet · 2026", url: PLANET_DAY },
    { value: "4.2B / yr", sector: "life", label: ["全球每年的医学影像检查次数", "Medical imaging exams performed worldwide per year"], src: "GE HealthCare · 2025-03", url: GE_IMAGING },
    { value: "270M mi", sector: "ai", label: ["Waymo 全无人驾驶总里程（截至 2026 年 6 月）", "Waymo fully driverless miles, through June 2026"], src: "Waymo · 2026-09", url: WAYMO },
  ];

  // Dated news, oldest first. fig = the headline number.
  const news = [
    { date: "2018-11-01", owner: "commercial", img: "https://c1.staticflickr.com/5/4385/36270211363_ba4a3f7c96_b.jpg",
      sector: "web", org: "Flickr", fig: "1 TB → 1,000",
      text: ["免费账户从 1 TB 空间改为最多 1,000 张照片；称存储数百亿张照片“贵得惊人”。", "Free accounts cut from 1 TB to 1,000 photos; storing tens of billions of photos called “staggeringly expensive”."],
      url: "https://blog.flickr.net/en/2018/11/01/changing-flickr-free-accounts-1000-photos/" },
    { date: "2019-04-10", owner: "public", img: "https://news.mit.edu/sites/default/files/images/201904/01-eso1907a.jpg",
      sector: "physics", org: "Event Horizon Telescope", fig: "≈350 TB/day",
      text: ["第一张黑洞照片：每台望远镜每天记录约 350 TB 到硬盘上，硬盘用飞机运回，因为比网络传输快得多。", "First black-hole image: each telescope recorded ≈350 TB a day to hard drives, which were flown home because that beat sending the data over the internet."],
      url: "https://news.mit.edu/2019/mit-haystack-first-image-black-hole-0410" },
    { date: "2020-02-24", owner: "public", img: "https://ncbiinsights.ncbi.nlm.nih.gov/wp-content/uploads/2021/05/iStock-1126214325.jpg",
      sector: "life", org: "NIH / NCBI", fig: "> 14 PB",
      text: ["测序数据库 SRA 全部迁到 Google Cloud 和 AWS，已迁移超过 14 PB。", "The Sequence Read Archive moved entirely to Google Cloud and AWS: more than 14 PB moved."],
      url: "https://datascience.nih.gov/news/all-sra-data-now-available-in-the-cloud" },
    { date: "2020-03-03", owner: "public", sector: "eo", org: "NASA OIG", fig: "32 → 247 PB",
      text: ["NASA 监察长报告：地球科学档案将从 32 PB（2019 财年）涨到约 247 PB（2025 财年），云端下载费用可能被低估。", "NASA's Inspector General: the Earth science archive would grow from 32 PB (FY2019) to ≈247 PB (FY2025); cloud egress costs may be underestimated."],
      url: "https://oig.nasa.gov/docs/IG-20-011.pdf" },
    { date: "2020-11-11", owner: "commercial", sector: "web", org: "Google", fig: "4.3M GB/day",
      text: ["Google Photos 结束无限免费备份（2021-06-01 生效）；Gmail、Drive、Photos 每天新增超过 430 万 GB。", "Google Photos ended unlimited free backup (from 2021-06-01); Gmail, Drive and Photos were taking in over 4.3 million GB a day."],
      url: "https://blog.google/products/photos/storage-policy-update/" },
    { date: "2021-02-17", owner: "commercial", sector: "web", org: "Google Workspace for Education", fig: "∞ → 100 TB",
      text: ["学校和大学的无限免费存储改为每个机构共享 100 TB。", "Unlimited free storage for schools and universities replaced by 100 TB pooled per institution."],
      url: "https://workspaceupdates.googleblog.com/2021/02/introducing-google-workspace-for-education.html" },
    { date: "2021-03-24", sector: "global", org: "IDC", fig: "64.2 ZB · < 2%",
      text: ["2020 年全球产生或复制 64.2 ZB 数据，不到 2% 留存到 2021 年；全球装机存储容量 6.7 ZB。", "64.2 ZB created or replicated in 2020; less than 2% kept into 2021; installed storage worldwide 6.7 ZB."],
      url: "https://www.businesswire.com/news/home/20210324005175/en" },
    { date: "2021-10-01", owner: "public", img: "https://cisl.ucar.edu/sites/default/files/styles/extra_large/public/2021-10/NCAR-hpss-full-res.jpg?itok=FBNLFh0q",
      sector: "climate", org: "NCAR", fig: "> 93 PB",
      text: ["NCAR 关停 HPSS 磁带档案（峰值超过 93 PB、3 亿个文件）；用户须在此前自行迁走数据。", "NCAR powered off its HPSS tape archive (peak >93 PB, 300 million files); users had to move their data off first."],
      url: "https://cisl.ucar.edu/news/the-end-of-archive-ncar-powers-hpss" },
    { date: "2021-10-13", owner: "public", img: "https://d2pn8kiwq2w21t.cloudfront.net/original_images/1_-_city_lights_namerica_8k.jpg",
      sector: "eo", org: "NASA JPL", fig: "100 TB/day",
      text: ["SWOT 和 NISAR 两颗卫星每天合计约 100 TB；JPL 机房装不下，数据改存云端。", "SWOT and NISAR would produce ≈100 TB a day combined; JPL lacked server space, so the data went to the cloud."],
      url: "https://www.jpl.nasa.gov/news/nasa-turns-to-the-cloud-for-help-with-next-generation-earth-missions" },
    { date: "2022-12-15", kind: "save", owner: "public", img: "https://ncbiinsights.ncbi.nlm.nih.gov/wp-content/uploads/2022/11/SRA_Storage_Model-1-e1671036235553.png",
      sector: "life", org: "NCBI", fig: "−60%",
      text: ["为降低存储成本，NCBI 宣布将在随后一年里把精简格式 SRA Lite（去掉逐碱基质量分数）作为标准格式，原始提交文件改从冷存储提供；典型文件缩小约 60%。", "To cut storage costs, NCBI said the smaller SRA Lite format (per-base quality scores dropped) would become SRA's standard over the following year, with original submitted files served from cold storage. Typical files shrink ≈60%."],
      url: "https://ncbiinsights.ncbi.nlm.nih.gov/2022/12/15/sra-data-distribution/" },
    { date: "2023-08-24", owner: "commercial", sector: "web", org: "Dropbox", fig: "∞ → 15 TB",
      text: ["Advanced 套餐取消无限存储，改为 3 人共享 15 TB、每加 1 人 5 TB；部分用户曾用来挖 Chia 币和转售空间。", "Advanced plan ended unlimited storage: 15 TB for 3 licences plus 5 TB per extra licence; some users had been mining Chia or reselling space."],
      url: "https://blog.dropbox.com/topics/product/updates-to-our-storage-policy-on-dropbox-advanced" },
    { date: "2023-09-29", owner: "public", img: "https://home.cern/wp-content/uploads/2026/04/Exabyte1.png.webp",
      sector: "physics", org: "CERN", fig: "1 EB disk",
      text: ["CERN 的 EOS 磁盘存储突破 1 EB（100 万 TB），用了 111,000 块设备。", "CERN's EOS disk storage passed 1 EB (one million TB) across 111,000 devices."],
      url: "https://home.cern/exabyte-disk-storage-cern/" },
    { date: "2024-06-05", owner: "public", img: "https://acxngcvroo.cloudimg.io/v7/https://content.embl.org/sites/default/files/06-2024/2024-FIRE-technical-paper-1000x600-v3.jpg?w=600&h=360",
      sector: "life", org: "EMBL-EBI", fig: "100 PB",
      text: ["FIRE 档案突破 100 PB：2012 年 1 PB，2016 年 10 PB，2018 年 20 PB。", "FIRE archive passed 100 PB: 1 PB in 2012, 10 PB in 2016, 20 PB in 2018."],
      url: "https://www.ebi.ac.uk/about/news/technology-and-innovation/fire-archive-100-petabytes" },
    { date: "2024-08-08", owner: "commercial", img: "https://huggingface.co/blog/assets/xethub-joins-hf/thumbnail.png",
      sector: "ai", org: "Hugging Face", fig: "12 PB",
      text: ["收购 XetHub 以替换 Git LFS 存储后端；当时仓库有 12 PB、2.8 亿个文件。改 10 GB 文件里的一行，就要重传整整 10 GB。", "Acquired XetHub to replace its Git LFS backend; the Hub held 12 PB in 280 million files. Changing one row of a 10 GB file meant re-uploading all 10 GB."],
      url: "https://huggingface.co/blog/xethub-joins-hf" },
    { date: "2024-11-20", kind: "save", owner: "commercial", img: "https://huggingface.co/blog/assets/from-files-to-chunks/thumbnail.png",
      sector: "ai", org: "Hugging Face", fig: "30–85% dup",
      text: ["仓库超过 30 PB；部分微调模型和许多检查点有 30–85% 的重复，计划按数据块去重：仅 PyTorch 检查点一项预计就能一次省下约 100 TB。", "Hub passed 30 PB; some fine-tuned models and many checkpoints were 30–85% duplicate, so it planned chunk-level deduplication: ≈100 TB saved at once on PyTorch checkpoints alone (projected)."],
      url: "https://huggingface.co/blog/from-files-to-chunks" },
    { date: "2024-12-10", owner: "commercial", sector: "ai", org: "Hugging Face", fig: "100 GB / 1 TB",
      text: ["私有存储设上限：免费账户 100 GB，付费账户 1 TB，超出收费。", "Private storage capped: 100 GB for free accounts, 1 TB for paid accounts, billed above that."],
      url: "https://huggingface.co/posts/julien-c/388331843225875" },
    { date: "2025-02-19", owner: "commercial", img: "https://techcrunch.com/wp-content/uploads/2022/02/GettyImages-1037023406.jpeg?resize=600,400",
      sector: "web", org: "Twitch", fig: "100 h",
      text: ["每个频道的精彩片段和上传视频限 100 小时，理由是存储成本高；超出部分自动删除观看最少的。", "Highlights and uploads capped at 100 hours per channel because storage is costly; least-viewed content over the cap deleted automatically."],
      url: "https://techcrunch.com/2025/02/20/twitch-caps-streamers-storage-at-100-hours-of-highlights-and-uploads" },
    { date: "2025-06-23", owner: "public", img: "https://www6.slac.stanford.edu/sites/default/files/styles/extra_large_card/public/2025-06/lm4-Trifid-4k%20%281%29.png?h=12c8a5da&itok=TpoS-ibA",
      sector: "physics", org: "Vera C. Rubin Observatory", fig: "500 PB",
      text: ["发布首批图像：10 年巡天每晚约 20 TB；加上处理产生的数据，总计约 500 PB。", "First images released: the 10-year survey will take ≈20 TB a night; with processed data, ≈500 PB in total."],
      url: RUBIN },
    { date: "2025-07-15", kind: "save", owner: "commercial", img: "https://huggingface.co/blog/assets/migrating-the-hub-to-xet/thumbnail.png",
      sector: "ai", org: "Hugging Face", fig: "20 PB",
      text: ["6 个月内把 50 万个仓库、约 20 PB 从 Git LFS 迁到 Xet；单个上传者就占 6.1 PB。", "Moved ≈20 PB in 500,000 repos from Git LFS to Xet in six months; a single uploader accounted for 6.1 PB."],
      url: "https://huggingface.co/blog/migrating-the-hub-to-xet" },
    { date: "2025-07-30", owner: "public", img: "https://d2pn8kiwq2w21t.cloudfront.net/original_images/Nisar-Artwork-v4.jpg",
      sector: "eo", org: "NASA–ISRO NISAR", fig: "≈100 PB",
      text: ["NISAR 雷达卫星发射：每天约 80 TB，3 年主任务约 100 PB。", "NISAR radar satellite launched: ≈80 TB a day, ≈100 PB over its 3-year prime mission."],
      url: "https://www.jpl.nasa.gov/press-kits/nisar/" },
    { date: "2025-10-22", owner: "public", img: "https://blog.archive.org/wp-content/uploads/2025/10/2025-10-22-Internet-Archive-1-Trillion-web-pages-919.jpg",
      sector: "web", org: "Internet Archive", fig: "1 trillion",
      text: ["互联网档案馆庆祝 Wayback Machine 存档网页突破 1 万亿个。", "The Internet Archive celebrated the Wayback Machine passing 1 trillion archived web pages."],
      url: "https://blog.archive.org/2025/10/31/one-trillion-web-pages-archived-internet-archive-celebrates-a-civilization-scale-milestone/" },
    { date: "2025-12-03", owner: "commercial", sector: "hardware", org: "Micron", fig: "29 years",
      text: ["美光退出做了 29 年的 Crucial 消费级内存和 SSD 业务，产能转供数据中心，理由是 AI 带来的需求激增。", "Micron exited its 29-year-old Crucial consumer memory and SSD business to supply data centers, citing an AI-driven surge in demand."],
      url: "https://micron.gcs-web.com/node/49841" },
    { date: "2025-12-16", owner: "public", img: "https://eos.org/wp-content/uploads/2025/12/imagegallery_28800crop.png",
      sector: "climate", org: "NCAR", fig: "NCAR",
      text: ["白宫预算办公室宣布将拆分美国国家大气研究中心 NCAR；NSF 随后考虑把其怀俄明超算中心（Derecho 超算所在地）移交他方运营。", "The White House budget office announced it would break up NCAR; NSF then explored handing its Wyoming supercomputing center (home of Derecho) to another operator."],
      url: "https://eos.org/research-and-developments/trump-administration-plans-to-break-up-ncar" },
    { date: "2025-12-17", owner: "public", img: "https://home.cern/wp-content/uploads/2026/04/Data-Centre-GIF_1-1_3-1.gif",
      sector: "physics", org: "CERN", fig: "1 EB tape",
      text: ["LHC 实验数据存满 1 EB，约 60,000 盘磁带；CERN 说这只是未来十年所需的十分之一。", "LHC data reached 1 EB on ≈60,000 tapes; CERN says that is only a tenth of what it must store in the next decade."],
      url: CERN_TAPE },
    { date: "2026-01-29", owner: "commercial", sector: "hardware", org: "Western Digital", fig: "Sold out 2026",
      text: ["西部数据：2026 年产能“基本卖完”；当季出货 215 EB 硬盘，同比 +22%。", "Western Digital “pretty much sold out for calendar ’26”; shipped 215 EB of drives in the quarter, +22% year over year."],
      url: "https://www.fool.com/earnings/call-transcripts/2026/01/30/western-digital-wdc-q2-2026-earnings-transcript/" },
    { date: "2026-03-03", img: "https://img.trendforce.com/News/2026/03/20260303_161733_3.jpg",
      sector: "hardware", org: "TrendForce", fig: "+85–90%",
      text: ["预测 2026 年一季度闪存价格环比上涨 85–90%：AI 服务器的 SSD 需求加上硬盘短缺。", "Forecast flash prices up 85–90% in Q1 2026 over the previous quarter: AI-server SSD demand plus the hard-drive shortage."],
      url: "https://www.trendforce.com/presscenter/news/20260303-12943.html" },
    { date: "2026-03-09", owner: "public", sector: "web", org: "Library of Congress", fig: "33.4 PB",
      text: ["数字保存库 12.5 亿个对象、33.4 PB（单份），预计今后每年增长约 13%（目前 7%）；新建起步 40 PB 的磁带系统。", "Preservation store: 1.25 billion objects, 33.4 PB (one copy), growth projected at ≈13% a year (7% now); building a new tape system starting at 40 PB."],
      url: "https://guides.loc.gov/ld.php?content_id=86791977" },
    { date: "2026-03-23", owner: "public", img: "https://www.ecmwf.int/sites/default/files/2025-09/ECMWF%20Atos%20high-performance%20computing%20facility.jpg",
      sector: "climate", org: "ECMWF", fig: "480 TB/day",
      text: ["气象档案 MARS 达到艾字节级、6,700 亿个气象场，每天增长约 480 TB；整体复制到商业云“贵得无法承受”。", "MARS archive is exabyte-scale with 670 billion weather fields, growing ≈480 TB a day; replicating it in commercial cloud would be “prohibitively expensive”."],
      url: ECMWF26 },
    { date: "2026-06-01", owner: "public", sector: "climate", org: "UCAR / NCAR", fig: "Injunction",
      text: ["联邦法官颁布初步禁令，暂停把 NCAR 怀俄明超算中心移交出 UCAR。", "A federal judge granted a preliminary injunction blocking transfer of the NCAR-Wyoming Supercomputing Center away from UCAR."],
      url: "https://news.ucar.edu/133071/ucar-statement-order-granting-preliminary-injunction" },
    { date: "2026-07-28", owner: "commercial", sector: "hardware", org: "Seagate", fig: "→ 2028",
      text: ["希捷：数据中心占出货容量约 90%；大容量硬盘的绝大部分产能已分配到 2028 年。当季出货 218 EB，同比 +34%。", "Seagate: data centers take ≈90% of its shipped capacity; most high-capacity drive output allocated into 2028. Shipped 218 EB in the quarter, +34% year over year."],
      url: SEAGATE26 },
    { date: "2026-09-30", owner: "public", img: "https://earthdata.nasa.gov/s3fs-public/2024-09/earthdata-default-12-th.jpg?VersionId=Pj2cIr8BvlKFST86HOkFfBcdzqvTVrL0",
      sector: "eo", org: "NASA EOSDIS", fig: "225.7 PB",
      text: ["2026 财年地球科学档案 225.7 PB（云上 152.1 PB），平均每天增长 174 TB。", "FY2026 Earth science archive: 225.7 PB (152.1 PB in the cloud), growing 174 TB a day on average."],
      url: NASA26 },
    { date: "2026-11-09", sector: "global", org: "IDC", fig: "274.4 vs 13 ZB",
      text: ["2026 年全球将产生超过 274.4 ZB 数据；装机存储容量约 13 ZB，2030 年超过 26 ZB。", "More than 274.4 ZB of data generated worldwide in 2026; installed storage ≈13 ZB, passing 26 ZB by 2030."],
      url: IDC26 },
  ];

  // ── The response, part 1: build more. Announced spending, in the currency announced;
  // usd = rough US-dollar equivalent in billions, used only for bar length (log scale).
  const STARGATE = "https://openai.com/index/five-new-stargate-sites/";
  const INVESTAI = "https://ec.europa.eu/commission/presscorner/detail/en/ip_25_467";
  const MSFT26 = "https://www.microsoft.com/en-us/investor/events/fy-2027/earnings-fy-2027-q1";
  const AMZN26 = "https://www.sec.gov/Archives/edgar/data/1018724/000101872426000038/amzn-20260930xex991.htm";
  const GOOG26 = "https://www.investing.com/news/stock-market-news/alphabets-heavy-cloud-spending-drives-biggerthanexpected-cash-burn-4980612";
  const META26 = "https://www.sec.gov/Archives/edgar/data/1326801/000162828026066700/meta-09302026xexhibit991.htm";
  const HYPERION = "https://www.opportunitylouisiana.gov/news/meta-commits-more-than-50-billion-for-north-louisiana-project-becoming-one-of-the-largest-data-centers-in-history";
  const SAMSUNG = "https://www.asiae.co.kr/en/article/2025111618201352354";
  const MICRON_NY = "https://www.theregister.com/2026/01/16/micron_fab_breaks_ground/";
  const HYNIX = "https://koreajoongangdaily.com/business/sk-hynix-board-approves-38b-investment-to-build-two-facilities-for-dram-and-nand-chips/12814527";
  const XAI = "https://www.bisnow.com/news/national/data-center-development/elon-musks-xai-rolls-out-20b-supercomputer-expansion-plan-in-mississippi-132645";
  const METOFFICE = "https://www.metoffice.gov.uk/blog/2026/met-office-completes-world-first-cloud-supercomputing-transformation";
  const ORNL = "https://www.aljazeera.com/economy/2025/10/27/us-dept-of-energy-partners-with-amd-to-build-two-supercomputers-report";
  const EDINBURGH = "https://www.gov.uk/government/news/scotland-to-host-uks-national-supercomputer-as-chancellor-confirms-750-million-investment";
  const JUPITER = "https://www.bmftr.bund.de/SharedDocs/Pressemitteilungen/DE/2025/09/PM-JUPITER.html";
  const HORIZON = "https://news.utexas.edu/2024/07/11/texas-advanced-computing-center-to-lead-groundbreaking-nsf-computing-facility/";
  const CDSE = "https://www.telekom.com/en/newsroom/latest-updates/media-information/2023/1/one-of-the-world-s-largest-data-collection-to-observe-our-planet";
  const EBI_UKRI = "https://www.ebi.ac.uk/about/news/announcements/ukri-funding-supports-embl-ebi-infrastructure-upgrade-in-response-to-increasing-data-demand/";
  const SKA_CA = "https://uvic.ca/research-innovation/office-vpri/announcements/13june24-ska.php";

  const buildout = [
    { usd: 500, shown: "$500B", sector: "ai", owner: "commercial", name: ["Stargate（OpenAI / 软银 / 甲骨文）", "Stargate (OpenAI / SoftBank / Oracle)"], asOf: "2025-09", note: ["4 年、目标 10 GW", "4 years, 10 GW target"], url: STARGATE },
    { usd: 310, shown: "₩450T", sector: "hardware", owner: "commercial", name: ["三星 5 年韩国投资计划", "Samsung 5-year Korea plan"], asOf: "2025-11", note: ["约 3,100 亿美元；含平泽 P5 存储芯片厂（为全部国内投资）", "≈$310B; includes memory fab P5 (all domestic investment)"], url: SAMSUNG },
    { usd: 230, shown: "€200B", sector: "ai", owner: "public", name: ["欧盟 InvestAI", "EU InvestAI"], asOf: "2025-02", note: ["含 200 亿欧元 AI 超级工厂基金", "incl. €20B for AI gigafactories"], url: INVESTAI },
    { usd: 220, shown: "≈$220B", sector: "ai", owner: "commercial", name: ["亚马逊 2026 年资本支出", "Amazon 2026 capex"], asOf: "2026-10", note: ["现金资本支出", "cash capex"], url: AMZN26 },
    { usd: 200, shown: "$195–205B", sector: "ai", owner: "commercial", name: ["Alphabet（谷歌）2026 年资本支出", "Alphabet (Google) 2026 capex"], asOf: "2026-10", note: ["2027 年将“显著增加”", "2027 to “significantly increase”"], url: GOOG26 },
    { usd: 170, shown: "≈$170B", sector: "ai", owner: "commercial", name: ["微软 2026 日历年资本支出", "Microsoft calendar-2026 capex"], asOf: "2026-10", note: ["称内存和存储涨价推高支出", "cites higher memory and storage costs"], url: MSFT26 },
    { usd: 140, shown: "$135–145B", sector: "ai", owner: "commercial", name: ["Meta 2026 年资本支出", "Meta 2026 capex"], asOf: "2026-10", note: ["含融资租赁本金", "incl. finance-lease principal"], url: META26 },
    { usd: 100, shown: "$100B", sector: "hardware", owner: "commercial", name: ["美光纽约超级晶圆厂", "Micron New York megafab"], asOf: "2026-01", note: ["最多 4 座厂、约 20 年；约 2030 年出货", "up to 4 fabs over ≈20 years; output ≈2030"], url: MICRON_NY },
    { usd: 50, shown: "> $50B", sector: "ai", owner: "commercial", name: ["Meta Hyperion 数据中心（路易斯安那）", "Meta Hyperion data center (Louisiana)"], asOf: "2026-07", note: ["5 GW", "5 GW"], url: HYPERION },
    { usd: 38, shown: "₩54T", sector: "hardware", owner: "commercial", name: ["SK 海力士两座新厂", "SK hynix two new fabs"], asOf: "2026-08", note: ["约 380 亿美元；DRAM/HBM + 企业级 SSD 用 NAND", "≈$38B; DRAM/HBM + NAND for enterprise SSDs"], url: HYNIX },
    { usd: 20, shown: "≤ $20B", sector: "ai", owner: "commercial", name: ["xAI 密西西比数据中心", "xAI Mississippi data center"], asOf: "2026-01", note: ["与孟菲斯 Colossus 合计近 2 GW", "≈2 GW with Colossus, Memphis"], url: XAI },
    { usd: 1.6, shown: "£1.2B", sector: "climate", owner: "public", name: ["英国气象局云端超算（10 年）", "UK Met Office cloud supercomputer (10 yr)"], asOf: "2026-11", note: ["档案库 MASS 也迁上云", "MASS archive moved to the cloud too"], url: METOFFICE },
    { usd: 1.0, shown: "$1B", sector: "hpc", owner: "public", name: ["美国能源部橡树岭两台超算", "US DOE Oak Ridge, two supercomputers"], asOf: "2025-10", note: ["Lux 与 Discovery", "Lux and Discovery"], url: ORNL },
    { usd: 1.0, shown: "£750M", sector: "hpc", owner: "public", name: ["英国下一代国家超算（爱丁堡）", "UK next national supercomputer (Edinburgh)"], asOf: "2025-06", note: ["ARCHER2 的继任者", "successor to ARCHER2"], url: EDINBURGH },
    { usd: 0.58, shown: "€500M", sector: "hpc", owner: "public", name: ["欧洲首台百亿亿次超算 JUPITER", "JUPITER, Europe's first exascale system"], asOf: "2025-09", note: ["硬件加运行", "hardware and operation"], url: JUPITER },
    { usd: 0.457, shown: "$457M", sector: "hpc", owner: "public", name: ["NSF Horizon 超算设施（TACC）", "NSF Horizon facility (TACC)"], asOf: "2024-07", note: ["TACC 的磁带档案 Ranch 容量 1 EB", "TACC's Ranch tape archive holds 1 EB"], url: HORIZON },
    { usd: 0.17, shown: "≈€150M", sector: "eo", owner: "public", name: ["哥白尼数据空间（欧空局合同）", "Copernicus Data Space (ESA contract)"], asOf: "2023-01", note: ["6 年；档案从 34 PB 增到 80 PB 以上", "6 years; archive 34 → > 80 PB"], url: CDSE },
    { usd: 0.107, shown: "£80.7M", sector: "life", owner: "public", name: ["EMBL-EBI 基础设施升级（UKRI）", "EMBL-EBI infrastructure upgrade (UKRI)"], asOf: "2023-11", note: ["6 年：存储、网络、计算", "6 years: storage, network, compute"], url: EBI_UKRI },
    { usd: 0.025, shown: "C$34.7M", sector: "physics", owner: "public", name: ["加拿大 SKA 区域数据中心", "Canadian SKA Regional Centre"], asOf: "2024-06", note: ["8 年", "8 years"], url: SKA_CA },
  ];
  const big4 = [220, 200, 170, 140].reduce((a, b) => a + b, 0); // midpoints, $B
  const science = buildout.filter(r => r.owner === "public" && r.usd < 5).reduce((a, r) => a + r.usd, 0);

  // ── The response, part 2: store less. left = bytes after, as % of before (lower is better).
  // grade: measured in production, a paper/benchmark result, or a plan / vendor claim.
  const savings = [
    { left: 100 / 169, shown: "169×", sector: "global", owner: "commercial", lossy: false, grade: "measured", name: ["Uber 日志（CLP）", "Uber logs (CLP)"], how: ["针对日志结构的压缩，压缩后仍可搜索", "log-aware compression, still searchable"], asOf: "2022-09", url: "https://www.uber.com/blog/reducing-logging-cost-by-two-orders-of-magnitude-using-clp/" },
    { left: 100 / 17, shown: "÷17", sector: "climate", owner: "public", lossy: true, grade: "paper", name: ["CAMS 大气数据（比特舍入）", "CAMS atmospheric data (bit-rounding)"], how: ["去掉不含信息的比特，保留 99% 的真实信息；相对 64 位浮点数", "drop bits that carry no information; 99% of real information kept; vs 64-bit floats"], asOf: "2021-11", url: "https://www.nature.com/articles/s43588-021-00156-2" },
    { left: 25, shown: "÷4", sector: "physics", owner: "public", lossy: true, grade: "paper", name: ["LOFAR / SKA-low 射电数据（Dysco）", "LOFAR / SKA-low radio data (Dysco)"], how: ["有损可见度压缩，偏差可忽略", "lossy visibility compression, negligible bias"], asOf: "2024-07", url: "https://arxiv.org/abs/2407.11557" },
    { left: 100 / 3.5, shown: "÷3.5", sector: "ai", owner: "commercial", lossy: true, grade: "claim", name: ["NVIDIA NVFP4 模型权重", "NVIDIA NVFP4 model weights"], how: ["4 比特权重，体积相对 FP16；精度比 FP8 低不超过 1%", "4-bit weights, size vs FP16; accuracy within 1% of FP8"], asOf: "2025-06", url: "https://developer.nvidia.com/blog/introducing-nvfp4-for-efficient-and-accurate-low-precision-inference/" },
    { left: 100 / 3, shown: "3 : 1", sector: "eo", owner: "public", lossy: true, grade: "plan", name: ["Landsat Next 卫星下传（2026 年改组为 Landsat 10）", "Landsat Next downlink (reorganized as Landsat 10 in 2026)"], how: ["近无损 CCSDS 123；Landsat 8/9 无损只有约 1.5 : 1", "near-lossless CCSDS 123; Landsat 8/9 lossless gets ≈1.5 : 1"], asOf: "2025-07", url: "https://ntrs.nasa.gov/citations/20250008078" },
    { left: 40, shown: "−60%", sector: "life", owner: "public", lossy: true, grade: "measured", name: ["NCBI SRA Lite 测序数据", "NCBI SRA Lite sequencing data"], how: ["简化逐碱基质量分数", "simplified per-base quality scores"], asOf: "2022-12", url: "https://www.ncbi.nlm.nih.gov/sra/docs/sra-data-formats/" },
    { left: 40, shown: "−50–70%", sector: "life", owner: "public", lossy: false, grade: "paper", name: ["CRAM 3.1 对比 BAM（基因组比对）", "CRAM 3.1 vs BAM (genome alignments)"], how: ["按数据类型分列存放、各用合适的编码，再加参考序列压缩；Illumina 数据", "each data type stored in its own column with a fitting coder, plus reference-based compression; Illumina data"], asOf: "2022-01", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8896640/" },
    { left: 58, shown: "−42%", sector: "climate", owner: "public", lossy: false, grade: "paper", name: ["ECMWF 预报数据（GRIB2 + CCSDS）", "ECMWF forecast data (GRIB2 + CCSDS)"], how: ["换用 CCSDS/AEC 打包；只算打包一项为 −32%", "CCSDS/AEC packing; −32% from the packing alone"], asOf: "2022-08", url: "https://www.ecmwf.int/en/elibrary/81320-impact-grib-compression-weather-forecast-data-and-data-handling-applications" },
    { left: 64, shown: "−36%", sector: "web", owner: "commercial", lossy: true, grade: "measured", name: ["Netflix AV1 胶片颗粒合成（≥1080p）", "Netflix AV1 film-grain synthesis (≥ 1080p)"], how: ["编码前去颗粒，播放时再合成", "remove grain before encoding, re-create it in the player"], asOf: "2025-07", url: "https://ibc.org/content-management/news/netflix-rolls-out-av1-film-grain-synthesis-for-classic-movies/22018" },
    { left: 65, shown: "−35%", sector: "web", owner: "commercial", lossy: true, grade: "claim", name: ["Google Jpegli（高质量 JPEG）", "Google Jpegli (high-quality JPEG)"], how: ["更好的 JPEG 编码器，旧解码器照样能读", "a better JPEG encoder; old decoders still read it"], asOf: "2024-04", url: "https://opensource.googleblog.com/2024/04/introducing-jpegli-new-jpeg-coding-library.html" },
    { left: 100 * 2 / 3, shown: "−⅓", sector: "web", owner: "commercial", lossy: true, grade: "measured", name: ["Netflix AV1 流媒体", "Netflix AV1 streaming"], how: ["对比 AVC 和 HEVC；AV1 已占约 30% 的播放", "vs AVC and HEVC; AV1 now ≈30% of streaming"], asOf: "2025-12", url: "https://www.tvtechnology.com/news/av1-open-video-codec-now-powers-30-percent-of-netflix-streaming" },
    { left: 67, shown: "−33%", sector: "ai", owner: "commercial", lossy: false, grade: "paper", name: ["ZipNN 模型权重（IBM 研究院）", "ZipNN model weights (IBM Research)"], how: ["利用权重指数分布不均的无损压缩", "lossless, exploits skewed weight exponents"], asOf: "2025-06", url: "https://research.ibm.com/blog/Zip-NN-AI-compression" },
    { left: 77, shown: "−23%", sector: "web", owner: "commercial", lossy: false, grade: "measured", name: ["Google 搜索结果页（压缩字典）", "Google Search pages (compression dictionaries)"], how: ["共享字典的 Brotli，对比普通 Brotli", "shared-dictionary Brotli vs plain Brotli"], asOf: "2025-05", url: "https://developer.chrome.com/blog/search-compression-dictionaries" },
    { left: 78, shown: "−22%", sector: "web", owner: "commercial", lossy: false, grade: "measured", name: ["Dropbox Lepton（已存储的 JPEG）", "Dropbox Lepton (stored JPEGs)"], how: ["逐位还原的 JPEG 再压缩；160 亿张图，省下数 PB", "bit-exact JPEG recompression; 16 billion images, petabytes saved"], asOf: "2016-07", url: "https://dropbox.tech/infrastructure/lepton-image-compression-saving-22-losslessly-from-images-at-15mbs" },
  ];
  const grades = { measured: ["实测", "measured"], paper: ["论文 / 测试", "paper / benchmark"], claim: ["厂商数据", "vendor claim"], plan: ["规划", "planned"] };

  // News cards for the response side.
  const commercialNews = [
    { date: "2023-09-14", owner: "commercial", sector: "eo", org: "Planet Labs", fig: "> 50 PB · 30 TB/day",
      img: "https://breakingdefense.com/wp-content/uploads/sites/13/2023/08/tsel_base_asipovichy_district_mogilev_region_belarus_s115_20230630T051522Z_rgb_2880px_50cm_logo_wm-scaled.jpg",
      text: ["Planet 高管：每天下传超过 30 TB，完整档案超过 50 PB（赞助文章）。卫星群每天可拍约 3 亿平方公里。", "A Planet executive: well over 30 TB downlinked every day into an archive of more than 50 PB (sponsored article). The constellation can image ≈300 million km² a day."],
      url: PLANET },
    { date: "2024-12-12", owner: "commercial", sector: "web", org: "Netflix", fig: "10+ PB/day",
      text: ["Netflix 数据仓库超过 1 EB、每天接收 10 PB 以上；最大的一张表 36 PB。这些是观看日志和遥测，不是影片。", "Netflix's data warehouse passed 1 EB and ingests 10+ PB a day; its largest table is 36 PB. That is viewing logs and telemetry, not the films."],
      url: NETFLIX_DW },
    { date: "2025-03-14", owner: "commercial", sector: "web", org: "YouTube", fig: "500 h / min",
      img: "https://digiday.com/wp-content/uploads/sites/3/2025/02/youtube-revenue-digiday.jpg",
      text: ["YouTube 20 周年：平均每分钟上传 500 小时视频，其中 35% 是 4K。", "YouTube at 20: an average of 500 hours of video uploaded every minute, 35% of it in 4K."],
      url: YOUTUBE },
    { date: "2025-03-18", owner: "commercial", sector: "life", org: "GE HealthCare", fig: "4.2B exams/yr",
      text: ["全球每年约做 42 亿次医学影像检查。", "About 4.2 billion medical imaging exams are performed worldwide each year."],
      url: GE_IMAGING },
    { date: "2025-03-26", owner: "commercial", sector: "web", org: "Google Cloud", fig: "> 10 EB × 2",
      img: "https://storage.googleapis.com/gweb-cloudblog-publish/images/33_-_Storage__Data_Transfer_QsgjqZW.max-2600x2600.jpg",
      text: ["谷歌的 Colossus 有两套文件系统各超过 10 EB，许多套都有数 EB；每套都是 CERN 全部 LHC 数据（1 EB）的 10 倍以上。", "Google runs two Colossus file systems of more than 10 EB each, and many with several EB; each is over 10× CERN's 1 EB of LHC data."],
      url: COLOSSUS },
    { date: "2025-05-28", owner: "commercial", sector: "web", org: "Google Photos", fig: "9T photos",
      img: "https://storage.googleapis.com/gweb-uniblog-publish-prod/images/GooglePhotos-10year-Blog-header.width-1300.png",
      text: ["Google Photos 十周年：每月超过 15 亿人使用，存了超过 9 万亿张照片和视频，相当于地球上每人 1,000 多张。", "Google Photos at ten: more than 1.5 billion monthly users and over 9 trillion photos and videos stored, over 1,000 for every person on Earth."],
      url: GPHOTOS },
    { date: "2026-01-16", owner: "commercial", sector: "web", org: "Uber", fig: "350 PB",
      text: ["Uber 数据湖有 350 PB（逻辑容量），每天接收 10 PB、写入超过 3 PB，约为 EMBL-EBI 全部生物数据的 3 倍。", "Uber's data lake holds 350 logical PB, ingesting 10 PB and writing over 3 PB a day: about 3× all of EMBL-EBI's biological data."],
      url: UBER_LAKE },
    { date: "2026-02-24", owner: "commercial", sector: "life", org: "Tempus AI", fig: "> 450 PB",
      text: ["癌症检测与 AI 公司 Tempus 年报：云上数据超过 450 PB 并持续增长，约为 EMBL-EBI 的 3.7 倍。", "Cancer-testing and AI company Tempus, in its annual report: more than 450 PB in its cloud and growing, ≈3.7× EMBL-EBI."],
      url: TEMPUS },
    { date: "2026-03-24", owner: "commercial", sector: "web", org: "Snap", fig: "2T Snaps",
      img: "https://images.ctfassets.net/o1znirz7lzo4/2Uil5k3WVNRMVXuqbeWeB4/c957f2ff8cbded91af947cb65ff3018d/SENT2025_16x9_No_text.png?q=40&h=512",
      text: ["2025 年用户创作了近 2 万亿条 Snap：每天 55 亿、每秒 6.3 万。", "Nearly 2 trillion Snaps created in 2025: 5.5 billion a day, 63,000 a second."],
      url: SNAP },
    { date: "2026-07-01", owner: "commercial", sector: "web", org: "Meta", fig: "100s × EB",
      img: "https://engineering.fb.com/wp-content/uploads/2026/06/Metas-AI-Storage-Blueprint-at-Scale-Hero-1.png",
      text: ["Meta 运营“数百个艾字节级存储集群”，支撑 Facebook、Instagram、WhatsApp 和 Meta AI 等全部内外部产品。", "Meta operates “hundreds of exabyte-scale storage clusters” behind Facebook, Instagram, WhatsApp, Meta AI and its internal products."],
      url: META_STORAGE },
    { date: "2026-09-24", owner: "commercial", sector: "ai", org: "Waymo", fig: "270M mi",
      img: "https://lh3.googleusercontent.com/e2ykamgoeAtykxn0wK0UbuGIuDwvuoFGyVjVmlf2OHdHSb6BvvGmV74UD6fSq2mtu7DlJQVwaK-ioXkpks8c0BQI3c0SWp0N7Q",
      text: ["截至 2026 年 6 月底，Waymo 全无人驾驶里程超过 2.7 亿英里。", "Waymo passed 270 million fully driverless miles by the end of June 2026."],
      url: WAYMO },
    { date: "2026-11-18", owner: "commercial", sector: "web", org: "Amazon S3", fig: "700T objects",
      img: "https://d2908q01vomqb2.cloudfront.net/e1822db470e60d090affd0956d743cb0e7cdf113/2026/11/18/AWS-named-a-Leader-in-IDC-MarketScape-for-public-cloud-object-storage.png",
      text: ["S3 存有超过 700 万亿个对象、数百 EB 数据，平均每秒超过 2 亿次请求；3 月 20 周年时还是 500 万亿。", "S3 holds more than 700 trillion objects and hundreds of exabytes, averaging over 200 million requests a second; it was 500 trillion at its 20th birthday in March."],
      url: S3 },
    { date: "2026-12", owner: "commercial", sector: "web", org: "Backblaze", fig: "6.12 EB",
      img: "https://cdn.prod.website-files.com/63d32de856f6323a43a277f2/64b1b1605e73b516e5712f82_Backblaze_Social-Card.webp",
      text: ["中型备份公司 Backblaze 官网计数器显示管理着约 6.12 EB 数据，约为 CERN 全部 LHC 数据的 6 倍（2025 年 5 月还是“超过 4 EB”）。", "Mid-size backup company Backblaze's website counter shows ≈6.12 EB under management, about 6× CERN's LHC data (it said “over four exabytes” in May 2025)."],
      url: BACKBLAZE },
  ];

  const buildNews = [
    { date: "2025-01-21", kind: "build", owner: "commercial", sector: "ai", org: "OpenAI / SoftBank / Oracle", fig: "$500B",
      img: "https://images.ctfassets.net/kftzwdyauwt9/clrP0hJbf2oP3r6hiZWWI/db8346afda7d9d2f437c6f8bbae08236/Stargate_Preview_Header_New.png?w=800&h=450&fit=fill",
      text: ["Stargate：4 年在美国投资 5,000 亿美元建 AI 基础设施，目标 10 GW；到 2025 年 9 月已规划近 7 GW、超过 4,000 亿美元。", "Stargate: $500B over four years for US AI infrastructure, 10 GW target; by September 2025 nearly 7 GW and over $400B were planned."],
      url: STARGATE },
    { date: "2025-02-11", kind: "build", owner: "public", sector: "ai", org: "European Commission", fig: "€200B",
      text: ["InvestAI 计划撬动 2,000 亿欧元，其中 200 亿欧元建 AI 超级工厂，每座约 10 万颗最新 AI 芯片。", "InvestAI aims to mobilise €200B, including €20B for AI gigafactories of ≈100,000 latest-generation AI chips each."],
      url: INVESTAI },
    { date: "2025-11-16", kind: "build", owner: "commercial", sector: "hardware", org: "Samsung", fig: "₩450T",
      img: "https://cphoto.asiae.co.kr/listimglink/1/2024122616030867151_1735196588.jpg",
      text: ["三星公布 5 年 450 万亿韩元（约 3,100 亿美元）国内投资计划，开工平泽 P5 存储芯片厂，目标 2028 年全面投产。", "Samsung announced ₩450 trillion (≈$310B) of domestic investment over five years, starting construction of memory fab P5 at Pyeongtaek for full operation in 2028."],
      url: SAMSUNG },
    { date: "2026-01-16", kind: "build", owner: "commercial", sector: "hardware", org: "Micron", fig: "$100B",
      img: "https://image.theregister.com/4094238.jpg?imageId=4094238&width=800&height=455",
      text: ["美光纽约超级晶圆厂动工：约 20 年内最多 4 座厂，约 2030 年首批出货；称美国 DRAM 产量可扩大约 12 倍。", "Micron broke ground on its New York megafab: up to four fabs over ≈20 years, first output ≈2030; says US DRAM output could grow ≈12×."],
      url: MICRON_NY },
    { date: "2026-07-13", kind: "build", owner: "commercial", sector: "ai", org: "Meta", fig: "> $50B · 5 GW",
      text: ["Meta 把路易斯安那 Hyperion 数据中心投资从 100 亿美元提高到 500 亿美元以上：近 1,000 万平方英尺、5 GW IT 容量。", "Meta raised its Hyperion data-center commitment in Louisiana from $10B to more than $50B: nearly 10 million sq ft and 5 GW of IT capacity."],
      url: HYPERION },
    { date: "2026-08-07", kind: "build", owner: "commercial", sector: "hardware", org: "SK hynix", fig: "₩54T",
      img: "https://image.koreajoongangdaily.com/12536781.jpg?imageId=12536781&width=800&height=455",
      text: ["SK 海力士董事会一天内批准约 54 万亿韩元（约 380 亿美元）建两座厂：龙仁 DRAM/HBM 厂和清州企业级 SSD 用 NAND 厂（首个洁净室 2028 年 12 月启用）。", "SK hynix's board approved ≈₩54 trillion (≈$38B) for two fabs in one day: Yongin for DRAM/HBM and Cheongju for enterprise-SSD NAND (first clean room December 2028)."],
      url: HYNIX },
    { date: "2026-09-30", kind: "build", owner: "commercial", sector: "hardware", org: "Micron", fig: "≈$25B / 6 mo",
      text: ["美光 2027 财年上半年资本支出约 250 亿美元；全年支出上调，主要是为了加快洁净室建设；新加坡 NAND 厂 2028 年下半年才出货，闪存供应紧张到 2027–28 年。", "Micron guided ≈$25B of capex for the first half of FY27, and raised the full year mainly to speed up cleanroom construction; its Singapore NAND fab only ships from late 2028, and flash stays supply-constrained through 2027–28."],
      url: "https://s25.q4cdn.com/621799436/files/doc_financials/2026/q4/Q4-FY26-Prepared-Remarks.pdf" },
    { date: "2026-10-28", kind: "build", owner: "commercial", sector: "ai", org: "Microsoft", fig: "≈$170B",
      text: ["微软 2026 日历年资本支出约 1,700 亿美元；称下半财年支出还会加速，原因之一是“内存和存储成本上升”。", "Microsoft put calendar-2026 capex at ≈$170B and said spending would accelerate later in the fiscal year, partly on “higher memory and storage costs”."],
      url: MSFT26 },
    { date: "2026-10-28", kind: "build", owner: "commercial", sector: "ai", org: "Alphabet", fig: "$195–205B",
      text: ["Alphabet 维持 2026 年资本支出 1,950–2,050 亿美元（7 月从 1,800–1,900 亿上调）；2027 年将“显著增加”。", "Alphabet held its 2026 capex guidance at $195–205B (raised from $180–190B in July); 2027 will “significantly increase”."],
      url: GOOG26 },
    { date: "2026-10-29", kind: "build", owner: "commercial", sector: "ai", org: "Amazon", fig: "≈$220B",
      text: ["亚马逊预计 2026 年现金资本支出约 2,200 亿美元；仅三季度就购置了 773 亿美元的设备和不动产。", "Amazon expects ≈$220B of cash capex in 2026; it bought $77.3B of property and equipment in the third quarter alone."],
      url: AMZN26 },
    { date: "2023-01-24", kind: "build", owner: "public", sector: "eo", org: "ESA / T-Systems", fig: "≈€150M",
      img: "https://corporate-media.telekom.com/adobe/assets/urn:aaid:aem:ca1e4080-60b2-4203-abfd-c410cb36193c/as/image.webp?quality=90",
      text: ["哥白尼数据空间 6 年合同约 1.5 亿欧元，负责存储和分发卫星数据；档案将从 34 PB 增至 80 PB 以上。", "A ≈€150M six-year contract to host and serve Copernicus satellite data; the archive grows from 34 PB to more than 80 PB."],
      url: CDSE },
    { date: "2023-11-30", kind: "build", owner: "public", sector: "life", org: "UKRI / EMBL-EBI", fig: "£80.7M",
      img: "https://acxngcvroo.cloudimg.io/v7/https://content.embl.org/sites/default/files/11-2023/UKRI-funding-announcement-1000x600-1.jpg?w=600&h=360",
      text: ["英国研究与创新署 6 年拨款 8,070 万英镑，升级 EMBL-EBI 的存储、网络和计算，以应对不断增长的数据提交。", "UKRI granted £80.7M over six years to upgrade EMBL-EBI's storage, networking and compute for growing data deposits."],
      url: EBI_UKRI },
    { date: "2024-06-03", kind: "build", owner: "public", sector: "physics", org: "Digital Research Alliance of Canada", fig: "C$34.7M",
      text: ["8 年 3,470 万加元，在维多利亚大学建加拿大 SKA 区域数据中心，处理平方公里阵列的数据。", "C$34.7M over eight years for the Canadian SKA Regional Centre at the University of Victoria, to handle Square Kilometre Array data."],
      url: SKA_CA },
    { date: "2024-07-11", kind: "build", owner: "public", sector: "hpc", org: "NSF / TACC", fig: "$457M",
      img: "https://news.utexas.edu/wp-content/uploads/2024/07/DSC_0400-scaled-1.jpg",
      text: ["NSF 首期投入 4.57 亿美元建 Horizon 领先级计算设施；配套的 Ranch 磁带档案容量达 1 EB。", "NSF's initial $457M for the Horizon leadership-class computing facility; its Ranch tape archive has an exabyte of capacity."],
      url: HORIZON },
    { date: "2025-06-11", kind: "build", owner: "public", sector: "hpc", org: "UK Government", fig: "£750M",
      img: "https://assets.publishing.service.gov.uk/media/68485461ddc1cbd280bcb8d0/s960_LTW_ScotlandSupercomputer_govuk.png",
      text: ["英国投入最多 7.5 亿英镑，在爱丁堡建下一代国家超算，接替 ARCHER2。", "The UK committed up to £750M for its next national supercomputer at Edinburgh, successor to ARCHER2."],
      url: EDINBURGH },
    { date: "2025-09-05", kind: "build", owner: "public", sector: "hpc", org: "EuroHPC / Germany", fig: "€500M",
      img: "https://www.eurohpc-ju.europa.eu/sites/default/files/styles/ewcms_metatag_image/public/2025-09/one%20of%20the%20seven%20IT%20rooms%20with%20racks%20of%20the%20JUPITER%20booster.%20Copyright%20Forschungszentrum%20J%C3%BClich%20Sascha%20Kreklau.jpeg?h=e11b6e47&itok=Qqpk1lEE",
      text: ["欧洲首台百亿亿次超算 JUPITER 在于利希启用，硬件加运行共 5 亿欧元。", "JUPITER, Europe's first exascale supercomputer, launched at Jülich: €500M for hardware and operation."],
      url: JUPITER },
    { date: "2025-10-27", kind: "build", owner: "public", sector: "hpc", org: "US DOE / AMD / HPE", fig: "$1B",
      text: ["美国能源部与 AMD、HPE 等合作在橡树岭建两台超算：AI 集群 Lux（2026 年初）和 Frontier 的继任者 Discovery（2028 年）。", "The US Department of Energy partnered with AMD, HPE and others on two Oak Ridge supercomputers: the AI cluster Lux (early 2026) and Frontier's successor Discovery (2028)."],
      url: ORNL },
    { date: "2026-09-28", kind: "build", owner: "public", sector: "eo", org: "ESA", fig: "500 PB by 2035",
      img: "https://apicms.thestar.com.my/uploads/images/2026/09/28/4133903.jpg",
      text: ["欧空局委托 OVHcloud 和 CGI 建“数字对地观测”存储与计算系统；预计 2035 年对地观测数据超过 500 PB。", "ESA hired OVHcloud and CGI to build “Digital EO” storage and compute; it expects more than 500 PB of Earth-observation data by 2035."],
      url: "https://www.thestar.com.my/tech/tech-news/2026/09/28/esa-taps-ovhcloud-cgi-to-build-system-for-earth-observation-data" },
    { date: "2026-11-03", kind: "build", owner: "public", sector: "climate", org: "Met Office / Microsoft", fig: "£1.2B",
      img: "https://www.metoffice.gov.uk/api/images/file/weather-datajpg-1-1024x512.jpg?prefix=images",
      text: ["英国气象局完成向云端超算的迁移（约 180 万核，政府 2020 年宣布 10 年投入至多 12 亿英镑），档案库 MASS 也迁上云以容纳未来增长。", "The Met Office finished moving to a cloud supercomputer (≈1.8M cores; up to £1.2B of government money over ten years, announced in 2020) and moved its MASS archive to the cloud for future growth."],
      url: METOFFICE },
  ];

  const saveNews = [
    { date: "2016-07-14", kind: "save", owner: "commercial", sector: "web", org: "Dropbox", fig: "−22%",
      img: "https://aem.dropbox.com/cms/content/dam/dropbox/tech-blog/en-us/infrastructure/dropbox-tech-infrastructure-1-1200-628.png",
      text: ["Lepton 把 JPEG 无损再压缩 22%，可逐位还原；用在 160 亿张已存图片上，“省下了数 PB”。", "Lepton recompressed JPEGs by 22% losslessly, bit for bit; applied to 16 billion stored images, it “saved Dropbox multiple petabytes”."],
      url: "https://dropbox.tech/infrastructure/lepton-image-compression-saving-22-losslessly-from-images-at-15mbs" },
    { date: "2018-12-19", kind: "save", owner: "commercial", sector: "global", org: "Meta", fig: "−16% / −27%",
      img: "https://engineering.fb.com/wp-content/uploads/2018/12/ZStandard-Hero.jpg",
      text: ["Zstandard 的长距离模式让服务器全量备份缩小 16%、增量备份缩小 27%；压缩率通常比 zlib 好约 30%。", "Zstandard's long-range mode cut full server backups by 16% and diff backups by 27%; ratios typically ≈30% better than zlib."],
      url: "https://engineering.fb.com/2018/12/19/core-infra/zstandard/" },
    { date: "2021-11-25", kind: "save", owner: "public", sector: "climate", org: "Klöwer et al. · ECMWF CAMS", fig: "÷17",
      img: "https://media.springernature.com/m685/springer-static/image/art%3A10.1038%2Fs43588-021-00156-2/MediaObjects/43588_2021_156_Fig1_HTML.png",
      text: ["把不携带真实信息的比特舍掉再无损压缩：研究者把 CAMS 大气数据压到 64 位浮点数的 1/17，保留 99% 的真实信息；四维压缩超过 60 倍。", "Round away bits that carry no real information, then compress losslessly: in this study CAMS atmospheric data came out 17× smaller than 64-bit floats with 99% of real information kept; beyond 60× in four dimensions."],
      url: "https://www.nature.com/articles/s43588-021-00156-2" },
    { date: "2022-08", kind: "save", owner: "public", sector: "climate", org: "ECMWF", fig: "−32% → −42%",
      text: ["技术备忘录 900：GRIB2 改用 CCSDS 打包可让产出数据减少 32%，GRIB1 全部迁到 GRIB2 后减少 42%。", "Technical Memo 900: switching GRIB2 to CCSDS packing would cut data volume by 32%, and by 42% once GRIB1 is fully replaced."],
      url: "https://www.ecmwf.int/en/elibrary/81320-impact-grib-compression-weather-forecast-data-and-data-handling-applications" },
    { date: "2022-09-29", kind: "save", owner: "commercial", sector: "global", org: "Uber", fig: "169×",
      img: "https://tb-static.uber.com/prod/udam-assets/5e9a8304-130a-5d4f-8a34-035f6fe86c6d.png",
      text: ["把 CLP 集成进日志库后，日志总体压缩 169 倍；原来只能保留 3 天，现在全部保留，且不解压就能搜索。", "Building CLP into its logging library compressed logs 169× overall; Uber went from three days of retention to keeping everything, searchable without decompressing."],
      url: "https://www.uber.com/blog/reducing-logging-cost-by-two-orders-of-magnitude-using-clp/" },
    { date: "2024-04-03", kind: "save", owner: "commercial", sector: "web", org: "Google", fig: "−35%",
      img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiDa_aWprUuwxdb9QLGHWUyUy_kkJfNhH4uj-04R3BCpOBk4TcmDCRQLYyWFXu3VqVV9m41R63WlpeGTPzuu1rI6D6LmdTcSLY5mgpwXud-8S2G9b8_CFJvBCux3YZ0QJa7MwCZXIEyb1naPhbN8Mpx2xwMyKZuBK9pQYCizBO_Xf6FzYekhd34EvjWsjk/w1200-h630-p-k-no-nu/OS-New-Library-for-Network-Optimization-social%20%281%29%20%281%29.png",
      text: ["Jpegli：兼容旧解码器的 JPEG 编码库，高质量图像比传统 JPEG 编码器多压缩 35%。", "Jpegli, a JPEG library that old decoders still read, compresses high-quality images 35% more than traditional JPEG encoders."],
      url: "https://opensource.googleblog.com/2024/04/introducing-jpegli-new-jpeg-coding-library.html" },
    { date: "2024-07-16", kind: "save", owner: "public", sector: "physics", org: "LOFAR / SKA-low", fig: "÷4",
      text: ["射电数据用 Dysco 有损压缩可安全缩小约 4 倍，对 21 厘米功率谱的偏差可忽略；作者预计 SKA-low 也能压缩同样倍数。", "Dysco lossy compression can safely shrink radio data ≈4× with insignificant bias to the 21-cm power spectrum; the authors expect the same for SKA-low."],
      url: "https://arxiv.org/abs/2407.11557" },
    { date: "2024-11-28", kind: "save", owner: "public", sector: "physics", org: "CERN ROOT", fig: "−10–50%",
      text: ["新的列式格式 RNTuple 发布：与 TTree 相比，文件通常缩小 10%–50%。", "The new columnar format RNTuple shipped: files are routinely 10–50% smaller than with TTree."],
      url: "https://root.cern.ch/blog/rntuple-binary-format/" },
    { date: "2025-05-14", kind: "save", owner: "commercial", sector: "web", org: "Google Search", fig: "−23%",
      img: "https://developer.chrome.com/static/blog/search-compression-dictionaries/image/thumbnail.png",
      text: ["搜索结果页改用共享字典压缩，所有 Chrome 用户的平均 HTML 体积比普通 Brotli 小 23%；用上字典的响应小近一半。", "Search switched to shared-dictionary compression: average HTML across all Chrome users 23% smaller than plain Brotli; responses that used the dictionary were nearly half the size."],
      url: "https://developer.chrome.com/blog/search-compression-dictionaries" },
    { date: "2025-06-24", kind: "save", owner: "commercial", sector: "ai", org: "NVIDIA", fig: "÷3.5",
      img: "https://developer-blogs.nvidia.com/wp-content/uploads/2025/06/nvidia-blackwell.png",
      text: ["4 比特格式 NVFP4 让模型显存占用比 FP16 小约 3.5 倍、比 FP8 小 1.8 倍，DeepSeek-R1 的精度比 FP8 低不超过 1%。", "The 4-bit NVFP4 format cuts model memory ≈3.5× vs FP16 and 1.8× vs FP8, with DeepSeek-R1's accuracy within 1% of FP8."],
      url: "https://developer.nvidia.com/blog/introducing-nvfp4-for-efficient-and-accurate-low-precision-inference/" },
    { date: "2025-06-30", kind: "save", owner: "commercial", sector: "ai", org: "IBM Research", fig: "−33%",
      img: "https://research.ibm.com/_next/image?url=https%3A%2F%2Fresearch-website-prod-cms-uploads.s3.us.cloud-object-storage.appdomain.cloud%2Fblog_compression_still_Image_4552de3eb6.jpg&w=1200&q=75",
      text: ["ZipNN 无损压缩利用权重指数分布不均，把 BF16 的 Llama、Granite、Mistral 模型缩小 33%。", "ZipNN, lossless compression that exploits skewed weight exponents, shrinks BF16 Llama, Granite and Mistral models by 33%."],
      url: "https://research.ibm.com/blog/Zip-NN-AI-compression" },
    { date: "2025-07-02", kind: "save", owner: "public", sector: "eo", org: "NASA / USGS Landsat Next", fig: "1.5 : 1 → 3 : 1",
      text: ["Landsat 8/9 无损压缩约 1.5 : 1；下一代改用近无损 CCSDS 123 可达约 3 : 1，才能把近 6 倍的数据塞进下行链路。", "Landsat 8/9 compress losslessly at ≈1.5 : 1; near-lossless CCSDS 123 reaches ≈3 : 1, what's needed to fit nearly six times more data into the downlink."],
      url: "https://ntrs.nasa.gov/citations/20250008078" },
    { date: "2025-07-09", kind: "save", owner: "commercial", sector: "web", org: "Netflix", fig: "−36%",
      img: "https://www.ibc.org/files/live/sites/ibc/files/2025/7-July-2025/WC-7July/News/2.%20Netflix%2016.png",
      text: ["AV1 胶片颗粒合成：编码前去掉颗粒、播放时再合成；约 300 部影片 1080p 以上平均码率降 36%。", "AV1 film-grain synthesis: strip grain before encoding and re-create it in the player; across ≈300 titles, average bitrate at 1080p and above fell 36%."],
      url: "https://ibc.org/content-management/news/netflix-rolls-out-av1-film-grain-synthesis-for-classic-movies/22018" },
    { date: "2025-10-06", kind: "save", owner: "commercial", sector: "global", org: "Meta", fig: "×2.06",
      img: "https://engineering.fb.com/wp-content/uploads/2025/10/Introducing-OpenZL-Meta.png",
      text: ["开源格式感知压缩框架 OpenZL：在星表文件上压缩比 2.06 倍，zstd 为 1.31 倍、xz 为 1.64 倍，而且比 zstd 更快。", "Open-sourced OpenZL, format-aware compression: 2.06× on a star-catalogue file vs 1.31× for zstd and 1.64× for xz, and faster than zstd."],
      url: "https://engineering.fb.com/2025/10/06/developer-tools/openzl-open-source-format-aware-compression-framework/" },
    { date: "2025-12-03", kind: "save", owner: "commercial", sector: "web", org: "Netflix", fig: "−⅓",
      img: "https://cdn.mos.cms.futurecdn.net/hXbxsXqsJGnSjFN6zCAZc7-1400-75.jpeg",
      text: ["AV1 已占 Netflix 约 30% 的播放；比 AVC 和 HEVC 少用三分之一带宽，卡顿减少 45%。", "AV1 now carries ≈30% of Netflix streaming, using a third less bandwidth than AVC and HEVC with 45% fewer buffering interruptions."],
      url: "https://www.tvtechnology.com/news/av1-open-video-codec-now-powers-30-percent-of-netflix-streaming" },
    { date: "2026-06-22", kind: "save", owner: "commercial", sector: "web", org: "Meta", fig: "≥ −20%",
      img: "https://engineering.fb.com/wp-content/uploads/2026/06/Meta-AV1-for-RTC-hero.png",
      text: ["视频通话改用 AV1：在中低端手机上测试，同等画质码率比 H.264 至少低 20%。", "AV1 for video calls: in tests on low- and mid-range phones, bitrate at least 20% lower than H.264 at equal quality."],
      url: "https://engineering.fb.com/2026/06/22/video-engineering/adopting-av1-for-real-time-communication-rtc-meta/" },
    { date: "2026-10-06", kind: "save", owner: "commercial", sector: "web", org: "Google Chrome", fig: "−30–50%",
      img: "https://developer.chrome.com/static/blog/jpeg-xl-in-chrome/images/cover.png",
      text: ["Chrome 155 支持 JPEG XL：官方称比 JPEG 压缩率高 30%–50%，并能把现有 JPEG 无损转码。", "Chrome 155 ships JPEG XL, which it says compresses 30–50% better than JPEG and can transcode existing JPEGs losslessly."],
      url: "https://developer.chrome.com/blog/jpeg-xl-in-chrome" },
    { date: "2026-10-20", kind: "save", owner: "public", sector: "climate", org: "ECMWF", fig: "60 / 73",
      text: ["开放数据按每个变量所需的精度打包：73 个变量中 60 个减少比特数，如 2 米气温从每值 12 比特降到 9 比特。", "Open data is now packed to the precision each field needs: 60 of 73 parameters use fewer bits, e.g. 2 m temperature from 12 to 9 bits per value."],
      url: "https://confluence.ecmwf.int/spaces/DAC/pages/738041093/ECMWF+open+data+bits+per+value" },
  ];

  const swatch = key => `<i class="mon-dot" data-sector="${key}" aria-hidden="true"></i>`;
  const ext = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;

  const ownerChip = owner => owner === "commercial" ? `<em class="mon-owner">${L("商业", "Commercial")}</em>` : "";

  // Bars, linear or log-scaled. On a log scale every power of ten gets the same width.
  function bars(rows, value, { log = false } = {}) {
    const max = Math.max(...rows.map(value));
    const min = Math.min(...rows.map(value));
    const lo = log ? Math.log10(min) - 0.35 : 0;
    const width = v => log ? (Math.log10(v) - lo) / (Math.log10(max) - lo) * 100 : v / max * 100;
    return `<ol class="mon-bars${log ? " is-log" : ""}">${rows.map(row => `
      <li data-sector="${row.sector}" data-owner="${row.owner ?? "public"}">
        <span class="mon-name">${swatch(row.sector)}${ext(row.url, pick(row.name))}${ownerChip(row.owner)}<small>${row.asOf}${row.note ? " · " + pick(row.note) : ""}</small></span>
        <span class="mon-track"><span class="mon-fill" style="width:${Math.max(0.6, width(value(row))).toFixed(2)}%"></span></span>
        <b class="mon-value">${row.shown}</b>
      </li>`).join("")}</ol>`;
  }

  // Savings: the bar is what is left after compression; the hatched remainder is what was saved.
  function savingBars(rows) {
    return `<ol class="mon-bars mon-save">${rows.map(row => `
      <li data-sector="${row.sector}" data-owner="${row.owner}">
        <span class="mon-name">${swatch(row.sector)}${ext(row.url, pick(row.name))}${ownerChip(row.owner)}<small>${row.asOf} · ${pick(row.how)}</small>
          <span class="mon-tags"><em class="${row.lossy ? "is-lossy" : "is-lossless"}">${row.lossy ? L("有损", "lossy") : L("无损", "lossless")}</em><em class="is-${row.grade}">${pick(grades[row.grade])}</em></span></span>
        <span class="mon-track" title="${L("剩余", "left")} ${row.left.toFixed(1)}%"><span class="mon-fill" style="width:${Math.max(0.6, row.left).toFixed(2)}%"></span></span>
        <b class="mon-value">${row.shown}</b>
      </li>`).join("")}</ol>`;
  }

  function page() {
    const share = 13 / 274.4 * 100;
    const allNews = [...news, ...commercialNews, ...buildNews, ...saveNews];
    const sciShare = science / big4 * 100;
    // News board: newest first, one card per item, a year banner when the year changes.
    let year = "";
    const board = [...allNews].sort((a, b) => b.date.localeCompare(a.date)).map(item => {
      const y = item.date.slice(0, 4);
      const head = y !== year ? `<li class="mon-year">${(year = y)}</li>` : "";
      const kind = item.kind ?? "pressure";
      const thumb = item.img
        ? `<img src="${item.img}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
        : "";
      return head + `<li class="mon-card" data-sector="${item.sector}" data-kind="${kind}" data-owner="${item.owner ?? "none"}">
        <a class="mon-thumb${item.img ? "" : " is-board"}" href="${item.url}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
          ${thumb}<span class="mon-board"><b>${item.fig}</b><small>${esc(item.org)}</small></span>
          <span class="mon-kind">${pick(kinds[kind])}</span>
        </a>
        <div class="mon-card-body">
          <span class="mon-org">${swatch(item.sector)}<b>${esc(item.org)}</b>${ownerChip(item.owner)}<time datetime="${item.date}">${item.date}</time></span>
          <p>${pick(item.text)}</p>
          ${ext(item.url, L("阅读来源 ↗", "Read the source ↗"))}
        </div>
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

        <div class="mon-filters">
          <span class="mon-seg" role="group" aria-label="${L("按所有者筛选", "Filter by owner")}">
            <button type="button" aria-pressed="true" data-owner-filter="all">${L("全部", "All")}</button>
            ${Object.keys(owners).map(key => `<button type="button" aria-pressed="false" data-owner-filter="${key}">${pick(owners[key])}</button>`).join("")}
          </span>
          <span class="mon-sep" aria-hidden="true"></span>
          <span class="mon-sectors" role="group" aria-label="${L("按领域筛选", "Filter by sector")}">
          <button type="button" aria-pressed="true" data-filter="all">${L("全部领域", "All sectors")}</button>
          ${Object.keys(sectors).map(key => `<button type="button" aria-pressed="false" data-filter="${key}">${swatch(key)}${pick(sectors[key])}</button>`).join("")}
          </span>
        </div>

        <section class="mon-panel">
          <h2>${L("谁在分这块蛋糕：已公布的数据存量（公共与商业）", "Who holds the cake: published data holdings, public and commercial")}</h2>
          <p class="mon-axis">PB · 1 PB = 1,000 TB · 1 EB = 1,000 PB · ${L("对数刻度（每格 10 倍）", "log scale (each step is 10×)")}</p>
          ${bars([...holdings].sort((a, b) => b.pb - a.pb), row => row.pb, { log: true })}
        </section>

        <section class="mon-panel">
          <h2>${L("灌入速度：每天新增的数据", "Fill rate: new data per day")}</h2>
          <p class="mon-axis">TB / ${L("天", "day")} · ${L("对数刻度", "log scale")}</p>
          ${bars([...intake].sort((a, b) => b.tb - a.tb), row => row.tb, { log: true })}
        </section>

        <section class="mon-panel">
          <h2>${L("没有字节数的规模：商业平台的计数", "Scale without a byte count: commercial platforms by the numbers")}</h2>
          <div class="mon-kpis mon-counts">${counts.map(k => `
            <a class="mon-kpi" href="${k.url}" target="_blank" rel="noopener" data-sector="${k.sector}" data-owner="commercial"><b>${k.value}</b><span>${pick(k.label)}</span><small>${swatch(k.sector)}${Array.isArray(k.src) ? pick(k.src) : k.src}</small></a>`).join("")}
          </div>
        </section>

        <section class="mon-panel mon-response">
          <p class="mon-eyebrow" data-kind="build">${L("应对一 · 多建", "Response 1 · Build more")}</p>
          <h2>${L("扩建：已宣布的数据中心、芯片厂和科研设施投资", "Build-out: announced spending on data centers, chip fabs and science facilities")}</h2>
          <div class="mon-kpis">
            <a class="mon-kpi" href="${AMZN26}" target="_blank" rel="noopener"><b>≈ $730B</b><span>${L("亚马逊、谷歌、微软、Meta 2026 年资本支出合计（指引中值）", "Amazon, Alphabet, Microsoft and Meta, combined 2026 capex (guidance midpoints)")}</span><small>${L("四家财报 · 2026-10", "Q3 filings · 2026-10")}</small></a>
            <a class="mon-kpi" href="${STARGATE}" target="_blank" rel="noopener"><b>$500B</b><span>${L("Stargate：4 年、10 GW 的 AI 数据中心计划", "Stargate: a 4-year, 10 GW AI data-center plan")}</span><small>OpenAI · 2025-09</small></a>
            <a class="mon-kpi" href="${HYNIX}" target="_blank" rel="noopener"><b>₩54T</b><span>${L("SK 海力士一天内批准的两座存储芯片新厂", "Two new memory fabs SK hynix approved in one day")}</span><small>SK hynix · 2026-08</small></a>
            <a class="mon-kpi" href="${MSFT26}" target="_blank" rel="noopener"><b>${L("存储涨价", "Storage costs")}</b><span>${L("微软把下半财年支出加速部分归因于内存和存储涨价", "Microsoft attributes part of its spending acceleration to higher memory and storage costs")}</span><small>Microsoft · 2026-10</small></a>
          </div>
          <div class="mon-meter">
            <div class="mon-meter-head"><span>${L("本表 8 个公共科研项目合计 ÷ 四大云厂商一年资本支出", "The 8 public science projects below, combined ÷ one year of Big Four capex")}</span><b>≈ $${science.toFixed(1)}B / $${big4}B = ${sciShare.toFixed(1)}%</b></div>
            <div class="mon-meter-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sciShare.toFixed(1)}" aria-label="${L("科研项目投资占四大云厂商资本支出的比例", "Science projects as a share of Big Four capex")}"><span style="width:${sciShare.toFixed(2)}%"></span></div>
          </div>
          <p class="mon-axis">${L("按宣布时的货币显示 · 条形长度按约合美元、对数刻度（每格 10 倍）", "Shown in the currency announced · bar length in approximate US dollars, log scale (each step is 10×)")}</p>
          ${bars(buildout, row => row.usd, { log: true })}
          <p class="mon-note">${L("但新厂要到 2028–2030 年才陆续投产：美光新加坡 NAND 厂 2028 年下半年，纽约厂约 2030 年，SK 海力士清州厂的首个洁净室 2028 年 12 月启用。希捷的硬盘产量大致不变，靠提高单盘密度（HAMR）扩容。在那之前，同样的硬盘和闪存要装下更多数据。",
            "But the new fabs only come online in 2028–2030: Micron's Singapore NAND fab in late 2028, New York ≈2030, the first clean room of SK hynix's Cheongju fab in December 2028. Seagate is keeping the number of drives it makes roughly stable and growing capacity through denser drives (HAMR). Until then, the same drives and flash must hold more data.")}</p>
        </section>

        <section class="mon-panel mon-response">
          <p class="mon-eyebrow" data-kind="save">${L("应对二 · 少存", "Response 2 · Store less")}</p>
          <h2>${L("压缩：已公布的节省", "Compression: published savings")}</h2>
          <div class="mon-kpis">
            <a class="mon-kpi" href="https://www.tvtechnology.com/news/av1-open-video-codec-now-powers-30-percent-of-netflix-streaming" target="_blank" rel="noopener"><b>−⅓</b><span>${L("Netflix 用 AV1 少用的带宽；AV1 已占约 30% 的播放", "Bandwidth Netflix saves with AV1, now ≈30% of its streaming")}</span><small>Netflix · 2025-12</small></a>
            <a class="mon-kpi" href="https://dropbox.tech/infrastructure/lepton-image-compression-saving-22-losslessly-from-images-at-15mbs" target="_blank" rel="noopener"><b>−22%</b><span>${L("Dropbox 对已存 JPEG 的无损再压缩，省下数 PB", "Dropbox's lossless recompression of stored JPEGs: petabytes saved")}</span><small>Dropbox · 2016-07</small></a>
            <a class="mon-kpi" href="https://www.nature.com/articles/s43588-021-00156-2" target="_blank" rel="noopener"><b>÷17</b><span>${L("大气数据舍掉无信息比特后，相对 64 位浮点数的压缩倍数，保留 99% 的信息", "Atmospheric data after dropping information-free bits, vs 64-bit floats; 99% of information kept")}</span><small>Nature Comp. Sci. · 2021-11</small></a>
            <a class="mon-kpi" href="https://www.ncbi.nlm.nih.gov/sra/docs/sra-data-formats/" target="_blank" rel="noopener"><b>−60%</b><span>${L("NCBI 测序数据的 SRA Lite 格式，相对保留完整质量分数的格式", "Typical SRA Lite sequencing file, against the format that keeps full quality scores")}</span><small>NCBI · 2022-12</small></a>
          </div>
          <p class="mon-axis">${L("条形 = 压缩后剩下的大小（占原来的 %）· 斜纹 = 省下的部分 · 越短越好", "Bar = size left after compression (% of before) · hatched = saved · shorter is better")}</p>
          ${savingBars(savings)}
          <p class="mon-note">${L("无损的节省，在 JPEG 再压缩、网页和模型权重上是两到三成，在日志、测序这类重复多的数据上大得多；有损方法丢掉的是测量噪声或看不出的细节，能省到十几倍。这门课后面会讲这两类方法分别靠什么。",
            "Lossless savings are 20–35% for JPEG recompression, web pages and model weights, and much larger for repetitive data such as logs and sequencing files; lossy methods discard measurement noise or invisible detail and reach 10× or more. The rest of this course explains what each kind relies on.")}</p>
        </section>

        <section class="mon-panel">
          <h2>${L("即将到来", "Coming next")}</h2>
          <ul class="mon-coming">
            <li data-sector="physics" data-owner="public">${swatch("physics")}<b>10×</b><span>${L("高亮度 LHC 的数据量是现在的 10 倍；CERN 现有 1 EB 只是未来十年所需的约 10%", "High-Luminosity LHC: 10× today's data; CERN's 1 EB is ≈10% of the next decade's need")}</span>${ext(CERN_TAPE, "CERN")}</li>
            <li data-sector="physics" data-owner="public">${swatch("physics")}<b>&gt; 700 PB / ${L("年", "yr")}</b><span>${L("平方公里阵列射电望远镜（SKA）每年归档量", "Square Kilometre Array, archived per year")}</span>${ext("https://www.skao.int/en/explore/big-data", "SKAO")}</li>
            <li data-sector="physics" data-owner="public">${swatch("physics")}<b>500 PB</b><span>${L("鲁宾天文台 10 年巡天总量（含处理后的数据）", "Rubin Observatory, 10-year survey total (with processed data)")}</span>${ext(RUBIN, "SLAC")}</li>
            <li data-sector="global">${swatch("global")}<b>&gt; 26 ZB</b><span>${L("2030 年全球装机存储容量（IDC 预测）", "Installed storage worldwide in 2030 (IDC forecast)")}</span>${ext(IDC26, "IDC")}</li>
            <li data-sector="hardware">${swatch("hardware")}<b>2027</b><span>${L("TrendForce 预计闪存转为供过于求、价格下跌", "TrendForce expects flash oversupply and falling prices")}</span>${ext("https://www.trendforce.com/presscenter/news/20261119-13314.html", "TrendForce")}</li>
          </ul>
        </section>

        <section class="mon-panel">
          <h2>${L("新闻看板", "News board")}</h2>
          <div class="mon-kinds" role="group" aria-label="${L("按类型筛选", "Filter by kind")}">
            <button type="button" aria-pressed="true" data-kind-filter="all">${L("全部", "All")} <small>${allNews.length}</small></button>
            ${Object.keys(kinds).map(key => `<button type="button" aria-pressed="false" data-kind-filter="${key}"><i class="mon-kind-dot" data-kind="${key}"></i>${pick(kinds[key])} <small>${allNews.filter(n => (n.kind ?? "pressure") === key).length}</small></button>`).join("")}
          </div>
          <ol class="mon-cards">${board}</ol>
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
    tldr: [
      "全世界产生的数据，远远多于存得下的数据。2026 年预计会产生约 274 ZB（1 ZB 是一万亿 GB），而所有已装机的存储加起来只有约 13 ZB，不到 5%。大部分数据本来就不打算保留，但档案馆、云服务和实验室仍然越存越满，而加硬盘也越来越难：希捷大容量硬盘的大部分产能已经排到 2028 年，闪存也供应紧张。剩下的选择是删除、花钱，或者压缩，其中只有压缩既保住数据，又不需要新硬盘。它在大规模下确实有效：Dropbox 把存储的 JPEG 照片缩小了 22%，还能一个比特不差地还原；一项研究先去掉不含真实信息的数位，把欧洲的一批大气数据缩小到 64 位浮点数存储的 1/17。后面的课程就来讲，这样的节省是怎么做到的。",
      "The world creates far more data than it can store. In 2026 it is expected to generate about 274 zettabytes (one zettabyte is a trillion gigabytes), while all the storage installed worldwide holds about 13, less than 5% of that. Most of this data was never meant to be kept, but archives, cloud services and labs still keep filling up, and adding drives is getting harder: most of Seagate's output of large drives is already allocated into 2028, and flash memory is in short supply. What remains is to delete, to pay, or to compress, and only compression keeps the data without needing new drives. It works at scale: Dropbox made its stored JPEG photos 22% smaller and can still restore every bit, and a study made a set of European atmospheric data 17 times smaller than its 64-bit form by first removing digits that carried no real information. The lessons that follow explain how savings like these are possible.",
    ],
    page,

    render() {
      // The smoke test and the glossary scan read this.
      return { idea: page() };
    },

    mount(root) {
      const monitor = root.querySelector("[data-monitor]");
      const state = { sector: "all", kind: "all", owner: "all" };
      const groups = { "data-filter": "sector", "data-kind-filter": "kind", "data-owner-filter": "owner" };
      monitor.querySelectorAll(".mon-bars, .mon-coming, .mon-cards, .mon-counts").forEach(list => {
        list.dataset.empty = L("这个筛选条件下没有条目。", "Nothing here matches this filter.");
      });
      const apply = () => {
        monitor.querySelectorAll(".mon-bars li, .mon-coming li, .mon-card, .mon-counts .mon-kpi").forEach(el => {
          const sectorOk = state.sector === "all" || el.dataset.sector === state.sector;
          const kindOk = !el.dataset.kind || state.kind === "all" || el.dataset.kind === state.kind;
          const ownerOk = state.owner === "all" || el.dataset.owner === state.owner;
          el.hidden = !(sectorOk && kindOk && ownerOk);
        });
        // Hide a year banner when none of its cards is shown.
        monitor.querySelectorAll(".mon-year").forEach(yearEl => {
          let next = yearEl.nextElementSibling, any = false;
          while (next && !next.classList.contains("mon-year")) { if (!next.hidden) any = true; next = next.nextElementSibling; }
          yearEl.hidden = !any;
        });
        // Say so when a filter empties a list.
        monitor.querySelectorAll(".mon-bars, .mon-coming, .mon-cards, .mon-counts").forEach(list => {
          const items = [...list.children].filter(el => !el.classList.contains("mon-year"));
          list.classList.toggle("is-empty", items.every(el => el.hidden));
        });
      };
      monitor.addEventListener("click", event => {
        const button = event.target.closest("[data-filter], [data-kind-filter], [data-owner-filter]");
        if (!button) return;
        const attr = Object.keys(groups).find(a => button.hasAttribute(a));
        state[groups[attr]] = button.getAttribute(attr);
        monitor.querySelectorAll(`[${attr}]`).forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        apply();
      });
      // A thumbnail that fails to load falls back to the typographic billboard.
      monitor.addEventListener("error", event => {
        if (event.target.tagName !== "IMG") return;
        event.target.parentElement.classList.add("is-board");
        event.target.remove();
      }, true);
      monitor.querySelectorAll(".mon-thumb img").forEach(img => {
        if (img.complete && !img.naturalWidth) img.dispatchEvent(new Event("error"));
      });
    },
  });
})();
