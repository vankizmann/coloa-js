import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import * as mupdf from "mupdf";

// Everything that is large, synthetic or broken on purpose is written here at the
// start of a run instead of living in git. The only committed photo is
// photos/person.jpg (1200×1600, one person), and most images derive from it.

export const FixtureDir = join(import.meta.dirname, '..', 'fixtures');
export const GeneratedDir = join(FixtureDir, '.generated');

export const fixture = (name : string) => {
    return join(GeneratedDir, name);
};

const Person = join(FixtureDir, 'photos', 'person.jpg');

// Bump when a fixture changes, so stale ones are written again.
const Version = '4';

const colour = (r : number, g : number, b : number) => {
    return {
        create: {
            width: 400, height: 300, channels: 3 as const, background: { r, g, b }
        },
    };
};

// The red channel grows with x and the green channel with y, so the colour of
// any output pixel tells where in the source it came from.
const grid = async (width : number, height : number) => {

    let data = Buffer.alloc(width * height * 3);

    for ( let y = 0; y < height; y++ ) {
        for ( let x = 0; x < width; x++ ) {
            let offset = (y * width + x) * 3;
            data[offset] = Math.round(x / (width - 1) * 255);
            data[offset + 1] = Math.round(y / (height - 1) * 255);
            data[offset + 2] = 128;
        }
    }

    return sharp(data, {
        raw: {
            width, height, channels: 3
        },
    });
};

// A user interface at 2560×1440: bars, panels and lines of small text, the kind
// of sharp edges WebP has to keep readable.
const screenshot = () => {

    let lines = [...Array(40).keys()].map((index) => {
        return `<text x="380" y="${150 + index * 30}" font-family="Helvetica, Arial" font-size="18" fill="#1f2328">Line ${index + 1}: the quick brown fox jumps over the lazy dog 0123456789</text>`;
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440">
        <rect width="2560" height="1440" fill="#ffffff"/>
        <rect width="2560" height="72" fill="#2b70e3"/>
        <text x="32" y="46" font-family="Helvetica, Arial" font-size="28" fill="#ffffff">coloa dashboard</text>
        <rect y="72" width="320" height="1368" fill="#f6f8fa"/>
        <rect x="2000" y="120" width="480" height="300" rx="12" fill="#e7f0fd" stroke="#2b70e3"/>
        ${lines.join('')}
    </svg>`;
};

const pdf = (pages : any[], options : string = '') => {

    let document = new mupdf.PDFDocument();

    for ( let page of pages ) {
        document.insertPage(-1, document.addPage(page.box, 0, {}, page.content));
    }

    return Buffer.from(document.saveToBuffer(options).asUint8Array());
};

const A4 = [
    0, 0, 595, 842
];

const fill = (r : number, g : number, b : number, box : number[]) => {
    return `${r} ${g} ${b} rg ${box[0]} ${box[1]} ${box[2]} ${box[3]} re f`;
};

const box = (type : string) => {

    let ftyp = Buffer.alloc(24);

    ftyp.writeUInt32BE(24, 0);
    ftyp.write('ftyp', 4);
    ftyp.write(type, 8);
    ftyp.write(type, 16);

    return Buffer.concat([
        ftyp, Buffer.alloc(64)
    ]);
};

const writers : any = {

    'landscape.jpg': async (person : any) => person.clone().resize(4000, 3000, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer(),
    'portrait.jpg': async (person : any) => person.clone().resize(3000, 4000, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer(),
    'small.jpg': async (person : any) => person.clone().resize(800, 600, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer(),
    'person-left.jpg': async (person : any) => person.clone().flop().jpeg({ quality: 90 }).toBuffer(),
    'grid.png': async () => (await grid(4000, 3000)).png().toBuffer(),
    'screenshot.png': async () => sharp(Buffer.from(screenshot())).png().toBuffer(),
    'gradient.png': async () => (await grid(1280, 720)).png().toBuffer(),

    // Stored lying on its side with orientation 6, so it shows upright as portrait.
    'exif-orientation.jpg': async (person : any) => person.clone().rotate(270).jpeg().withMetadata({ orientation: 6 }).toBuffer(),
    'exif-gps.jpg': async (person : any) => person.clone().jpeg().withExif({
        IFD0: { Copyright: 'coloa test' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '52/1 31/1 0/1' },
    }).toBuffer(),

    'alpha.png': async (person : any) => sharp({
        create: { width: 800, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite([
        { input: await person.clone().resize(400, 600, { fit: 'cover' }).toBuffer(), left: 400, top: 0 },
    ]).png().toBuffer(),
    'still.gif': async (person : any) => person.clone().resize(800, 600, { fit: 'cover' }).gif().toBuffer(),
    'animated.gif': async () => sharp([...Array(10).keys()].map((index) => colour(index * 25, 0, 255 - index * 25)), { join: { animated: true } }).gif().toBuffer(),
    'photo.tiff': async (person : any) => person.clone().resize(800, 600, { fit: 'cover' }).tiff().toBuffer(),
    'multipage.tiff': async () => sharp([colour(255, 0, 0), colour(0, 255, 0), colour(0, 0, 255)], { join: { animated: true } }).tiff().toBuffer(),
    'photo.avif': async (person : any) => person.clone().resize(800, 600, { fit: 'cover' }).avif().toBuffer(),
    'photo.webp': async (person : any) => person.clone().resize(800, 600, { fit: 'cover' }).webp({ quality: 70 }).toBuffer(),
    'animated.webp': async () => sharp([...Array(10).keys()].map((index) => colour(255 - index * 25, index * 25, 0)), { join: { animated: true } }).webp().toBuffer(),

    'three-pages.pdf': async () => pdf([
        { box: A4, content: fill(1, 0, 0, A4) },
        { box: A4, content: fill(0, 1, 0, A4) },
        { box: A4, content: fill(0, 0, 1, A4) },
    ]),
    'a4-landscape.pdf': async () => pdf([
        { box: [0, 0, 842, 595], content: fill(0, 0, 1, [0, 0, 842, 595]) },
    ]),
    'transparent.pdf': async () => pdf([
        { box: A4, content: fill(0, 0, 0, [100, 100, 50, 50]) },
    ]),
    'encrypted.pdf': async () => pdf([
        { box: A4, content: fill(1, 0, 0, A4) },
    ], 'encrypt=aes-256,user-password=secret,owner-password=secret'),
    'poster.pdf': async () => pdf([
        { box: [0, 0, 2384, 3370], content: fill(0, 1, 0, [0, 0, 2384, 3370]) },
    ]),
    'empty.pdf': async () => Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n'),

    'text.txt': async () => Buffer.from('This is not an image.\n'),
    'image.svg': async () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'),
    'image.heic': async () => box('heic'),
    'video.mp4': async () => box('isom'),
};

// Derived from other fixtures, so they are written after them.
const derived : any = {
    'jpeg-as.png': async () => readFile(fixture('small.jpg')),
    'truncated.jpg': async () => (await readFile(fixture('landscape.jpg'))).subarray(0, 200000),
    'truncated.pdf': async () => (await readFile(fixture('three-pages.pdf'))).subarray(0, 300),

    // A valid JPEG followed by padding: readers stop at its end marker, but the
    // file is over the 20 MB limit.
    'oversize.jpg': async () => Buffer.concat([
        await readFile(fixture('small.jpg')), Buffer.alloc(21 * 1024 * 1024)
    ]),

    // 100 megapixels of one colour compress to a small file: a decompression bomb.
    'bomb.png': async () => sharp({
        create: { width: 10000, height: 10000, channels: 3, background: { r: 200, g: 50, b: 50 } },
        limitInputPixels: false,
    }).png({ compressionLevel: 9 }).toBuffer(),
};

export const generate = async () => {

    let marker = join(GeneratedDir, '.version');

    if ( existsSync(marker) && (await readFile(marker, 'utf8')) === Version ) {
        return;
    }

    await mkdir(GeneratedDir, {
        recursive: true,
    });

    let person = sharp(Person);

    for ( let [name, write] of Object.entries(writers) as any[] ) {
        await writeFile(fixture(name), await write(person));
    }

    for ( let [name, write] of Object.entries(derived) as any[] ) {
        await writeFile(fixture(name), await write());
    }

    await writeFile(marker, Version);
};