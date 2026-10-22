// Generatore QR minimale: modalità byte, correzione errori M, versioni 1-14, maschera 0.
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24];
const NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9];
const MAX_VERSION = ECC_PER_BLOCK.length - 1;

const rawModules = (ver) => {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const align = Math.floor(ver / 7) + 2;
        result -= (25 * align - 10) * align - 55;
        if (ver >= 7) result -= 36;
    }
    return result;
};

const dataCapacity = (ver) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ver] * NUM_BLOCKS[ver];

const gfMul = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11d);
        z ^= ((y >>> i) & 1) * x;
    }
    return z;
};

const rsDivisor = (degree) => {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
        for (let j = 0; j < degree; j++) {
            result[j] = gfMul(result[j], root);
            if (j + 1 < degree) result[j] ^= result[j + 1];
        }
        root = gfMul(root, 2);
    }
    return result;
};

const rsRemainder = (data, divisor) => {
    const result = new Array(divisor.length).fill(0);
    for (const b of data) {
        const factor = b ^ result.shift();
        result.push(0);
        divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
    }
    return result;
};

const encodeData = (bytes, ver) => {
    const bits = [];
    const push = (value, length) => {
        for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };
    push(0b0100, 4);
    push(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach((b) => push(b, 8));

    const capacityBits = dataCapacity(ver) * 8;
    push(0, Math.min(4, capacityBits - bits.length));
    push(0, (8 - (bits.length % 8)) % 8);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
        codewords.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    }
    for (let pad = 0xec; codewords.length < dataCapacity(ver); pad ^= 0xec ^ 0x11) codewords.push(pad);

    return codewords;
};

const addEccAndInterleave = (data, ver) => {
    const numBlocks = NUM_BLOCKS[ver];
    const eccLen = ECC_PER_BLOCK[ver];
    const rawCodewords = Math.floor(rawModules(ver) / 8);
    const numShort = numBlocks - (rawCodewords % numBlocks);
    const shortLen = Math.floor(rawCodewords / numBlocks);
    const divisor = rsDivisor(eccLen);
    const blocks = [];

    for (let i = 0, k = 0; i < numBlocks; i++) {
        const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
        k += dat.length;
        const ecc = rsRemainder(dat, divisor);
        if (i < numShort) dat.push(0);
        blocks.push(dat.concat(ecc));
    }

    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
        blocks.forEach((block, j) => {
            if (i !== shortLen - eccLen || j >= numShort) result.push(block[i]);
        });
    }
    return result;
};

const buildMatrix = (codewords, ver) => {
    const size = ver * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));
    const setFn = (x, y, dark) => {
        modules[y][x] = dark;
        isFunction[y][x] = true;
    };

    for (let i = 0; i < size; i++) {
        setFn(6, i, i % 2 === 0);
        setFn(i, 6, i % 2 === 0);
    }

    const finder = (cx, cy) => {
        for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
                const dist = Math.max(Math.abs(dx), Math.abs(dy));
                const x = cx + dx;
                const y = cy + dy;
                if (x >= 0 && x < size && y >= 0 && y < size) setFn(x, y, dist !== 2 && dist !== 4);
            }
        }
    };
    finder(3, 3);
    finder(size - 4, 3);
    finder(3, size - 4);

    const alignPositions = [];
    if (ver > 1) {
        const count = Math.floor(ver / 7) + 2;
        const step = Math.ceil((ver * 4 + 4) / (count * 2 - 2)) * 2;
        alignPositions.push(6);
        for (let pos = size - 7; alignPositions.length < count; pos -= step) alignPositions.splice(1, 0, pos);
    }
    const last = alignPositions.length - 1;
    alignPositions.forEach((cx, i) => {
        alignPositions.forEach((cy, j) => {
            if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
            for (let dy = -2; dy <= 2; dy++) {
                for (let dx = -2; dx <= 2; dx++) setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
            }
        });
    });

    // Formato: livello M (00) con maschera 0.
    const mask = 0;
    let rem = mask;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fmt = ((mask << 10) | rem) ^ 0x5412;
    const fbit = (i) => ((fmt >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) setFn(8, i, fbit(i));
    setFn(8, 7, fbit(6));
    setFn(8, 8, fbit(7));
    setFn(7, 8, fbit(8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, fbit(i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, fbit(i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, fbit(i));
    setFn(8, size - 8, true);

    if (ver >= 7) {
        let r = ver;
        for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
        const bits = (ver << 12) | r;
        for (let i = 0; i < 18; i++) {
            const dark = ((bits >>> i) & 1) !== 0;
            const a = size - 11 + (i % 3);
            const b = Math.floor(i / 3);
            setFn(a, b, dark);
            setFn(b, a, dark);
        }
    }

    let n = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert++) {
            for (let j = 0; j < 2; j++) {
                const x = right - j;
                const upward = ((right + 1) & 2) === 0;
                const y = upward ? size - 1 - vert : vert;
                if (!isFunction[y][x] && n < codewords.length * 8) {
                    modules[y][x] = ((codewords[n >>> 3] >>> (7 - (n & 7))) & 1) !== 0;
                    n++;
                }
                if (!isFunction[y][x] && (x + y) % 2 === 0) modules[y][x] = !modules[y][x];
            }
        }
    }

    return modules;
};

/** Ritorna il markup SVG del QR code per il testo indicato (null se troppo lungo). */
export function qrSvg(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    let ver = 1;
    while (ver <= MAX_VERSION && 4 + (ver < 10 ? 8 : 16) + bytes.length * 8 > dataCapacity(ver) * 8) ver++;
    if (ver > MAX_VERSION) return null;

    const modules = buildMatrix(addEccAndInterleave(encodeData(bytes, ver), ver), ver);
    const border = 2;
    const size = modules.length + border * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => {
        if (dark) path += `M${x + border},${y + border}h1v1h-1z`;
    }));

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
