const PAGE_META_TAG =
  '<page-meta background-color="{{__ckPageMeta.bg}}" background-color-top="{{__ckPageMeta.bg}}" background-color-bottom="{{__ckPageMeta.bgBottom}}" background-text-style="{{__ckPageMeta.textStyle}}" root-background-color="{{__ckPageMeta.bg}}" page-style="{{__ckPageMeta.pageStyle}}" />'

// Keep in sync with frontend/src/themes/*/chrome.ts: [bg, paperWarm, text, isDark(0|1)]
const THEME_CHROME_TABLE = {
  sakura: ['#fff5f8', '#ffeff4', '#4a2d38', 0],
  'cloud-frosting': ['#eef1ff', '#ffedf7', '#3f3154', 0],
  'starry-taro': ['#241950', '#3f2b7c', '#faf7ff', 1],
  'moonlit-pearl': ['#e5f0fc', '#eaf2fa', '#27374d', 0],
  'retro-pixel': ['#fbf2dd', '#f3e4c3', '#4a3226', 0]
}

const PAGE_BOOTSTRAP_HELPER = [
  'function __ckWrapPage(c){',
  'if(!c||typeof c!=="object")return c;',
  `var M=${JSON.stringify(THEME_CHROME_TABLE)};`,
  'function rd(){try{var k=wx.getStorageSync("couple-meal-theme");if(typeof k==="string"&&M[k])return k;}catch(e){}return "sakura";}',
  'function bm(k){var t=M[k]||M.sakura;return{theme:k,bg:t[0],bgBottom:t[1],textStyle:t[3]?"light":"dark",pageStyle:"background-color:"+t[0]+";color:"+t[2]+";"};}',
  'function sn(k){var t=M[k]||M.sakura;try{wx.setNavigationBarColor({frontColor:t[3]?"#ffffff":"#000000",backgroundColor:t[0]});}catch(e){}try{wx.setBackgroundColor({backgroundColor:t[0],backgroundColorTop:t[0],backgroundColorBottom:t[1]});}catch(e){}try{wx.setBackgroundTextStyle({textStyle:t[3]?"light":"dark"});}catch(e){}}',
  'function ap(p){var k=rd();if(p&&typeof p.setData==="function"&&p.__ckLastMetaTheme!==k){p.__ckLastMetaTheme=k;try{p.setData({__ckPageMeta:bm(k)});}catch(e){}}sn(k);}',
  'var ik=rd();',
  'c.data=Object.assign({},c.data,{__ckPageMeta:bm(ik)});',
  'var ol=c.onLoad;c.onLoad=function(){ap(this);return typeof ol==="function"?ol.apply(this,arguments):void 0;};',
  'var os=c.onShow;c.onShow=function(){ap(this);return typeof os==="function"?os.apply(this,arguments):void 0;};',
  'return c;}'
].join('')

const PAGE_REGISTER_REGEX = /Page\(([A-Za-z0-9_$]+\.createPageConfig\([\s\S]*?\))\)(;?\s*)$/

function injectPageMetaIntoWxml (source) {
  if (typeof source !== 'string') return source
  if (!source.includes('is="taro_tmpl"') || source.includes('<page-meta')) {
    return source
  }
  return source.replace(
    /(<import\s+src="[^"]+"\s*\/>\s*)/,
    `$1\n${PAGE_META_TAG}\n`
  )
}

function injectPageThemeBootstrapIntoJs (source) {
  if (typeof source !== 'string') return source
  if (source.includes('__ckWrapPage(') || !PAGE_REGISTER_REGEX.test(source)) {
    return source
  }
  return source.replace(
    PAGE_REGISTER_REGEX,
    `${PAGE_BOOTSTRAP_HELPER}Page(__ckWrapPage($1))$2`
  )
}

module.exports = (ctx) => {
  ctx.modifyBuildAssets(({ assets }) => {
    for (const [fileName, asset] of Object.entries(assets)) {
      const raw = asset && typeof asset.source === 'function' ? asset.source() : ''
      if (typeof raw !== 'string') continue

      if (fileName.endsWith('.wxml') && fileName !== 'base.wxml' && fileName !== 'comp.wxml') {
        const next = injectPageMetaIntoWxml(raw)
        if (next !== raw) {
          assets[fileName] = { source: () => next }
        }
        continue
      }

      if (fileName.endsWith('.js') && fileName.includes('pages')) {
        const next = injectPageThemeBootstrapIntoJs(raw)
        if (next !== raw) {
          assets[fileName] = { source: () => next }
        }
      }
    }
  })
}

module.exports.injectPageMetaIntoWxml = injectPageMetaIntoWxml
module.exports.injectPageThemeBootstrapIntoJs = injectPageThemeBootstrapIntoJs
module.exports.THEME_CHROME_TABLE = THEME_CHROME_TABLE
