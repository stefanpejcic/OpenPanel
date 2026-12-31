// builds static/dist/output.rtl.css, the mirrored output.css for languages written right to left, run it after every build of output.css:
// NODE_PATH=<folder with rtlcss>/node_modules node static/src/rtl.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const rtlcss = createRequire(path.join(process.env.NODE_PATH, 'x.js'))('rtlcss');
const root = path.join(import.meta.dirname, '..');
const css = fs.readFileSync(path.join(root, 'dist/output.css'), 'utf8');
fs.writeFileSync(path.join(root, 'dist/output.rtl.css'), rtlcss.process(css) + fs.readFileSync(path.join(root, 'src/rtl.css'), 'utf8'));
