/*!
 * GTQR — a tiny, dependency-free QR Code encoder (byte mode, ECC level M)
 * for the GetTogether web app.
 *
 * Written from scratch to the QR Code specification (ISO/IEC 18004):
 *  - byte (8-bit) mode, UTF-8 bytes
 *  - error-correction level M, automatic version selection 1..10
 *  - Reed-Solomon error correction over GF(256)
 *  - data interleaving, format info (BCH), version info (v >= 7)
 *  - finder / separator / timing / alignment / dark-module patterns
 *  - standard zig-zag data placement, all 8 masks evaluated by the
 *    standard penalty rules, lowest-penalty mask wins
 *
 * Usage (browser, plain <script src="/qr.js">):
 *   GTQR.encode(text)                 -> { version, size, modules }
 *   GTQR.svg(text, opts)              -> SVG string (quiet zone included)
 *   GTQR.drawToCanvas(canvas, text, opts)
 *   GTQR.dataURL(text, px)            -> PNG data URL (browser only)
 *
 * `modules` is a size x size 2-D array of booleans, row-major
 * (modules[y][x]), true = dark module. The quiet zone is NOT included
 * in `modules`; the svg/canvas helpers add it.
 *
 * Also works under Node for testing (UMD-style wrapper at the bottom).
 * Throws a clear Error if the text does not fit in version 10-M
 * (max 213 bytes in byte mode).
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.GTQR = api;
  if (typeof globalThis !== 'undefined' && globalThis !== root) globalThis.GTQR = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Tables (ECC level M only)                                           */
  /* ------------------------------------------------------------------ */

  // Total codewords per version (index = version).
  var TOTAL_CODEWORDS = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  // ECC codewords per block, level M.
  var EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  // Number of ECC blocks, level M.
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  // Alignment pattern centre coordinates per version.
  var ALIGNMENT_POS = [
    [],
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50]
  ];
  // 18-bit version-information strings (versions 7..10).
  var VERSION_BITS = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };

  // ECC level M indicator bits for format information.
  var EC_LEVEL_BITS_M = 0; // L=01, M=00, Q=11, H=10

  var PENALTY_N1 = 3, PENALTY_N2 = 3, PENALTY_N3 = 40, PENALTY_N4 = 10;

  /* ------------------------------------------------------------------ */
  /* GF(256) arithmetic (primitive polynomial x^8+x^4+x^3+x^2+1 = 0x11D)  */
  /* ------------------------------------------------------------------ */

  var EXP = new Array(512);
  var LOG = new Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  // Remainder of polynomial division: data (msg) divided by the
  // Reed-Solomon generator of the given degree. Returns `degree` bytes.
  function reedSolomonComputeRemainder(data, degree) {
    var generator = new Array(degree);
    generator[degree - 1] = 1; // start with monomial x^0
    var root = 1;
    for (var i = 0; i < degree; i++) {
      for (var j = 0; j < generator.length; j++) {
        generator[j] = gfMul(generator[j], root);
        if (j + 1 < generator.length) generator[j] ^= generator[j + 1];
      }
      root = gfMul(root, 2);
    }
    var result = new Array(degree);
    for (var k = 0; k < result.length; k++) result[k] = 0;
    for (var p = 0; p < data.length; p++) {
      var factor = data[p] ^ result[0];
      result.shift();
      result.push(0);
      for (var q = 0; q < degree; q++) result[q] ^= gfMul(generator[q], factor);
    }
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* Bit helpers                                                         */
  /* ------------------------------------------------------------------ */

  function BitBuffer() {
    this.bits = []; // array of 0/1
  }
  BitBuffer.prototype.put = function (val, len) {
    for (var i = len - 1; i >= 0; i--) this.bits.push((val >>> i) & 1);
  };
  BitBuffer.prototype.putBytes = function (bytes) {
    for (var i = 0; i < bytes.length; i++) this.put(bytes[i], 8);
  };
  BitBuffer.prototype.length = function () { return this.bits.length; };

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  // UTF-8 encode a JS string into an array of bytes (no TextEncoder needed).
  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        // Surrogate pair -> code point above U+FFFF.
        var c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f),
                   0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
          i++;
        } else {
          out.push(0xef, 0xbf, 0xbd); // replacement char
        }
      } else if (c >= 0xdc00 && c <= 0xdfff) {
        out.push(0xef, 0xbf, 0xbd);
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Format / version information (BCH)                                  */
  /* ------------------------------------------------------------------ */

  // 15-bit format string for ECC level M and the given mask (0..7).
  function formatBits(mask) {
    var data = (EC_LEVEL_BITS_M << 3) | mask; // 5 bits
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9 & 1) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }

  /* ------------------------------------------------------------------ */
  /* Core encoder                                                        */
  /* ------------------------------------------------------------------ */

  function encode(text) {
    if (typeof text !== 'string') text = String(text);
    var bytes = utf8Bytes(text);

    // --- pick the smallest version that fits (level M, byte mode) ---
    var version = -1;
    for (var v = 1; v <= 10; v++) {
      var dataCodewords = TOTAL_CODEWORDS[v] - EC_PER_BLOCK[v] * NUM_BLOCKS[v];
      var ccBits = v <= 9 ? 8 : 16;
      if (4 + ccBits + bytes.length * 8 <= dataCodewords * 8) { version = v; break; }
    }
    if (version < 0) {
      throw new Error(
        'GTQR: text too long for a version 10-M QR code ' +
        '(max 213 bytes in byte mode, got ' + bytes.length + ' bytes). ' +
        'Shorten the text or use a shorter URL.'
      );
    }

    var size = 17 + 4 * version;
    var totalCodewords = TOTAL_CODEWORDS[version];
    var ecPerBlock = EC_PER_BLOCK[version];
    var numBlocks = NUM_BLOCKS[version];
    var dataCodewords = totalCodewords - ecPerBlock * numBlocks;

    // --- build the data bit stream ---
    var bb = new BitBuffer();
    bb.put(0x4, 4); // byte mode indicator 0100
    bb.put(bytes.length, version <= 9 ? 8 : 16);
    bb.putBytes(bytes);
    var capacityBits = dataCodewords * 8;
    var terminator = Math.min(4, capacityBits - bb.length());
    bb.put(0, terminator);
    while (bb.length() % 8 !== 0) bb.put(0, 1);
    var padBytes = [0xec, 0x11];
    var padIdx = 0;
    while (bb.length() < capacityBits) {
      bb.put(padBytes[padIdx % 2], 8);
      padIdx++;
    }
    var data = [];
    for (var b = 0; b < dataCodewords; b++) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bb.bits[b * 8 + k];
      data.push(byte);
    }

    // --- split into blocks, compute ECC, interleave ---
    var numShort = dataCodewords % numBlocks === 0
      ? numBlocks : numBlocks - (dataCodewords % numBlocks);
    // Short blocks hold floor(dataCodewords/numBlocks) bytes; the rest hold one more.
    var shortLen = Math.floor(dataCodewords / numBlocks);
    var blocks = [];
    var offset = 0;
    for (var blk = 0; blk < numBlocks; blk++) {
      var len = blk < numShort ? shortLen : shortLen + 1;
      var blockData = data.slice(offset, offset + len);
      offset += len;
      blocks.push({ data: blockData, ecc: reedSolomonComputeRemainder(blockData, ecPerBlock) });
    }
    var result = [];
    var maxDataLen = shortLen + (numShort < numBlocks ? 1 : 0);
    for (var i2 = 0; i2 < maxDataLen; i2++) {
      for (var j2 = 0; j2 < blocks.length; j2++) {
        if (i2 < blocks[j2].data.length) result.push(blocks[j2].data[i2]);
      }
    }
    for (var i3 = 0; i3 < ecPerBlock; i3++) {
      for (var j3 = 0; j3 < blocks.length; j3++) result.push(blocks[j3].ecc[i3]);
    }
    // result.length must equal totalCodewords.
    var bits = [];
    for (var r = 0; r < result.length; r++) {
      for (var s = 7; s >= 0; s--) bits.push((result[r] >>> s) & 1);
    }

    // --- build the module matrix: function patterns first ---
    var modules = [];   // modules[y][x] boolean
    var isFunction = [];
    for (var y = 0; y < size; y++) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }
    function setFunction(x, yy, dark) {
      if (x < 0 || yy < 0 || x >= size || yy >= size) return;
      modules[yy][x] = !!dark;
      isFunction[yy][x] = true;
    }
    function drawFinder(cx, cy) {
      for (var dy = -1; dy <= 7; dy++) {
        for (var dx = -1; dx <= 7; dx++) {
          var x = cx + dx, yy = cy + dy;
          if (x < 0 || yy < 0 || x >= size || yy >= size) continue;
          var dark;
          if (dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6) {
            dark = dx === 0 || dx === 6 || dy === 0 || dy === 6 ||
                   (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
          } else {
            dark = false; // separator ring
          }
          setFunction(x, yy, dark);
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    // Timing patterns (row 6 / column 6). Do not overwrite finder modules
    // where the timing lines cross the finder patterns.
    for (var t = 0; t < size; t++) {
      if (!isFunction[6][t]) setFunction(t, 6, t % 2 === 0);
      if (!isFunction[t][6]) setFunction(6, t, t % 2 === 0);
    }

    // Alignment patterns. Skip only a pattern whose centre overlaps a
    // finder pattern (the (6, 6) pair); patterns centred on the timing
    // row/column are real and interrupt the timing pattern there.
    var align = ALIGNMENT_POS[version];
    for (var ai = 0; ai < align.length; ai++) {
      for (var aj = 0; aj < align.length; aj++) {
        var ax = align[ai], ay = align[aj];
        if ((ax < 9 && ay < 9) ||
            (ax > size - 10 && ay < 9) ||
            (ax < 9 && ay > size - 10)) continue;
        for (var dy2 = -2; dy2 <= 2; dy2++) {
          for (var dx2 = -2; dx2 <= 2; dx2++) {
            var dark2 = Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1;
            setFunction(ax + dx2, ay + dy2, dark2);
          }
        }
      }
    }

    // Dark module: (8, 4*version + 9).
    setFunction(8, 4 * version + 9, true);

    // Reserve format-information areas (filled in after masking).
    // First copy: 9 modules along row 8 / column 8 near the top-left finder.
    // Second copy: 8 modules along row 8 at the top right, and 7 modules
    // along column 8 at the bottom left (rows size-7..size-1 — the dark
    // module at (8, size-8) is NOT part of it).
    for (var f = 0; f < 9; f++) { setFunction(8, f, false); setFunction(f, 8, false); }
    for (var f2 = 0; f2 < 8; f2++) setFunction(size - 8 + f2, 8, false); // top-right, 8 modules
    for (var f3 = 0; f3 < 7; f3++) setFunction(8, size - 1 - f3, false); // bottom-left, 7 modules
    // Version-information areas (v >= 7).
    if (version >= 7) {
      for (var vi = 0; vi < 18; vi++) {
        var bit = getBit(VERSION_BITS[version], vi);
        var a = size - 11 + (vi % 3);
        var bb2 = Math.floor(vi / 3);
        setFunction(a, bb2, bit);
        setFunction(bb2, a, bit);
      }
    }

    // --- place data bits in the standard zig-zag ---
    var bitIndex = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var jj = 0; jj < 2; jj++) {
          var xx = right - jj;
          var upward = ((right + 1) & 2) === 0;
          var yy2 = upward ? size - 1 - vert : vert;
          if (!isFunction[yy2][xx] && bitIndex < bits.length) {
            modules[yy2][xx] = bits[bitIndex] === 1;
            bitIndex++;
          }
        }
      }
    }
    if (bitIndex !== bits.length) {
      throw new Error('GTQR: internal error — placed ' + bitIndex + ' of ' + bits.length + ' data bits');
    }

    // --- mask selection: evaluate all 8 masks by the standard penalty ---
    var bestMask = 0, bestPenalty = Infinity, bestModules = null;
    for (var mask = 0; mask < 8; mask++) {
      var trial = applyMask(modules, isFunction, size, mask);
      drawFormat(trial, isFunction, size, formatBits(mask));
      var penalty = penaltyScore(trial, size);
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestMask = mask;
        bestModules = trial;
      }
    }

    return { version: version, size: size, mask: bestMask, penalty: bestPenalty, modules: bestModules };
  }

  function drawFormat(mods, isFunction, size, fmt) {
    function set(x, yy, dark) {
      if (x < 0 || yy < 0 || x >= size || yy >= size) return;
      mods[yy][x] = !!dark;
      isFunction[yy][x] = true;
    }
    for (var i = 0; i <= 5; i++) set(8, i, getBit(fmt, i));
    set(8, 7, getBit(fmt, 6));
    set(8, 8, getBit(fmt, 7));
    set(7, 8, getBit(fmt, 8));
    for (var j = 9; j < 15; j++) set(14 - j, 8, getBit(fmt, j));
    for (var k = 0; k < 8; k++) set(size - 1 - k, 8, getBit(fmt, k));
    for (var l = 8; l < 15; l++) set(8, size - 15 + l, getBit(fmt, l));
  }

  function maskBit(mask, row, col) {
    switch (mask) {
      case 0: return (row + col) % 2 === 0;
      case 1: return row % 2 === 0;
      case 2: return col % 3 === 0;
      case 3: return (row + col) % 3 === 0;
      case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
      case 5: return (row * col) % 2 + (row * col) % 3 === 0;
      case 6: return ((row * col) % 2 + (row * col) % 3) % 2 === 0;
      case 7: return ((row + col) % 2 + (row * col) % 3) % 2 === 0;
    }
    return false;
  }

  function applyMask(modules, isFunction, size, mask) {
    var out = [];
    for (var y = 0; y < size; y++) {
      var row = new Array(size);
      for (var x = 0; x < size; x++) {
        row[x] = isFunction[y][x] ? modules[y][x] : (modules[y][x] !== maskBit(mask, y, x));
      }
      out.push(row);
    }
    return out;
  }

  function penaltyScore(mods, size) {
    var score = 0;
    var x, y, i;
    // Rule 1: runs of >= 5 same-colour modules in rows and columns.
    function runPenalty(line) {
      var s = 0, runColor = line[0], runLen = 1;
      for (var k = 1; k < line.length; k++) {
        if (line[k] === runColor) runLen++;
        else {
          if (runLen >= 5) s += PENALTY_N1 + (runLen - 5);
          runColor = line[k]; runLen = 1;
        }
      }
      if (runLen >= 5) s += PENALTY_N1 + (runLen - 5);
      return s;
    }
    for (y = 0; y < size; y++) score += runPenalty(mods[y]);
    for (x = 0; x < size; x++) {
      var col = [];
      for (y = 0; y < size; y++) col.push(mods[y][x]);
      score += runPenalty(col);
    }
    // Rule 2: 2x2 blocks of the same colour.
    for (y = 0; y < size - 1; y++) {
      for (x = 0; x < size - 1; x++) {
        var c = mods[y][x];
        if (c === mods[y][x + 1] && c === mods[y + 1][x] && c === mods[y + 1][x + 1]) score += PENALTY_N2;
      }
    }
    // Rule 3: finder-like patterns 10111010000 / 00001011101.
    function patternPenalty(line) {
      var s = 0;
      for (var k = 0; k + 10 < line.length; k++) {
        var bits = 0;
        for (var b = 0; b < 11; b++) bits = (bits << 1) | (line[k + b] ? 1 : 0);
        if (bits === 0x5d0 || bits === 0x05d) s += PENALTY_N3; // 10111010000 / 00001011101
      }
      return s;
    }
    for (y = 0; y < size; y++) score += patternPenalty(mods[y]);
    for (x = 0; x < size; x++) {
      var col2 = [];
      for (y = 0; y < size; y++) col2.push(mods[y][x]);
      score += patternPenalty(col2);
    }
    // Rule 4: proportion of dark modules deviating from 50% (per 5%).
    var dark = 0;
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (mods[y][x]) dark++;
    var total = size * size;
    var k = Math.floor(Math.abs(dark * 100 / total - 50) / 5);
    score += k * PENALTY_N4;
    return score;
  }

  /* ------------------------------------------------------------------ */
  /* Rendering helpers                                                   */
  /* ------------------------------------------------------------------ */

  function optionsWithDefaults(opts) {
    opts = opts || {};
    return {
      quietZone: opts.quietZone != null ? opts.quietZone : (opts.margin != null ? opts.margin : 4),
      color: opts.color || '#111111',
      background: opts.background || '#ffffff',
      scale: opts.scale || opts.pxPerModule || 8
    };
  }

  function svg(text, opts) {
    var code = encode(text);
    var o = optionsWithDefaults(opts);
    var qz = o.quietZone, n = code.size + 2 * qz;
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n +
      '" width="' + (n * o.scale) + '" height="' + (n * o.scale) +
      '" shape-rendering="crispEdges" role="img" aria-label="QR code">');
    parts.push('<rect width="' + n + '" height="' + n + '" fill="' + o.background + '"/>');
    parts.push('<path fill="' + o.color + '" d="');
    for (var y = 0; y < code.size; y++) {
      for (var x = 0; x < code.size; x++) {
        if (code.modules[y][x]) parts.push('M' + (x + qz) + ' ' + (y + qz) + 'h1v1h-1z');
      }
    }
    parts.push('"/></svg>');
    return parts.join('');
  }

  function drawToCanvas(canvas, text, opts) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      throw new Error('GTQR.drawToCanvas: a <canvas> element is required');
    }
    var code = encode(text);
    var o = optionsWithDefaults(opts);
    var qz = o.quietZone;
    var scale = o.scale;
    if (opts && opts.px) scale = Math.max(1, Math.floor(opts.px / (code.size + 2 * qz)));
    else if (opts && opts.width) scale = Math.max(1, Math.floor(opts.width / (code.size + 2 * qz)));
    var total = (code.size + 2 * qz) * scale;
    canvas.width = total;
    canvas.height = total;
    var ctx = canvas.getContext('2d');
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, total, total);
    ctx.fillStyle = o.color;
    for (var y = 0; y < code.size; y++) {
      for (var x = 0; x < code.size; x++) {
        if (code.modules[y][x]) ctx.fillRect((x + qz) * scale, (y + qz) * scale, scale, scale);
      }
    }
    return canvas;
  }

  function dataURL(text, px) {
    if (typeof document === 'undefined' || !document.createElement) {
      throw new Error('GTQR.dataURL: needs a browser document/canvas — use GTQR.svg(text) instead in Node');
    }
    var canvas = document.createElement('canvas');
    drawToCanvas(canvas, text, { px: px || 512 });
    return canvas.toDataURL('image/png');
  }

  return {
    encode: encode,
    svg: svg,
    drawToCanvas: drawToCanvas,
    dataURL: dataURL,
    maxBytes: 213,
    maxVersion: 10,
    ecLevel: 'M'
  };
});
