import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const coreDir = join(root, 'native', 'cutx_core');
const buildDir = join(coreDir, 'build', 'debug');
const exeName = process.platform === 'win32' ? 'cutx_core_smoke.exe' : 'cutx_core_smoke';
const exePath = join(buildDir, exeName);
const reportPath = join(buildDir, 'cutx_core_debug_report.json');

const includeDir = join(coreDir, 'include');
const sourceFile = join(coreDir, 'src', 'cutx_core.cpp');
const smokeFile = join(coreDir, 'tests', 'cutx_core_smoke.cpp');

function commandExists(command, args = ['--version']) {
  const result = spawnSync(command, args, { stdio: 'ignore', shell: false });
  return result.status === 0 || result.status === 1;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    encoding: 'utf8',
    shell: false,
    ...options,
  });

  return {
    command,
    args,
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    ok: result.status === 0,
  };
}

function fail(step, result) {
  const commandLine = [result.command, ...result.args].join(' ');
  throw new Error(
    [
      `CutX core debug failed at ${step}.`,
      `Command: ${commandLine}`,
      result.stdout.trim(),
      result.stderr.trim(),
    ]
      .filter(Boolean)
      .join('\n')
  );
}

function directCompilerPlan() {
  if (process.env.CXX) {
    return {
      compiler: process.env.CXX,
      args: ['-std=c++17', '-I', includeDir, sourceFile, smokeFile, '-o', exePath],
    };
  }

  if (process.platform === 'win32' && commandExists('cl', ['/?'])) {
    return {
      compiler: 'cl',
      args: [
        '/nologo',
        '/std:c++17',
        '/EHsc',
        `/I${includeDir}`,
        sourceFile,
        smokeFile,
        `/Fe:${exePath}`,
      ],
    };
  }

  for (const compiler of ['c++', 'clang++', 'g++']) {
    if (commandExists(compiler)) {
      return {
        compiler,
        args: ['-std=c++17', '-I', includeDir, sourceFile, smokeFile, '-o', exePath],
      };
    }
  }

  return null;
}

function buildWithCMake() {
  const configure = run('cmake', ['-S', coreDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Debug']);
  if (!configure.ok) {
    fail('CMake configure', configure);
  }

  const build = run('cmake', ['--build', buildDir, '--config', 'Debug']);
  if (!build.ok) {
    fail('CMake build', build);
  }

  return {
    strategy: 'cmake',
    configure,
    build,
  };
}

function buildDirect() {
  const plan = directCompilerPlan();
  if (!plan) {
    throw new Error(
      'No C++17 compiler found. Install CMake, Xcode Command Line Tools, MSVC Build Tools, clang++, or g++.'
    );
  }

  const compile = run(plan.compiler, plan.args);
  if (!compile.ok) {
    fail('direct C++ compile', compile);
  }

  return {
    strategy: `direct:${plan.compiler}`,
    compile,
  };
}

mkdirSync(buildDir, { recursive: true });

const buildResult = commandExists('cmake') ? buildWithCMake() : buildDirect();
const smokeExe = existsSync(exePath)
  ? exePath
  : join(buildDir, 'Debug', exeName);

const smoke = run(smokeExe, []);
if (!smoke.ok) {
  fail('smoke test run', smoke);
}

const report = {
  name: 'CutX Core Debug',
  platform: process.platform,
  arch: process.arch,
  strategy: buildResult.strategy,
  executable: smokeExe,
  ok: true,
  output: smoke.stdout.trim(),
  generatedAt: new Date().toISOString(),
};

writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log('CutX Core Debug PASS');
console.log(`Platform: ${process.platform}/${process.arch}`);
console.log(`Build: ${buildResult.strategy}`);
console.log(`Executable: ${smokeExe}`);
console.log(`Report: ${reportPath}`);
console.log(smoke.stdout.trim());
