const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ts = require('typescript');
const { performance } = require('node:perf_hooks');
const Module = require('node:module');
function load(relative, mocks = {}) {
  const file = path.resolve(__dirname, '../src', relative);
  const loaded = new Module(file, module);
  loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => mocks[id] ?? native(id);
  loaded._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    file,
  );
  return loaded.exports;
}
const catalog = require('../src/shared/judgeCatalog.ts');
const entry = load(
  'domains/submissionScoreboard/submissionEntryPoint.ts',
).inspectSubmissionEntryPoint;
const libraries = load(
  'shared/lib/standardLibraryCase.ts',
).inspectStandardLibraryCase;
const valid = {
  c: 'int main(void) { return 0; }',
  cpp: '#include <iostream>\nint main() { return 0; }',
  java: 'class Main { public static void main(String[] args) {} }',
  kotlin: 'fun main() = println(42)',
  csharp: 'Console.WriteLine(42);',
  go: 'package main\nfunc main() {}',
  rust: 'fn main() -> Result<(), std::io::Error> { Ok(()) }',
  python: 'print(42)',
  javascript: 'console.log(42);',
  typescript: 'console.log(42);',
};
test('all 22 actual language profiles accept their normal program without a fake Main for scripts', () => {
  assert.equal(catalog.ACTIVE_LANGUAGES.length, 22);
  for (const p of catalog.ACTIVE_LANGUAGES) {
    assert.deepEqual(
      entry(p.id, valid[p.monacoLanguage])?.issues ?? [],
      [],
      p.id,
    );
    assert.deepEqual(libraries(p.id, valid[p.monacoLanguage]), [], p.id);
  }
});
test('Java runtime generations retain valid interface/record/inherited and annotated signatures', () => {
  for (const id of ['java8', 'java17', 'java21', 'java25'])
    for (const code of [
      'interface Main { static void main(String[] args) {} }',
      'class Base {public static void main(String[] a){}} class Main extends Base {}',
      'class Main { public static void main(@SuppressWarnings("unused") String[] args) {} }',
      'class Main { public static void main(final @java.lang.SuppressWarnings("unused") String... args) {} }',
    ])
      assert.deepEqual(entry(id, code).issues, [], id + code);
  for (const id of ['java17', 'java21', 'java25'])
    assert.deepEqual(
      entry(id, 'record Main(int n) {public static void main(String[] a){}}')
        .issues,
      [],
    );
  for (const code of [
    'void main() { System.out.println(42); }',
    'class Main { void main() {} }',
    'class Main { static void main(String[] a) {} }',
  ]) {
    assert.deepEqual(entry('java25', code).issues, [], code);
    assert.ok(entry('java21', code).issues.length, code);
  }
  assert.ok(
    entry('java25', 'class Main { private void main() {} }').issues.length,
  );
});
test('Kotlin version aliases, facade names and Unit expression entries remain valid', () => {
  for (const id of ['kotlin', 'kotlin24'])
    for (const code of [
      '@file:JvmName("BOJ")\npackage contest\nfun main() = println(42)',
      'import kotlin.jvm.JvmStatic as Entry\nobject Program { @Entry fun main(args:Array<String>) {} }',
      'import kotlin.Array as Args\nfun main(args:Args<String>) {}',
      'typealias Args = Array<String>\nfun main(args:Args) {}',
      '@JvmName("main") fun main() {}',
    ])
      assert.deepEqual(entry(id, code).issues, [], id + code);
});
test('C#, Rust and Go entrypoint checks preserve their language-specific valid forms', () => {
  for (const code of [
    'using var stream = new System.IO.MemoryStream();',
    'using (new System.IO.MemoryStream()) {}',
    'using System.IO; using MemoryStream s = new MemoryStream();',
    'class Program { static async System.Threading.Tasks.Task<int> Main() { return 0; } }',
  ])
    assert.deepEqual(entry('csharp', code).issues, [], code);
  for (const code of [
    'mod foo { pub fn bar() {} } use foo::bar as main;',
    'mod foo {pub fn main(){}} use foo::{main};',
    'make_entry!();',
    'macro_rules! m { () => {fn main(){}} } m!();',
    '#![no_main]\nextern "C" fn _start() {}',
    '#[cfg(any())] fn maybe(){}',
    'fn main() -> std::process::ExitCode { std::process::ExitCode::SUCCESS }',
  ])
    assert.deepEqual(entry('rust2024', code).issues, [], code);
  assert.ok(
    entry('go', 'package solution\nfunc main(){}').issues.some(
      (i) => i.code === 'go-package',
    ),
  );
  assert.ok(
    entry(
      'go',
      'package main\n// func main() {}\nvar s=`func main() {}`',
    ).issues.some((i) => i.code === 'go-main'),
  );
  assert.ok(entry('go', 'package main\nfunc main(x int){}').issues.length);
  assert.ok(
    entry('csharp', 'class Program { static void Helper() {} }').issues.length,
  );
  assert.ok(entry('rust2024', 'fn helper() {}').issues.length);
  assert.ok(entry('cpp23', '// int main() {}\nvoid helper() {}').issues.length);
  assert.deepEqual(
    entry('cpp17', '#define ENTRY main\nint ENTRY(){}').issues,
    [],
  );
  assert.deepEqual(
    entry('c11', '#include "grader.h"\nvoid solve(){}').issues,
    [],
  );
});
test('known standard-library case and explicit typo suggestions cover every family', () => {
  const cases = [
    ['c11', '#include <stido.h>', 'stdio.h'],
    ['cpp23', '#include <bits/StdC++.h>', 'bits/stdc++.h'],
    ['cpp17', '#include <iostrem>', 'iostream'],
    ['python314', 'import Sys', 'sys'],
    ['python313', 'from colletions import Counter', 'collections'],
    ['pypy3', 'import HeapQ', 'heapq'],
    ['javascript', "const fs=require('FS');", 'fs'],
    ['typescript', "import x from 'node:FS/Promises';", 'node:fs/promises'],
    ['java25', 'import java.Util.Scanner;', 'java.util.Scanner'],
    ['java17', 'import java.utli.Scanner;', 'java.util.Scanner'],
    ['kotlin24', 'import Kotlin.collections.*', 'kotlin.collections'],
    ['kotlin', 'import java.Util.*', 'java.util'],
    ['csharp', 'using system.IO;', 'System.IO'],
    ['csharp', 'using System.Collectons;', 'System.Collections'],
    ['go', 'import "Fmt"', 'fmt'],
    ['go', 'import (F "Strigns")', 'strings'],
    ['rust2024', 'use std::IO;', 'std::io'],
    ['rust2024', 'use std::colletions::HashMap;', 'std::collections::HashMap'],
  ];
  for (const [id, code, expected] of cases)
    assert.equal(libraries(id, code)[0]?.suggestion, expected, id + code);
});
test('custom libraries, aliases, literals and comments never become guessed standard imports', () => {
  const cases = [
    [
      'cpp17',
      '#include "String"\n#include <custom/String>\n#define LIB <String>\n// #include <Vector>\nconst char*s=R"raw(\n#include <Map>\n)raw";',
    ],
    [
      'python311',
      'from collections import Counter\nimport xml.etree.ElementTree\nimport PIL\nfrom .Sys import x\ns="import SYS"\n# import JSON',
    ],
    [
      'javascript',
      "require('./FS'); require('MyPkg'); obj.require('FS'); const s=`require('FS')`; const r=/require('FS')/; // require('FS')",
    ],
    [
      'typescript',
      "function f(require){require('FS')} const {require}=obj; require('FS');",
    ],
    ['go', 'import (Fmt "fmt"; "C")\nvar s=`import "FMT"`'],
    [
      'java8',
      'import static java.lang.Math.PI;\nimport mypkg.Scanner;\nclass Main {String s="import java.Util.Scanner;";}',
    ],
    [
      'kotlin24',
      'import java.util.Scanner as Reader\nval s="""import Kotlin.IO.*""" /* import Java.Util.* */',
    ],
    [
      'csharp',
      'using IO=System.IO; using global::System.Text;\nnamespace system { class Mine {} }\nusing system.Custom;',
    ],
    [
      'rust2024',
      'use std::collections::HashMap; use std::io as IO;\nlet s=r###"use std::IO;"###; // use std::FMT;',
    ],
  ];
  for (const [id, code] of cases)
    assert.deepEqual(libraries(id, code), [], id + code);
});
test('findings keep physical line numbers and never mutate the source', () => {
  const code = '"import SYS"\r\n# import JSON\r\nimport MATH\r\n';
  assert.deepEqual(libraries('python311', code), [
    { line: 3, header: 'MATH', suggestion: 'math', kind: 'module' },
  ]);
  assert.equal(code, '"import SYS"\r\n# import JSON\r\nimport MATH\r\n');
});
test('canonical generated checks cannot drift independently in a client', () => {
  const manifest = require('../src/shared/submissionSourceChecks.generated.json');
  assert.equal(
    manifest.owner,
    'core-services-v1/packages/submission-source-checks',
  );
  assert.equal(Object.keys(manifest.files).length, 6);
  for (const [relative, sha] of Object.entries(manifest.files))
    assert.equal(
      crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.resolve(__dirname, '..', relative)))
        .digest('hex'),
      sha,
      relative,
    );
});
test('lexical edge cases preserve valid raw strings, lifetimes and optional entry generation', () => {
  for (const code of [
    "fn borrow<'a>(x: &'a str) -> &'a str { x } fn main() {}",
    "fn main() { 'outer: loop { break 'outer; } let c='a'; }",
    '#![no_main]\n// fn main not required for custom startup',
    '/* outer /* fn main() {} */ */ fn main(){}',
    'mod Std {pub mod io{}} use Std::io; fn main(){}',
  ]) {
    assert.deepEqual(entry('rust2024', code).issues, [], code);
    assert.deepEqual(libraries('rust2024', code), [], code);
  }
  assert.deepEqual(
    entry(
      'kotlin24',
      '@file:JvmName("BOJ")\n@JvmName("main") fun main() = println(42)',
    ).issues,
    [],
  );
  assert.deepEqual(
    libraries(
      'csharp',
      'string text=@"using system.IO; ""quoted"""; Console.WriteLine(text);',
    ),
    [],
  );
  assert.deepEqual(
    libraries(
      'java25',
      'class Main { String text = """\nimport java.Util.Scanner;\n"""; void main() {} }',
    ),
    [],
  );
});
test('one-MiB malformed or highly complex text cannot force quadratic rescans or partial findings', () => {
  const inputs = [
    ['javascript', ' /['],
    ['rust2024', 'use '],
    ['csharp', 'public '],
    ['java21', 'import.'],
    ['python311', 'import.'],
    ['kotlin24', 'import.'],
    ['csharp', 'using System.IO;'],
  ];
  for (const [id, pattern] of inputs) {
    const source = pattern.repeat(Math.floor((1024 * 1024) / pattern.length));
    const started = performance.now();
    assert.doesNotThrow(() => {
      entry(id, source);
      libraries(id, source);
    });
    assert.ok(performance.now() - started < 4000, id + ' bounded diagnostics');
  }
});

test('a malformed Go import block is consumed once below the diagnostic budget', () => {
  const text = 'import ('.repeat(8000);
  const started = performance.now();
  assert.deepEqual(libraries('go', text), []);
  assert.ok(performance.now() - started < 2000);
});

test('below-budget malformed traversals have a deterministic linear token-read bound', () => {
  const tokenize = load('shared/lib/sourceTokens.ts').sourceTokens;
  for (const [id, family, pattern, checkKind] of [
    ['go', 'go', 'import (', 'library'],
    ['rust2024', 'rust', 'use ', 'entry'],
    ['csharp', 'csharp', 'public ', 'entry'],
    ['java21', 'java', 'import.', 'library'],
    ['python311', 'python', 'import.', 'library'],
    ['kotlin24', 'kotlin', 'import.', 'library'],
  ]) {
    const text = pattern.repeat(3000);
    const tokens = tokenize(text, family);
    assert.ok(tokens && tokens.length < 50_000);
    let reads = 0;
    const counted = new Proxy(tokens, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) {
          reads++;
          assert.ok(
            reads < 200 * tokens.length,
            id + ' cannot rescan all later tokens per import',
          );
        }
        return Reflect.get(target, key, receiver);
      },
    });
    const mock = {
      './sourceTokens.ts': { sourceTokens: () => counted },
      '../../shared/lib/sourceTokens.ts': { sourceTokens: () => counted },
    };
    const check =
      checkKind === 'library'
        ? load('shared/lib/standardLibraryCase.ts', mock)
            .inspectStandardLibraryCase
        : load('domains/submissionScoreboard/submissionEntryPoint.ts', mock)
            .inspectSubmissionEntryPoint;
    assert.doesNotThrow(() => check(id, text));
  }
});
test('consuming one import never drops the next physical-line import', () => {
  assert.deepEqual(
    libraries(
      'python314',
      'import Sys\nimport Math\nfrom colletions import Counter\n',
    ).map((i) => i.suggestion),
    ['sys', 'math', 'collections'],
  );
  assert.deepEqual(
    libraries(
      'go',
      'package main\nimport "Fmt"\nimport "Math"\nfunc main(){}',
    ).map((i) => i.suggestion),
    ['fmt', 'math'],
  );
  assert.deepEqual(
    libraries('java21', 'import java.Util.Scanner;\nimport java.IO.*;').map(
      (i) => i.suggestion,
    ),
    ['java.util.Scanner', 'java.io'],
  );
});
test('parenthesized native main declarators and empty Go result lists are not rejected', () => {
  for (const language of [
    'c99',
    'c11',
    'c17',
    'cpp14',
    'cpp17',
    'cpp20',
    'cpp23',
  ]) {
    assert.deepEqual(
      entry(language, 'int (main)(void) { return 0; }').issues,
      [],
      language,
    );
    assert.deepEqual(
      entry(language, 'int (((main)))(void) { return 0; }').issues,
      [],
      language,
    );
  }
  assert.deepEqual(entry('go', 'package main\nfunc main() () {}').issues, []);
});
