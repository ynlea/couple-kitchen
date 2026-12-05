// Passive stub for WeChat tabBar.custom: true.
// Actual C-end bottom navigation renders inside Vue <page-shell> via <app-tab-bar>,
// avoiding multi-instance native custom-tab-bar theme-switch desync and touch freezes.
Component({
  options: {
    styleIsolation: 'isolated'
  },
  data: {},
  methods: {}
})
