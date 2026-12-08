const PureQR = (() => {
  // GF(256) arithmetic with primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const out = new Array(ecLen).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ out[0];
      out.shift();
      out.push(0);
      for (let j = 0; j < ecLen; j++) {
        out[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return out;
  }

  // Version 1..6 capacities for EC Level L (total data codewords, ec codewords per block, blocks)
  const SPECS = {
    1: { totalData: 19, ecPerBlock: 7, blocks: 1 },
    2: { totalData: 34, ecPerBlock: 10, blocks: 1 },
    3: { totalData: 55, ecPerBlock: 15, blocks: 1 },
    4: { totalData: 80, ecPerBlock: 20, blocks: 1 },
    5: { totalData: 108, ecPerBlock: 26, blocks: 1 },
    6: { totalData: 136, ecPerBlock: 18, blocks: 2 }
  };

  const ALIGN_CENTERS = {
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34]
  };

  function pickVersion(byteLen) {
    for (let v = 1; v <= 6; v++) {
      const countBits = v < 10 ? 8 : 16;
      const maxChars = Math.floor((SPECS[v].totalData * 8 - 4 - countBits) / 8);
      if (byteLen <= maxChars) return v;
    }
    return 6;
  }

  function buildCodewords(text, version) {
    const bytes = new TextEncoder().encode(text);
    const spec = SPECS[version];
    const maxBytes = spec.totalData - 2;
    const sliced = bytes.length > maxBytes ? bytes.slice(0, maxBytes) : bytes;

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Mode indicator: 0100 = Byte mode
    pushBits(0b0100, 4);
    pushBits(sliced.length, 8);
    for (let i = 0; i < sliced.length; i++) pushBits(sliced[i], 8);

    const totalBits = spec.totalData * 8;
    const termLen = Math.min(4, totalBits - bits.length);
    if (termLen > 0) pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
      dataBytes.push(b);
    }

    const pads = [0xec, 0x11];
    let pIdx = 0;
    while (dataBytes.length < spec.totalData) {
      dataBytes.push(pads[pIdx % 2]);
      pIdx++;
    }

    const blockSize = Math.floor(spec.totalData / spec.blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < spec.blocks; b++) {
      const len = blockSize + (b < spec.totalData % spec.blocks ? 1 : 0);
      const blk = dataBytes.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, spec.ecPerBlock));
    }

    const finalBytes = [];
    const maxLen = Math.max(...dataBlocks.map(d => d.length));
    for (let i = 0; i < maxLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalBytes.push(ecBlocks[b][i]);
      }
    }

    const stream = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let k = 7; k >= 0; k--) stream.push((finalBytes[i] >>> k) & 1);
    }
    return stream;
  }

  function createMatrix(version, stream) {
    const size = version * 4 + 17;
    const grid = Array.from({ length: size }, () => Array(size).fill(null));
    const isFunc = Array.from({ length: size }, () => Array(size).fill(false));

    function setMod(r, c, dark, func = true) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      grid[r][c] = dark ? 1 : 0;
      if (func) isFunc[r][c] = true;
    }

    function finder(r0, c0) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inCore = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setMod(rr, cc, inCore && (border || center), true);
        }
      }
    }

    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);

    // Alignment patterns for v >= 2
    if (ALIGN_CENTERS[version]) {
      const centers = ALIGN_CENTERS[version];
      for (const r of centers) {
        for (const c of centers) {
          if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dist = Math.max(Math.abs(dr), Math.abs(dc));
              setMod(r + dr, c + dc, dist === 2 || dist === 0, true);
            }
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const val = (i % 2 === 0);
      setMod(6, i, val, true);
      setMod(i, 6, val, true);
    }

    // Dark module
    setMod(size - 8, 8, true, true);

    // Reserve format info cells
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = true;
      if (!isFunc[i][8]) isFunc[i][8] = true;
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = true;
      isFunc[size - 1 - i][8] = true;
    }

    // Zigzag placement
    let idx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < size; step++) {
        const row = upward ? (size - 1 - step) : step;
        for (let d = 0; d < 2; d++) {
          const c = col - d;
          if (!isFunc[row][c]) {
            const bit = idx < stream.length ? stream[idx++] : 0;
            grid[row][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Apply mask 0: (row + col) % 2 === 0
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && ((r + c) % 2 === 0)) {
          grid[r][c] ^= 1;
        }
      }
    }

    // Format info for EC Level L (01) and Mask 0 (000) -> 01000 -> BCH -> 0x77c4
    const fmtBits = [0,0,1,0,0,0,1,1,1,1,1,0,1,1,1];
    // Place around top-left
    const tlCoords = [
      [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[7,8],[8,8],
      [8,7],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0]
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = tlCoords[i];
      grid[r][c] = fmtBits[i];
    }
    // Place top-right and bottom-left
    for (let i = 0; i < 8; i++) {
      grid[8][size - 1 - i] = fmtBits[i];
    }
    for (let i = 8; i < 15; i++) {
      grid[size - 15 + i][8] = fmtBits[i];
    }

    return grid;
  }

  function renderToCanvas(container, text, pxSize = 220) {
    container.innerHTML = '';
    const v = pickVersion(new TextEncoder().encode(text).length);
    const stream = buildCodewords(text, v);
    const grid = createMatrix(v, stream);
    const n = grid.length;
    const quiet = 4;
    const totalMods = n + quiet * 2;
    const scale = Math.max(4, Math.floor(pxSize / totalMods));
    const dim = totalMods * scale;

    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    canvas.style.width = pxSize + 'px';
    canvas.style.height = pxSize + 'px';
    canvas.style.imageRendering = 'pixelated';

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#0b1120';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }

    container.appendChild(canvas);
    return v;
  }

  return { renderToCanvas };
})();
