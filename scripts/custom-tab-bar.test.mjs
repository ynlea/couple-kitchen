import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import test from 'node:test'

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const require = createRequire(import.meta.url)

const pageMetaPlugin = require(join(repoRoot, 'frontend/config/page-meta-plugin.js'))
const themeJsonPath = join(repoRoot, 'frontend/src/theme.json')

test('page-meta-plugin injects root page-meta tag into compiled page wxml once', () => {
  const input = '<import src="../../base.wxml"/>\n<template is="taro_tmpl" data="{{root:root}}" />'
  const once = pageMetaPlugin.injectPageMetaIntoWxml(input)
  assert.match(once, /<page-meta\s+background-color="\{\{__ckPageMeta\.bg\}\}"/)
  assert.match(once, /root-background-color="\{\{__ckPageMeta\.bg\}\}"/)
  assert.match(once, /page-style="\{\{__ckPageMeta\.pageStyle\}\}"/)
  assert.equal(pageMetaPlugin.injectPageMetaIntoWxml(once), once)
  assert.equal(
    pageMetaPlugin.injectPageMetaIntoWxml('<view class="plain" />'),
    '<view class="plain" />'
  )
})

test('page-meta-plugin wraps compiled Page() to seed frame-0 __ckPageMeta and sync onLoad/onShow', () => {
  const sampleJs = 'const u={createPageConfig(c,n,d){return{data:d,onLoad(){this.loaded=true},onShow(){this.shown=true}}}};Page(u.createPageConfig({},"pages/menu/index",{root:{cn:[]}},{}));'
  const transformed = pageMetaPlugin.injectPageThemeBootstrapIntoJs(sampleJs)
  assert.notEqual(transformed, sampleJs)
  assert.equal(pageMetaPlugin.injectPageThemeBootstrapIntoJs(transformed), transformed)

  let storedTheme = 'starry-taro'
  let registered = null
  const nativeCalls = []
  const context = {
    Page (cfg) {
      registered = cfg
    },
    wx: {
      getStorageSync (key) {
        return key === 'couple-meal-theme' ? storedTheme : ''
      },
      setBackgroundColor (opts) {
        nativeCalls.push(['bg', opts.backgroundColor])
      },
      setNavigationBarColor (opts) {
        nativeCalls.push(['nav', opts.frontColor, opts.backgroundColor])
      },
      setBackgroundTextStyle (opts) {
        nativeCalls.push(['txt', opts.textStyle])
      }
    }
  }

  vm.runInNewContext(transformed, context)

  assert.equal(registered.data.__ckPageMeta.theme, 'starry-taro')
  assert.equal(registered.data.__ckPageMeta.bg, '#241950')
  assert.equal(registered.data.__ckPageMeta.textStyle, 'light')

  const updates = []
  const instance = {
    setData (payload) {
      updates.push(payload)
    }
  }

  registered.onLoad.call(instance)
  assert.equal(instance.loaded, true)
  assert.equal(updates.length, 1)
  assert.equal(updates[0].__ckPageMeta.bg, '#241950')
  assert.deepEqual(nativeCalls[0], ['nav', '#ffffff', '#241950'])

  storedTheme = 'cloud-frosting'
  registered.onShow.call(instance)
  assert.equal(instance.shown, true)
  assert.equal(updates.length, 2)
  assert.equal(updates[1].__ckPageMeta.bg, '#eef1ff')
})

test('page-meta-plugin produces valid JS when Page() follows a minified comma expression', () => {
  const sampleJs = 'var de={},u={createPageConfig(c,n,d){return{data:d,enableShareAppMessage:c.enableShareAppMessage}}};de.enableShareAppMessage=!0,Page(u.createPageConfig(de,"pages-menu/dish-recipe/index",{root:{cn:[]}},{}));'
  const transformed = pageMetaPlugin.injectPageThemeBootstrapIntoJs(sampleJs)
  assert.equal(pageMetaPlugin.injectPageThemeBootstrapIntoJs(transformed), transformed)

  let registered = null
  vm.runInNewContext(transformed, {
    Page (cfg) {
      registered = cfg
    },
    wx: {
      getStorageSync () { return 'sakura' }
    }
  })

  assert.equal(registered.enableShareAppMessage, true)
  assert.equal(registered.data.__ckPageMeta.theme, 'sakura')
})

test('theme.json defines all light and dark native window keys referenced by app.config.ts', () => {
  const themeJson = JSON.parse(readFileSync(themeJsonPath, 'utf8'))
  const requiredKeys = [
    'bgColor',
    'bgColorTop',
    'bgColorBottom',
    'bgColorContent',
    'bgTxtStyle',
    'navBgColor',
    'navTxtStyle'
  ]
  for (const mode of ['light', 'dark']) {
    for (const key of requiredKeys) {
      assert.equal(typeof themeJson[mode]?.[key], 'string', `missing ${mode}.${key}`)
      assert.ok(themeJson[mode][key].length > 0, `empty ${mode}.${key}`)
    }
  }
  assert.equal(themeJson.dark.bgColor, '#241950')
  assert.equal(themeJson.dark.bgColorContent, '#241950')
})
