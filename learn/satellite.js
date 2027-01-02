"use strict";

defineTerms({
  sar: {
    zh: ["合成孔径雷达（SAR）", "卫星向地面发射雷达脉冲并记录回波，再把飞过几公里所收到的回波合成一张高分辨率图像。它不需要阳光，也能穿透云层。", "合成孔径雷达"],
    en: ["Synthetic aperture radar (SAR)", "A radar that sends pulses to the ground and records the echoes, then combines the echoes gathered over several kilometres of flight into one sharp image. It needs no sunlight and sees through clouds.", "synthetic aperture radar"],
  },
  lidar: {
    zh: ["激光雷达", "发射激光脉冲并测量光返回所需的时间，从而得到距离、地面高程或植被高度。星载激光雷达有记录整条回波波形的，也有逐个数光子的。"],
    en: ["Lidar", "An instrument that fires laser pulses and times how long the light takes to return, giving distance, surface height or vegetation height. Spaceborne lidars either record the whole return waveform or count single photons.", "lidar"],
  },
  downlink: {
    zh: ["下行链路", "卫星把数据发回地面的无线电或激光连接。它的速度是固定的，而且只有地面站或中继卫星在视野内时才能使用。"],
    en: ["Downlink", "The radio or laser link that carries data from a satellite down to Earth. Its speed is fixed, and it works only while a ground station or a relay satellite is in view.", "downlink"],
  },
  ccsds: {
    zh: ["CCSDS（空间数据系统咨询委员会）", "各国航天机构 1982 年成立的组织，为航天数据和通信制定标准，让一个机构的航天器发回的数据，别的机构也能读。它压缩仪器数据和图像的三个主要标准：121（任何一串数字，无损）、122（单波段图像，小波；配套的 122.1 先做跨波段变换）、123（多波段图像，预测）。", "CCSDS"],
    en: ["CCSDS (Consultative Committee for Space Data Systems)", "A body founded by space agencies in 1982 that agrees standards for space data and communication, so data from one agency's spacecraft can be read by another's. Its three main standards for compressing instrument data and images are 121 (any stream of numbers, lossless), 122 (one-band images, wavelets, with 122.1 adding a transform across bands) and 123 (many-band images, prediction).", "CCSDS"],
  },
  hyperspectral: {
    zh: ["高光谱", "把每个像素按几百个很窄的颜色波段记录下来，而不是普通照片的红、绿、蓝三个。相邻波段非常相似。"],
    en: ["Hyperspectral", "Recording every pixel in hundreds of narrow color bands instead of a photo's three (red, green, blue). Neighboring bands are very alike.", "hyperspectral"],
  },
  "browse-image": {
    zh: ["浏览图（快视图）", "卫星图像的缩小版，经过有损压缩，用来快速查找和挑选影像，不用于科学分析。也叫缩略图或 quicklook。", "浏览图"],
    en: ["Browse image (quicklook)", "A reduced, lossy-compressed copy of a satellite image, made so people can find and pick scenes quickly; it is not meant for scientific analysis. Also called a thumbnail or quicklook.", "browse image"],
  },
});

(() => {
  /* ---------- Sources ---------- */
  const SRC = {
    s2: ["eoPortal · Copernicus Sentinel-2", "https://www.eoportal.org/satellite-missions/copernicus-sentinel-2"],
    l8: ["eoPortal · Landsat 8", "https://www.eoportal.org/satellite-missions/landsat-8"],
    landis: ["NASA · Landsat Next compression study", "https://ntrs.nasa.gov/api/citations/20250008078/downloads/LandIS_compression_final.pdf"],
    rice: ["Yeh · CCSDS lossless (Rice) compression", "https://ntrs.nasa.gov/api/citations/20010073033/downloads/20010073033.pdf"],
    mer: ["Kiely & Klimesh · Image compression on the Mars rovers (2004)", "https://ui.adsabs.harvard.edu/abs/2004IPNPR.156I...1K/abstract"],
    icer: ["Kiely & Klimesh · ICER", "https://ipnpr.jpl.nasa.gov/progress_report/42-155/155J.html"],
    ccsds123: ["CCSDS 123.0-B-2 overview", "https://ddd.uab.cat/pub/artpub/2021/299983/ccsds_magazine_123x0b2.pdf"],
    ccsds122: ["CCSDS 122.0 (wavelet image compression)", "https://en.wikipedia.org/wiki/CCSDS_122.0-B-1"],
    frb: ["USGS · Landsat full-resolution browse images", "https://www.usgs.gov/landsat-missions/landsat-collection-2-full-resolution-browse-images"],
    pvi: ["Copernicus · Sentinel-2 preview image (PVI) update", "https://sentinels.copernicus.eu/-/copernicus-sentinel-2-quality-improvement-of-the-preview-image-pvi-"],
    cog: ["Cloud Optimized GeoTIFF", "https://cogeo.org/"],
    ccsds122: ["CCSDS 122.0-B-2 (2017)", "https://public.ccsds.org/Pubs/122x0b2e1.pdf"],
    janus: ["Palumbo et al. · JUICE JANUS (2025)", "https://elib.dlr.de/226174/1/s11214-025-01158-6.pdf"],
    phi: ["Solanki et al. · Solar Orbiter PHI (2020)", "https://arxiv.org/abs/1903.11061"],
    pleiades12: ["Latry et al. · Pléiades-HR restoration and bit-rate tuning (ISPRS 2012)", "https://isprs-archives.copernicus.org/articles/XXXIX-B1/555/2012/isprsarchives-XXXIX-B1-555-2012.pdf"],
    pleiades: ["Cucchetti et al. · Pléiades compression (ISPRS 2021)", "https://isprs-archives.copernicus.org/articles/XLIII-B3-2021/755/2021/isprs-archives-XLIII-B3-2021-755-2021.pdf"],
    s1spp: ["Sentinel-1 SAR Space Packet Protocol Data Unit", "https://sentinels.copernicus.eu/documents/247904/2142675/Sentinel-1-SAR-Space-Packet-Protocol-Data-Unit.pdf"],
    s1fdbaq: ["Azcueta et al. · FDBAQ performance (2026)", "https://www.mdpi.com/2072-4292/18/21/3682"],
    s1cog: ["CDSE · Sentinel-1 COG", "https://documentation.dataspace.copernicus.eu/Data/Others/Sentinel1_COG.html"],
    nisarhb: ["NISAR Science Users' Handbook", "https://assets.science.nasa.gov/content/dam/science/missions/nisar/nisar-jpl/pdf/NISAR_FINAL_9-6-19.pdf"],
    isce3: ["ISCE3 · NISAR product defaults", "https://github.com/isce-framework/isce3/blob/develop/share/nisar/defaults/focus.yaml"],
    tdx: ["Martone et al. · TanDEM-X quantization", "https://elib.dlr.de/80639/1/ASQ_for_SAR_Systems_and_Performance_Analysis_on_TanDEM-X_Data.pdf"],
    atlas: ["McGarry et al. · ICESat-2 receiver algorithms (2021)", "https://ntrs.nasa.gov/api/citations/20210026058/downloads/ICESat2_ATLAS%20Onboard%20Flight%20Science%20Receiver%20Algorithms_%20Purpose%20Process%20and%20Performance.pdf"],
    gedi: ["Dubayah et al. · GEDI (2020)", "https://ntrs.nasa.gov/api/citations/20200002117/downloads/20200002117.pdf"],
    gedil1a: ["GEDI L1A data dictionary", "https://edcftp.cr.usgs.gov/project/lpdaac/GEDI_L1A-L1B/gedi_l1a_product_data_dictionary.html"],
    hdf: ["Jelenak · Cloud-optimized HDF5 at NASA (2024)", "https://ntrs.nasa.gov/api/citations/20240008354/downloads/Cloud_Optimized.pdf"],
    swot: ["SWOT User Handbook, section 9.2 (2025)", "https://archive.podaac.earthdata.nasa.gov/podaac-ops-cumulus-docs/web-misc/swot_mission_docs/D-109532_SWOT_UserHandbook_RevA_20250311_sig-final.pdf"],
    ikonos: ["eoPortal · IKONOS-2", "https://www.eoportal.org/satellite-missions/ikonos-2"],
    quickbird: ["eoPortal · QuickBird-2", "https://www.eoportal.org/satellite-missions/quickbird-2"],
    wv1: ["eoPortal · WorldView-1", "https://www.eoportal.org/satellite-missions/worldview-1"],
    wv2: ["eoPortal · WorldView-2", "https://www.eoportal.org/satellite-missions/worldview-2"],
    dove: ["Planet Labs · ground systems specification (2015)", "https://satimagingcorp.com/wp-content/uploads/2026/01/Dove-PDF-Download.pdf"],
    planet: ["Planet · imagery product specifications (2023)", "https://earth.esa.int/eogateway/documents/d/earth-online/planet-combined-imagery-product-specs"],
    skysat: ["eoPortal · SkySat", "https://www.eoportal.org/satellite-missions/skysat"],
    ccsds1221: ["CCSDS 122.1-B-1 (2017)", "https://ccsds.org/Pubs/122x1b1e1.pdf"],
    terracodec: ["Costa Watanabe et al. · TerraCodec (2025)", "https://arxiv.org/abs/2510.12670"],
    shuffle: ["HDF Group · shuffle filter report", "https://support.hdfgroup.org/archive/support/HDF5/doc_resource/H5Shuffle_Perf.pdf"],
    gorelick: ["Gorelick et al. · Google Earth Engine (2017)", "https://doi.org/10.1016/j.rse.2017.06.031"],
    eefaq: ["Earth Engine · FAQ", "https://developers.google.com/earth-engine/faq"],
    eescale: ["Earth Engine · Scale", "https://developers.google.com/earth-engine/guides/scale"],
    eezarr: ["Earth Engine · Zarr guide", "https://developers.google.com/earth-engine/guides/zarr_overview"],
    eecog: ["Earth Engine · COG guide", "https://developers.google.com/earth-engine/guides/cog_overview"],
    eeimport: ["Earth Engine · Import raster data", "https://developers.google.com/earth-engine/guides/image_upload"],
    l1c: ["Copernicus · Sentinel-2 Level-1C product", "https://sentinels.copernicus.eu/sentinel-data-access/sentinel-products/sentinel-2-data-products/collection-1-level-1c"],
  };
  const cite = (...keys) => '<span class="sat-src">' + keys.map(k => '<a href="' + SRC[k][1] + '" target="_blank" rel="noopener">' + esc(SRC[k][0]) + "</a>").join(" · ") + "</span>";

  // <core>
  /* ---------- Rice coding (CCSDS 121, simplified) ---------- */
  // Predict each sample from the one before, fold the signed difference into 0, 1, 2, …
  // (0, −1, 1, −2, … → 0, 1, 2, 3, …), then write each value m as m >> k in unary plus its low k bits.
  const fold = e => e >= 0 ? 2 * e : -2 * e - 1;
  function riceBlock(samples, previous) {
    const m = samples.map((x, i) => fold(x - (i ? samples[i - 1] : previous)));
    const ID_BITS = 4; // names the chosen k
    const costs = Array.from({ length: 12 }, (_, k) => ({ k, bits: ID_BITS + m.reduce((s, v) => s + (v >> k) + 1 + k, 0) }));
    const best = costs.reduce((a, b) => b.bits < a.bits ? b : a);
    return { m, costs, best };
  }
  const riceWord = (v, k) => "0".repeat(v >> k) + "1" + (k ? (v & ((1 << k) - 1)).toString(2).padStart(k, "0") : "");
  // </core>

  const ROWS = {
    smooth: { name: ["平缓的农田", "Gentle farmland"], previous: 2045, samples: [2048, 2051, 2049, 2055, 2060, 2058, 2063, 2070, 2068, 2074, 2079, 2077, 2083, 2090, 2088, 2094] },
    edge: { name: ["田埂和河岸", "Field edge and river bank"], previous: 2052, samples: [2050, 2053, 2049, 2051, 2054, 1420, 1418, 1423, 1421, 1419, 1424, 2610, 2608, 2613, 2611, 2609] },
    busy: { name: ["杂乱的城镇", "Busy town"], previous: 2048, samples: [2048, 2210, 1990, 2305, 2140, 1875, 2420, 2010, 2260, 1950, 2380, 2100, 1820, 2290, 2060, 2400] },
  };

  /* ---------- A made-up satellite scene for the thumbnail toy ---------- */
  const SCENE = 256;
  function makeScene() {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const crops = [[86, 128, 60], [120, 150, 70], [150, 140, 90], [176, 160, 104], [96, 112, 58], [140, 132, 72]];
    const parcels = Array.from({ length: 16 * 16 }, () => crops[Math.floor(rand() * crops.length)].map(c => c + (rand() - 0.5) * 18));
    const img = [];
    for (let y = 0; y < SCENE; y++) {
      const row = [];
      for (let x = 0; x < SCENE; x++) {
        // Fields on a slightly tilted grid, a winding river, a road, and a small town.
        const fx = Math.floor((x + y * 0.18) / 22), fy = Math.floor((y - x * 0.12 + 40) / 19);
        let c = parcels[(((fy % 16) + 16) % 16) * 16 + (((fx % 16) + 16) % 16)].slice();
        const stripe = Math.sin((x + y * 0.18) * 0.9) * 6;
        c = c.map(v => v + stripe);
        const riverX = 150 + 34 * Math.sin(y / 31) + 12 * Math.sin(y / 9);
        if (Math.abs(x - riverX) < 4.5) c = [44, 82, 120];
        else if (Math.abs(x - riverX) < 6.5) c = [98, 112, 84];
        if (Math.abs(y - (0.42 * x + 40)) < 1.6) c = [205, 200, 188];
        if (x > 40 && x < 100 && y > 150 && y < 220 && (x * 7 + y * 3) % 11 < 7 && Math.floor(x / 6) % 2 + Math.floor(y / 6) % 2 > 0) c = [178 + (x % 5) * 6, 160, 150];
        row.push(c.map(v => Math.max(0, Math.min(255, Math.round(v + (rand() - 0.5) * 8)))));
      }
      img.push(row);
    }
    return img;
  }

  /* ---------- Earth Engine: tiles and a pyramid, linked as #learn/satellite/earth-engine ---------- */
  // <core>
  const EE_TILE = 256, EE_SIZE = 2048, EE_NATIVE = 10;
  // Which tiles a 256×256-pixel view reads. scale is metres per screen pixel; (x, y) is the
  // view's top-left corner in full-resolution pixels.
  function eeRead(scale, x, y) {
    const wide = EE_TILE * scale / EE_NATIVE;
    // The coarsest stored level that is not coarser than the scale asked for.
    const best = Math.floor(Math.log2(scale / EE_NATIVE));
    const tilesAt = level => {
      const step = EE_TILE * 2 ** level, found = [];
      for (let r = Math.floor(y / step); r * step < y + wide; r++)
        for (let c = Math.floor(x / step); c * step < x + wide; c++) found.push([r, c]);
      return found;
    };
    return { wide, level: best, tiles: tilesAt(best), without: tilesAt(0).length };
  }
  // </core>

  function earthEngineSection() {
    return `
          <h3 class="sat-q" id="lesson-earth-engine">${L("问题 5：Google Earth Engine 怎样存这些图像？", "Question 5: how does Google Earth Engine store these images?")}</h3>
          <p class="sat-answer">${L(
            "<b>切成小块，另存几层缩小的图，再无损压缩。</b>它要的不是文件最小，而是能很快取出任意一小块。",
            "<b>Cut into tiles, with several reduced copies, compressed losslessly.</b> The aim is not the smallest file but fetching any small piece quickly.")}</p>
          <p>${L(
            "Earth Engine 是在线分析卫星数据的平台。你给它的图像会先“导入”，换成它自己的存法：",
            "Earth Engine is an online platform for analyzing satellite data. Images are first “ingested”, which means rewritten in its own arrangement:")}</p>
          <ul>
            <li>${L(
              "<b>小块。</b>图像保持原来的投影、分辨率和位深（每个数用几位），切成 256×256 像素的小块。块太大，会读到用不着的数据；块太小，读取的次数又太多。",
              "<b>Tiles.</b> The image keeps its original projection, resolution and bit depth (bits per number) and is cut into tiles of 256×256 pixels. Larger tiles would read data nobody needs; smaller ones would take too many reads.")}</li>
            <li>${L(
              "<b>金字塔。</b>每层把 2×2 个像素并成 1 个，直到整张图装进一个小块。连续的数值（如亮度）取平均；类别（如“森林”“水”）不能平均，就取最常见的、最大的、最小的，或固定位置的那个。",
              "<b>A pyramid.</b> Each level merges 2×2 pixels into 1, until the whole image fits in one tile. Continuous values such as brightness are averaged. Classes such as “forest” or “water” cannot be averaged, so the level keeps the most common, largest or smallest value, or the one at a fixed position.")}</li>
            <li>${L(
              `<b>${term("lossless", "无损")}压缩。</b>官方说，整个数据目录“计入无损压缩后”仍占 90 PB 以上（2023 年的数字）。科学计算要用原来的数值，所以不能丢。`,
              `<b>${term("lossless", "Lossless")} compression.</b> Google says its catalog takes over 90 petabytes on disk “after taking into account lossless compression” (a 2023 figure). Science needs the original values, so none may be lost.`)}</li>
          </ul>
          ${cite("gorelick", "eescale", "eefaq")}
          <div class="toy" data-ee>
            <h3>${L("看一眼地图，要读哪几块？", "Which tiles does one look at the map read?")}</h3>
            ${guide({
              shows: L(
                "四幅画的是同一片地，每层的像素只有前一层的四分之一。屏幕总是 256×256 像素。虚线框是屏幕看到的范围，橙色块是要读的小块。",
                "All four pictures show the same land, each with a quarter of the pixels of the one before. The screen is always 256×256 pixels. The dashed box is what the screen shows; orange tiles are the ones read."),
              tries: [
                { do: L("选 80 米，看全貌。", "Choose 80 m to see everything."), set: { target: '[data-ee-scale="80"]', value: "click" },
                  see: L("只读最粗那层的 1 块。没有金字塔，就要读原图的全部 64 块，再缩小。", "It reads the single tile of the coarsest level. Without the pyramid it would read all 64 tiles of the original and shrink them.") },
                { do: L("选 10 米，看细节。", "Choose 10 m to see detail."), set: { target: '[data-ee-scale="10"]', value: "click" },
                  see: L("改读原图，但只读虚线框碰到的那几块。", "Now it reads the original, but only the tiles the dashed box touches.") },
                { do: L("选 30 米，金字塔里没有这一层。", "Choose 30 m, a level the pyramid does not have."), set: { target: '[data-ee-scale="30"]', value: "click" },
                  see: L("它读更细一点的 20 米层，再从中取样成 30 米。", "It reads the slightly finer 20 m level and samples that down to 30 m.") },
              ],
            })}
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("屏幕上一个像素代表多大", "Ground size of one screen pixel")}">${[10, 20, 30, 40, 80].map(s => '<button type="button" data-ee-scale="' + s + '">' + s + L(" 米", " m") + "</button>").join("")}</div>
              <label>${L("左右移动", "Move left or right")}<input type="range" min="0" max="100" value="38" data-ee-x></label>
              <label>${L("上下移动", "Move up or down")}<input type="range" min="0" max="100" value="55" data-ee-y></label>
            </div>
            <div class="zoom-row">${[0, 1, 2, 3].map(level => '<div class="zoom-panel" data-ee-level="' + level + '"><strong>' +
              (level ? L("第 " + level + " 层", "Level " + level) : L("原图", "Original")) + L("：", ": ") + EE_NATIVE * 2 ** level + L(" 米", " m") + "</strong>" +
              '<div class="zoom-view ee-view"><canvas width="' + SCENE / 2 ** level + '" height="' + SCENE / 2 ** level + '"></canvas><svg viewBox="0 0 ' + EE_SIZE + " " + EE_SIZE + '" aria-hidden="true"></svg></div><p>' +
              L((EE_SIZE / EE_TILE / 2 ** level) ** 2 + " 块", (EE_SIZE / EE_TILE / 2 ** level) ** 2 + (level === 3 ? " tile" : " tiles")) + "</p></div>").join("")}</div>
            <p class="explain" data-ee-explain aria-live="polite"></p>
            ${legend([["#f3c78b", L("要读的小块", "tiles read")], ['<i class="ee-key"></i>', L("屏幕看到的范围", "what the screen shows")]])}
            <p class="toy-hint">${L("示意图：地面是虚构的，大小设为 2048×2048 像素。块数按上面的规则算出。", "Illustration: the land is invented and set to 2048×2048 pixels. Tile counts follow the rules above.")}</p>
          </div>
          <p>${L(
            "<b>金字塔的代价。</b>每层的像素是前一层的四分之一：1/4 + 1/16 + 1/64 + …，加起来约为原图的三分之一。设计者认为这不算多。小波的做法更省：<a class=\"text-link\" href=\"#method/ezw\">EZW</a> 那样的分层只存“小图 + 细节”，总数不变，但要看原图就得一层层还原。Earth Engine 每层都是完整的图，多占空间，换来直接读取。",
            "<b>What the pyramid costs.</b> Each level has a quarter of the pixels of the one before: 1/4 + 1/16 + 1/64 + … comes to about a third of the original, which its designers do not consider significant. Wavelets are thriftier: layers like those in <a class=\"text-link\" href=\"#method/ezw\">EZW</a> store a small picture plus details, with no extra numbers, but the original must be rebuilt layer by layer. Every Earth Engine level is a complete picture, which takes more space and can be read directly.")}</p>
          <div class="sat-prose">${table(["", L("导入 Earth Engine 的图像", "Image ingested into Earth Engine"), L('放在自己云盘里的 <a class="text-link" href="#method/cog">COG</a>', '<a class="text-link" href="#method/cog">COG</a> in your own cloud storage')], [
            [L("小块", "Tiles"), "256×256", L("自己定：正方形，边长 16 到 2048，须是 2 的幂", "your choice: square, 16 to 2048 pixels a side, a power of two")],
            [L("缩小的图", "Reduced copies"), L("导入时自动生成", "made during ingestion"), L("要事先存进文件", "must be stored in the file beforehand")],
            [L("压缩", "Compression"), L("由 Earth Engine 管理，不能选", "managed by Earth Engine; you cannot choose"), L("自己选。官方推荐 ZSTD，也支持 DEFLATE、LZW、8 位 JPEG 等", "your choice. Google recommends ZSTD; DEFLATE, LZW, 8-bit JPEG and others also work")],
          ])}</div>
          ${cite("gorelick", "eezarr", "eecog")}
          ${note("warn", "<p>" + L(
            "<b>无损保不住已经丢掉的东西。</b>上传 JPEG 压缩过的图像，存下的是已经改过的像素，画质不会恢复。",
            "<b>Lossless storage cannot bring back what is already gone.</b> If you upload a JPEG-compressed image, the pixels stored are the altered ones, and the quality does not return.") + "</p><p>" + L(
            "<b>还不知道的：</b>内部用哪种压缩方法、平均能压多少倍。我们没有找到 Google 的公开说明，设计者 2017 年的论文也没有提到压缩。上面的 ZSTD 只是对 COG 文件的建议。",
            "<b>What we do not know:</b> which compression method Earth Engine uses inside, and how much it saves on average. We found no public statement from Google, and its designers' 2017 paper does not mention compression. The ZSTD above is only advice for COG files.") + "</p>" + cite("eeimport"))}
`;
  }

  // Draw the four levels and mark the tiles that one view reads.
  function mountEarthEngine(root, scene) {
    const toy = root.querySelector("[data-ee]");
    const xIn = toy.querySelector("[data-ee-x]"), yIn = toy.querySelector("[data-ee-y]");
    let scale = 40;
    toy.querySelectorAll("[data-ee-level] canvas").forEach((canvas, level) => {
      const b = 2 ** level, n = SCENE / b, context = canvas.getContext("2d"), frame = context.createImageData(n, n);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const sum = [0, 0, 0];
        for (let y = r * b; y < r * b + b; y++) for (let x = c * b; x < c * b + b; x++) scene[y][x].forEach((v, i) => (sum[i] += v));
        frame.data.set([...sum.map(v => v / (b * b)), 255], (r * n + c) * 4);
      }
      context.putImageData(frame, 0, 0);
    });
    const draw = () => {
      const room = EE_SIZE - EE_TILE * scale / EE_NATIVE;
      const x = Math.round(room * xIn.value / 100), y = Math.round(room * yIn.value / 100);
      xIn.disabled = yIn.disabled = room === 0;
      const read = eeRead(scale, x, y), count = read.tiles.length;
      toy.querySelectorAll("[data-ee-scale]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.eeScale) === scale));
      toy.querySelectorAll("[data-ee-level]").forEach((panel, level) => {
        const step = EE_TILE * 2 ** level, used = level === read.level;
        const marks = used ? read.tiles.map(([r, c]) => '<rect class="ee-read" x="' + c * step + '" y="' + r * step + '" width="' + step + '" height="' + step + '"/>').join("") : "";
        let grid = "";
        for (let at = 0; at <= EE_SIZE; at += step) grid += "M" + at + " 0V" + EE_SIZE + "M0 " + at + "H" + EE_SIZE;
        panel.classList.toggle("ee-idle", !used);
        panel.querySelector("svg").innerHTML = marks + '<path class="ee-grid" d="' + grid + '"/><rect class="ee-window" x="' + x + '" y="' + y + '" width="' + read.wide + '" height="' + read.wide + '"/>';
      });
      const from = EE_NATIVE * 2 ** read.level, exact = from === scale;
      toy.querySelector("[data-ee-explain]").innerHTML = L(
        "读 <b>" + from + " 米</b>那一层的 <b>" + count + " 块</b>" + (exact ? "。" : "，再取样成 " + scale + " 米。") +
          (read.level ? "没有金字塔，就要读原图的 <b>" + read.without + " 块</b>，是现在的 " + fmt(read.without / count, 1) + " 倍。" : "这已经是最细的一层，金字塔帮不上忙；切块让它不用读其余 " + (64 - count) + " 块。"),
        "It reads <b>" + count + (count === 1 ? " tile" : " tiles") + "</b> of the <b>" + from + " m</b> level" + (exact ? ". " : " and samples down to " + scale + " m. ") +
          (read.level ? "Without the pyramid it would need <b>" + read.without + " tiles</b> of the original, " + fmt(read.without / count, 1) + " times as many." : "This is the finest level, so the pyramid cannot help; cutting into tiles saves reading the other " + (64 - count) + "."));
    };
    toy.addEventListener("click", event => {
      const button = event.target.closest("[data-ee-scale]");
      if (!button) return;
      scale = Number(button.dataset.eeScale);
      draw();
    });
    xIn.addEventListener("input", draw);
    yIn.addEventListener("input", draw);
    draw();
  }

  const STYLE = `<style>
    .sat-chain { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 22px; margin: 14px 0; list-style: none; padding: 0; }
    .sat-chain li { position: relative; margin: 0; border: 1px solid var(--line); border-top: 4px solid var(--dot, #7762ad); border-radius: 9px; background: var(--white); padding: 9px 10px; font-size: 13.5px; line-height: 1.45; }
    .sat-chain li + li::before { content: "→"; position: absolute; left: -18px; top: 38%; color: var(--muted); font-size: 17px; }
    .sat-chain b { display: block; font-size: 14.5px; margin-bottom: 2px; }
    .sat-chain .sat-num { font: 700 14px var(--mono); color: var(--label, #58447f); display: block; margin-top: 4px; }
    .sat-chain li.space { --dot: #4670a7; } .sat-chain li.ground { --dot: #408363; }
    .sat-where { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); margin: -6px 0 6px; }
    .sat-q { margin-top: 26px; }
    .sat-answer { font-size: 1.05rem; border-left: 4px solid var(--green); padding: 4px 0 4px 12px; margin: 8px 0; max-width: 46rem; }
    .sat-prose td { font-family: inherit; font-size: 14px; }
    .sat-src { display: block; margin-top: 6px; font-size: 12px; color: var(--muted); }
    .sat-src a { color: inherit; }
    .sat-bars { margin: 10px 0; display: grid; gap: 8px; max-width: 640px; }
    .sat-bar { display: grid; grid-template-columns: 170px minmax(0, 1fr) 110px; gap: 10px; align-items: center; font-size: 14px; }
    .sat-bar div { height: 18px; border-radius: 0 4px 4px 0; background: #9fb3aa; min-width: 2px; }
    .sat-bar div.over { background: #c4553f; } .sat-bar div.ok { background: var(--green); } .sat-bar div.link { background: #4670a7; }
    .sat-bar span:last-child { font: 700 13px var(--mono); }
    .sat-thumbs { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
    .sat-thumbs figure { margin: 0; }
    .sat-thumbs canvas { display: block; width: 256px; height: 256px; image-rendering: pixelated; border: 1px solid var(--line); border-radius: 4px; }
    .sat-thumbs figcaption { font-size: 12.5px; color: var(--muted); margin-top: 4px; max-width: 256px; }
    .ee-view canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
    .ee-view svg { position: absolute; inset: 0; }
    .ee-idle .ee-view canvas { opacity: .45; }
    .ee-read { fill: #f3a64a; fill-opacity: .55; }
    .ee-grid { fill: none; stroke: #fcfdfb; stroke-width: 12; }
    .ee-window { fill: none; stroke: #16282d; stroke-width: 26; stroke-dasharray: 70 40; }
    .legend-item i.ee-key { background: none; border: 2px dashed #16282d; border-radius: 0; }
    .sat-best { color: var(--green); }
    .sat-words { font: 12.5px/1.7 var(--mono); word-break: break-all; background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 6px 9px; }
    .sat-words i { font-style: normal; color: var(--muted); }
    @media (max-width: 760px) {
      .sat-chain { grid-template-columns: 1fr; gap: 18px; }
      .sat-chain li + li::before { content: "↓"; left: 50%; top: -20px; }
      .sat-where { display: none; }
      .sat-bar { grid-template-columns: 110px minmax(0, 1fr) 84px; gap: 6px; }
      .sat-thumbs canvas { width: 150px; height: 150px; }
    }
  </style>`;

  registerModule({
    id: "satellite",
    part: "cases",
    order: 1,
    track: "transform",
    title: ["从卫星到缩略图", "From satellite to thumbnail"],
    summary: [
      "卫星在把数据发回地面之前就要压缩，地面上再为浏览另做缩略图。两次压缩，目标不同，方法也不同。",
      "Satellites compress their data before sending it to the ground, and the ground makes separate thumbnails for browsing. Two compressions, two goals, two methods.",
    ],
    tldr: [
      "卫星相机产生数据的速度，比它的无线电发回地面的速度还快：哨兵 2 号的相机每秒产生约 1.3 吉比特，而下行链路每秒只能发 560 兆比特，而且只有地面站或中继卫星在视野内时才能发。所以数据在到达地面之前，就在卫星上压缩，用的方法必须简单到能在小功率芯片上实时运行。Landsat 8 和 9 用无损方法：用前一个值预测下一个，只用短码写下很小的差值，压缩比约 1.5:1。哨兵 2 号需要压得更多，于是用类似 JPEG 2000 的小波有损压缩，每个波段单独调整，压缩比约 2.9:1。到了地面，图像经过处理后存档，缩略图则另外制作：先把图缩小，再用 JPEG、PNG 或 JPEG 2000 有损压缩，因为它只用来帮人挑选影像。火星车把这一步搬到了太空：把约 650 字节的 64×64 缩略图作为预览发回，让团队决定哪些完整图像值得占用宝贵的链路。",
      "A satellite's camera makes data faster than its radio can send it to Earth. Sentinel-2's camera produces about 1.3 gigabits per second, while its downlink carries 560 megabits per second, and only while a ground station or a relay satellite is in view. So the data are compressed on board, before they reach the ground, with methods simple enough to keep up on small, low-power chips. Landsat 8 and 9 compress losslessly: they predict each value from the one before and write the small difference with a short code, which gives about 1.5:1. Sentinel-2 needs more, so it uses lossy wavelet compression similar to JPEG 2000, tuned band by band, at about 2.9:1. On the ground the images are processed and archived, and thumbnails are made separately: shrink the picture, then compress it lossily as JPEG, PNG or JPEG 2000, because thumbnails only help people choose scenes. The Mars rovers moved that step into space: they sent 64×64 thumbnails of about 650 bytes as previews, so the team could pick which full images deserved the scarce link.",
    ],
    needs: ["prediction", "wavelet", "jpeg"],
    milestones: ["rice", "icer", "ccsds-122", "ccsds-123", "jpeg-ls", "jpeg-2000", "baq", "fdbaq", "bfpq", "swot-obp", "lidar-window", "hdf5-shuffle", "cog", "kodak-adpcm", "dove-jpeg", "ccsds-122-1", "terracodec"],

    render() {
      const chain = [
        ["space", L("相机", "Camera"), L("每个样本 12 比特（4096 级亮度），13 个波段", "12 bits per sample (4,096 brightness levels), 13 bands"), "1.3 Gbit/s"],
        ["space", L("星上压缩", "On-board compression"), L("类似 JPEG 2000 的小波有损压缩，每个波段单独调", "lossy wavelet compression similar to JPEG 2000, tuned per band"), "→ 450 Mbit/s"],
        ["space", L("星上存储与下行", "Storage and downlink"), L("先存起来，经过地面站或激光中继时再发", "stored, then sent while a ground station or laser relay is in view"), L("存储 2.4 Tbit · X 波段 560 Mbit/s", "2.4 Tbit memory · X-band 560 Mbit/s")],
        ["ground", L("地面处理与存档", "Ground processing and archive"), L("校正、切成图幅，存成 JPEG 2000 等格式", "corrected, cut into tiles, stored as JPEG 2000 and similar formats"), ""],
        ["ground", L("缩略图", "Thumbnails"), L("缩小后有损压缩，只用来浏览和挑选", "shrunk and lossily compressed, for browsing and choosing only"), "JPEG · PNG · JPEG 2000"],
      ];
      const missions = [
        ["Landsat 8 / 9", L("OLI 相机，12 比特", "OLI camera, 12-bit"), L('<a class="text-link" href="#method/rice">Rice 编码（CCSDS 121）</a>：用前一个值预测，再用短码写差值', '<a class="text-link" href="#method/rice">Rice coding (CCSDS 121)</a>: predict from the previous value, write the difference with a short code'),
          "<b>" + L("无损", "lossless") + "</b>", "≈ 1.5:1", cite("l8", "landis")],
        [L("哨兵 2 号", "Sentinel-2"), L("MSI 相机，13 个波段，12 比特", "MSI camera, 13 bands, 12-bit"), L("小波 + 按位平面编码，类似 JPEG 2000", "wavelets plus bit-plane coding, similar to JPEG 2000"),
          "<b>" + L("有损", "lossy") + "</b>", "≈ 2.9:1", cite("s2")],
        [L("火星车勇气号 / 机遇号", "Mars rovers Spirit and Opportunity"), L("1024×1024 图像，12 比特", "1024×1024 images, 12-bit"), L('大多数图像用 <a class="text-link" href="#method/icer">ICER</a>（小波）；要求无损时用 LOCO（预测，JPEG-LS 的前身）', '<a class="text-link" href="#method/icer">ICER</a> (wavelets) for most images; LOCO (prediction, the ancestor of JPEG-LS) when lossless is needed'),
          L("两者都有", "both"), L("缩略图约 1.27 比特/像素", "thumbnails ≈ 1.27 bits/pixel"), cite("mer", "icer")],
        ["Pléiades-HR", L("全色与多光谱，12 比特", "panchromatic and multispectral, 12-bit"), L("CNES 自己的 9/7 小波 + 按位平面编码，和 CCSDS 122 同一思路", "CNES's own 9/7 wavelet plus bit-plane coding, the same design as CCSDS 122"),
          "<b>" + L("有损", "lossy") + "</b>", L("多光谱 2.86、全色 3.33 比特/像素（2012 年在轨调整后）", "multispectral 2.86, panchromatic 3.33 bits/pixel (as set in orbit, 2012)"), cite("pleiades", "pleiades12")],
        [L("太阳轨道器 PHI · JUICE JANUS", "Solar Orbiter PHI · JUICE JANUS"), L("太阳磁图；木星卫星的图像", "solar magnetograms; images of Jupiter's moons"), L('<a class="text-link" href="#method/ccsds-122">CCSDS 122</a>：三层小波 + 按位平面编码，FPGA 实现', '<a class="text-link" href="#method/ccsds-122">CCSDS 122</a>: three-level wavelet plus bit-plane coding, on an FPGA'),
          L("可选", "either"), L("PHI 约 3–4:1；JANUS 无损 1.5–2.5:1", "PHI about 3–4:1; JANUS lossless 1.5–2.5:1"), cite("phi", "janus")],
        ["IKONOS · QuickBird · WorldView-1", L("Maxar（今 Vantor）的早期卫星，11 比特", "early satellites of today's Vantor (ex-Maxar), 11-bit"), L('<a class="text-link" href="#method/kodak-adpcm">Kodak 的 ADPCM</a>：预测，再按自适应步长取整误差', '<a class="text-link" href="#method/kodak-adpcm">Kodak\'s ADPCM</a>: predict, then round the miss at an adaptive step'),
          "<b>" + L("有损", "lossy") + "</b>", L("IKONOS 4.25:1，约合每样本 2.6 比特", "IKONOS 4.25:1, about 2.6 bits/sample"), cite("ikonos", "quickbird", "wv1")],
        ["WorldView-2", L("全色与 8 个多光谱波段，11 比特", "panchromatic and 8 multispectral bands, 11-bit"), L("资料没有写算法名。WorldView-3 和 GeoEye-1 的资料没有写压缩方法", "algorithm not named in the source; for WorldView-3 and GeoEye-1 no compression method is stated"),
          "<b>" + L("有损", "lossy") + "</b>", L("全色 2.4–2.75，多光谱 2.4–4.3 比特/样本", "pan 2.4–2.75, multispectral 2.4–4.3 bits/sample"), cite("wv2")],
        [L("Planet Dove（2015 年资料）", "Planet Dove (2015 document)"), L("三色相机，12 比特", "three-color camera, 12-bit"), L('<a class="text-link" href="#method/dove-jpeg">伽马编码到 8 比特，再做 JPEG</a>。八波段 SuperDove 的星上压缩没有公开', '<a class="text-link" href="#method/dove-jpeg">gamma encoding to 8 bits, then JPEG</a>. On-board compression on the eight-band SuperDove is not public'),
          "<b>" + L("有损", "lossy") + "</b>", L("未公开", "not public"), cite("dove", "planet")],
        ["Planet SkySat", L("全色与 4 个多光谱波段", "panchromatic and 4 multispectral bands"), '<a class="text-link" href="#method/jpeg-2000">JPEG 2000</a>',
          L("未写明", "not stated"), L("未写明", "not stated"), cite("skysat")],
        ["Landsat Next", L("计划中", "planned"), L('选定 <a class="text-link" href="#method/ccsds-123">CCSDS 123</a>：跨波段预测，允许设定误差上限。2026 年任务改组为单颗卫星 <a class="text-link" href="https://science.nasa.gov/mission/landsat-10/" target="_blank" rel="noopener">Landsat 10</a>，是否沿用这个选择，我们还没有核实到', '<a class="text-link" href="#method/ccsds-123">CCSDS 123</a> chosen: prediction across bands, with an optional error limit. In 2026 the mission was reorganized as a single satellite, <a class="text-link" href="https://science.nasa.gov/mission/landsat-10/" target="_blank" rel="noopener">Landsat 10</a>; we have not confirmed that it keeps this choice'),
          L("近无损", "near-lossless"), L("1.5:1 不够用", "1.5:1 would not fit"), cite("landis", "ccsds123")],
      ];
      const thumbs = [
        ["Landsat", L("“全分辨率浏览图”，有 JPEG 和云优化 GeoTIFF 两种文件；经过拉伸，“为快速挑选影像和目视判读而做”", "“Full Resolution Browse” images, as JPEG and Cloud Optimized GeoTIFF files; stretched, and made “for quick and efficient image selection”"), cite("frb")],
        [L("哨兵 2 号", "Sentinel-2"), L("每个图幅附一张小的预览图（PVI），存成 JPEG 2000；2019 年 ESA 降低了它的压缩率，让它更清楚", "each tile carries a small preview image (PVI) in JPEG 2000; in 2019 ESA lowered its compression to make it clearer"), cite("pvi")],
        [L("火星车", "Mars rovers"), L("在火星上把 1024×1024 图像按 16×16 块取平均，得到 64×64，再用 ICER 压到约 1.27 比特/像素，每张约 650 字节，作为预览发回地球", "on Mars, each 1024×1024 image is averaged in 16×16 blocks to 64×64, compressed by ICER to about 1.27 bits/pixel (about 650 bytes) and sent as a preview"), cite("mer")],
      ];

      return {
        idea: `${STYLE}
          <p>${L("你从卫星数据网站下载的每一张图，通常至少被压缩过两次：一次在太空，一次在地面。下面用哨兵 2 号的真实数字走一遍。",
            "Every satellite image you download has usually been compressed at least twice: once in space and once on the ground. Here is the path, with Sentinel-2's real numbers.")}</p>
          <div class="sat-where"><span>${L("← 太空", "← In space")}</span><span>${L("地面 →", "On the ground →")}</span></div>
          <ol class="sat-chain">${chain.map(([where, name, text, num]) => '<li class="' + where + '"><b>' + name + "</b>" + text + (num ? '<span class="sat-num">' + num + "</span>" : "") + "</li>").join("")}</ol>
          ${cite("s2", "l1c")}

          <h3 class="sat-q">${L("问题 1：卫星发回地面时有压缩吗？", "Question 1: is the data compressed on its way from the satellite to the ground?")}</h3>
          <p class="sat-answer">${L(
            `<b>有，而且是在卫星上压缩的。</b>相机产生数据比${term("downlink")}发得快，而下行时间又有限，不压缩就发不完。`,
            `<b>Yes, and it happens on the satellite.</b> The camera makes data faster than the ${term("downlink")} can carry it, and the link is only open part of the time, so without compression the data could not all be sent.`)}</p>
          <p>${L(
            `星上压缩有自己的限制：它要在低功耗的硬件上跟上相机的速度，而且传输中丢掉几个比特，不能毁掉整张图（火星车的 ICER 专门设计了把损坏限制在局部的机制）。所以航天机构通过 ${term("ccsds")} 制定了几种简单的标准方法：<a class="text-link" href="#method/rice">CCSDS 121</a> 用预测加 Rice 码，无损；<a class="text-link" href="#method/ccsds-122">CCSDS 122</a> 用小波；<a class="text-link" href="#method/ccsds-123">CCSDS 123</a> 在多个波段之间预测，可以无损，也可以设定误差上限。各任务按自己的需要选择：`,
            `On-board compression has its own limits. It must keep up with the camera on low-power hardware, and a few bits lost in transmission must not ruin a whole image (the rovers' ICER was designed to contain such damage). So space agencies agreed a few simple standard methods through ${term("ccsds")}: <a class="text-link" href="#method/rice">CCSDS 121</a>, prediction plus Rice codes, lossless; <a class="text-link" href="#method/ccsds-122">CCSDS 122</a>, wavelets; and <a class="text-link" href="#method/ccsds-123">CCSDS 123</a>, prediction across spectral bands, lossless or with an error limit. Each mission picks what it needs:`)}${cite("rice", "ccsds122", "ccsds123")}</p>
          <div class="sat-prose">${table([L("任务", "Mission"), L("数据", "Data"), L("方法", "Method"), L("无损？", "Lossless?"), L("压缩比", "Ratio"), L("来源", "Source")], missions)}</div>
          <p>${L(
            "差别来自数据量和链路：Landsat 保持每个像素不变，接受只有约 1.5:1；哨兵 2 号每秒 1.3 吉比特的数据，只有有损压缩才能压到链路以下（见实验 1）。Landsat 的下一代数据量更大，1.5:1 就发不完了，所以选了允许设定误差上限的近无损压缩。",
            "The difference comes from data volume and the link. Landsat keeps every pixel exact and accepts about 1.5:1. Sentinel-2's 1.3 gigabits per second only fit under its link with lossy compression (see Experiment 1). Landsat's successor will produce so much more data that 1.5:1 would no longer fit, so near-lossless compression with an error limit was chosen.")}</p>

          <h3 class="sat-q">${L("问题 2：遥感图像的缩略图是怎么压缩的？", "Question 2: how are the thumbnails of remote-sensing images compressed?")}</h3>
          <p class="sat-answer">${L(
            `<b>先缩小，再有损压缩。</b>${term("browse-image", "缩略图（浏览图）")}在地面上从处理好的图像另外生成，只用来帮人挑选影像，不用于分析，所以可以压得很狠。`,
            `<b>Shrink first, then compress lossily.</b> A thumbnail (${term("browse-image")}) is made separately on the ground from the processed image. It only helps people pick scenes and is not used for analysis, so it can be compressed hard.`)}</p>
          <div class="sat-prose">${table([L("谁", "Who"), L("怎么做", "How"), L("来源", "Source")], thumbs)}</div>
          ${note("key", "<p>" + L(
            "还有一个更省事的办法：把小图直接藏在大文件里。JPEG 2000 的小波分层里，最粗的那一层本身就是一张小图；<a class=\"text-link\" href=\"#method/cog\">云优化 GeoTIFF（COG）</a>在文件里预先存好几级缩小的“概览图”。看图软件只读文件里这一小部分，就能显示缩略图，不用解码整幅影像。",
            "A shortcut is to keep the small picture inside the big file. In JPEG 2000's wavelet layers, the coarsest layer already is a small picture, and a <a class=\"text-link\" href=\"#method/cog\">Cloud Optimized GeoTIFF (COG)</a> stores ready-made reduced “overviews” in the file. A viewer reads just that small part to show a thumbnail, without decoding the whole scene.") + "</p>" + cite("cog"))}

          <h3 class="sat-q">${L("问题 3：雷达和激光雷达卫星也这样压缩吗？", "Question 3: do radar and lidar satellites compress the same way?")}</h3>
          <p class="sat-answer">${L(
            `<b>不一样。</b>${term("sar")}和${term("lidar")}记录的不是图像，而是回波：雷达回波是成千上万个散射点的回声叠在一起，ICESat-2 这类光子计数激光雷达的数据大多是随机到达的背景光子。它们看起来像噪声，没法用邻居预测，所以这些任务不靠预测或变换，而是<b>按块调整量化</b>，或者<b>在星上找到信号、只发那一段</b>。两种都是有损的，但丢掉的主要是噪声。`,
            `<b>No.</b> A ${term("sar")} and a ${term("lidar")} record echoes, not pictures: a radar echo is the sum of thousands of scatterers, and most of what a photon-counting lidar such as ICESat-2 records is randomly arriving background photons. Both look like noise and cannot be predicted from neighbours, so these missions do not rely on prediction or transforms. Instead they <b>fit the quantizer to each block</b>, or <b>find the signal on board and send only that stretch</b>. Both are lossy, but what they drop is mostly noise.`)}</p>
          <div class="sat-prose">${table([L("任务", "Mission"), L("仪器", "Instrument"), L("星上", "On board"), L("地面产品", "Ground products"), L("来源", "Source")], [
            [L("哨兵 1 号（2014–）", "Sentinel-1 (2014–)"), L("C 波段雷达，10 比特样本", "C-band radar, 10-bit samples"),
              L('<a class="text-link" href="#method/fdbaq">FDBAQ</a>：每块按信噪比选量化器，再用 Huffman 码；平均每样本约 2.5–4.2 比特', '<a class="text-link" href="#method/fdbaq">FDBAQ</a>: a quantizer chosen per block by signal-to-noise, then Huffman codes; about 2.5–4.2 bits per sample'),
              L("SLC 的 GeoTIFF 不压缩；GRD 转成 ZSTD 无损压缩的云优化 GeoTIFF", "SLC GeoTIFFs uncompressed; GRD converted to Cloud Optimized GeoTIFFs with lossless ZSTD"), cite("s1spp", "s1fdbaq", "s1cog")],
            ["NISAR (2025–)", L("L 与 S 波段雷达，每天约 35 太比特 L 波段原始数据", "L- and S-band radar, about 35 terabits of raw L-band data a day"),
              L('<a class="text-link" href="#method/bfpq">块浮点量化（BFPQ）</a>：一块共用指数，每个样本几位尾数', '<a class="text-link" href="#method/bfpq">Block floating point (BFPQ)</a>: one shared exponent per block, a few mantissa bits per sample'),
              L("HDF5：复数图像尾数截到 10 位，再 <a class=\"text-link\" href=\"#method/hdf5-shuffle\">shuffle + gzip</a>", "HDF5: complex image mantissas cut to 10 bits, then <a class=\"text-link\" href=\"#method/hdf5-shuffle\">shuffle + gzip</a>"), cite("nisarhb", "isce3")],
            ["TerraSAR-X · TanDEM-X", L("X 波段雷达，8 比特样本", "X-band radar, 8-bit samples"),
              L('<a class="text-link" href="#method/baq">BAQ</a>：每 128 个样本一块，压到 2、3、4 或 6 比特', '<a class="text-link" href="#method/baq">BAQ</a>: blocks of 128 samples, cut to 2, 3, 4 or 6 bits'), "—", cite("tdx")],
            ["ICESat-2 (2018–)", L("逐个数光子的激光雷达", "photon-counting lidar"),
              L('<a class="text-link" href="#method/lidar-window">只下传地面附近窄带里的光子</a>；每天少于 577 吉比特', '<a class="text-link" href="#method/lidar-window">only photons in a narrow band around the ground</a>; under 577 gigabits a day'),
              L("HDF5，分块压缩", "HDF5, chunked compression"), cite("atlas")],
            ["GEDI (2018–)", L("记录完整波形的激光雷达（国际空间站）", "full-waveform lidar on the ISS"),
              L('<a class="text-link" href="#method/lidar-window">只下传回波附近的一段波形</a>；每天约 85 吉比特', '<a class="text-link" href="#method/lidar-window">only the waveform section around the return</a>; about 85 gigabits a day'),
              L("HDF5，按块 zlib（gzip）压缩", "HDF5, chunked zlib (gzip)"), cite("gedi", "gedil1a", "hdf")],
            ["SWOT (2022–)", L("Ka 波段干涉雷达", "Ka-band interferometric radar"),
              L('<a class="text-link" href="#method/swot-obp">在星上生成干涉图并求平均</a>：海洋上空每约 250 米只发一个点；选定的陆地区域另发 3 位尾数的原始回波', '<a class="text-link" href="#method/swot-obp">interferograms formed and averaged on board</a>: over the ocean, one point about every 250 m; over chosen land areas, raw echoes with 3-bit mantissas as well'),
              "—", cite("swot")],
          ])}</div>
          <p>${L(
            "所以“卫星数据压缩”其实有三种：光学相机用预测或小波（可以无损），雷达用按块自适应的量化（总是有损，但损失像一点额外的噪声），SWOT 在海洋上空则先在星上算好、平均再发；激光雷达在星上挑出有信号的部分。到了地面，大部分 NASA 产品存成 HDF5，按块用 gzip 无损压缩；NISAR 还先把浮点数的尾数截短，再按字节位置重排（<a class=\"text-link\" href=\"#method/hdf5-shuffle\">shuffle</a>），让 gzip 压得更多。",
            "So “satellite data compression” really comes in three kinds: optical cameras use prediction or wavelets (and can be lossless), radars use block-adaptive quantization (always lossy, with a loss that behaves like a little extra noise), though over the ocean SWOT computes and averages on board first, and lidars pick out the part that holds the signal on board. On the ground, most NASA products are stored as HDF5 with chunked, lossless gzip; NISAR also shortens the mantissas of its floating-point values and reorders their bytes (<a class=\"text-link\" href=\"#method/hdf5-shuffle\">shuffle</a>) first, so gzip can compress them further.")}</p>

          <h3 class="sat-q">${L("问题 4：多光谱图像怎么压缩？", "Question 4: how are multispectral images compressed?")}</h3>
          <p class="sat-answer">${L(
            "<b>多一种重复可以利用：波段之间的相似。</b>同一条田埂在每个波段里都出现一次。各种方法的差别，就在于用不用、怎么用这种相似。",
            "<b>There is one more kind of repetition to use: the bands resemble each other.</b> The same field edge appears once in every band. Methods differ in whether and how they use that.")}</p>
          <div class="sat-prose">${table([L("做法", "Approach"), L("怎么处理波段", "What it does with the bands"), L("例子", "Example"), L("适合", "Good for"), L("来源", "Source")], [
            [L("逐波段压缩", "Band by band"), L("每个波段当成单独的灰度图，不利用相似", "treats each band as its own grayscale picture and ignores the likeness"), L("哨兵 2 号；Planet Dove", "Sentinel-2; Planet Dove"), L("星上硬件简单；只想读某一个波段", "simple on-board hardware; reading just one band"), cite("s2", "dove")],
            [L("跨波段预测", "Prediction across bands"), L("用前几个波段同一位置的值猜当前值", "guesses each value from the same spot in earlier bands"), '<a class="text-link" href="#method/ccsds-123">CCSDS 123</a>', L("无损，或要限制每个值的误差", "lossless, or a cap on every value's error"), cite("ccsds123")],
            [L("先做谱间变换", "Spectral transform first"), L("把相似的波段混合成少数几个新波段，再逐个压缩", "remixes similar bands into a few new ones, then compresses each"), '<a class="text-link" href="#method/ccsds-122-1">CCSDS 122.1</a>', L("有损，波段多而相似", "lossy coding of many similar bands"), cite("ccsds1221")],
            [L("学习型", "Learned"), L("网络同时读入所有波段，自己学出关系", "a network reads all bands at once and learns how they relate"), '<a class="text-link" href="#method/terracodec">TerraCodec</a>', L("地面存档，尤其是同一地点的时间序列", "ground archives, above all time series of one place"), cite("terracodec")],
          ])}</div>
          <p>${L(
            "波段越多越窄，相邻波段越像，后三种就越划算。只有四个宽波段时，能省的要少一些：植被上的红光很暗，近红外却很亮。用压缩过的数据计算植被指数时，也要直接检查指数本身的误差，因为两个波段各自的小误差合起来可能变大。",
            "The more bands there are and the narrower they get, the more alike neighbors become and the better the last three approaches pay. With only four broad bands there is less to gain: over vegetation, red is dark while near-infrared is bright. If you compute a vegetation index from compressed data, check the error of the index itself, because small errors in two bands can combine into a larger one.")}</p>

          ${earthEngineSection()}
          <h3 class="sat-q">${L("把它们拆开：15 种方法在家族树上的位置", "Taken apart: where the 15 methods sit in the family tree")}</h3>
          <p>${L(
            "上面的任务、标准和研究一共涉及图谱里的 15 种专门方法。小树上带深色圈的是这 15 种，没有圈的是它们直接借用过的更早方法，蓝线表示借用。用预测、小波、JPEG 或神经网络的八种，大多从普通图像压缩发展而来；Kodak ADPCM 的预测思路比图谱里的方法都早，所以没有画出来源。雷达和激光雷达另起一支，其中只有哨兵 1 号的 FDBAQ 还借用了 Huffman 编码。地面上的两种没有发明新的压缩算法，而是换了数据的排列方式，让 gzip 或 JPEG 这些老方法更好用。",
            "The missions, standards and research above involve 15 specialized methods from this atlas. In the small tree, dots with a dark ring are those 15; dots without one are the earlier methods they borrowed from directly, and blue lines show the borrowing. The eight that use prediction, wavelets, JPEG or neural networks mostly grew out of ordinary image compression; Kodak ADPCM's idea of coding prediction errors has no earlier dot of its own here, so it is drawn without a source. The radar and lidar methods form a separate branch, where only Sentinel-1's FDBAQ also borrows from the rest, by using Huffman codes. The two on the ground invent no new compression; they rearrange the data so that older methods such as gzip or JPEG work better.")}</p>
          <div class="method-family" data-sat-family></div>
          <p>${L(
            "哨兵 2 号和 Pléiades 的压缩器没有单独的圆点：它们是各自任务的小波实现，思路和 JPEG 2000、CCSDS 122 相同，属于“小波与多分辨率”这一支。",
            "Sentinel-2's and Pléiades' compressors have no dots of their own: they are mission-specific wavelet coders built on the same ideas as JPEG 2000 and CCSDS 122, so they belong to the “Wavelets and multiresolution” branch.")}</p>`,

        play: `
          <div class="toy" data-sat-link>
            <h3>${L("实验 1：不压缩，发得完吗？", "Experiment 1: could it be sent without compression?")}</h3>
            ${guide({
              shows: L("用哨兵 2 号自己的数字：相机每秒约 1.3 吉比特，下行链路每秒 560 兆比特。拖动压缩比，看压缩后的数据流能不能装进链路。",
                "Using Sentinel-2's own numbers: the camera makes about 1.3 gigabits per second and the downlink carries 560 megabits per second. Drag the compression ratio and see whether the compressed stream fits the link."),
              tries: [
                { do: L("先看不压缩（1:1）。", "Start with no compression (1:1)."), set: { target: '[data-sat-preset="1"]', value: "click" },
                  see: L("数据流比链路快 2.3 倍，哪怕卫星时时刻刻都在和地面通信也发不完。", "The stream is 2.3 times faster than the link, so it could not keep up even if the satellite were in contact all the time.") },
                { do: L("换成 Landsat 那样的无损压缩（1.5:1）。", "Switch to lossless compression like Landsat's (1.5:1)."), set: { target: '[data-sat-preset="1.5"]', value: "click" },
                  see: L("867 Mbit/s，仍然超过 560：对哨兵 2 号来说，只靠无损不够。", "867 Mbit/s, still above 560: for Sentinel-2, lossless alone is not enough.") },
                { do: L("换成哨兵 2 号实际的有损压缩（约 2.9:1）。", "Switch to Sentinel-2's actual lossy compression (about 2.9:1)."), set: { target: '[data-sat-preset="2.9"]', value: "click" },
                  see: L("约 450 Mbit/s，装得下，还留了一点余量。", "About 450 Mbit/s: it fits, with a little room to spare.") },
              ],
              reassure: L("这里按每秒比较，只为看清数量级。实际上相机只在陆地和沿海上空拍摄，数据先存进 2.4 Tbit 的存储器，再在通信窗口里发送。",
                "This compares per second only to show the scale. In reality the camera records only over land and coasts, and the data wait in 2.4 Tbit of on-board memory until a contact window opens."),
            })}
            <div class="toy-row">
              <label><span>${L("压缩比", "Compression ratio")} <output></output></span><input type="range" min="1" max="4" step="0.1" value="1" data-sat-ratio></label>
              <span>${[["1", "1:1"], ["1.5", "1.5:1"], ["2.9", "2.9:1"]].map(([v, t]) => '<button type="button" class="do-it" data-sat-preset="' + v + '">' + t + "</button>").join(" ")}</span>
            </div>
            <div class="sat-bars" data-sat-bars></div>
            <p class="explain" data-sat-link-explain aria-live="polite"></p>
          </div>

          <div class="toy" data-sat-thumb>
            <h3>${L("实验 2：像火星车那样做缩略图", "Experiment 2: make a thumbnail the way the Mars rovers did")}</h3>
            ${guide({
              shows: L("把图像切成 b×b 的小块，每块取平均，变成一个像素。火星车用的是 16×16，把 1024×1024 变成 64×64。",
                "Cut the picture into b×b blocks and replace each block by its average, one pixel per block. The rovers used 16×16, turning 1024×1024 into 64×64."),
              tries: [
                { do: L("把块大小拖到 4。", "Drag the block size to 4."), set: { target: "[data-sat-block]", value: "2" },
                  see: L("只剩 1/16 的像素，田块和河流还认得出来。", "Only 1/16 of the pixels are left, yet the fields and the river are still clear.") },
                { do: L("拖到 16（火星车的设置）。", "Drag it to 16 (the rovers' setting)."), set: { target: "[data-sat-block]", value: "4" },
                  see: L("只剩 1/256 的像素：路和小镇糊掉了，但够判断这张图值不值得要完整版。", "Only 1/256 of the pixels: the road and town blur away, but it is enough to decide whether the full image is worth requesting.") },
              ],
              reassure: L("取平均本身也是一种压缩：它丢掉细节，留下大的结构，和小波最粗的那一层是同一个想法。", "Averaging is itself a kind of compression: it drops detail and keeps the large structure, the same idea as the coarsest wavelet layer."),
            })}
            <div class="toy-row">
              <label><span>${L("块大小 b", "Block size b")} <output></output></span><input type="range" min="0" max="5" step="1" value="0" data-sat-block></label>
            </div>
            <div class="sat-thumbs">
              <figure><canvas width="${SCENE}" height="${SCENE}" data-sat-orig></canvas><figcaption>${L("原图（虚构的农田场景，256×256）", "Original (an invented farmland scene, 256×256)")}</figcaption></figure>
              <figure><canvas width="${SCENE}" height="${SCENE}" data-sat-small></canvas><figcaption data-sat-small-cap></figcaption></figure>
            </div>
            <div class="stat-row" data-sat-thumb-stats></div>
          </div>`,

        buildTitle: L("它是怎么构建的：Landsat 的 Rice 编码", "How it is built: Landsat's Rice coding"),
        build: `
          <p>${L(
            `Landsat 8 和 9 用的 CCSDS 121 标准，核心就是两步：用前一个样本预测当前样本，再把差值用 ${term("golomb-rice", "Rice 码")} 写出（详见 <a class="text-link" href="#method/rice">Rice 编码</a>这一页）。每 16 个样本为一组，编码器试遍所有的 k，选出让这一组最短的那个，并用几个比特告诉解码器。差值越小，最好的 k 就越小，码也越短。`,
            `The CCSDS 121 standard used by Landsat 8 and 9 comes down to two steps: predict each sample from the one before it, then write the difference with a ${term("golomb-rice", "Rice code")} (see the <a class="text-link" href="#method/rice">Rice coding</a> page). For each block of 16 samples the encoder tries every k, keeps the one that makes the block shortest, and tells the decoder which k it chose in a few bits. The smaller the differences, the smaller the best k and the shorter the code.`)}</p>
          <div class="toy" data-sat-rice>
            <div class="toy-row">
              <label><span>${L("一行 16 个样本（12 比特）", "A row of 16 samples (12-bit)")}</span>
                <select data-sat-row>${Object.entries(ROWS).map(([k, r]) => '<option value="' + k + '">' + pick(r.name) + "</option>").join("")}</select></label>
            </div>
            <div data-sat-rice-out></div>
          </div>
          ${pseudo([
            "function RICE_ENCODE(samples, previous):      // one block of 16 samples",
            "  for each x in samples:",
            "    e ← x − previous; previous ← x           // predict from the sample before",
            "    m ← fold(e)                              // 0, −1, 1, −2, … → 0, 1, 2, 3, …",
            "  k ← the k (0…11) that makes the block shortest",
            "  write k in 4 bits",
            "  for each m:",
            "    write (m >> k) zeros, then a 1          // the large part, in unary",
            "    write the low k bits of m                // the small part, as is",
          ], { title: L("CCSDS 121 的核心（简化）", "The core of CCSDS 121 (simplified)") })}
          <p>${L("真实标准还多几种选择，比如一整组都是 0 时只用一个短码。", "The real standard adds a few more options, such as one short code for a block that is all zeros.")}${cite("rice")}</p>`,

        remember: [
          L("卫星的相机产生数据比下行链路快，所以压缩在卫星上就开始了，而且方法要简单、能实时运行、经得起传输错误。", "A satellite's camera makes data faster than its downlink can send, so compression starts on board, with methods that are simple, real-time and robust to transmission errors."),
          L("数据量和链路决定方法：Landsat 保持无损（约 1.5:1），哨兵 2 号要用有损小波（约 2.9:1）才发得完。", "Data volume and the link decide the method: Landsat stays lossless (about 1.5:1), while Sentinel-2 needs lossy wavelets (about 2.9:1) to fit its link."),
          L("缩略图是地面上另做的：先缩小，再有损压缩，只用来挑选影像；JPEG 2000 和 COG 甚至把小图直接存在大文件里。", "Thumbnails are made separately on the ground: shrink, then compress lossily, for choosing scenes only; JPEG 2000 and COG even keep the small picture inside the big file."),
          L("在线平台（如 Google Earth Engine）把图切成小块、存好几层缩小的图，并无损压缩：多占约三分之一的像素，换来只读需要的几块。", "Online platforms such as Google Earth Engine cut images into tiles, keep reduced copies and compress losslessly: about a third more pixels, in return for reading only the few tiles needed."),
        ],
        check: [
          {
            q: L("哨兵 2 号为什么不用无损压缩？", "Why doesn't Sentinel-2 use lossless compression?"),
            options: [L("无损压缩在太空里不能用", "Lossless compression does not work in space"), L("约 1.5:1 的无损压缩，数据流仍然比下行链路快", "At about 1.5:1, a lossless stream would still be faster than its downlink"), L("有损压缩更简单", "Lossy compression is simpler")],
            answer: 1,
            why: L("1.3 Gbit/s ÷ 1.5 ≈ 867 Mbit/s，仍然超过 560 Mbit/s 的链路；Landsat 就在用无损压缩。", "1.3 Gbit/s ÷ 1.5 ≈ 867 Mbit/s, still above the 560 Mbit/s link; Landsat does use lossless compression."),
          },
          {
            q: L("Rice 编码里，一组样本的差值普遍变大时，最好的 k 会怎样？", "In Rice coding, what happens to the best k when a block's differences get larger?"),
            options: [L("变小", "It gets smaller"), L("变大", "It gets larger"), L("不变", "It stays the same")],
            answer: 1,
            why: L("k 是直接写出的低位个数。数越大，就要让更多的位直接写出，否则一元码部分会很长。", "k is the number of low bits written as they are. Larger values need more of them, or the unary part becomes very long."),
          },
          {
            q: L("能不能用 Landsat 的浏览图（JPEG）来做植被变化的科学分析？", "Can you use Landsat's browse JPEGs for a scientific study of vegetation change?"),
            options: [L("可以，它们是全分辨率的", "Yes, they are full resolution"), L("不行，它们经过拉伸和有损压缩，只用来挑选影像", "No, they are stretched and lossily compressed, made for choosing scenes only")],
            answer: 1,
            why: L("分析要用原始的科学数据产品；浏览图的颜色和数值都已经被改过。", "Analysis needs the scientific data products; a browse image's colors and values have already been changed."),
          },
        ],
      };
    },

    mount(root) {
      mountMethodFamily(root.querySelector("[data-sat-family]"), [
        { title: L("预测，再编码差值", "Predict, then code the difference"), methods: [
          { id: "rice", used: L("Landsat 8 / 9（无损）", "Landsat 8 / 9 (lossless)") },
          { id: "kodak-adpcm", used: L("IKONOS、QuickBird、WorldView-1", "IKONOS, QuickBird, WorldView-1") },
          { id: "ccsds-123", used: L("Landsat Next 选定（近无损）", "chosen for Landsat Next (near-lossless)") },
        ] },
        { title: L("小波，再按位平面发送", "Wavelets, then bit-planes"), methods: [
          { id: "icer", used: L("火星车勇气号和机遇号", "Mars rovers Spirit and Opportunity") },
          { id: "ccsds-122", used: L("太阳轨道器 PHI、JUICE 的 JANUS 相机", "Solar Orbiter PHI and JUICE's JANUS camera") },
          { id: "ccsds-122-1", used: L("多波段图像的标准，与 CCSDS 122 配合", "a standard for many-band images, used with CCSDS 122") },
        ] },
        { title: L("分块余弦变换", "Block cosine transform"), methods: [
          { id: "dove-jpeg", used: L("Planet 早期的 Dove（2015 年资料）", "Planet's early Doves (2015 document)") },
        ] },
        { title: L("学习型：一个网络读入所有波段", "Learned: one network reads every band"), methods: [
          { id: "terracodec", used: L("研究代码，用于哨兵 2 号地面产品", "research code for Sentinel-2 ground products") },
        ] },
        { title: L("雷达：按块量化回波，或在星上先算再发", "Radar: quantize echoes block by block, or compute on board first"), methods: [
          { id: "baq", used: L("麦哲伦号、TerraSAR-X、TanDEM-X", "Magellan, TerraSAR-X, TanDEM-X") },
          { id: "fdbaq", used: L("哨兵 1 号", "Sentinel-1") },
          { id: "bfpq", used: "NISAR" },
          { id: "swot-obp", used: L("SWOT（海洋数据）", "SWOT (ocean data)") },
        ] },
        { title: L("激光雷达：只发有信号的部分", "Lidar: send only the part with signal"), methods: [
          { id: "lidar-window", used: "ICESat-2, GEDI" },
        ] },
        { title: L("地面：存档与浏览", "On the ground: archive and browse"), methods: [
          { id: "hdf5-shuffle", used: L("NISAR 的地面产品", "NISAR's ground products") },
          { id: "cog", used: L("Landsat 全分辨率浏览图、哨兵 1 号 GRD", "Landsat full-resolution browse images, Sentinel-1 GRD") },
        ] },
      ]);

      // Experiment 1: compressed stream against the downlink.
      const link = root.querySelector("[data-sat-link]");
      const ratio = link.querySelector("[data-sat-ratio]");
      const RAW = 1300, DOWN = 560;
      const drawLink = () => {
        const r = Number(ratio.value), stream = RAW / r, max = RAW;
        ratio.closest("label").querySelector("output").textContent = r.toFixed(1) + ":1";
        const bar = (name, value, cls) => '<div class="sat-bar"><span>' + name + '</span><div class="' + cls + '" style="width:' + (value / max * 100).toFixed(1) + '%"></div><span>' + Math.round(value) + " Mbit/s</span></div>";
        link.querySelector("[data-sat-bars]").innerHTML =
          bar(L("相机原始数据", "Camera, raw"), RAW, "") +
          bar(L("压缩后", "After compression"), stream, stream <= DOWN ? "ok" : "over") +
          bar(L("下行链路", "Downlink"), DOWN, "link");
        link.querySelector("[data-sat-link-explain]").textContent = stream <= DOWN
          ? L("装得下：压缩后的数据流占链路的 " + Math.round(stream / DOWN * 100) + "%。", "It fits: the compressed stream uses " + Math.round(stream / DOWN * 100) + "% of the link.")
          : L("装不下：压缩后的数据流仍是链路的 " + (stream / DOWN).toFixed(1) + " 倍。至少要压到 " + (RAW / DOWN).toFixed(1) + ":1。", "Too much: the compressed stream is still " + (stream / DOWN).toFixed(1) + " times the link. It needs at least " + (RAW / DOWN).toFixed(1) + ":1.");
      };
      ratio.addEventListener("input", drawLink);
      link.addEventListener("click", event => {
        const preset = event.target.closest("[data-sat-preset]");
        if (!preset) return;
        ratio.value = preset.dataset.satPreset;
        drawLink();
      });
      drawLink();

      // Experiment 2: thumbnails by block averaging.
      const thumb = root.querySelector("[data-sat-thumb]");
      const scene = makeScene();
      mountEarthEngine(root, scene);
      const paint = (canvas, at) => {
        const context = canvas.getContext("2d"), frame = context.createImageData(SCENE, SCENE);
        for (let y = 0; y < SCENE; y++) for (let x = 0; x < SCENE; x++) frame.data.set([...at(y, x), 255], (y * SCENE + x) * 4);
        context.putImageData(frame, 0, 0);
      };
      paint(thumb.querySelector("[data-sat-orig]"), (y, x) => scene[y][x]);
      const block = thumb.querySelector("[data-sat-block]");
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const drawThumb = () => {
        const b = 2 ** Number(block.value), n = SCENE / b;
        block.closest("label").querySelector("output").textContent = b + "×" + b;
        const avg = Array.from({ length: n }, (_, by) => Array.from({ length: n }, (_, bx) => {
          const sum = [0, 0, 0];
          for (let y = by * b; y < by * b + b; y++) for (let x = bx * b; x < bx * b + b; x++) scene[y][x].forEach((v, c) => (sum[c] += v));
          return sum.map(v => Math.round(v / (b * b)));
        }));
        paint(thumb.querySelector("[data-sat-small]"), (y, x) => avg[Math.floor(y / b)][Math.floor(x / b)]);
        thumb.querySelector("[data-sat-small-cap]").textContent = L("缩略图：" + n + "×" + n + " 个像素（放大显示）", "Thumbnail: " + n + "×" + n + " pixels (shown enlarged)");
        thumb.querySelector("[data-sat-thumb-stats]").innerHTML =
          stat(L("保留的像素", "Pixels kept"), n * n + " / " + SCENE * SCENE) +
          stat(L("比例", "Share"), b === 1 ? "1" : "1/" + b * b) +
          stat(L("火星车（1024×1024，16×16 块）", "Mars rover (1024×1024, 16×16 blocks)"), L("约 650 字节", "≈ 650 bytes"));
      };
      block.addEventListener("input", drawThumb);
      drawThumb();

      // Rice coding of one block.
      const rice = root.querySelector("[data-sat-rice]");
      const rowSel = rice.querySelector("[data-sat-row]");
      const drawRice = () => {
        const row = ROWS[rowSel.value], { m, costs, best } = riceBlock(row.samples, row.previous);
        const raw = row.samples.length * 12;
        const shown = costs.filter(c => c.k <= Math.min(11, best.k + 3) && c.k >= Math.max(0, best.k - 3));
        rice.querySelector("[data-sat-rice-out]").innerHTML =
          cells(row.samples, { title: L("样本（前一个样本是 " + row.previous + "）", "Samples (the one before is " + row.previous + ")") }) +
          cells(m, { title: L("差值折成非负数 m", "Differences folded to non-negative m") }) +
          '<div class="sat-rice">' + table(["k", L("这一组的总比特数", "Bits for the block"), L("压缩比（原始 " + raw + " 比特）", "Ratio (raw " + raw + " bits)")],
            shown.map(c => [c.k, c.k === best.k ? '<b class="sat-best">' + c.bits + " ✓</b>" : c.bits, (raw / c.bits).toFixed(2) + ":1"])) + "</div>" +
          '<p class="cells-title">' + L("k = " + best.k + " 时写出的比特（每个码字之间加了空格方便阅读）：", "The bits written with k = " + best.k + " (spaces added between codewords for reading):") + "</p>" +
          '<p class="sat-words"><i>' + best.k.toString(2).padStart(4, "0") + "</i> " + m.map(v => riceWord(v, best.k)).join(" ") + "</p>" +
          '<p class="explain">' + L(
            "最好的 k 是 " + best.k + "：这一组从 " + raw + " 比特变成 " + best.bits + " 比特，" + (raw / best.bits).toFixed(2) + ":1。" +
              (rowSel.value === "busy" ? "差值又大又乱，k 只好取大，几乎省不下什么：这就是 Landsat 平均只有 1.5:1 的原因之一。" : rowSel.value === "edge" ? "两处跳变的差值很大，一元码部分很长，拖累了整组。" : "差值都很小，所以码很短。"),
            "The best k is " + best.k + ": the block goes from " + raw + " bits to " + best.bits + ", " + (raw / best.bits).toFixed(2) + ":1. " +
              (rowSel.value === "busy" ? "The differences are large and irregular, so k has to be large and little is saved; this is one reason Landsat averages only about 1.5:1." : rowSel.value === "edge" ? "The two jumps give large differences whose unary parts are long, dragging down the whole block." : "All the differences are small, so the codes are short.")) + "</p>";
      };
      rowSel.addEventListener("change", drawRice);
      rowSel.addEventListener("input", drawRice);
      drawRice();
    },
  });
})();
