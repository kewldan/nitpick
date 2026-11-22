import assert from 'node:assert/strict';
import { test } from 'node:test';

import { strToU8, zipSync } from 'fflate';

import { readZip, sortPaths } from '../src/lib/zip.ts';

test('readZip keeps source files and drops build output and binaries', () => {
  const zip = zipSync({
    'hw3/src/main.cpp': strToU8('int main() {}\n'),
    'hw3/src/util.h': strToU8('#pragma once\n'),
    'hw3/CMakeLists.txt': strToU8('project(hw3)\n'),
    'hw3/cmake-build-debug/hw3.o': strToU8('x'),
    'hw3/build/out.txt': strToU8('log'),
    'hw3/.git/HEAD': strToU8('ref: main'),
    'hw3/img/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 1]),
    'hw3/data.bin2': new Uint8Array([1, 0, 2, 0, 3]),
    'hw3/empty.txt': strToU8('   \n'),
    '__MACOSX/hw3/._main.cpp': strToU8('junk'),
  });
  const res = readZip(zip, 'homework.zip');
  assert.equal(res.name, 'hw3');
  assert.deepEqual(
    res.files.map((f) => `${f.path}:${f.language}`),
    ['src/main.cpp:cpp', 'src/util.h:cpp', 'CMakeLists.txt:cmake'],
  );
  const reasons = Object.fromEntries(res.skipped.map((s) => [s.path, s.reason]));
  assert.equal(reasons['hw3/build/out.txt'], 'tool-folder');
  assert.equal(reasons['hw3/img/logo.png'], 'binary');
  assert.equal(reasons['hw3/data.bin2'], 'not-text');
  assert.equal(reasons['hw3/empty.txt'], 'empty');
});

test('readZip keeps source folders named like build output', () => {
  const zip = zipSync({
    'lab4/CMakeLists.txt': strToU8('project(lab4)\n'),
    'lab4/bin/CMakeLists.txt': strToU8('add_executable(lab4 main.cpp)\n'),
    'lab4/bin/main.cpp': strToU8('int main() {}\n'),
    'lab4/lib/hamming.hpp': strToU8('#pragma once\n'),
    'lab4/build/CMakeCache.txt': strToU8('CMAKE_BUILD_TYPE:STRING=Debug\n'),
    'lab4/build/config.h': strToU8('#define X 1\n'),
    'lab4/build/CMakeFiles/3.30/CompilerIdCXX/CMakeCXXCompilerId.cpp': strToU8('int x;\n'),
    'lab4/dist/app.js': strToU8('console.log(1);\n'),
    'lab4/out/Debug/log.txt': strToU8('done\n'),
  });
  const res = readZip(zip, 'lab4.zip');
  assert.deepEqual(res.files.map((f) => f.path), [
    'bin/CMakeLists.txt',
    'bin/main.cpp',
    'lib/hamming.hpp',
    'CMakeLists.txt',
  ]);
  assert.ok(res.skipped.every((s) => s.reason === 'tool-folder'));
});

test('headers in a pure C project are C', () => {
  const zip = zipSync({ 'a.c': strToU8('int x;'), 'a.h': strToU8('int x;') });
  const res = readZip(zip, 'c.zip');
  assert.deepEqual(res.files.map((f) => f.language), ['c', 'c']);
  assert.equal(res.name, 'c');
});

test('readZip rejects a file that is not an archive', () => {
  assert.throws(() => readZip(strToU8('not a zip'), 'x.zip'));
});

test('sortPaths puts folders before files at each level', () => {
  const sorted = sortPaths([
    { path: 'main.cpp' },
    { path: 'src/b.cpp' },
    { path: 'src/a/x.cpp' },
    { path: 'src/a10.cpp' },
    { path: 'src/a2.cpp' },
  ]).map((f) => f.path);
  assert.deepEqual(sorted, ['src/a/x.cpp', 'src/a2.cpp', 'src/a10.cpp', 'src/b.cpp', 'main.cpp']);
});
