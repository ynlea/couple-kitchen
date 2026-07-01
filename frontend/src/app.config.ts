export default defineAppConfig({
  pages: [
    'pages/login/index',
    'pages/household/index',
    'pages/menu/index',
    'pages/orders/index',
    'pages/discover/index',
    'pages/profile/index',
    'pages/kitchen/index'
  ],
  window: {
    navigationStyle: 'custom',
    backgroundTextStyle: 'light',
    backgroundColor: '#fff9fa',
    navigationBarBackgroundColor: '#fff9fa',
    navigationBarTitleText: '情侣点菜',
    navigationBarTextStyle: 'black'
  }
})
