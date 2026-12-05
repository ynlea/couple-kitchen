export default defineAppConfig({
  pages: [
    // 菜单 tab 作为启动入口:游客直达主界面浏览示例菜单,登录页降级为兜底(微信审核要求)
    'pages/menu/index',
    'pages/orders/index',
    'pages/discover/index',
    'pages/profile/index',
    'pages/login/index'
  ],
  subPackages: [
    {
      root: 'pages-aux',
      pages: [
        'household/index',
        'kitchen/index'
      ]
    },
    {
      root: 'pages-health',
      pages: [
        'health-cycle/index',
        'health-cycle/trends/index',
        'health-cycle/settings/index'
      ]
    },
    {
      root: 'pages-tools',
      pages: [
        'toolbox/index',
        'medicine-calculator/index',
        'medicine-purchase-list/index',
        'sky-wings/index',
        'shopping-list/index'
      ]
    },
    {
      root: 'pages-profile',
      pages: [
        'our-records/index',
        'household-management/index',
        'preferences/index',
        'theme/index',
        'reminders/index',
        'announcements/index'
      ]
    },
    {
      root: 'pages-menu',
      pages: [
        'dish-detail/index',
        'dish-recipe/index',
        'dish-reviews/index',
        'cooking-mode/index'
      ]
    },
    {
      root: 'pages-orders',
      pages: [
        'order-detail/index',
        'order-review/index'
      ]
    },
    {
      root: 'pages-journal',
      pages: [
        'timeline/index',
        'timeline-detail/index',
        'notes/index',
        'weekly/index',
        'weekly-detail/index',
        'anniversaries/index'
      ]
    },
    {
      root: 'pages-admin',
      pages: [
        'hub/index',
        'ops/index',
        'ops-activity/index',
        'ops-subscriptions/index',
        'ops-system/index',
        'dishes/index',
        'dish-editor/index',
        'recipe-editor/index',
        'categories/index',
        'archive/index',
        'open-platform/index',
        'open-platform-docs/index',
        'platform-overview/index',
        'platform-users/index',
        'platform-households/index',
        'platform-announcements/index',
        'platform-audit/index'
      ]
    }
  ],
  preloadRule: {
    'pages/menu/index': {
      network: 'all',
      packages: [
        'pages-menu',
        'pages-orders',
        'pages-tools',
        'pages-journal',
        'pages-health',
        'pages-profile',
        'pages-aux'
      ]
    }
  },
  darkmode: true,
  themeLocation: 'theme.json',
  window: {
    navigationStyle: 'custom',
    backgroundTextStyle: '@bgTxtStyle',
    backgroundColor: '@bgColor',
    backgroundColorTop: '@bgColorTop',
    backgroundColorBottom: '@bgColorBottom',
    backgroundColorContent: '@bgColorContent',
    navigationBarBackgroundColor: '@navBgColor',
    navigationBarTitleText: '\u60c5\u4fa3\u70b9\u83dc',
    navigationBarTextStyle: '@navTxtStyle'
  }
})
