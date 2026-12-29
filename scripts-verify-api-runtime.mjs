import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { inspectApiLayout } from './scripts-verify-api-layout.mjs';
const require = createRequire(import.meta.url), { build } = require('@vercel/node'), { FileFsRef } = require('@vercel/build-utils'), ts = require('typescript');
const root = path.dirname(fileURLToPath(import.meta.url)), output = fs.mkdtempSync(path.join(os.tmpdir(), 'machi-api-runtime-')), layout = inspectApiLayout(root), manifest = [];
let scanned = 0;
const invalid = [];
function scanImports(code, name) { const ast = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS); function visit(n) { let spec; if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier))
    spec = n.moduleSpecifier.text;
else if (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(n.expression) && n.expression.text === 'require') && ts.isStringLiteral(n.arguments[0]))
    spec = n.arguments[0].text; if (spec && /^\./.test(spec) && /\.(?:ts|tsx|mts|cts)$/.test(spec))
    invalid.push({ file: name, specifier: spec }); ts.forEachChild(n, visit); } visit(ast); }
for (const entrypoint of layout.entrypoints) {
    const result = await build({ files: { [entrypoint]: new FileFsRef({ fsPath: path.join(root, entrypoint) }) }, entrypoint, workPath: root, repoRootPath: root, config: { zeroConfig: true, projectSettings: { nodeVersion: '24.x', installCommand: '', buildCommand: 'node -e "0"' } }, meta: { skipDownload: true }, considerBuildCommand: true });
    const lambda = result.output?.files ? result.output : result.output[entrypoint.replace(/\.ts$/, '')];
    assert(lambda?.files, 'Missing Lambda output');
    assert.equal(lambda.runtime, 'nodejs24.x');
    const folder = path.join(output, path.basename(entrypoint, '.ts'));
    let files = 0;
    for (const [name, file] of Object.entries(lambda.files)) {
        const target = path.resolve(folder, name);
        assert(target.startsWith(folder + path.sep), 'Artifact path escapes Lambda');
        fs.mkdirSync(path.dirname(target), { recursive: true });
        assert(['FileBlob', 'FileFsRef'].includes(file.type), 'Unsupported Lambda file type: ' + file.type);
        const bytes = file.type === 'FileBlob' ? Buffer.from(file.data) : fs.readFileSync(file.fsPath);
        fs.writeFileSync(target, bytes);
        if (/^(?:api|server|src)\//.test(name.replaceAll('\\', '/')) && name.endsWith('.js')) {
            scanImports(bytes.toString(), entrypoint + ':' + name);
            scanned++;
        }
        assert(!/^(?:api|server|src)\/.*\.(?:ts|tsx|mts|cts)$/.test(name.replaceAll('\\', '/')) || name.endsWith('.d.ts'), 'TypeScript source included in runtime artifact');
        files++;
    }
    manifest.push({ entrypoint, folder, handler: lambda.handler, runtime: lambda.runtime, files });
    console.log('Built ' + entrypoint + ' (' + files + ' files)');
}
assert.deepEqual(invalid, [], 'Compiled JavaScript retains TypeScript imports');
const manifestFile = path.join(output, 'manifest.json');
fs.writeFileSync(manifestFile, JSON.stringify(manifest));
const runner = spawnSync(process.execPath, ['--no-experimental-strip-types', fileURLToPath(new URL('./scripts/api-runtime/execute-built.mjs', import.meta.url)), manifestFile], { encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
process.stdout.write(runner.stdout ?? '');
process.stderr.write(runner.stderr ?? '');
assert.equal(runner.status, 0, 'Packaged API execution failed');
const cases = JSON.parse(fs.readFileSync(path.join(output, 'runtime-results.json')));
const report = { at: new Date().toISOString(), builder: '@vercel/node ' + require('@vercel/node/package.json').version, node: process.version, platform: process.platform, artifacts: manifest.map(({ folder, ...r }) => r), compiledProjectModulesScanned: scanned, invalidTypeScriptReferences: invalid, runtime: cases, productionCredentialsUsed: false, productionWrites: 0 };
fs.mkdirSync(path.join(root, 'node_modules/.cache'), { recursive: true });
fs.writeFileSync(path.join(root, 'node_modules/.cache/api-runtime-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ apiArtifacts: manifest.length, scanned, invalidImports: invalid.length, cases: cases.checks.length, platform: process.platform, node: process.version }));
