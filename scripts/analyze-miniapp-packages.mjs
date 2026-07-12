#!/usr/bin/env node

import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync
} from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIB = 1024
const MIB = 1024 * KIB
const DEFAULT_MAIN_LIMIT_MIB = 2
const DEFAULT_SUBPACKAGE_LIMIT_MIB = 2
const DEFAULT_TOTAL_LIMIT_MIB = 20
const DEFAULT_TASK_MAIN_TARGET_MIB = 1.4
const DEFAULT_TASK_BASELINE_BYTES = 1_657_907
const DEFAULT_TASK_MIN_REDUCTION_KIB = 300
const DEFAULT_LARGEST_COUNT = 10

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const repoRoot = resolve(__dirname, '..')
const defaultDistPath = resolve(repoRoot, 'frontend/dist')
const numberFormatter = new Intl.NumberFormat('en-US')

function printHelp () {
  console.log(`Analyze WeChat mini-program package sizes

Usage:
  node scripts/analyze-miniapp-packages.mjs [dist-path] [options]

Options:
  --dist <path>                    Build output directory (default: frontend/dist)
  --largest <count>                Largest files shown per package (default: 10)
  --main-limit-mib <mib>           Main-package limit (default: 2)
  --subpackage-limit-mib <mib>     Per-subpackage limit (default: 2)
  --total-limit-mib <mib>          Total artifact limit (default: 20)
  --task-targets                   Enforce the task-specific optimization targets
  --baseline-bytes <bytes>         Task baseline (default: 1657907)
  --task-main-target-mib <mib>     Strict task main-package target (default: 1.4)
  --min-reduction-kib <kib>        Minimum reduction from baseline (default: 300)
  --help, -h                       Show help

Relative paths are resolved from the repository root.
Platform limits are always enforced. Task targets are opt-in with --task-targets.
`)
}

function parsePositiveNumber (value, optionName, { integer = false } = {}) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0 || (integer && !Number.isInteger(parsed))) {
    const expected = integer ? 'a positive integer' : 'a positive number'
    throw new Error(`${optionName} must be ${expected}`)
  }
  return parsed
}

function takeValue (argv, index, optionName) {
  const value = argv[index + 1]
  if (!value || value.startsWith('--')) {
    throw new Error(`${optionName} requires a value`)
  }
  return value
}

function parseArgs (argv) {
  const options = {
    distPath: defaultDistPath,
    largestCount: DEFAULT_LARGEST_COUNT,
    mainLimitMib: DEFAULT_MAIN_LIMIT_MIB,
    subpackageLimitMib: DEFAULT_SUBPACKAGE_LIMIT_MIB,
    totalLimitMib: DEFAULT_TOTAL_LIMIT_MIB,
    taskTargets: false,
    baselineBytes: DEFAULT_TASK_BASELINE_BYTES,
    taskMainTargetMib: DEFAULT_TASK_MAIN_TARGET_MIB,
    minReductionKib: DEFAULT_TASK_MIN_REDUCTION_KIB,
    help: false
  }
  let positionalDistPath = ''

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]

    switch (arg) {
      case '--help':
      case '-h':
        options.help = true
        break
      case '--task-targets':
        options.taskTargets = true
        break
      case '--dist': {
        const value = takeValue(argv, i, arg)
        options.distPath = resolveFromRepo(value)
        i += 1
        break
      }
      case '--largest': {
        const value = takeValue(argv, i, arg)
        options.largestCount = parsePositiveNumber(value, arg, { integer: true })
        i += 1
        break
      }
      case '--main-limit-mib': {
        const value = takeValue(argv, i, arg)
        options.mainLimitMib = parsePositiveNumber(value, arg)
        i += 1
        break
      }
      case '--subpackage-limit-mib': {
        const value = takeValue(argv, i, arg)
        options.subpackageLimitMib = parsePositiveNumber(value, arg)
        i += 1
        break
      }
      case '--total-limit-mib': {
        const value = takeValue(argv, i, arg)
        options.totalLimitMib = parsePositiveNumber(value, arg)
        i += 1
        break
      }
      case '--baseline-bytes': {
        const value = takeValue(argv, i, arg)
        options.baselineBytes = parsePositiveNumber(value, arg, { integer: true })
        i += 1
        break
      }
      case '--task-main-target-mib': {
        const value = takeValue(argv, i, arg)
        options.taskMainTargetMib = parsePositiveNumber(value, arg)
        i += 1
        break
      }
      case '--min-reduction-kib': {
        const value = takeValue(argv, i, arg)
        options.minReductionKib = parsePositiveNumber(value, arg)
        i += 1
        break
      }
      default:
        if (arg.startsWith('-')) {
          throw new Error(`Unknown argument: ${arg}`)
        }
        if (positionalDistPath) {
          throw new Error(`Unexpected positional argument: ${arg}`)
        }
        positionalDistPath = arg
    }
  }

  if (positionalDistPath) {
    options.distPath = resolveFromRepo(positionalDistPath)
  }

  return options
}

function resolveFromRepo (value) {
  return isAbsolute(value) ? resolve(value) : resolve(repoRoot, value)
}

function readJson (filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'))
  } catch (error) {
    throw new Error(`Unable to parse JSON ${filePath}: ${error.message}`)
  }
}

function normalizeSubpackageRoot (value, index) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Subpackage at index ${index} must have a non-empty string root`)
  }

  const original = value
  const normalized = value.trim().replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '')
  const segments = normalized.split('/')

  if (
    normalized === '' ||
    normalized.startsWith('/') ||
    segments.some((segment) => segment === '' || segment === '.' || segment === '..')
  ) {
    throw new Error(`Invalid subpackage root at index ${index}: ${JSON.stringify(original)}`)
  }

  return normalized
}

function loadSubpackageRoots (appConfig, distPath) {
  const camelCase = appConfig.subPackages
  const lowerCase = appConfig.subpackages

  if (camelCase !== undefined && lowerCase !== undefined) {
    throw new Error('app.json must not define both subPackages and subpackages')
  }

  const configured = camelCase ?? lowerCase ?? []
  if (!Array.isArray(configured)) {
    throw new Error('app.json subPackages/subpackages must be an array')
  }

  const roots = configured.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`Subpackage at index ${index} must be an object`)
    }
    return normalizeSubpackageRoot(entry.root, index)
  })

  for (let i = 0; i < roots.length; i += 1) {
    for (let j = i + 1; j < roots.length; j += 1) {
      const left = roots[i]
      const right = roots[j]
      if (left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`)) {
        throw new Error(`Overlapping subpackage roots are not allowed: ${left}, ${right}`)
      }
    }
  }

  for (const root of roots) {
    const rootPath = resolve(distPath, ...root.split('/'))
    const relativePath = relative(distPath, rootPath)
    if (relativePath.startsWith(`..${sep}`) || relativePath === '..' || isAbsolute(relativePath)) {
      throw new Error(`Subpackage root escapes dist directory: ${root}`)
    }
    if (!existsSync(rootPath) || !lstatSync(rootPath).isDirectory()) {
      throw new Error(`Subpackage root directory does not exist: ${rootPath}`)
    }
  }

  return roots
}

function listFiles (distPath) {
  const files = []

  function walk (directory) {
    const entries = readdirSync(directory, { withFileTypes: true })
      .sort((left, right) => left.name.localeCompare(right.name))

    for (const entry of entries) {
      const fullPath = resolve(directory, entry.name)
      if (entry.isDirectory()) {
        walk(fullPath)
        continue
      }

      const stats = lstatSync(fullPath)
      files.push({
        path: relative(distPath, fullPath).split(sep).join('/'),
        bytes: stats.size
      })
    }
  }

  walk(distPath)
  return files
}

function classifyFiles (files, roots) {
  const packages = [
    { key: 'main', label: 'Main package', root: '', files: [], bytes: 0 },
    ...roots.map((root) => ({
      key: `subpackage:${root}`,
      label: `Subpackage ${root}`,
      root,
      files: [],
      bytes: 0
    }))
  ]
  const mainPackage = packages[0]
  const subpackages = packages.slice(1)

  for (const file of files) {
    const target = subpackages.find(({ root }) => file.path.startsWith(`${root}/`)) ?? mainPackage
    target.files.push(file)
    target.bytes += file.bytes
  }

  return packages
}

function formatBytes (bytes) {
  return `${numberFormatter.format(bytes)} B | ${(bytes / KIB).toFixed(2)} KiB | ${(bytes / MIB).toFixed(3)} MiB`
}

function printReport (distPath, packages, totalBytes, largestCount) {
  console.log('WeChat mini-program package analysis')
  console.log(`Dist: ${distPath}`)
  console.log('')

  for (const packageInfo of packages) {
    console.log(`${packageInfo.label}: ${formatBytes(packageInfo.bytes)} | ${packageInfo.files.length} files`)
  }
  console.log(`Total artifact: ${formatBytes(totalBytes)} | ${packages.reduce((sum, item) => sum + item.files.length, 0)} files`)

  for (const packageInfo of packages) {
    const largestFiles = [...packageInfo.files]
      .sort((left, right) => right.bytes - left.bytes || left.path.localeCompare(right.path))
      .slice(0, largestCount)

    console.log('')
    console.log(`Largest files in ${packageInfo.label}:`)
    if (largestFiles.length === 0) {
      console.log('  (none)')
      continue
    }
    for (const file of largestFiles) {
      console.log(`  ${formatBytes(file.bytes)} | ${file.path}`)
    }
  }
}

function evaluateGate (label, actualBytes, limitBytes, comparison) {
  const passed = comparison === 'lt'
    ? actualBytes < limitBytes
    : actualBytes <= limitBytes
  const operator = comparison === 'lt' ? '<' : '<='
  console.log(`[${passed ? 'PASS' : 'FAIL'}] ${label}: ${formatBytes(actualBytes)} ${operator} ${formatBytes(limitBytes)}`)
  return passed
}

function runGates (packages, totalBytes, options) {
  const mainPackage = packages[0]
  const subpackages = packages.slice(1)
  let passed = true

  console.log('')
  console.log('Size gates:')
  passed = evaluateGate(
    'Main package platform limit',
    mainPackage.bytes,
    options.mainLimitMib * MIB,
    'lte'
  ) && passed

  for (const packageInfo of subpackages) {
    passed = evaluateGate(
      `${packageInfo.label} platform limit`,
      packageInfo.bytes,
      options.subpackageLimitMib * MIB,
      'lte'
    ) && passed
  }

  passed = evaluateGate(
    'Total artifact project limit',
    totalBytes,
    options.totalLimitMib * MIB,
    'lte'
  ) && passed

  if (options.taskTargets) {
    console.log('')
    console.log('Task-specific targets:')
    passed = evaluateGate(
      'Main package optimization target',
      mainPackage.bytes,
      options.taskMainTargetMib * MIB,
      'lt'
    ) && passed

    const reductionBytes = options.baselineBytes - mainPackage.bytes
    const reductionPassed = reductionBytes >= options.minReductionKib * KIB
    console.log(
      `[${reductionPassed ? 'PASS' : 'FAIL'}] Main package reduction: ` +
      `${formatBytes(reductionBytes)} >= ${formatBytes(options.minReductionKib * KIB)} ` +
      `(baseline ${numberFormatter.format(options.baselineBytes)} B)`
    )
    passed = reductionPassed && passed
  }

  return passed
}

function main () {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    printHelp()
    return
  }

  if (!existsSync(options.distPath) || !lstatSync(options.distPath).isDirectory()) {
    throw new Error(`Mini-program dist directory not found: ${options.distPath}`)
  }

  const appJsonPath = resolve(options.distPath, 'app.json')
  if (!existsSync(appJsonPath)) {
    throw new Error(`Mini-program app.json not found: ${appJsonPath}`)
  }

  const appConfig = readJson(appJsonPath)
  const roots = loadSubpackageRoots(appConfig, options.distPath)
  const files = listFiles(options.distPath)
  const packages = classifyFiles(files, roots)
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0)

  printReport(options.distPath, packages, totalBytes, options.largestCount)
  if (!runGates(packages, totalBytes, options)) {
    process.exitCode = 1
  }
}

try {
  main()
} catch (error) {
  console.error(`[ERROR] ${error.message}`)
  process.exitCode = 1
}
