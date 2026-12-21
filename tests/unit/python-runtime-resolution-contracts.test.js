'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../..');
const wrapperPaths = [
  'skills/spec-code-review/scripts/run-python.sh',
  'skills/spec-compound/scripts/run-python.sh',
  'skills/spec-compound-refresh/scripts/run-python.sh',
  'skills/spec-riffrec-feedback-analysis/scripts/run-python.sh',
  'skills/spec-sweep/scripts/run-python.sh',
];
const resolverScripts = [
  ...wrapperPaths,
  'skills/spec-optimize/scripts/measure.sh',
  'skills/spec-optimize/scripts/parallel-probe.sh',
  'skills/spec-code-review/scripts/cross-model-adversarial-review.sh',
];

describe('portable Python runtime resolution', () => {
  test('skill-local wrappers stay byte-identical', () => {
    const owner = fs.readFileSync(path.join(repoRoot, wrapperPaths[0]));
    for (const relativePath of wrapperPaths.slice(1)) {
      expect(fs.readFileSync(path.join(repoRoot, relativePath))).toEqual(owner);
    }
  });

  test.each(resolverScripts)('%s probes python3, python, then py -3 by execution', (relativePath) => {
    const source = fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
    expect(source).toMatch(/for candidate in python3 python/);
    expect(source).toMatch(/"\$candidate" -c 'import sys/);
    expect(source).toMatch(/command -v py[\s\S]*py -3 -c 'import sys/);
    expect(source).toMatch(/sys\.version_info >= \(3, 10\)/);
    expect(source.indexOf('python3 python')).toBeLessThan(source.indexOf('command -v py'));
  });

  test('rejects a command stub and falls through to runnable python', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-python-resolution-'));
    const binDir = path.join(tempDir, 'bin');
    fs.mkdirSync(binDir);
    writeExecutable(path.join(binDir, 'python3'), '#!/bin/bash\nexit 9\n');
    writeExecutable(path.join(binDir, 'python'), `#!/bin/bash\nexec ${findPython3()} "$@"\n`);
    const target = path.join(tempDir, 'target.py');
    fs.writeFileSync(target, 'print("portable-python-ok")\n');

    const result = spawnSync('bash', [path.join(repoRoot, wrapperPaths[0]), target], {
      env: { ...process.env, PATH: `${binDir}:/usr/bin:/bin` },
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('portable-python-ok');
  });

  test('fails honestly when every visible candidate is a non-runnable stub', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-python-missing-'));
    const binDir = path.join(tempDir, 'bin');
    fs.mkdirSync(binDir);
    for (const name of ['python3', 'python', 'py']) {
      writeExecutable(path.join(binDir, name), '#!/bin/bash\nexit 9\n');
    }
    const target = path.join(tempDir, 'target.py');
    fs.writeFileSync(target, 'print("must-not-run")\n');

    const result = spawnSync('bash', [path.join(repoRoot, wrapperPaths[0]), target], {
      env: { ...process.env, PATH: `${binDir}:/usr/bin:/bin` },
      encoding: 'utf8',
    });
    expect(result.status).toBe(127);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('no runnable Python 3 interpreter found');
  });

  test('读文本 stdin 的技能脚本在第一次读取前把解码固定为 UTF-8，不随系统代码页变化', () => {
    // 遍历失效时不能靠空集合通过。
    expect(pythonScriptsUnder(repoRoot, 'skills')).toContain('skills/spec-code-review/scripts/findings-mechanics.py');
    expect(textStdinOffenders(repoRoot)).toEqual([]);
  });

  // 传感器自己的反例。每一种写法要么被认成「读了文本 stdin 却没先固定 UTF-8」，要么被明确排除；
  // 固定语句写在注释、文档字符串里或第一次读取之后都不算数，固定成别的编码也不算数。
  test.each([
    ['json.load(sys.stdin)', 'import json\njson.load(sys.stdin)\n', true],
    ['for line in sys.stdin', 'for line in sys.stdin:\n    pass\n', true],
    ['sys.stdin.read()', 'import sys\ndata = sys.stdin.read()\n', true],
    ['sys.__stdin__.read()', 'import sys\ndata = sys.__stdin__.read()\n', true],
    ['from sys import stdin', 'from sys import stdin\nfor line in stdin:\n    pass\n', true],
    ['from sys import 的跨行括号写法', 'import json\nfrom sys import (\n    stderr,\n    stdin,\n)\njson.load(stdin)\n', true],
    ['input()', 'name = input()\n', true],
    ['只读字节流 sys.stdin.buffer', 'import sys\nfor raw in sys.stdin.buffer:\n    pass\n', false],
    ['只问 sys.stdin.isatty() / closed / encoding', 'import sys\nif sys.stdin.isatty() or sys.stdin.closed:\n    print(sys.stdin.encoding)\n', false],
    ['固定语句写在第一次读取之前', 'import json, sys\nsys.stdin.reconfigure(encoding="utf-8", errors="strict")\njson.load(sys.stdin)\n', false],
    ['固定语句经 from sys import stdin 写入，大小写与下划线写法不限', "from sys import stdin\nstdin.reconfigure(encoding='UTF_8')\nfor line in stdin:\n    pass\n", false],
    ['固定成 utf-8-sig（只多忽略流开头的 BOM）', 'import sys\nsys.stdin.reconfigure(encoding="utf-8-sig")\ndata = sys.stdin.read()\n', false],
    ['固定成别的编码等于没固定', 'import json, sys\nsys.stdin.reconfigure(encoding="cp1252")\njson.load(sys.stdin)\n', true],
    ['固定语句只出现在注释里', 'import json, sys\n# sys.stdin.reconfigure(encoding="utf-8")\njson.load(sys.stdin)\n', true],
    ['固定语句只出现在文档字符串里', '"""Remember sys.stdin.reconfigure(encoding="utf-8")."""\nimport sys\ndata = sys.stdin.read()\n', true],
    ['文档字符串里提到 sys.stdin 不算读取', '"""Merges reviewer returns read from sys.stdin into one report."""\nimport json, sys\nprint("ok")\n', false],
    ['固定语句出现在第一次读取之后', 'import sys\ndef read():\n    return sys.stdin.read()\nsys.stdin.reconfigure(encoding="utf-8")\n', true],
    ['字符串字面量里的 # 不是注释', 'import sys\nmark = "a # b"; data = sys.stdin.read()\n', true],
    ['名字以 input 结尾的局部函数', 'def read_input():\n    pass\nread_input()\n', false],
    ['对象上名为 input 的方法', 'lexer.input(text)\n', false],
    ['先 from sys import stdout，再 from sys import stdin', 'import json\nfrom sys import stdout\nfrom sys import stdin\njson.dump(json.load(stdin), stdout)\n', true],
    ['两条 from sys import，固定语句夹在中间', 'import sys\nfrom sys import stdout\nsys.stdin.reconfigure(encoding="utf-8")\nfrom sys import stdin\nstdout.write(stdin.read())\n', false],
    ['固定语句的关键字顺序颠倒', 'import json, sys\nsys.stdin.reconfigure(errors="strict", encoding="utf-8")\njson.load(sys.stdin)\n', false],
    ['固定语句经 sys.__stdin__ 写入', 'import sys\nsys.__stdin__.reconfigure(encoding="utf-8")\ndata = sys.__stdin__.read()\n', false],
    ['固定成别的编码，关键字顺序同样颠倒', 'import json, sys\nsys.stdin.reconfigure(errors="strict", encoding="cp1252")\njson.load(sys.stdin)\n', true],
    ['编码不是字面量', 'import json, os, sys\nsys.stdin.reconfigure(encoding=os.environ.get("STDIN_CODEC", "utf-8"))\njson.load(sys.stdin)\n', true],
    ['from sys import stdin 之后只有以 stdin 开头的变量', 'from sys import stdin\nstdin_count = 0\nprint(stdin_count)\n', false],
  ])('传感器：%s', (_label, source, offender) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-stdin-sensor-'));
    const relativePath = 'skills/sample/scripts/sample.py';
    fs.mkdirSync(path.dirname(path.join(root, relativePath)), { recursive: true });
    fs.writeFileSync(path.join(root, relativePath), source);
    expect(textStdinOffenders(root)).toEqual(offender ? [relativePath] : []);
  });
});

// 读文本 stdin 的字面写法：sys.stdin（或 sys.__stdin__）之后不是「.属性」（属性以 read 开头的除外）、from sys import stdin 之后的
// 裸 stdin、input()。sys.stdin.buffer 拿到的是字节流，由脚本自己解码；isatty / reconfigure 等不读内容，都不在此列。
// (?!\w) 要求标识符到此完整：否则 sys.__stdin__ 可以只匹配到 sys.__stdin，靠剩下那个下划线绕过「后面不跟属性」的判断。
// 只认字面写法，以下写法不在覆盖范围内，由行为测试兜底：
//   - 别名与其他入口：import sys as system、stdin = sys.stdin 之后经别名读取、from sys import stdin as si 之后的
//     si.read()、经参数传进来的流、fileinput、open(0, ...)。
//   - 其他固定写法：sys.stdin = io.TextIOWrapper(...)、getattr(sys, "stdin")；编码别名（如 u8）与算出来的编码名不算固定。
//   - 运行顺序只看文本先后，不做可达性分析，两个方向都会判错：固定语句写在 if __name__ == '__main__': 里而读取在
//     函数体里时，判成「固定得太晚」（误报），把固定语句放到模块顶层或读取所在函数的开头即可；固定语句写在从不
//     调用的函数里也能通过（漏报）。
//   - 三引号字符串里的内容一律当说明文字抹掉，注释里的三引号也一样：它到下一个三引号之间的真实代码会被一并
//     抹掉（漏报）。普通字符串字面量里的写法仍会被当成代码。
//   - 不读内容的引用也算读取（误报）：sys.stdin is None、return sys.stdin、把 stdin 作为参数传给子进程。
const SYS_STDIN_READ = /(?<![\w.])sys\.(?:__)?stdin(?:__)?(?!\w|\.(?!read)\w)/;
const BARE_STDIN_READ = /(?<![\w.])stdin(?!\w|\.(?!read)\w)/;
const IMPORTS_STDIN = /\bfrom\s+sys\s+import\s+(?:\([^)]*\)|[^\n]*)/;
const INPUT_CALL = /(?<![\w.])input\s*\(/;
// 固定语句的外形：stdin.reconfigure(...)、sys.stdin / sys.__stdin__ 上的调用都算，捕获实参。
const STDIN_RECONFIGURE = /(?<![\w.])(?:sys\.)?(?:__)?stdin(?:__)?\s*\.\s*reconfigure\(\s*([^)]*)\)/g;
// 固定语句只认 UTF-8 与 utf-8-sig（大小写、连字符与下划线写法不限）。看的是实参，关键字先后不限。
const PINS_UTF8 = /\bencoding\s*=\s*["']utf[-_]?8(?:[-_]sig)?["']/i;

// 返回「读了文本 stdin、却没有在第一次读取之前固定 UTF-8 解码」的脚本。
function textStdinOffenders(root) {
  return pythonScriptsUnder(root, 'skills').filter((relativePath) => {
    const code = withoutComments(withoutDocstrings(fs.readFileSync(path.join(root, relativePath), 'utf8')));
    const firstRead = firstTextStdinRead(code);
    const pin = [...code.matchAll(STDIN_RECONFIGURE)].find((call) => PINS_UTF8.test(call[1]));
    return firstRead !== null && !(pin && pin.index < firstRead);
  });
}

// 返回第一处文本 stdin 读取的位置；没有读取时返回 null。
function firstTextStdinRead(code) {
  const candidates = [SYS_STDIN_READ.exec(code), INPUT_CALL.exec(code)];
  // 每一条 from sys import … 语句本身都不算读取，原位抹成空格，位置不变；只要有一条导入了 stdin，之后的裸 stdin 就算读取。
  let masked = code;
  let importsStdin = false;
  for (const statement of code.matchAll(new RegExp(IMPORTS_STDIN.source, 'g'))) {
    importsStdin = importsStdin || /\bstdin\b/.test(statement[0]);
    masked = `${masked.slice(0, statement.index)}${statement[0].replace(/[^\n]/g, ' ')}${masked.slice(statement.index + statement[0].length)}`;
  }
  if (importsStdin) candidates.push(BARE_STDIN_READ.exec(masked));
  const positions = candidates.filter(Boolean).map((match) => match.index);
  return positions.length ? Math.min(...positions) : null;
}

// 抹掉三引号字符串：文档字符串是说明文字，里面提到的读取与固定语句都不算数。换行保留，位置不变。
function withoutDocstrings(source) {
  return source.replace(/("""|''')[\s\S]*?\1/g, (block) => block.replace(/[^\n]/g, ' '));
}

// 去掉行内注释：写在注释里的固定语句不算数。引号里的 # 不是注释起点，不能在那里截断。
function withoutComments(source) {
  return source.split('\n').map((line) => {
    let quote = null;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (char === '\\') index += 1; // 转义的下一个字符不参与引号判定
      else if (quote) quote = char === quote ? null : quote;
      else if (char === '"' || char === "'") quote = char;
      else if (char === '#') return line.slice(0, index);
    }
    return line;
  }).join('\n');
}

// 返回 root 下指定目录内全部 Python 脚本的相对路径。
function pythonScriptsUnder(root, relativeDirectory) {
  return fs.readdirSync(path.join(root, relativeDirectory), { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.posix.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) return pythonScriptsUnder(root, relativePath);
    return entry.name.endsWith('.py') ? [relativePath] : [];
  });
}

function writeExecutable(filePath, content) {
  fs.writeFileSync(filePath, content, { mode: 0o755 });
}

function findPython3() {
  const result = spawnSync('/usr/bin/env', ['python3', '-c', 'import sys; print(sys.executable)'], {
    encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error('测试环境缺少 Python 3。');
  return result.stdout.trim();
}
