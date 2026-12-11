"use strict";

const side = 8;
const samples = ["斜边", "渐变", "细纹"];
const clampPixel = value => Math.max(0, Math.min(255, Math.round(value)));
const emptyBlock = () => Array.from({ length: side }, () => Array(side).fill(0));

function sampleBlock(kind) {
  return emptyBlock().map((row, y) => row.map((_, x) => {
    if (kind === "渐变") return 30 + 17 * x + 10 * y;
    if (kind === "细纹") return 82 + 13 * x + (x % 2 ? 47 : -23) + (y % 2 ? 17 : -9);
    return x + y * 0.75 < 6.5 ? 35 + 8 * y + 4 * x : 210 - 5 * y + 3 * x;
  }));
}

const basis = emptyBlock().map((row, frequency) => row.map((_, x) =>
  (frequency === 0 ? 1 / Math.sqrt(8) : 0.5) * Math.cos((2 * x + 1) * frequency * Math.PI / 16)
));

const jpegLuma = [
  [16,11,10,16,24,40,51,61], [12,12,14,19,26,58,60,55],
  [14,13,16,24,40,57,69,56], [14,17,22,29,51,87,80,62],
  [18,22,37,56,68,109,103,77], [24,35,55,64,81,104,113,92],
  [49,64,78,87,103,121,120,101], [72,92,95,98,112,100,103,99],
];

function maxError(original, decoded) {
  return Math.max(...original.flatMap((row, y) => row.map((value, x) => Math.abs(value - decoded[y][x]))));
}

function jpegBlock(original, quality) {
  const scale = quality < 50 ? 5000 / quality : 200 - 2 * quality;
  const steps = jpegLuma.map(row => row.map(value => Math.min(255, Math.max(1, Math.floor((value * scale + 50) / 100)))));
  const coefficients = emptyBlock();
  for (let v = 0; v < side; v++) {
    for (let u = 0; u < side; u++) {
      let sum = 0;
      for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
          sum += (original[y][x] - 128) * basis[v][y] * basis[u][x];
        }
      }
      coefficients[v][u] = Math.round(sum / steps[v][u]);
    }
  }
  const decoded = emptyBlock().map((row, y) => row.map((_, x) => {
    let sum = 128;
    for (let v = 0; v < side; v++) {
      for (let u = 0; u < side; u++) {
        sum += coefficients[v][u] * steps[v][u] * basis[v][y] * basis[u][x];
      }
    }
    return clampPixel(sum);
  }));
  return { coefficients, decoded };
}

function paeth(left, up, corner) {
  const estimate = left + up - corner;
  const distances = [left, up, corner].map(value => Math.abs(estimate - value));
  return [left, up, corner][distances.indexOf(Math.min(...distances))];
}

const pngPredictors = {
  None: () => 0,
  Sub: left => left,
  Up: (_, up) => up,
  Average: (left, up) => Math.floor((left + up) / 2),
  Paeth: paeth,
};

function pngFilter(source, predict) {
  const filtered = emptyBlock();
  const decoded = emptyBlock();
  const at = (block, x, y) => x < 0 || y < 0 ? 0 : block[y][x];
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const p = predict(at(source, x - 1, y), at(source, x, y - 1), at(source, x - 1, y - 1));
      filtered[y][x] = (source[y][x] - p + 256) % 256;
      const q = predict(at(decoded, x - 1, y), at(decoded, x, y - 1), at(decoded, x - 1, y - 1));
      decoded[y][x] = (q + filtered[y][x]) % 256;
    }
  }
  return { filtered, decoded };
}

function haarLine(line, inverse) {
  const half = line.length / 2;
  const result = Array(line.length);
  for (let i = 0; i < half; i++) {
    if (inverse) {
      const detail = line[i + half];
      const even = line[i] - Math.floor(detail / 2);
      result[2 * i] = even;
      result[2 * i + 1] = even + detail;
    } else {
      const detail = line[2 * i + 1] - line[2 * i];
      result[i] = line[2 * i] + Math.floor(detail / 2);
      result[i + half] = detail;
    }
  }
  return result;
}

function haarBlock(original, inverse = false) {
  const block = original.map(row => [...row]);
  const sizes = inverse ? [2, 4, 8] : [8, 4, 2];
  for (const size of sizes) {
    const rows = () => {
      for (let y = 0; y < size; y++) {
        block[y].splice(0, size, ...haarLine(block[y].slice(0, size), inverse));
      }
    };
    const columns = () => {
      for (let x = 0; x < size; x++) {
        const line = haarLine(block.slice(0, size).map(row => row[x]), inverse);
        line.forEach((value, y) => { block[y][x] = value; });
      }
    };
    if (inverse) {
      columns();
      rows();
    } else {
      rows();
      columns();
    }
  }
  return block;
}

function residualBlock(original, delta) {
  const base = emptyBlock().map((row, y) => row.map((_, x) => {
    const x0 = x - x % 2;
    const y0 = y - y % 2;
    return Math.round((original[y0][x0] + original[y0][x0 + 1] +
      original[y0 + 1][x0] + original[y0 + 1][x0 + 1]) / 4);
  }));
  const stride = 2 * delta + 1;
  const residual = original.map((row, y) => row.map((value, x) =>
    stride * Math.round((value - base[y][x]) / stride)
  ));
  const decoded = base.map((row, y) => row.map((value, x) => clampPixel(value + residual[y][x])));
  return { base, residual, decoded };
}

function draw(canvas, block, mode = "gray") {
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) return;
  const frame = context.createImageData(side, side);
  let i = 0;
  for (const value of block.flat()) {
    if (mode === "gray") {
      const gray = clampPixel(value);
      frame.data.set([gray, gray, gray, 255], i);
    } else {
      const intensity = Math.min(1, Math.log1p(Math.abs(value)) / 5);
      const tint = value < 0 ? [239, 149, 137] : [211, 239, 168];
      frame.data.set([24, 41, 45, 255].map((c, k) => k === 3 ? 255 : Math.round(c + intensity * (tint[k] - c))), i);
    }
    i += 4;
  }
  context.putImageData(frame, 0, 0);
}

const figures = labels => labels.map(label =>
  '<figure><canvas role="img" aria-label="' + label + '"></canvas><figcaption>' + label + '</figcaption></figure>'
).join("");

function siteLab(container, type, mini = false) {
  if (type === "entropy") {
    container.innerHTML = `
      <p class="lab-intro">假设残差只有两种。提高零残差的概率，看看理想平均码长怎样变化。</p>
      <div class="lab-controls"><label>零残差概率 <output data-value></output>
        <input type="range" min="50" max="99" value="83" aria-label="零残差概率"></label></div>
      <div class="bar-label">固定一位编码 <span>1.000 bit / 样本</span><div class="bar"><span style="width:100%"></span></div></div>
      <div class="bar-label">熵下界 <span data-bits></span><div class="bar"><span data-bar></span></div></div>
      <p class="result" aria-live="polite"></p>`;
    const range = container.querySelector("input");
    const render = () => {
      const p = Number(range.value) / 100;
      const h = -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
      container.querySelector("output").textContent = range.value + "%";
      container.querySelector("[data-bits]").textContent = h.toFixed(3) + " bit / 样本";
      container.querySelector("[data-bar]").style.width = h * 100 + "%";
      container.querySelector(".result").textContent = "理想编码零残差约需 " + (-Math.log2(p)).toFixed(3) + " bit。";
    };
    range.addEventListener("input", render);
    render();
    return;
  }

  const configs = {
    dct: {
      panels: ["原图块", "量化系数", "重建图块"], name: "JPEG 质量",
      min: 1, max: 100, value: 40,
      intro: "把质量调低，观察量化系数怎样变成零。这里计算单个亮度块的变换、量化和逆变换。",
      run: (source, setting) => {
        const { coefficients, decoded } = jpegBlock(source, setting);
        const count = coefficients.flat().filter(Boolean).length;
        return { blocks: [source, coefficients, decoded], message: "非零系数 " + count + " / 64 · 最大像素误差 " + maxError(source, decoded) };
      },
    },
    predict: {
      panels: ["原图块", "有符号残差", "重建图块"], name: "预测滤波器",
      options: Object.keys(pngPredictors),
      intro: "对单通道像素分别试 None、Sub、Up 或 Paeth。图中以有符号方式显示字节残差。",
      run: (source, setting) => {
        const { filtered, decoded } = pngFilter(source, pngPredictors[setting]);
        const signed = filtered.map(row => row.map(value => value < 128 ? value : value - 256));
        const zeroCount = filtered.flat().filter(value => value === 0).length;
        return { blocks: [source, signed, decoded], message: "零残差 " + zeroCount + " / 64 · 最大像素误差 " + maxError(source, decoded) };
      },
    },
    wave: {
      panels: ["原图块", "保留的子带", "重建图块"], name: "保留的细节层",
      min: 0, max: 3, value: 3,
      intro: "对 8×8 图块做三层整数 Haar lifting。把滑块拉到 0，只保留最粗尺度，再逐层加回细节。",
      run: (source, levels) => {
        const limit = 2 ** levels;
        const transformed = haarBlock(source).map((row, y) => row.map((value, x) => x < limit && y < limit ? value : 0));
        const decoded = haarBlock(transformed, true).map(row => row.map(clampPixel));
        return { blocks: [source, transformed, decoded], message: "保留位置 " + limit ** 2 + " / 64 · 最大像素误差 " + maxError(source, decoded) };
      },
    },
    residual: {
      panels: ["原图块", "近似底图", "量化残差", "重建图块"], name: "最大允许误差 δ",
      min: 0, max: 25, value: 0,
      intro: "用局部平均产生底图，残差取整到最近的 2δ+1 的倍数。设 δ=12 可测试 8 位满量程约 5% 的逐点容差。",
      run: (source, delta) => {
        const { base, residual, decoded } = residualBlock(source, delta);
        return { blocks: [source, base, residual, decoded], message: "实测最大误差 " + maxError(source, decoded) + " ≤ " + delta + " · 量化步长 " + (2 * delta + 1) };
      },
    },
  };

  const config = configs[type];
  const rangeMarkup = '<input type="range" min="' + config.min + '" max="' + config.max + '" value="' + config.value + '" aria-label="' + config.name + '">';
  const optionsMarkup = options => options.map(option => '<option>' + option + '</option>').join("");
  if (mini) {
    container.innerHTML = '<div class="mini-panels">' + figures(config.panels) +
      '</div><label class="mini-control">' + config.name + rangeMarkup + '<output></output></label>';
  } else {
    const setting = config.options
      ? '<select data-setting aria-label="' + config.name + '">' + optionsMarkup(config.options) + '</select>'
      : rangeMarkup;
    container.innerHTML = '<p class="lab-intro">' + config.intro +
      '</p><div class="lab-controls"><label>示例图块<select data-sample>' + optionsMarkup(samples) + '</select></label>' +
      '<label><span>' + config.name + ' <output></output></span>' + setting + '</label></div>' +
      '<div class="sample-grid">' + figures(config.panels) + '</div><p class="result" aria-live="polite"></p>';
  }

  const canvases = [...container.querySelectorAll("canvas")];
  const control = container.querySelector("input, [data-setting]");
  const sample = container.querySelector("[data-sample]");
  const output = container.querySelector("output");
  const summary = container.querySelector(".result");
  const render = () => {
    const pixels = sampleBlock(sample?.value ?? samples[0]);
    const setting = config.options ? control.value : Number(control.value);
    const result = config.run(pixels, setting);
    const heatmapIndex = type === "residual" ? 2 : 1;
    result.blocks.forEach((block, i) => draw(canvases[i], block, i === heatmapIndex ? "heat" : "gray"));
    output.textContent = config.options ? "" : setting;
    if (summary) summary.textContent = result.message;
  };
  control.addEventListener("input", render);
  sample?.addEventListener("input", render);
  render();
}
