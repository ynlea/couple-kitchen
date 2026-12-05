<template>
  <page-shell show-back back-title="光遇光翼" :back-fallback-url="DISCOVER_ROUTE" :scrollable="false">
    <template #headerAction>
      <view class="sw-header-actions">
        <button
          class="sw-header-history"
          hover-class="sw-btn--pressed"
          aria-label="操作记录"
          @tap="openHistorySheet"
        >
          <line-icon name="history-file" size="28rpx" />
          <text class="sw-header-history__text">记录</text>
          <text v-if="store.history.length > 0" class="sw-header-history__badge">
            {{ store.history.length }}
          </text>
        </button>
        <button
          class="sw-header-menu"
          hover-class="sw-btn--pressed"
          aria-label="更多管理"
          @tap="openManageSheet"
        >
          <line-icon name="menu" size="34rpx" />
        </button>
      </view>
    </template>

    <view class="sky-page">
      <!-- 本机旧数据与空间云端冲突确认卡片 -->
      <view v-if="store.pendingLocalMigration" class="sky-migrate journal-card">
        <view class="sky-migrate__head">
          <text class="sky-migrate__title">
            检测到本机还有 {{ store.pendingLocalMigration.accounts.length }} 个旧账号
          </text>
          <text class="sky-migrate__desc">
            空间云端已有数据（本机待处理：{{ pendingLocalAccountSummary }}），可合并进空间或直接使用云端。
          </text>
        </view>
        <view class="sky-migrate__actions">
          <button
            class="sky-migrate__btn sky-migrate__btn--primary"
            hover-class="sw-btn--pressed"
            :disabled="store.isResolvingMigration"
            @tap="handleResolveMigration('merge')"
          >
            {{ store.isResolvingMigration ? '合并中…' : '合并进空间' }}
          </button>
          <button
            class="sky-migrate__btn"
            hover-class="sw-btn--pressed"
            :disabled="store.isResolvingMigration"
            @tap="handleResolveMigration('use-cloud')"
          >
            仅用云端
          </button>
        </view>
      </view>

      <!-- 仅在同步真正失败或有未落盘残留时显示提醒条，正常后台同步保持静默不挤压布局 -->
      <view
        v-if="showSyncWarnBanner"
        class="sky-sync-strip sky-sync-strip--warn"
      >
        <view class="sky-sync-strip__left">
          <view
            :class="[
              'sky-sync-strip__dot',
              { 'sky-sync-strip__dot--busy': store.isSyncing || store.isLoading }
            ]"
          />
          <text class="sky-sync-strip__text">{{ cloudStatusText }}</text>
        </view>
        <button
          class="sky-sync-strip__btn"
          hover-class="sw-btn--pressed"
          :disabled="store.isSyncing || store.isLoading"
          @tap="handleManualSync"
        >
          重试同步
        </button>
      </view>

      <!-- 首次云端加载态 -->
      <view v-if="store.isLoading && !store.hasAccounts" class="sky-empty journal-card">
        <view class="washi-strip" />
        <view class="petal-corner" />
        <view class="sky-empty__icon">
          <line-icon name="star" size="76rpx" />
        </view>
        <text class="sky-empty__title">正在同步空间光翼数据…</text>
        <text class="sky-empty__desc">
          正在从共享空间拉取最新跑图记录，请稍候。
        </text>
      </view>

      <!-- 空状态 -->
      <view v-else-if="!store.hasAccounts" class="sky-empty journal-card">
        <view class="washi-strip" />
        <view class="petal-corner" />
        <view class="sky-empty__icon">
          <line-icon name="star" size="76rpx" />
        </view>
        <text class="sky-empty__title">先添加一个光遇号</text>
        <text class="sky-empty__desc">
          填好献祭后回到重生之路的基础翼，跑完一个小图点一下就能同时核对所有号的应有翼数。
        </text>
        <button
          class="sky-btn sky-btn--primary sky-empty__cta"
          hover-class="sw-btn--pressed"
          @tap="openAccountForm()"
        >
          添加账号
        </button>
      </view>

      <!-- 主工作区：顶部固定多号核对条 + 下方按大地图直接点勾 -->
      <template v-else>
        <!-- 顶部固定：多号应有翼数核对条 -->
        <view class="sky-board">
          <view class="sky-board__bar">
            <view class="sky-board__status">
              <text class="sky-board__status-text">
                {{
                  store.accounts.length > 1
                    ? `带跑 ${activeAccountIds.length}/${store.accounts.length}`
                    : '当前账号'
                }}
              </text>
              <button
                v-if="store.accounts.length > 1 && activeAccountIds.length < store.accounts.length"
                class="sky-board__select-all"
                hover-class="sw-btn--pressed"
                @tap="selectAllAccounts"
              >
                全选
              </button>
            </view>

            <view class="sky-board__tools">
              <button
                v-if="store.history.length > 0"
                class="sky-board__tool-btn"
                hover-class="sw-btn--pressed"
                @tap="quickUndoLatest"
              >
                撤销
              </button>
              <button
                class="sky-board__tool-btn sky-board__tool-btn--primary"
                hover-class="sw-btn--pressed"
                @tap="openReconcileSheet()"
              >
                核对
              </button>
            </view>
          </view>

          <view :class="['sky-board__grid', boardGridClass]">
            <view
              v-for="view in store.accountViews"
              :key="view.account.id"
              :class="[
                'sky-tile',
                {
                  'sky-tile--active': isAccountActive(view.account.id),
                  'sky-tile--inactive': !isAccountActive(view.account.id),
                  'sky-tile--full': view.isRoundFull
                }
              ]"
              hover-class="sky-tile--pressed"
              @tap="handleTapAccountTile(view.account.id)"
              @longpress="openAccountDetail(view.account.id)"
            >
              <view class="sky-tile__top">
                <view class="sky-tile__name-wrap">
                  <view
                    v-if="store.accounts.length > 1"
                    :class="[
                      'sky-tile__dot',
                      { 'sky-tile__dot--on': isAccountActive(view.account.id) }
                    ]"
                  />
                  <text class="sky-tile__name">{{ view.account.name }}</text>
                </view>
                <view
                  class="sky-tile__more"
                  aria-label="管理账号"
                  @tap.stop="openAccountDetail(view.account.id)"
                >
                  <text class="sky-tile__more-dots">···</text>
                </view>
              </view>

              <view class="sky-tile__num-row">
                <text class="sky-tile__wings">{{ view.currentWings }}</text>
                <text
                  v-if="lastDeltaOf(view.account.id) !== 0"
                  :class="[
                    'sky-tile__delta',
                    {
                      'sky-tile__delta--minus': lastDeltaOf(view.account.id) < 0
                    }
                  ]"
                >
                  {{ formatSignedDelta(lastDeltaOf(view.account.id)) }}
                </text>
              </view>

              <text class="sky-tile__sub">
                {{
                  view.isRoundFull
                    ? `${view.wingLevel.level}翼 · 满图`
                    : `${view.wingLevel.level}翼 · 差${view.missingWings}`
                }}
              </text>
            </view>
          </view>
        </view>

        <!-- 大地图横向切换条 -->
        <scroll-view
          :scroll-x="true"
          :scroll-into-view="realmScrollTarget"
          :scroll-with-animation="true"
          class="sky-realm-scroll"
        >
          <view class="sky-realm-track">
            <view
              v-for="tab in realmTabs"
              :id="`realm-${tab.id}`"
              :key="tab.id"
              :class="[
                'sky-realm-tab',
                {
                  'sky-realm-tab--active': selectedGroupId === tab.id,
                  'sky-realm-tab--done': tab.isAllDone
                }
              ]"
              hover-class="sw-btn--pressed"
              @tap="selectRealm(tab.id)"
            >
              <text class="sky-realm-tab__name">{{ tab.name }}</text>
              <text class="sky-realm-tab__count">
                {{ tab.isAllDone ? '✓' : `${tab.doneCount}/${tab.totalCount}` }}
              </text>
            </view>
          </view>
        </scroll-view>

        <!-- 当前大图摘要与整图快捷开关 -->
        <view class="sky-realm-bar">
          <view class="sky-realm-bar__info">
            <text class="sky-realm-bar__title">{{ currentRealm.name }}</text>
            <text class="sky-realm-bar__meta">
              {{
                currentRealmSummary.isAllDone
                  ? `本图 ${currentRealm.wings} 翼已全齐`
                  : `共 ${currentRealm.wings} 翼 · 还剩 ${currentRealmSummary.remainingCount} 张未齐`
              }}
            </text>
          </view>
          <button
            :class="[
              'sky-realm-bar__btn',
              { 'sky-realm-bar__btn--muted': currentRealmSummary.isAllDone }
            ]"
            hover-class="sw-btn--pressed"
            :disabled="activeAccountIds.length === 0"
            @tap="handleToggleCurrentRealm"
          >
            {{ currentRealmSummary.isAllDone ? '取消本图' : '本图全勾' }}
          </button>
        </view>

        <!-- 未选中任何带跑账号时的轻提示 -->
        <view v-if="activeAccountIds.length === 0" class="sky-squad-warn">
          <text class="sky-squad-warn__text">先点选上方要一起跑图的账号</text>
          <button
            class="sky-squad-warn__btn"
            hover-class="sw-btn--pressed"
            @tap="selectAllAccounts"
          >
            全选带跑
          </button>
        </view>

        <!-- 小地图直接点勾列表 -->
        <scroll-view :scroll-y="true" class="sky-map-scroll">
          <view class="sky-submap-list">
            <view
              v-for="item in currentRealmSubMaps"
              :key="item.child.id"
              :class="[
                'sky-submap',
                `sky-submap--${item.status}`,
                {
                  'sky-submap--recent': lastChangedChildId === item.child.id
                }
              ]"
            >
              <view
                class="sky-submap__main"
                hover-class="sky-submap__main--pressed"
                @tap="handleTapSubMap(item.child)"
              >
                <view :class="['sky-submap__check', `sky-submap__check--${item.status}`]">
                  <text v-if="item.status === 'done'" class="sky-submap__check-mark">✓</text>
                  <view v-else-if="item.status === 'partial'" class="sky-submap__check-dot" />
                </view>

                <view class="sky-submap__body">
                  <view class="sky-submap__title-row">
                    <text class="sky-submap__name">{{ item.child.name }}</text>
                    <text v-if="item.child.hint" class="sky-submap__hint">{{ item.child.hint }}</text>
                  </view>

                  <view
                    v-if="item.status === 'partial'"
                    class="sky-submap__missing-row"
                    @tap.stop="toggleExpandSubMap(item.child.id)"
                  >
                    <text class="sky-submap__missing-tag">缺 {{ item.missingText }}</text>
                  </view>
                </view>

                <view class="sky-submap__right">
                  <text :class="['sky-submap__wings', `sky-submap__wings--${item.status}`]">
                    {{ item.status === 'done' ? `${item.child.wings}翼` : `+${item.child.wings}` }}
                  </text>
                  <button
                    v-if="store.accounts.length > 1"
                    :class="[
                      'sky-submap__split',
                      { 'sky-submap__split--open': expandedChildId === item.child.id }
                    ]"
                    hover-class="sw-btn--pressed"
                    @tap.stop="toggleExpandSubMap(item.child.id)"
                  >
                    分号
                  </button>
                </view>
              </view>

              <!-- 展开单号微调区：直接就地修改单个账号，不遮挡顶部核对条 -->
              <view
                v-if="store.accounts.length > 1 && expandedChildId === item.child.id"
                class="sky-submap__tray"
                @tap.stop
              >
                <button
                  v-for="view in store.accountViews"
                  :key="view.account.id"
                  :class="[
                    'sky-submap__acc-pill',
                    {
                      'sky-submap__acc-pill--done': view.collectedChildIds.has(item.child.id),
                      'sky-submap__acc-pill--paused': !isAccountActive(view.account.id)
                    }
                  ]"
                  hover-class="sw-btn--pressed"
                  @tap="toggleSingleSubMapAccount(view.account.id, item.child)"
                >
                  <text class="sky-submap__acc-mark">
                    {{ view.collectedChildIds.has(item.child.id) ? '✓' : '○' }}
                  </text>
                  <text class="sky-submap__acc-name">{{ view.account.name }}</text>
                </button>
              </view>
            </view>

            <!-- 当前大地图已全齐时的下一图引导 -->
            <view v-if="currentRealmSummary.isAllDone" class="sky-next-card">
              <view class="sky-next-card__left">
                <line-icon name="check-done" size="30rpx" />
                <text class="sky-next-card__text">
                  {{
                    nextIncompleteRealm
                      ? `${currentRealm.name}已全部拿齐`
                      : '本轮全部地图都已拿齐啦'
                  }}
                </text>
              </view>
              <button
                v-if="nextIncompleteRealm"
                class="sky-next-card__btn"
                hover-class="sw-btn--pressed"
                @tap="selectRealm(nextIncompleteRealm.id)"
              >
                下一图：{{ nextIncompleteRealm.name }}
              </button>
              <button
                v-else
                class="sky-next-card__btn"
                hover-class="sw-btn--pressed"
                @tap="confirmResetAll"
              >
                去献祭重置
              </button>
            </view>

            <view class="sky-list-spacer" />
          </view>
        </scroll-view>
      </template>
    </view>

    <!-- 统一全局弹窗：管理/账号/对账/献祭用悬浮卡，详情/记录用贴底抽屉 -->
    <template #floating>
      <app-bottom-sheet
        :open="sheet !== null"
        :title="sheetTitle"
        :description="sheetDescription"
        :icon="sheetIcon"
        :variant="sheetVariant"
        :content-key="`${sheet ?? ''}-${store.history.length}`"
        @close="closeSheet"
      >
        <!-- 1. 更多管理菜单 -->
        <template v-if="sheet === 'manage'">
          <view class="sky-sheet-stack">
            <view class="sky-manage-sync">
              <view class="sky-manage-sync__info">
                <view
                  :class="[
                    'sky-sync-strip__dot',
                    {
                      'sky-sync-strip__dot--warn': Boolean(store.syncError || store.hasUnsavedChanges),
                      'sky-sync-strip__dot--busy': store.isSyncing || store.isLoading
                    }
                  ]"
                />
                <text class="sky-manage-sync__text">{{ manageSyncText }}</text>
              </view>
              <button
                v-if="store.isCloudMode || store.syncError"
                class="sky-sync-strip__btn"
                hover-class="sw-btn--pressed"
                :disabled="store.isSyncing || store.isLoading"
                @tap="handleManualSync"
              >
                {{ store.syncError || store.hasUnsavedChanges ? '重试' : '刷新' }}
              </button>
            </view>

            <view class="sky-manage-list">
              <button
                class="sky-manage-item"
                hover-class="sw-btn--pressed"
                @tap="openAccountForm()"
              >
                <view class="sky-manage-item__left">
                  <view class="sky-manage-item__icon">
                    <line-icon name="plus" size="30rpx" />
                  </view>
                  <view class="sky-manage-item__body">
                    <text class="sky-manage-item__title">添加光遇账号</text>
                    <text class="sky-manage-item__desc">新建大号、小号或固玩号一起核对</text>
                  </view>
                </view>
                <line-icon name="arrow-right" size="28rpx" />
              </button>

              <button
                v-if="store.hasAccounts"
                class="sky-manage-item"
                hover-class="sw-btn--pressed"
                @tap="openReconcileSheet()"
              >
                <view class="sky-manage-item__left">
                  <view class="sky-manage-item__icon">
                    <line-icon name="info" size="30rpx" />
                  </view>
                  <view class="sky-manage-item__body">
                    <text class="sky-manage-item__title">核对光翼与查漏</text>
                    <text class="sky-manage-item__desc">输入游戏内实际翼数，自动定位差几翼</text>
                  </view>
                </view>
                <line-icon name="arrow-right" size="28rpx" />
              </button>

              <button
                v-if="store.hasAccounts"
                class="sky-manage-item"
                hover-class="sw-btn--pressed"
                @tap="confirmResetAll"
              >
                <view class="sky-manage-item__left">
                  <view class="sky-manage-item__icon">
                    <line-icon name="refresh" size="30rpx" />
                  </view>
                  <view class="sky-manage-item__body">
                    <text class="sky-manage-item__title">全部献祭重置</text>
                    <text class="sky-manage-item__desc">清空本轮已拿地图，顺手更新新基础翼</text>
                  </view>
                </view>
                <line-icon name="arrow-right" size="28rpx" />
              </button>

              <button
                class="sky-manage-item"
                hover-class="sw-btn--pressed"
                @tap="openHistorySheet"
              >
                <view class="sky-manage-item__left">
                  <view class="sky-manage-item__icon">
                    <line-icon name="history-file" size="30rpx" />
                  </view>
                  <view class="sky-manage-item__body">
                    <text class="sky-manage-item__title">操作记录与撤销</text>
                    <text class="sky-manage-item__desc">共 {{ store.history.length }} 条记录，可按时间线回退</text>
                  </view>
                </view>
                <line-icon name="arrow-right" size="28rpx" />
              </button>
            </view>
          </view>
        </template>

        <!-- 2. 账号详情 + 单号逐图管理 -->
        <template v-else-if="sheet === 'detail' && detailView">
          <view class="sky-detail">
            <view class="sky-detail__hero">
              <view class="sky-detail__hero-top">
                <view class="sky-detail__hero-score">
                  <text class="sky-detail__hero-num">{{ detailView.currentWings }}</text>
                  <text class="sky-detail__hero-unit">翼</text>
                  <text class="sky-detail__level-pill">{{ detailView.wingLevel.level }}翼</text>
                </view>
                <text class="sky-detail__hero-pill">基础 {{ detailView.account.baseWings }} 翼</text>
              </view>

              <text class="sky-detail__hero-milestone">
                {{ wingLevelHint(detailView.wingLevel) }}
              </text>

              <view class="sky-detail__row">
                <text class="sky-detail__row-label">本轮已跑 {{ detailView.collectedCount }}/{{ totalMapCount }} 图</text>
                <text class="sky-detail__row-value">{{ detailView.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
              </view>
              <view class="sky-card__bar">
                <view
                  :class="['sky-card__bar-fill', { 'sky-card__bar-fill--full': detailView.isRoundFull }]"
                  :style="{ width: `${roundPercent(detailView.collectedWings)}%` }"
                />
              </view>
            </view>

            <view class="sky-detail__tabs">
              <button
                :class="['sky-detail__tab', { 'sky-detail__tab--active': detailTab === 'missing' }]"
                @tap="switchDetailTab('missing')"
              >
                还差 {{ missingCount(detailView.account.id) }} 图
              </button>
              <button
                :class="['sky-detail__tab', { 'sky-detail__tab--active': detailTab === 'collected' }]"
                @tap="switchDetailTab('collected')"
              >
                已跑 {{ detailView.collectedCount }} 图
              </button>
              <button
                :class="['sky-detail__tab', { 'sky-detail__tab--active': detailTab === 'history' }]"
                @tap="switchDetailTab('history')"
              >
                记录 {{ accountHistory.length }}
              </button>
            </view>

            <template v-if="detailTab === 'missing'">
              <view v-if="missingGroups.length === 0" class="sky-detail__done-box">
                <line-icon name="check-done" size="34rpx" />
                <text class="sky-detail__done-text">这一轮全图都跑完啦，随时可以去献祭开启下一轮</text>
              </view>
              <template v-else>
                <text class="sky-detail__tip">点任意小图即可补记加分，点「本组全勾」一次收齐整张大图</text>
                <view class="sky-detail__groups">
                  <view v-for="group in missingGroups" :key="group.id" class="sky-detail__group-card">
                    <view class="sky-detail__group-head">
                      <view class="sky-detail__group-title-wrap">
                        <text class="sky-detail__group-name">{{ group.name }}</text>
                        <text class="sky-detail__group-wings">剩 {{ group.wings }} 翼</text>
                      </view>
                      <button
                        class="sky-detail__group-btn"
                        hover-class="sw-btn--pressed"
                        @tap="quickToggleGroup(detailView.account.id, group.id, true)"
                      >
                        本组全勾
                      </button>
                    </view>
                    <view class="sky-detail__pills">
                      <button
                        v-for="child in group.children"
                        :key="child.id"
                        class="sky-detail__pill"
                        hover-class="sw-btn--pressed"
                        @tap="quickToggleChild(detailView.account.id, child.id)"
                      >
                        <text class="sky-detail__pill-name">{{ child.name }}</text>
                        <text v-if="child.hint" class="sky-detail__pill-hint">{{ child.hint }}</text>
                        <text class="sky-detail__pill-wings">+{{ child.wings }}</text>
                      </button>
                    </view>
                  </view>
                </view>
              </template>
            </template>

            <template v-else-if="detailTab === 'collected'">
              <view v-if="collectedGroups.length === 0" class="sky-sheet-empty">
                <line-icon name="star" size="54rpx" />
                <text class="sky-sheet-empty__text">这一轮还没记过图，回到主界面直接点小图就行</text>
              </view>
              <template v-else>
                <text class="sky-detail__tip">点错图或被撞掉翼时，点一下对应小图即可取消勾选</text>
                <view class="sky-detail__groups">
                  <view
                    v-for="group in collectedGroups"
                    :key="group.id"
                    class="sky-detail__group-card sky-detail__group-card--done"
                  >
                    <view class="sky-detail__group-head">
                      <view class="sky-detail__group-title-wrap">
                        <text class="sky-detail__group-name">{{ group.name }}</text>
                        <text class="sky-detail__group-wings">已收 {{ group.wings }} 翼</text>
                      </view>
                      <button
                        class="sky-detail__group-btn sky-detail__group-btn--muted"
                        hover-class="sw-btn--pressed"
                        @tap="quickToggleGroup(detailView.account.id, group.id, false)"
                      >
                        本组取消
                      </button>
                    </view>
                    <view class="sky-detail__pills">
                      <button
                        v-for="child in group.children"
                        :key="child.id"
                        class="sky-detail__pill sky-detail__pill--done"
                        hover-class="sw-btn--pressed"
                        @tap="quickToggleChild(detailView.account.id, child.id)"
                      >
                        <text class="sky-detail__pill-name">{{ child.name }}</text>
                        <text v-if="child.hint" class="sky-detail__pill-hint sky-detail__pill-hint--done">{{ child.hint }}</text>
                        <text class="sky-detail__pill-wings">{{ child.wings }} ✕</text>
                      </button>
                    </view>
                  </view>
                </view>
              </template>
            </template>

            <template v-else>
              <view v-if="accountHistory.length === 0" class="sky-sheet-empty">
                <line-icon name="history-file" size="54rpx" />
                <text class="sky-sheet-empty__text">这个号还没有操作记录</text>
              </view>
              <view v-else class="sky-history-list">
                <view v-for="entry in accountHistory" :key="entry.id" class="sky-history__card">
                  <view class="sky-history__top">
                    <text :class="['sky-history__badge', `sky-history__badge--${entry.kind}`]">
                      {{ historyKindLabel(entry.kind) }}
                    </text>
                    <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
                  </view>
                  <view class="sky-history__main">
                    <view class="sky-history__body">
                      <text class="sky-history__label">{{ entry.label }}</text>
                      <text v-if="entry.detail" class="sky-history__detail">{{ entry.detail }}</text>
                    </view>
                    <button class="sky-history__undo" @tap.stop="confirmUndoHistory(entry)">撤销</button>
                  </view>
                </view>
              </view>
            </template>
          </view>
        </template>

        <!-- 3. 添加 / 编辑账号 -->
        <template v-else-if="sheet === 'account'">
          <view class="sky-sheet-stack">
            <view class="sky-sheet-group">
              <text class="sky-field__label">账号备注名</text>
              <view class="sky-presets">
                <button
                  v-for="preset in ACCOUNT_NAME_PRESETS"
                  :key="preset"
                  :class="['sky-preset', { 'sky-preset--active': accountForm.name.trim() === preset }]"
                  hover-class="sw-btn--pressed"
                  @tap="selectAccountNamePreset(preset)"
                >
                  {{ preset }}
                </button>
              </view>
              <input
                v-model="accountForm.name"
                class="sky-field__input"
                maxlength="20"
                placeholder="也可以自定义备注，例如 固玩号"
              />
            </view>

            <view class="sky-sheet-group">
              <text class="sky-field__label">献祭后的基础翼数</text>
              <input
                v-model="accountForm.baseWings"
                class="sky-field__input sky-field__input--num"
                type="number"
                placeholder="例如 128"
              />
              <view class="sky-steppers">
                <button class="sky-step-btn" hover-class="sw-btn--pressed" @tap="stepAccountBaseWings(-5)">-5</button>
                <button class="sky-step-btn" hover-class="sw-btn--pressed" @tap="stepAccountBaseWings(-1)">-1</button>
                <button class="sky-step-btn" hover-class="sw-btn--pressed" @tap="stepAccountBaseWings(1)">+1</button>
                <button class="sky-step-btn" hover-class="sw-btn--pressed" @tap="stepAccountBaseWings(5)">+5</button>
              </view>

              <view v-if="accountBasePreview" class="sky-preview-bar">
                <text class="sky-preview-bar__text">
                  永久翼 {{ accountBasePreview.permanent }} + 重生 {{ SKY_WINGS_REBIRTH_WING }} = 基础 {{ accountBasePreview.base }} 翼
                </text>
                <text class="sky-preview-bar__pill">起步 {{ accountBasePreview.level }}翼</text>
              </view>
              <text class="sky-sheet__hint">
                直接填游戏里献祭完回到重生之路时头顶显示的数字，已含永久翼与重生门 1 翼。
              </text>
            </view>
            <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
          </view>
        </template>

        <!-- 4. 多号核对与查漏 -->
        <template v-else-if="sheet === 'reconcile' && reconcileAccount">
          <view class="sky-sheet-stack">
            <view v-if="store.accounts.length > 1" class="sky-reconcile__tabs">
              <button
                v-for="view in store.accountViews"
                :key="view.account.id"
                :class="[
                  'sky-reconcile__tab',
                  { 'sky-reconcile__tab--active': reconcileAccountId === view.account.id }
                ]"
                hover-class="sw-btn--pressed"
                @tap="switchReconcileAccount(view.account.id)"
              >
                <text class="sky-reconcile__tab-name">{{ view.account.name }}</text>
                <text class="sky-reconcile__tab-num">{{ view.currentWings }}</text>
              </button>
            </view>

            <view class="sky-reconcile__stats">
              <view class="sky-reconcile__stat">
                <text class="sky-reconcile__stat-label">工具当前算得</text>
                <text class="sky-reconcile__stat-num">{{ reconcileToolWings }} 翼</text>
                <text class="sky-reconcile__stat-sub">{{ reconcileWingLevel.level }}翼</text>
              </view>
              <view class="sky-reconcile__stat">
                <text class="sky-reconcile__stat-label">基础 + 本轮已拿</text>
                <text class="sky-reconcile__stat-num">
                  {{ reconcileAccount.baseWings }} + {{ reconcileCollectedWings }}
                </text>
                <text class="sky-reconcile__stat-sub">上限 {{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
              </view>
            </view>

            <view class="sky-sheet-group">
              <text class="sky-field__label">游戏里实际显示的翼数</text>
              <input
                v-model="reconcileForm.actualWings"
                class="sky-field__input sky-field__input--num"
                type="number"
                :placeholder="`当前应有 ${reconcileToolWings} 翼`"
              />
            </view>

            <view
              :class="[
                'sky-reconcile__result',
                {
                  'sky-reconcile__result--ok': reconcileDiff === 0,
                  'sky-reconcile__result--diff': reconcileDiff !== null && reconcileDiff !== 0
                }
              ]"
            >
              <text class="sky-reconcile__diff">{{ reconcileDiffText }}</text>

              <!-- 工具比游戏多：优先列出刚好等于差值的已勾小图，再提供校准基础翼 -->
              <template v-if="reconcileDiff !== null && reconcileDiff > 0">
                <view v-if="reconcileMatchedMaps.length > 0" class="sky-reconcile__matches">
                  <text class="sky-reconcile__match-label">
                    可能漏拿或掉翼（正好 {{ reconcileDiff }} 翼），点一下取消勾选：
                  </text>
                  <view class="sky-detail__pills">
                    <button
                      v-for="item in reconcileMatchedMaps.slice(0, 6)"
                      :key="item.child.id"
                      class="sky-detail__pill sky-detail__pill--done"
                      hover-class="sw-btn--pressed"
                      @tap="quickToggleReconcileMap(reconcileAccount.id, item.child.id)"
                    >
                      <text class="sky-detail__pill-name">{{ item.groupName }}·{{ item.child.name }}</text>
                      <text class="sky-detail__pill-wings">-{{ item.child.wings }}</text>
                    </button>
                  </view>
                </view>

                <view class="sky-reconcile__actions">
                  <button
                    v-if="suggestedBaseWings !== null"
                    class="sky-reconcile__fix sky-reconcile__fix--primary"
                    hover-class="sw-btn--pressed"
                    @tap="applyQuickBaseCalibration"
                  >
                    校准基础翼（{{ reconcileAccount.baseWings }} → {{ suggestedBaseWings }}）
                  </button>
                  <button
                    v-if="reconcileCollectedWings > 0"
                    class="sky-reconcile__fix"
                    hover-class="sw-btn--pressed"
                    @tap="openAccountDetail(reconcileAccount.id, 'collected')"
                  >
                    查看全部已跑
                  </button>
                </view>
              </template>

              <!-- 游戏比工具多：优先列出刚好等于差值的未跑小图 -->
              <template v-else-if="reconcileDiff !== null && reconcileDiff < 0">
                <view v-if="reconcileMatchedMaps.length > 0" class="sky-reconcile__matches">
                  <text class="sky-reconcile__match-label">
                    可能忘点勾的小图（正好 {{ Math.abs(reconcileDiff) }} 翼），点一下补记：
                  </text>
                  <view class="sky-detail__pills">
                    <button
                      v-for="item in reconcileMatchedMaps.slice(0, 6)"
                      :key="item.child.id"
                      class="sky-detail__pill"
                      hover-class="sw-btn--pressed"
                      @tap="quickToggleReconcileMap(reconcileAccount.id, item.child.id)"
                    >
                      <text class="sky-detail__pill-name">{{ item.groupName }}·{{ item.child.name }}</text>
                      <text v-if="item.child.hint" class="sky-detail__pill-hint">{{ item.child.hint }}</text>
                      <text class="sky-detail__pill-wings">+{{ item.child.wings }}</text>
                    </button>
                  </view>
                </view>
                <view class="sky-reconcile__actions">
                  <button
                    class="sky-reconcile__fix sky-reconcile__fix--primary"
                    hover-class="sw-btn--pressed"
                    @tap="openAccountDetail(reconcileAccount.id, 'missing')"
                  >
                    查看全部未跑
                  </button>
                </view>
              </template>
            </view>
          </view>
        </template>

        <!-- 5. 全部号的操作记录 -->
        <template v-else-if="sheet === 'history'">
          <view v-if="store.history.length === 0" class="sky-sheet-empty">
            <line-icon name="history-file" size="64rpx" />
            <text class="sky-sheet-empty__text">还没有操作记录</text>
          </view>
          <view v-else class="sky-history-list">
            <view v-for="entry in store.history" :key="entry.id" class="sky-history__card">
              <view class="sky-history__top">
                <text :class="['sky-history__badge', `sky-history__badge--${entry.kind}`]">
                  {{ historyKindLabel(entry.kind) }}
                </text>
                <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
              </view>
              <view class="sky-history__main">
                <view class="sky-history__body">
                  <text class="sky-history__label">{{ entry.label }}</text>
                  <text v-if="entry.detail" class="sky-history__detail">{{ entry.detail }}</text>
                </view>
                <button class="sky-history__undo" @tap.stop="confirmUndoHistory(entry)">撤销</button>
              </view>
            </view>
          </view>
        </template>

        <!-- 6. 献祭重置 -->
        <template v-else-if="sheet === 'reset'">
          <view class="sky-sheet-stack">
            <text class="sky-sheet__hint">
              重置后账号回到基础翼并清空本轮已跑记录；若本次献祭解锁了新永久翼，可直接点 +1 / +2 更新基础翼。
            </text>

            <view v-for="account in resetAccounts" :key="account.id" class="sky-sheet-group">
              <view class="sky-reset-item__head">
                <text class="sky-reset-item__name">{{ account.name }}</text>
                <text class="sky-reset-item__prev">原基础 {{ account.baseWings }} 翼</text>
              </view>
              <view class="sky-reset-stepper">
                <button
                  class="sky-step-btn"
                  hover-class="sw-btn--pressed"
                  @tap="stepResetBase(account.id, -1)"
                >
                  -1
                </button>
                <input
                  :value="resetDrafts[account.id] ?? String(account.baseWings)"
                  class="sky-reset-stepper__input"
                  type="number"
                  @input="updateResetBase(account.id, $event)"
                />
                <button
                  class="sky-step-btn"
                  hover-class="sw-btn--pressed"
                  @tap="stepResetBase(account.id, 1)"
                >
                  +1
                </button>
                <button
                  class="sky-step-btn sky-step-btn--accent"
                  hover-class="sw-btn--pressed"
                  @tap="stepResetBase(account.id, 2)"
                >
                  +2
                </button>
              </view>
            </view>
            <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
          </view>
        </template>

        <!-- 统一底部常驻操作区 -->
        <template v-if="hasSheetFooter" #footer>
          <template v-if="sheet === 'detail' && detailView">
            <view class="sky-detail__actions">
              <button class="sky-chip" hover-class="sw-btn--pressed" @tap="openAccountForm(detailView.account.id)">
                编辑
              </button>
              <button class="sky-chip" hover-class="sw-btn--pressed" @tap="openReconcileSheet(detailView.account.id)">
                核对
              </button>
              <button class="sky-chip" hover-class="sw-btn--pressed" @tap="confirmResetAccount(detailView.account.id)">
                献祭重置
              </button>
              <button
                class="sky-chip sky-chip--danger"
                hover-class="sw-btn--pressed"
                @tap="confirmRemoveAccount(detailView.account.id)"
              >
                删除
              </button>
            </view>
          </template>

          <button
            v-else-if="sheet === 'account'"
            class="sky-btn sky-btn--primary sky-sheet__submit"
            hover-class="sw-btn--pressed"
            @tap="submitAccountForm"
          >
            {{ editingAccountId ? '保存修改' : '添加账号' }}
          </button>

          <button
            v-else-if="sheet === 'reconcile'"
            class="sky-btn sky-btn--primary sky-sheet__submit"
            hover-class="sw-btn--pressed"
            @tap="closeSheet"
          >
            完成核对
          </button>

          <button
            v-else-if="sheet === 'reset'"
            class="sky-btn sky-btn--primary sky-sheet__submit"
            hover-class="sw-btn--pressed"
            @tap="submitReset"
          >
            确认献祭重置
          </button>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref, watch } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import {
  SKY_MAP_CHILDREN,
  SKY_MAP_GROUPS,
  SKY_WINGS_REBIRTH_WING,
  SKY_WINGS_ROUND_CAPACITY,
  findFirstIncompleteGroupId,
  findReconcileWingMatches,
  resolveSkyWingLevel
} from '../../constants/sky-wings'
import type { SkyMapChild, SkyMapGroup, SkyWingLevelInfo } from '../../constants/sky-wings'
import { useSkyWingsStore } from '../../stores/sky-wings'
import type { SkyWingAccount, SkyWingHistoryEntry, SkyWingHistoryKind } from '../../stores/sky-wings'
import { useThemeStore } from '../../stores/theme'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type SheetName = 'manage' | 'detail' | 'account' | 'reconcile' | 'reset' | 'history' | null
type DetailTab = 'missing' | 'collected' | 'history'
type SubMapStatus = 'todo' | 'partial' | 'done'

interface DetailMapGroup {
  id: string
  name: string
  wings: number
  children: SkyMapChild[]
}

const ACCOUNT_NAME_PRESETS = ['大号', '小号', '崽号', '固玩'] as const
const totalMapCount = SKY_MAP_CHILDREN.length

const store = useSkyWingsStore()
const themeStore = useThemeStore()

// 带跑车队状态：只记录暂时未带跑的账号，新加载或新增账号默认全员带跑
const excludedAccountIds = ref<string[]>([])
const selectedGroupId = ref<string>(SKY_MAP_GROUPS[0]?.id ?? 'dawn')
const hasUserPickedGroup = ref(false)
const expandedChildId = ref<string | null>(null)
const lastChangedChildId = ref<string | null>(null)
const lastDeltas = ref<Record<string, number>>({})

const sheet = ref<SheetName>(null)
const sheetError = ref('')

// 账号详情
const detailAccountId = ref<string | null>(null)
const detailTab = ref<DetailTab>('missing')

// 添加/编辑账号
const editingAccountId = ref<string | null>(null)
const accountForm = reactive({
  name: '',
  baseWings: ''
})

// 对账核对
const reconcileAccountId = ref<string | null>(null)
const reconcileForm = reactive({ actualWings: '' })

// 献祭重置
const resetTargetIds = ref<string[]>([])
const resetDrafts = ref<Record<string, string>>({})

const excludedIdSet = computed(() => new Set(excludedAccountIds.value))

/** 当前参与带跑点勾的账号视图；只有 1 个号时始终视为带跑。 */
const activeAccountViews = computed(() => {
  if (store.accountViews.length <= 1) return store.accountViews
  return store.accountViews.filter(view => !excludedIdSet.value.has(view.account.id))
})

const activeAccountIds = computed(() => activeAccountViews.value.map(view => view.account.id))

/** 顶部核对条列数：一行最多排 3 个号，超过 3 个自动换行，保证每个号都清晰好点。 */
const boardGridClass = computed(() => {
  const count = store.accounts.length
  if (count <= 1) return 'sky-board__grid--1'
  if (count === 2) return 'sky-board__grid--2'
  return 'sky-board__grid--3'
})

/** 后台静默同步期间不弹提醒条，仅在真正报错或同步中断未保存时提示重试。 */
const showSyncWarnBanner = computed(() =>
  Boolean(store.syncError) || (store.hasUnsavedChanges && !store.isSyncing && !store.isLoading)
)

const realmScrollTarget = computed(() => `realm-${selectedGroupId.value}`)

const currentRealm = computed<SkyMapGroup>(() => {
  return SKY_MAP_GROUPS.find(group => group.id === selectedGroupId.value) ?? SKY_MAP_GROUPS[0]
})

/** 大地图分段标签：展示每个大图在当前带跑账号中的完成进度。 */
const realmTabs = computed(() => {
  const views = activeAccountViews.value.length > 0 ? activeAccountViews.value : store.accountViews
  return SKY_MAP_GROUPS.map(group => {
    const totalCount = group.children.length
    const doneCount = views.length === 0
      ? 0
      : group.children.filter(child =>
        views.every(view => view.collectedChildIds.has(child.id))
      ).length
    return {
      id: group.id,
      name: group.name,
      totalCount,
      doneCount,
      isAllDone: views.length > 0 && doneCount === totalCount
    }
  })
})

const currentRealmSummary = computed(() => {
  const activeTab = realmTabs.value.find(tab => tab.id === currentRealm.value.id)
  const doneCount = activeTab?.doneCount ?? 0
  const totalCount = currentRealm.value.children.length
  return {
    doneCount,
    totalCount,
    remainingCount: Math.max(0, totalCount - doneCount),
    isAllDone: activeTab?.isAllDone ?? false
  }
})

/** 当前大地图下的小图视图：计算全部拿齐、部分漏拿或未跑状态。 */
const currentRealmSubMaps = computed(() => {
  const views = activeAccountViews.value
  return currentRealm.value.children.map(child => {
    if (views.length === 0) {
      return {
        child,
        status: 'todo' as SubMapStatus,
        missingText: ''
      }
    }
    const missingNames = views
      .filter(view => !view.collectedChildIds.has(child.id))
      .map(view => view.account.name)

    let status: SubMapStatus = 'todo'
    if (missingNames.length === 0) {
      status = 'done'
    } else if (missingNames.length < views.length) {
      status = 'partial'
    }

    return {
      child,
      status,
      missingText: missingNames.join('、')
    }
  })
})

/** 当前大图完成后，优先推荐顺序靠后的下一张未齐大地图；若后面都齐了再折回前面找漏图。 */
const nextIncompleteRealm = computed(() => {
  const currentIndex = realmTabs.value.findIndex(tab => tab.id === currentRealm.value.id)
  if (currentIndex < 0) return null
  const ordered = [
    ...realmTabs.value.slice(currentIndex + 1),
    ...realmTabs.value.slice(0, currentIndex)
  ]
  return ordered.find(tab => !tab.isAllDone) ?? null
})

watch(
  () => store.accounts,
  nextAccounts => {
    // 清理已删除账号的排除记录
    const validIds = new Set(nextAccounts.map(account => account.id))
    if (excludedAccountIds.value.some(id => !validIds.has(id))) {
      excludedAccountIds.value = excludedAccountIds.value.filter(id => validIds.has(id))
    }
    // 首次加载到账号数据时，自动定位到第一个还有未拿光翼的大地图
    if (!hasUserPickedGroup.value && nextAccounts.length > 0) {
      selectedGroupId.value = findFirstIncompleteGroupId(
        nextAccounts.map(account => account.collectedChildIds)
      )
    }
  },
  { immediate: true }
)

const pendingLocalAccountSummary = computed(() => {
  const list = store.pendingLocalMigration?.accounts ?? []
  if (list.length === 0) return ''
  const names = list.slice(0, 3).map(item => item.name)
  return list.length > 3 ? `${names.join('、')} 等 ${list.length} 个` : names.join('、')
})

const cloudStatusText = computed(() => {
  if (store.syncError) return store.syncError
  if (store.isSyncing) return '正在同步到共享空间…'
  if (store.isLoading) return '正在刷新空间数据…'
  if (store.hasUnsavedChanges) return '有变更尚未同步到云端'
  const updater = store.lastUpdatedBy?.nickname?.trim()
  return updater ? `空间云端共享 · 最近由 ${updater} 更新` : '空间云端共享中'
})

const manageSyncText = computed(() => {
  if (store.isCloudMode || store.syncError) return cloudStatusText.value
  return '当前为本机暂存模式，加入空间后自动云端共享'
})

useDidShow(() => {
  void syncCloudState()
})

const detailView = computed(() => {
  if (!detailAccountId.value) return null
  return store.accountViews.find(item => item.account.id === detailAccountId.value) ?? null
})

const accountHistory = computed<SkyWingHistoryEntry[]>(() => {
  if (!detailAccountId.value) return []
  return store.getAccountHistory(detailAccountId.value)
})

const collectedGroups = computed<DetailMapGroup[]>(() => {
  const account = detailView.value?.account
  if (!account) return []
  return buildDetailGroups(new Set(account.collectedChildIds))
})

const missingGroups = computed<DetailMapGroup[]>(() => {
  if (!detailAccountId.value) return []
  return buildDetailGroups(new Set(store.getMissingChildIds(detailAccountId.value)))
})

const accountBasePreview = computed(() => {
  const raw = String(accountForm.baseWings).trim()
  if (!raw) return null
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 1) return null
  const base = Math.round(parsed)
  return {
    base,
    permanent: permanentWingsOf(base),
    level: resolveSkyWingLevel(base).level
  }
})

const reconcileAccount = computed<SkyWingAccount | null>(() => {
  if (!reconcileAccountId.value) return null
  return store.getAccount(reconcileAccountId.value) ?? null
})

const reconcileView = computed(() =>
  store.accountViews.find(item => item.account.id === reconcileAccountId.value) ?? null
)

const reconcileToolWings = computed(() => reconcileView.value?.currentWings ?? 0)
const reconcileCollectedWings = computed(() => reconcileView.value?.collectedWings ?? 0)
const reconcileWingLevel = computed(() =>
  reconcileView.value?.wingLevel ?? resolveSkyWingLevel(0)
)

const reconcileActualNumber = computed(() => {
  if (String(reconcileForm.actualWings).trim() === '') return null
  const actual = Number(reconcileForm.actualWings)
  if (!Number.isFinite(actual) || actual < 0) return null
  return Math.round(actual)
})

const reconcileDiff = computed(() => {
  if (reconcileActualNumber.value === null) return null
  return reconcileToolWings.value - reconcileActualNumber.value
})

const suggestedBaseWings = computed(() => {
  if (reconcileActualNumber.value === null || reconcileDiff.value === null || reconcileDiff.value <= 0) {
    return null
  }
  const targetBase = reconcileActualNumber.value - reconcileCollectedWings.value
  return targetBase >= SKY_WINGS_REBIRTH_WING ? targetBase : null
})

const reconcileMatchedMaps = computed(() => {
  const account = reconcileAccount.value
  if (!account || reconcileDiff.value === null || reconcileDiff.value === 0) return []
  return findReconcileWingMatches(
    account.collectedChildIds,
    reconcileDiff.value,
    currentRealm.value.id
  )
})

const reconcileDiffText = computed(() => {
  if (reconcileDiff.value === null) return '输入游戏里当前翼数，自动帮你判断对没对上或差在哪'
  if (reconcileDiff.value === 0) return '完全对上了！工具记录和游戏内翼数一致'
  if (reconcileDiff.value > 0) {
    return `工具比游戏多 ${reconcileDiff.value} 翼：可能有漏拿、被撞掉翼，或基础翼填高了。`
  }
  return `游戏比工具多 ${Math.abs(reconcileDiff.value)} 翼：可能有跑过的小图忘了点勾。`
})

const resetAccounts = computed(() => {
  return resetTargetIds.value
    .map(accountId => store.getAccount(accountId))
    .filter((account): account is SkyWingAccount => Boolean(account))
})

const sheetTitle = computed(() => {
  switch (sheet.value) {
    case 'manage':
      return '更多管理'
    case 'detail':
      return detailView.value?.account.name ?? '账号详情'
    case 'account':
      return editingAccountId.value ? '编辑光遇号' : '添加光遇号'
    case 'reconcile':
      return reconcileAccount.value ? `核对 · ${reconcileAccount.value.name}` : '核对光翼'
    case 'history':
      return '操作记录'
    case 'reset':
      return '献祭重置'
    default:
      return ''
  }
})

const sheetDescription = computed(() => {
  switch (sheet.value) {
    case 'detail':
      return detailView.value
        ? `永久 ${permanentWingsOf(detailView.value.account.baseWings)} + 重生 ${SKY_WINGS_REBIRTH_WING} + 本轮 ${detailView.value.collectedWings} 翼`
        : ''
    case 'history':
      return store.isCloudMode
        ? '数据保存在共享空间云端，可随时按时间线撤销恢复'
        : '当前暂存本机，加入空间后自动上传并云端共享'
    case 'reset':
      return '清空本轮跑图进度，并顺手更新下一轮基础翼'
    default:
      return ''
  }
})

const sheetIcon = computed<IconName | undefined>(() => {
  switch (sheet.value) {
    case 'manage':
      return 'menu'
    case 'detail':
      return 'star'
    case 'account':
      return 'edit'
    case 'reconcile':
      return 'info'
    case 'history':
      return 'history-file'
    case 'reset':
      return 'refresh'
    default:
      return undefined
  }
})

const sheetVariant = computed(() => {
  if (sheet.value === 'detail' || sheet.value === 'history') {
    return 'sheet'
  }
  return 'floating'
})

const hasSheetFooter = computed(() =>
  sheet.value !== null && sheet.value !== 'history' && sheet.value !== 'manage'
)

function isAccountActive (accountId: string) {
  if (store.accounts.length <= 1) return true
  return !excludedIdSet.value.has(accountId)
}

function lastDeltaOf (accountId: string) {
  return lastDeltas.value[accountId] ?? 0
}

function formatSignedDelta (delta: number) {
  return delta > 0 ? `+${delta}` : `${delta}`
}

function handleTapAccountTile (accountId: string) {
  if (store.accounts.length <= 1) {
    openAccountDetail(accountId)
    return
  }
  triggerLightHaptic()
  if (excludedIdSet.value.has(accountId)) {
    excludedAccountIds.value = excludedAccountIds.value.filter(id => id !== accountId)
  } else {
    excludedAccountIds.value = [...excludedAccountIds.value, accountId]
  }
}

function selectAllAccounts () {
  triggerLightHaptic()
  excludedAccountIds.value = []
}

function selectRealm (groupId: string) {
  if (selectedGroupId.value === groupId) return
  triggerLightHaptic()
  hasUserPickedGroup.value = true
  selectedGroupId.value = groupId
  expandedChildId.value = null
}

function handleTapSubMap (child: SkyMapChild) {
  const targetIds = activeAccountIds.value
  if (targetIds.length === 0) {
    Taro.showToast({ title: '先点选上方要带跑的账号', icon: 'none', duration: 1400 })
    return
  }

  const allCollected = activeAccountViews.value.every(view => view.collectedChildIds.has(child.id))
  const result = store.setAccountsChildState(targetIds, child.id, !allCollected)
  if (result.changedAccountIds.length === 0) return

  triggerLightHaptic()
  lastChangedChildId.value = child.id
  lastDeltas.value = result.deltas

  if (allCollected) {
    Taro.showToast({ title: `已取消 ${child.name}`, icon: 'none', duration: 1100 })
  }
}

function handleToggleCurrentRealm () {
  const targetIds = activeAccountIds.value
  if (targetIds.length === 0) return

  const nextCollected = !currentRealmSummary.value.isAllDone
  const result = store.setAccountsGroupState(targetIds, currentRealm.value.id, nextCollected)
  if (result.changedAccountIds.length === 0) return

  triggerMediumHaptic()
  lastChangedChildId.value = null
  lastDeltas.value = result.deltas
  expandedChildId.value = null
  Taro.showToast({
    title: nextCollected
      ? `${currentRealm.value.name}已全部收齐`
      : `已取消${currentRealm.value.name}整图`,
    icon: 'none',
    duration: 1300
  })
}

function toggleExpandSubMap (childId: string) {
  triggerLightHaptic()
  expandedChildId.value = expandedChildId.value === childId ? null : childId
}

function toggleSingleSubMapAccount (accountId: string, child: SkyMapChild) {
  triggerLightHaptic()
  const delta = store.toggleAccountChild(accountId, child.id)
  if (delta === 0) return
  lastChangedChildId.value = child.id
  lastDeltas.value = { [accountId]: delta }
}

function quickUndoLatest () {
  const latest = store.history[0]
  if (!latest) return
  store.undoHistory(latest.id)
  lastChangedChildId.value = null
  lastDeltas.value = {}
  triggerMediumHaptic()
  Taro.showToast({
    title: `已撤销：${latest.label}`,
    icon: 'none',
    duration: 1400
  })
}

async function syncCloudState (force = false) {
  const result = await store.syncWithCloud({ force })
  if (result.status === 'uploaded' && (result.uploadedCount ?? 0) > 0) {
    Taro.showToast({
      title: `已上传本机 ${result.uploadedCount} 个账号到空间`,
      icon: 'success',
      duration: 2200
    })
  }
}

async function handleManualSync () {
  triggerLightHaptic()
  if (store.hasUnsavedChanges) {
    await store.retryCloudSync()
    if (!store.syncError) {
      Taro.showToast({ title: '已同步到云端', icon: 'success', duration: 1400 })
    }
    return
  }
  const result = await store.syncWithCloud({ force: true })
  if (result.status === 'synced') {
    Taro.showToast({ title: '已刷新空间数据', icon: 'none', duration: 1300 })
  } else if (result.status === 'uploaded' && (result.uploadedCount ?? 0) > 0) {
    Taro.showToast({ title: `已上传本机 ${result.uploadedCount} 个账号到空间`, icon: 'success', duration: 2000 })
  }
}

async function handleResolveMigration (action: 'merge' | 'use-cloud') {
  triggerMediumHaptic()
  const ok = await store.resolveLocalMigration(action)
  if (!ok) {
    Taro.showToast({ title: store.syncError || '处理失败，请稍后重试', icon: 'none' })
    return
  }
  Taro.showToast({
    title: action === 'merge' ? '已合并本机账号到空间' : '已切换到空间云端数据',
    icon: 'success',
    duration: 1800
  })
}

function permanentWingsOf (baseWings: number) {
  return Math.max(0, baseWings - SKY_WINGS_REBIRTH_WING)
}

function wingLevelHint (info: SkyWingLevelInfo) {
  if (info.nextLevel === null) return `已达 ${info.level} 翼高阶里程碑`
  return `距 ${info.nextLevel} 翼还差 ${info.missingForNext} 个光翼`
}

function buildDetailGroups (targetSet: Set<string>): DetailMapGroup[] {
  return SKY_MAP_GROUPS.reduce<DetailMapGroup[]>((groups, group) => {
    const matched = group.children.filter(child => targetSet.has(child.id))
    if (matched.length > 0) {
      groups.push({
        id: group.id,
        name: group.name,
        wings: matched.reduce((sum, child) => sum + child.wings, 0),
        children: matched
      })
    }
    return groups
  }, [])
}

function missingCount (accountId: string) {
  return store.getMissingChildIds(accountId).length
}

function roundPercent (collectedWings: number) {
  return Math.max(0, Math.min(100, Math.round((collectedWings / SKY_WINGS_ROUND_CAPACITY) * 100)))
}

function openManageSheet () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  sheet.value = 'manage'
}

function openAccountDetail (accountId: string, tab: DetailTab = 'missing') {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  detailAccountId.value = accountId
  detailTab.value = tab
  sheet.value = 'detail'
}

function switchDetailTab (tab: DetailTab) {
  if (detailTab.value === tab) return
  triggerLightHaptic()
  detailTab.value = tab
}

function quickToggleChild (accountId: string, childId: string) {
  triggerLightHaptic()
  const delta = store.toggleAccountChild(accountId, childId)
  if (delta === 0) return
  lastChangedChildId.value = childId
  lastDeltas.value = { [accountId]: delta }
  Taro.showToast({
    title: delta > 0 ? `已补记 +${delta} 翼` : `已取消 ${delta} 翼`,
    icon: 'none',
    duration: 1200
  })
}

function quickToggleGroup (accountId: string, groupId: string, collected: boolean) {
  triggerMediumHaptic()
  const delta = store.toggleAccountGroup(accountId, groupId, collected)
  if (delta === 0) return
  lastChangedChildId.value = null
  lastDeltas.value = { [accountId]: delta }
  Taro.showToast({
    title: delta > 0 ? `整组已补记 +${delta} 翼` : `整组已取消 ${delta} 翼`,
    icon: 'none',
    duration: 1300
  })
}

function openAccountForm (accountId?: string) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  editingAccountId.value = accountId ?? null
  const account = accountId ? store.getAccount(accountId) : undefined
  accountForm.name = account?.name ?? ''
  accountForm.baseWings = account ? String(account.baseWings) : ''
  sheet.value = 'account'
}

function selectAccountNamePreset (name: string) {
  triggerLightHaptic()
  accountForm.name = name
}

function stepAccountBaseWings (delta: number) {
  triggerLightHaptic()
  const current = Number(accountForm.baseWings)
  const base = Number.isFinite(current) && current > 0 ? Math.round(current) : 100
  accountForm.baseWings = String(Math.max(SKY_WINGS_REBIRTH_WING, base + delta))
  sheetError.value = ''
}

function submitAccountForm () {
  sheetError.value = ''
  const baseInput = String(accountForm.baseWings).trim()
  const baseWings = Number(baseInput)
  if (baseInput === '' || !Number.isFinite(baseWings) || baseWings < 1) {
    sheetError.value = '请填写基础翼数（至少 1 翼）'
    return
  }

  if (editingAccountId.value) {
    store.updateAccount(editingAccountId.value, { name: accountForm.name, baseWings })
  } else {
    store.addAccount({ name: accountForm.name, baseWings })
  }
  triggerMediumHaptic()
  closeSheet()
  Taro.showToast({ title: '已保存账号', icon: 'success' })
}

function openReconcileSheet (accountId?: string) {
  const targetId = accountId ?? activeAccountIds.value[0] ?? store.accounts[0]?.id ?? null
  if (!targetId) return
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  reconcileAccountId.value = targetId
  reconcileForm.actualWings = ''
  sheet.value = 'reconcile'
}

function switchReconcileAccount (accountId: string) {
  if (reconcileAccountId.value === accountId) return
  triggerLightHaptic()
  reconcileAccountId.value = accountId
  reconcileForm.actualWings = ''
}

function applyQuickBaseCalibration () {
  if (!reconcileAccount.value || suggestedBaseWings.value === null) return
  const nextBase = suggestedBaseWings.value
  const changed = store.adjustBaseWings(
    reconcileAccount.value.id,
    nextBase,
    `核对校准：游戏实显 ${reconcileActualNumber.value} 翼`
  )
  if (!changed) return
  lastDeltas.value = {}
  triggerMediumHaptic()
  Taro.showToast({ title: `基础翼已校准为 ${nextBase}`, icon: 'success' })
}

function quickToggleReconcileMap (accountId: string, childId: string) {
  const delta = store.toggleAccountChild(accountId, childId)
  if (delta === 0) return
  lastChangedChildId.value = childId
  lastDeltas.value = { [accountId]: delta }
  triggerMediumHaptic()
  Taro.showToast({
    title: delta > 0 ? `已补记 +${delta} 翼` : `已取消 ${delta} 翼`,
    icon: 'success'
  })
}

function openHistorySheet () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  sheet.value = 'history'
}

function confirmResetAccount (accountId: string) {
  const account = store.getAccount(accountId)
  if (!account) return
  triggerLightHaptic()
  openResetSheet([accountId])
}

function confirmResetAll () {
  if (store.accounts.length === 0) return
  triggerLightHaptic()
  openResetSheet(store.accounts.map(account => account.id))
}

function openResetSheet (accountIds: string[]) {
  sheetError.value = ''
  resetTargetIds.value = accountIds
  const drafts: Record<string, string> = {}
  accountIds.forEach(accountId => {
    const account = store.getAccount(accountId)
    if (account) drafts[accountId] = String(account.baseWings)
  })
  resetDrafts.value = drafts
  sheet.value = 'reset'
}

function updateResetBase (accountId: string, event: { detail: { value: string } }) {
  const clean = event.detail.value.replace(/[^\d]/g, '')
  resetDrafts.value = { ...resetDrafts.value, [accountId]: clean }
  sheetError.value = ''
}

function stepResetBase (accountId: string, delta: number) {
  triggerLightHaptic()
  const account = store.getAccount(accountId)
  const current = Number(resetDrafts.value[accountId] ?? account?.baseWings ?? SKY_WINGS_REBIRTH_WING)
  const safeCurrent = Number.isFinite(current) && current > 0 ? Math.round(current) : (account?.baseWings ?? SKY_WINGS_REBIRTH_WING)
  const next = Math.max(SKY_WINGS_REBIRTH_WING, safeCurrent + delta)
  resetDrafts.value = { ...resetDrafts.value, [accountId]: String(next) }
  sheetError.value = ''
}

function submitReset () {
  sheetError.value = ''
  const nextBaseMap: Record<string, number> = {}
  for (const account of resetAccounts.value) {
    const raw = (resetDrafts.value[account.id] ?? '').trim()
    const parsed = Number(raw)
    if (!raw || !Number.isFinite(parsed) || parsed < 1) {
      sheetError.value = `请填写「${account.name}」的新基础翼（至少 1 翼）`
      return
    }
    nextBaseMap[account.id] = Math.round(parsed)
  }

  store.resetRound(resetTargetIds.value, nextBaseMap)
  lastChangedChildId.value = null
  lastDeltas.value = {}
  expandedChildId.value = null
  selectedGroupId.value = SKY_MAP_GROUPS[0]?.id ?? 'dawn'
  triggerMediumHaptic()
  closeSheet()
  Taro.showToast({ title: '已完成献祭重置', icon: 'success' })
}

function confirmRemoveAccount (accountId: string) {
  const account = store.getAccount(accountId)
  if (!account) return
  triggerLightHaptic()
  Taro.showModal({
    title: '删除账号？',
    content: `确定删除「${account.name}」吗？删除后该账号当前进度不会保留。`,
    confirmText: '确认删除',
    confirmColor: themeStore.chrome.danger
  }).then(result => {
    if (!result.confirm) return
    store.removeAccount(accountId)
    lastDeltas.value = {}
    triggerMediumHaptic()
    closeSheet()
    Taro.showToast({ title: '已删除账号', icon: 'none' })
  })
}

function confirmUndoHistory (entry: SkyWingHistoryEntry) {
  if (!store.canUndoHistory(entry.id)) return
  triggerLightHaptic()
  const newerCount = store.getNewerHistoryCount(entry.id)
  if (newerCount === 0) {
    store.undoHistory(entry.id)
    lastChangedChildId.value = null
    lastDeltas.value = {}
    triggerMediumHaptic()
    Taro.showToast({ title: '已撤销该操作', icon: 'success' })
    return
  }

  Taro.showModal({
    title: '回滚到更早状态？',
    content: `撤销「${entry.label}」会连同之后新增的 ${newerCount} 条操作一起回退，确认继续吗？`,
    confirmText: '确认回退',
    confirmColor: themeStore.chrome.danger
  }).then(result => {
    if (!result.confirm) return
    store.undoHistory(entry.id)
    lastChangedChildId.value = null
    lastDeltas.value = {}
    triggerMediumHaptic()
    Taro.showToast({ title: '已回退到该记录前', icon: 'success' })
  })
}

function closeSheet () {
  sheet.value = null
  sheetError.value = ''
  detailAccountId.value = null
  editingAccountId.value = null
  reconcileAccountId.value = null
  resetTargetIds.value = []
}

function historyKindLabel (kind: SkyWingHistoryKind) {
  if (kind === 'run') return '拿翼'
  if (kind === 'reset') return '献祭重置'
  return '调整'
}

function formatTime (timestamp: number) {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
</script>

<style lang="scss">
.sky-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.sky-list-spacer {
  height: calc(28rpx + env(safe-area-inset-bottom));
}

/* 顶部栏按钮 */
.sw-header-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10rpx;
  margin-right: 14rpx;
}

.sw-header-history {
  display: flex;
  height: 62rpx;
  align-items: center;
  gap: 8rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text);
  line-height: 1;
  box-shadow: var(--shadow-sm);
}

.sw-header-history__text {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
}

.sw-header-history__badge {
  min-width: 28rpx;
  height: 28rpx;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 28rpx;
  text-align: center;
}

.sw-header-menu {
  display: flex;
  width: 62rpx;
  height: 62rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: 1rpx solid var(--border);
  border-radius: 50%;
  background: var(--card);
  color: var(--text);
  line-height: 1;
  box-shadow: var(--shadow-sm);
}

.sw-header-history::after,
.sw-header-menu::after,
.sky-btn::after,
.sky-migrate__btn::after,
.sky-sync-strip__btn::after,
.sky-board__select-all::after,
.sky-board__tool-btn::after,
.sky-realm-bar__btn::after,
.sky-squad-warn__btn::after,
.sky-submap__split::after,
.sky-submap__acc-pill::after,
.sky-next-card__btn::after,
.sky-manage-item::after,
.sky-detail__tab::after,
.sky-detail__group-btn::after,
.sky-detail__pill::after,
.sky-chip::after,
.sky-preset::after,
.sky-step-btn::after,
.sky-history__undo::after,
.sky-reconcile__tab::after,
.sky-reconcile__fix::after {
  border: 0;
}

.sw-btn--pressed {
  transform: scale(0.96);
  opacity: 0.9;
}

.sky-btn {
  display: flex;
  height: 80rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 26rpx;
  font-weight: 700;
  font-family: var(--font-body);
  line-height: 1;
}

.sky-btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

/* 迁移冲突与异常同步提示 */
.sky-migrate {
  flex-shrink: 0;
  margin-bottom: 12rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-strong);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 72%, var(--paper-warm) 100%);
}

.sky-migrate__head {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.sky-migrate__title {
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.35;
}

.sky-migrate__desc {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.45;
}

.sky-migrate__actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 14rpx;
}

.sky-migrate__btn {
  display: flex;
  flex: 1;
  height: 60rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-migrate__btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.sky-migrate__btn[disabled] {
  opacity: 0.5;
}

.sky-sync-strip {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 12rpx;
  padding: 10rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
}

.sky-sync-strip--warn {
  border-color: var(--border-strong);
  background: var(--danger-bg);
}

.sky-sync-strip__left {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 10rpx;
}

.sky-sync-strip__dot {
  width: 12rpx;
  height: 12rpx;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--primary);
}

.sky-sync-strip__dot--busy {
  background: var(--primary);
}

.sky-sync-strip__dot--warn {
  background: var(--danger);
}

.sky-sync-strip__text {
  min-width: 0;
  overflow: hidden;
  color: var(--danger);
  font-size: 20rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-sync-strip__btn {
  display: inline-flex;
  height: 44rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-sync-strip__btn[disabled] {
  opacity: 0.5;
}

/* 空态与加载态 */
.sky-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  margin-top: 24rpx;
  padding: 64rpx 36rpx 54rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.sky-empty__icon {
  display: flex;
  width: 120rpx;
  height: 120rpx;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 36rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--paper-warm) 100%);
}

.sky-empty__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.sky-empty__desc {
  max-width: 480rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
}

.sky-empty__cta {
  width: 320rpx;
  flex: 0 0 auto;
  margin-top: 10rpx;
}

/* 顶部固定：多号应有翼数核对条 */
.sky-board {
  flex-shrink: 0;
  padding: 14rpx 16rpx 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-card);
  background: linear-gradient(160deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper) 100%);
  box-shadow: var(--card-shadow-sm);
}

.sky-board__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.sky-board__status {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10rpx;
}

.sky-board__status-text {
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-board__select-all {
  display: inline-flex;
  height: 40rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 14rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-board__tools {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8rpx;
}

.sky-board__tool-btn {
  display: inline-flex;
  height: 44rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-board__tool-btn--primary {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.sky-board__grid {
  display: grid;
  gap: 10rpx;
}

.sky-board__grid--1 {
  grid-template-columns: minmax(0, 1fr);
}

.sky-board__grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.sky-board__grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.sky-tile {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--card);
  box-sizing: border-box;
  transition: opacity 160ms ease, border-color 160ms ease;
}

.sky-tile--active {
  border-color: var(--border-strong);
  box-shadow: var(--shadow-sm);
}

.sky-tile--inactive {
  opacity: 0.48;
  background: var(--paper);
}

.sky-tile--full.sky-tile--active {
  border-color: var(--primary);
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 100%);
  box-shadow: var(--card-shadow-sm);
}

.sky-tile--pressed {
  transform: scale(0.97);
}

.sky-tile__top {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 4rpx;
}

.sky-tile__name-wrap {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 6rpx;
}

.sky-tile__dot {
  width: 12rpx;
  height: 12rpx;
  flex-shrink: 0;
  border: 2rpx solid var(--border-strong);
  border-radius: 50%;
  background: transparent;
  box-sizing: border-box;
}

.sky-tile__dot--on {
  border-color: var(--primary);
  background: var(--primary);
}

.sky-tile--full .sky-tile__dot--on {
  border-color: var(--primary-strong);
  background: var(--primary-strong);
}

.sky-tile__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-tile__more {
  display: flex;
  flex-shrink: 0;
  height: 36rpx;
  padding: 0 6rpx;
  align-items: center;
  justify-content: center;
}

.sky-tile__more-dots {
  color: var(--text-tertiary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-tile__num-row {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 6rpx;
}

.sky-tile__wings {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 46rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.05;
}

.sky-tile--full .sky-tile__wings {
  color: var(--primary-strong);
}

.sky-tile--inactive .sky-tile__wings {
  color: var(--text-secondary);
}

.sky-tile__delta {
  flex-shrink: 0;
  padding: 2rpx 8rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1.2;
}

.sky-tile__delta--minus {
  background: var(--danger-bg);
  color: var(--danger);
}

.sky-tile__sub {
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 18rpx;
  font-weight: 600;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 大地图横向切换条 */
.sky-realm-scroll {
  flex-shrink: 0;
  width: 100%;
  margin-top: 14rpx;
  white-space: nowrap;
}

.sky-realm-track {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  padding: 2rpx 2rpx 6rpx;
}

.sky-realm-tab {
  display: inline-flex;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 8rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-sizing: border-box;
}

.sky-realm-tab--done {
  border-color: var(--border);
  background: var(--primary-bg);
}

.sky-realm-tab--active {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: var(--cta-shadow);
}

.sky-realm-tab__name {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-realm-tab__count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-realm-tab--done .sky-realm-tab__name,
.sky-realm-tab--done .sky-realm-tab__count {
  color: var(--primary-strong);
}

.sky-realm-tab--active .sky-realm-tab__name,
.sky-realm-tab--active .sky-realm-tab__count {
  color: #fff;
}

/* 当前大地图摘要行 */
.sky-realm-bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 10rpx;
  padding: 4rpx 4rpx 10rpx;
}

.sky-realm-bar__info {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: baseline;
  gap: 10rpx;
}

.sky-realm-bar__title {
  flex-shrink: 0;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.sky-realm-bar__meta {
  min-width: 0;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-realm-bar__btn {
  display: inline-flex;
  height: 48rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-realm-bar__btn--muted {
  border-color: var(--border-soft);
  background: var(--paper);
  color: var(--text-secondary);
}

.sky-realm-bar__btn[disabled] {
  opacity: 0.45;
}

.sky-squad-warn {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 10rpx;
  padding: 12rpx 18rpx;
  border: 1rpx dashed var(--border-strong);
  border-radius: 18rpx;
  background: var(--primary-bg);
}

.sky-squad-warn__text {
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.sky-squad-warn__btn {
  display: inline-flex;
  height: 46rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

/* 小地图直接点勾列表 */
.sky-map-scroll {
  flex: 1;
  min-height: 0;
}

.sky-submap-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding-top: 2rpx;
}

.sky-submap {
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.sky-submap--partial {
  border-style: dashed;
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-submap--done {
  border-color: var(--border-soft);
  background: var(--paper-warm);
  box-shadow: none;
}

.theme-starry-taro .sky-submap--done {
  border-color: rgba(226, 206, 255, 0.22);
  background: rgba(66, 48, 126, 0.36);
}

.sky-submap--recent {
  border-color: var(--primary);
}

.sky-submap__main {
  display: flex;
  min-height: 92rpx;
  align-items: center;
  gap: 14rpx;
  padding: 16rpx 18rpx;
  box-sizing: border-box;
}

.sky-submap__main--pressed {
  opacity: 0.88;
}

.sky-submap__check {
  display: flex;
  width: 40rpx;
  height: 40rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border-strong);
  border-radius: 50%;
  background: var(--card);
  box-sizing: border-box;
}

.sky-submap__check--partial {
  border-color: var(--primary);
  background: var(--card);
}

.sky-submap__check--done {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: 0 4rpx 12rpx var(--brand-shadow);
}

.sky-submap__check-mark {
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-submap__check-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: var(--primary);
}

.sky-submap__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.sky-submap__title-row {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8rpx;
}

.sky-submap__name {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.25;
}

.sky-submap--done .sky-submap__name {
  color: var(--text-secondary);
}

.sky-submap__hint {
  color: var(--text-tertiary);
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.25;
}

.sky-submap--done .sky-submap__hint {
  color: var(--text-tertiary);
  opacity: 0.88;
}

.sky-submap__missing-row {
  display: flex;
  align-items: center;
}

.sky-submap__missing-tag {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--danger);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1.3;
}

.sky-submap__right {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10rpx;
}

.sky-submap__wings {
  min-width: 56rpx;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.sky-submap__wings--done {
  color: var(--primary);
  font-size: 23rpx;
}

.sky-submap__split {
  display: inline-flex;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-submap__split--open {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

/* 展开后的单号快捷微调区 */
.sky-submap__tray {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  padding: 12rpx 18rpx 16rpx;
  border-top: 1rpx dashed var(--border-soft);
  background: var(--paper);
}

.sky-submap__acc-pill {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  gap: 6rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-submap__acc-pill--done {
  border-color: var(--border);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.sky-submap__acc-pill--paused {
  opacity: 0.62;
}

.sky-submap__acc-mark {
  font-size: 20rpx;
  font-weight: 700;
}

.sky-submap__acc-name {
  max-width: 180rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 下一图快捷引导 */
.sky-next-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 6rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--card);
}

.sky-next-card__left {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 10rpx;
}

.sky-next-card__text {
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-next-card__btn {
  display: inline-flex;
  height: 54rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

/* 更多管理菜单 */
.sky-manage-sync {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 14rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.sky-manage-sync__info {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 10rpx;
}

.sky-manage-sync__text {
  min-width: 0;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-manage-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.sky-manage-item {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin: 0;
  padding: 18rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
  text-align: left;
  box-sizing: border-box;
}

.sky-manage-item__left {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 14rpx;
}

.sky-manage-item__icon {
  display: flex;
  width: 58rpx;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.sky-manage-item__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.sky-manage-item__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.25;
}

.sky-manage-item__desc {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.35;
}

/* 弹窗公用分组与表单 */
.sky-sheet-stack {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.sky-sheet-group {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.sky-sheet__hint,
.sky-sheet__error {
  display: block;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.5;
}

.sky-sheet__error {
  color: var(--danger);
  font-weight: 700;
}

.sky-sheet__submit {
  width: 100%;
  height: 84rpx;
  font-size: 27rpx;
}

.sky-field__label {
  display: block;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.sky-field__input {
  width: 100%;
  height: 78rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.sky-field__input--num {
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 700;
  color: var(--primary-strong);
}

.sky-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-preset {
  display: flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
}

.sky-preset--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.sky-steppers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
}

.sky-step-btn {
  display: flex;
  height: 60rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text);
  font-family: var(--font-num);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-step-btn--accent {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.sky-preview-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 14rpx;
  background: var(--primary-bg);
}

.sky-preview-bar__text {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-preview-bar__pill {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

/* 账号详情弹窗 */
.sky-detail {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.sky-detail__hero {
  padding: 22rpx;
  border: 1rpx solid var(--border);
  border-radius: 22rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 60%, var(--paper-warm) 100%);
}

.sky-detail__hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.sky-detail__hero-score {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.sky-detail__hero-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 62rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.sky-detail__hero-unit {
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
}

.sky-detail__level-pill {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
}

.sky-detail__hero-pill {
  padding: 6rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
}

.sky-detail__hero-milestone {
  display: block;
  margin: 10rpx 0 12rpx;
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
}

.sky-detail__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.sky-detail__row-label {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-detail__row-value {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
}

.sky-card__bar {
  height: 12rpx;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.sky-card__bar-fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
  transition: width 240ms ease;
}

.sky-card__bar-fill--full {
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
}

.sky-detail__tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  padding: 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.sky-detail__tab {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-detail__tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.sky-detail__tip {
  display: block;
  padding: 0 4rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.sky-detail__done-box {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border);
  border-radius: 18rpx;
  background: var(--primary-bg);
}

.sky-detail__done-text {
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.4;
}

.sky-detail__groups {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.sky-detail__group-card {
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
}

.sky-detail__group-card--done {
  background: var(--card);
}

.sky-detail__group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  margin-bottom: 12rpx;
}

.sky-detail__group-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.sky-detail__group-name {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.sky-detail__group-wings {
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.sky-detail__group-btn {
  display: flex;
  height: 46rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-detail__group-btn--muted {
  border-color: var(--border-soft);
  background: var(--paper-warm);
  color: var(--text-secondary);
}

.sky-detail__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-detail__pill {
  display: inline-flex;
  max-width: 100%;
  min-height: 54rpx;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6rpx;
  margin: 0;
  padding: 10rpx 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.25;
  box-sizing: border-box;
}

.sky-detail__pill-name {
  line-height: 1.25;
}

.sky-detail__pill-hint {
  color: var(--text-tertiary);
  font-size: 18rpx;
  font-weight: 500;
  line-height: 1.25;
}

.sky-detail__pill-wings {
  font-family: var(--font-num);
  line-height: 1.25;
}

.sky-detail__pill--done {
  border-color: var(--border);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.sky-detail__pill-hint--done {
  color: var(--primary);
  opacity: 0.82;
}

.sky-detail__actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.sky-chip {
  display: flex;
  flex: 1;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-chip--danger {
  flex: 0 0 auto;
  padding: 0 22rpx;
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.sky-sheet-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 44rpx 24rpx;
  border: 1rpx dashed var(--border);
  border-radius: 22rpx;
  background: var(--paper);
  text-align: center;
}

.sky-sheet-empty__text {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

/* 历史记录 */
.sky-history-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.sky-history__card {
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.sky-history__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.sky-history__badge {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 600;
}

.sky-history__badge--reset {
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.sky-history__badge--adjust {
  background: var(--paper-warm);
  color: var(--primary-strong);
}

.sky-history__time {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.sky-history__main {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.sky-history__body {
  min-width: 0;
  flex: 1;
}

.sky-history__label {
  display: block;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
}

.sky-history__detail {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.45;
}

.sky-history__undo {
  display: flex;
  flex-shrink: 0;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 20rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

/* 核对与查漏 */
.sky-reconcile__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-reconcile__tab {
  display: inline-flex;
  height: 56rpx;
  align-items: center;
  gap: 8rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-reconcile__tab--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.sky-reconcile__tab-name {
  max-width: 150rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-reconcile__tab-num {
  font-family: var(--font-num);
  font-variant-numeric: tabular-nums;
}

.sky-reconcile__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.sky-reconcile__stat {
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.sky-reconcile__stat-label {
  display: block;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-reconcile__stat-num {
  display: block;
  margin-top: 6rpx;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 34rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.sky-reconcile__stat-sub {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.sky-reconcile__result {
  padding: 18rpx 20rpx;
  border: 1rpx dashed var(--border);
  border-radius: 20rpx;
  background: var(--paper);
}

.sky-reconcile__result--ok {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-reconcile__result--diff {
  border-color: var(--border-strong);
  background: var(--danger-bg);
}

.sky-reconcile__diff {
  display: block;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.5;
}

.sky-reconcile__result--ok .sky-reconcile__diff {
  color: var(--primary-strong);
}

.sky-reconcile__result--diff .sky-reconcile__diff {
  color: var(--danger);
}

.sky-reconcile__matches {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.sky-reconcile__match-label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-reconcile__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.sky-reconcile__fix {
  display: inline-flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.sky-reconcile__fix--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
}

/* 献祭重置步进 */
.sky-reset-item__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sky-reset-item__name {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.sky-reset-item__prev {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.sky-reset-stepper {
  display: grid;
  grid-template-columns: 88rpx minmax(0, 1fr) 88rpx 88rpx;
  gap: 10rpx;
}

.sky-reset-stepper__input {
  height: 60rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 700;
  text-align: center;
}
</style>
