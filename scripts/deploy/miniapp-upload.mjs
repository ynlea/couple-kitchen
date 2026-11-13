#!/usr/bin/env node
/**
 * Uploads the built mini-program from yueya, which has a fixed egress IP
 * (<your-server-ip>) that is allow-listed in the WeChat console.
 *
 * Local uploads fail intermittently because the home broadband IPv4 from
 * China Mobile changes on every PPPoE re-dial, so the CI whitelist keeps
 * going stale. Running here removes that failure mode entirely.
 *
 * Usage (on yueya):
 *   node upload.mjs --version 1.0.3 --desc "..." [--preview]
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const ci = require('miniprogram-ci')

const args = process.argv.slice(2)
const option = (name, fallback = '') => {
  const index = args.indexOf(name)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}

const projectPath = option('--project-path', join(import.meta.dirname, '.'))
const privateKeyPath = option('--private-key', join(import.meta.dirname, 'upload-private.key'))
const version = option('--version')
const desc = option('--desc', `upload ${new Date().toISOString()}`)
const preview = args.includes('--preview')
const qrcodePath = option('--qrcode', join(import.meta.dirname, 'preview-qrcode.jpg'))

if (!existsSync(privateKeyPath)) {
  console.error(`缺少上传私钥：${privateKeyPath}`)
  process.exit(1)
}

const config = JSON.parse(readFileSync(join(projectPath, 'project.config.json'), 'utf8'))
const appid = option('--appid', config.appid)
const distPath = join(projectPath, config.miniprogramRoot || '.')

if (!existsSync(join(distPath, 'app.json'))) {
  console.error(`构建产物不存在：${join(distPath, 'app.json')}`)
  process.exit(1)
}

if (!preview && !version) {
  console.error('上传需要 --version')
  process.exit(1)
}

const project = new ci.Project({
  appid,
  type: 'miniProgram',
  projectPath,
  privateKeyPath,
  ignores: ['node_modules/**/*', '**/node_modules/**/*', '.git/**/*', 'src/**/*', '**/*.map']
})

const setting = {
  es6: false, es7: false, minify: false, codeProtect: false,
  minifyJS: false, minifyWXML: false, minifyWXSS: false, autoPrefixWXSS: false
}

const result = preview
  ? await ci.preview({
      project, desc, setting, robot: 1,
      qrcodeFormat: 'image', qrcodeOutputDest: qrcodePath,
      onProgressUpdate: console.log
    })
  : await ci.upload({ project, version, desc, setting, robot: 1, onProgressUpdate: console.log })

if (result) console.log(JSON.stringify(result, null, 2))
console.log(preview ? `预览二维码：${qrcodePath}` : `小程序版本 ${version} 上传完成。`)
