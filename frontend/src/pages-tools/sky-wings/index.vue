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
          class="sw-header-add"
          hover-class="sw-btn--pressed"
          aria-label="添加账号"
          @tap="openAccountForm()"
        >
          <line-icon name="plus" size="38rpx" />
        </button>
      </view>
    </template>

    <view class="sky-page">
      <scroll-view :scroll-y="true" class="sky-body">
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

        <!-- 空间同步状态条 -->
        <view
          v-if="store.isCloudMode || store.syncError"
          :class="['sky-sync-strip', { 'sky-sync-strip--warn': Boolean(store.syncError || store.hasUnsavedChanges) }]"
        >
          <view class="sky-sync-strip__left">
            <view
              :class="[
                'sky-sync-strip__dot',
                {
                  'sky-sync-strip__dot--warn': Boolean(store.syncError || store.hasUnsavedChanges),
                  'sky-sync-strip__dot--busy': store.isSyncing || store.isLoading
                }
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
            {{ store.syncError || store.hasUnsavedChanges ? '重试同步' : '刷新' }}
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
            填好献祭后回到重生之路的基础翼，就能随时记录跑图、计算斗篷翼级并核对缺口。
          </text>
          <button
            class="sky-btn sky-btn--primary sky-empty__cta"
            hover-class="sw-btn--pressed"
            @tap="openAccountForm()"
          >
            添加账号
          </button>
        </view>

        <template v-else>
          <!-- 顶部樱花丝绒总览大卡 -->
          <view class="sky-hero journal-card">
            <view class="washi-strip" />
            <view class="sky-hero__orb sky-hero__orb--a" />
            <view class="sky-hero__orb sky-hero__orb--b" />

            <view class="sky-hero__metrics">
              <view class="sky-hero__metric">
                <text class="sky-hero__num">{{ store.accounts.length }}</text>
                <text class="sky-hero__label">光遇账号</text>
              </view>
              <view class="sky-hero__divider" />
              <view class="sky-hero__metric">
                <view class="sky-hero__num-row">
                  <text class="sky-hero__num sky-hero__num--accent">{{ topWingsInfo.wings }}</text>
                  <text class="sky-hero__level-tag">{{ topWingsInfo.level }}翼</text>
                </view>
                <text class="sky-hero__label">最高光翼</text>
              </view>
              <view class="sky-hero__divider" />
              <view class="sky-hero__metric">
                <text class="sky-hero__num">{{ fullAccountCount }}/{{ store.accounts.length }}</text>
                <text class="sky-hero__label">本轮满图</text>
              </view>
            </view>

            <view class="sky-hero__foot">
              <text class="sky-hero__note">
                单轮满图 {{ SKY_WINGS_ROUND_CAPACITY }} 翼 · 点卡片可逐图点勾与查缺口
              </text>
              <button
                v-if="store.accounts.length > 1"
                class="sky-hero__reset-all"
                hover-class="sw-btn--pressed"
                @tap="confirmResetAll"
              >
                全部重置
              </button>
            </view>
          </view>

          <!-- 账号卡片列表 -->
          <view
            v-for="view in store.accountViews"
            :key="view.account.id"
            class="sky-card journal-card"
            hover-class="sky-card--pressed"
            @tap="openAccountDetail(view.account.id)"
          >
            <view class="washi-strip" />
            <view class="petal-corner" />

            <view class="sky-card__head">
              <view class="sky-card__title-wrap">
                <view class="sky-card__name-row">
                  <text class="sky-card__name">{{ view.account.name }}</text>
                  <text class="sky-card__level-pill">{{ view.wingLevel.level }}翼</text>
                </view>
                <text class="sky-card__milestone">
                  {{ wingLevelHint(view.wingLevel) }}
                </text>
                <text class="sky-card__meta">
                  永久 {{ permanentWingsOf(view.account.baseWings) }} + 重生 {{ SKY_WINGS_REBIRTH_WING }} + 本轮 {{ view.collectedWings }}
                </text>
              </view>

              <view class="sky-card__score-box">
                <view class="sky-card__score">
                  <text class="sky-card__wings">{{ view.currentWings }}</text>
                  <text class="sky-card__wings-unit">翼</text>
                </view>
                <text class="sky-card__base-sub">基础 {{ view.account.baseWings }}</text>
              </view>
            </view>

            <!-- 本轮收集进度条 -->
            <view class="sky-card__progress">
              <view class="sky-card__progress-head">
                <text class="sky-card__progress-text">
                  本轮 {{ view.collectedCount }}/{{ totalMapCount }} 图
                </text>
                <text :class="['sky-card__progress-num', { 'sky-card__progress-num--full': view.isRoundFull }]">
                  +{{ view.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼 · {{ roundPercent(view.collectedWings) }}%
                </text>
              </view>
              <view class="sky-card__bar">
                <view
                  :class="['sky-card__bar-fill', { 'sky-card__bar-fill--full': view.isRoundFull }]"
                  :style="{ width: `${roundPercent(view.collectedWings)}%` }"
                />
              </view>
            </view>

            <!-- 缺口摘要 -->
            <view class="sky-card__missing-wrap">
              <text
                v-if="view.isRoundFull"
                class="sky-card__done-pill"
              >
                ✓ 本轮 {{ SKY_WINGS_ROUND_CAPACITY }} 翼全图已跑完
              </text>
              <template v-else>
                <text class="sky-card__missing-label">还差 {{ view.missingWings }} 翼</text>
                <text
                  v-for="tag in missingTagSummary(view.account.id).tags"
                  :key="tag"
                  class="sky-card__missing-tag"
                >
                  {{ tag }}
                </text>
                <text
                  v-if="missingTagSummary(view.account.id).rest > 0"
                  class="sky-card__missing-tag sky-card__missing-tag--muted"
                >
                  +{{ missingTagSummary(view.account.id).rest }}图
                </text>
              </template>
            </view>

            <!-- 卡片直达操作栏 -->
            <view class="sky-card__actions" @tap.stop>
              <button
                class="sky-card__act sky-card__act--primary"
                hover-class="sw-btn--pressed"
                @tap.stop="openRecordSheet(view.account.id)"
              >
                记一笔
              </button>
              <button
                class="sky-card__act"
                hover-class="sw-btn--pressed"
                @tap.stop="openAccountDetail(view.account.id, view.isRoundFull ? 'collected' : 'missing')"
              >
                逐图点勾
              </button>
              <button
                class="sky-card__act"
                hover-class="sw-btn--pressed"
                @tap.stop="openReconcileSheet(view.account.id)"
              >
                对账
              </button>
              <button
                class="sky-card__act sky-card__act--muted"
                hover-class="sw-btn--pressed"
                @tap.stop="confirmResetAccount(view.account.id)"
              >
                献祭
              </button>
            </view>
          </view>

          <view class="sky-list-spacer" />
        </template>
      </scroll-view>

      <view v-if="store.hasAccounts" class="sky-foot">
        <button
          class="sky-btn sky-btn--primary sky-foot__record"
          hover-class="sw-btn--pressed"
          @tap="openRecordSheet()"
        >
          {{ store.accounts.length > 1 ? '批量记一笔' : '记一笔' }}
        </button>
      </view>
    </view>

    <!-- 统一全局底部弹窗 -->
    <template #floating>
      <app-bottom-sheet
        :open="sheet !== null"
        :title="sheetTitle"
        :description="sheetDescription"
        :icon="sheetIcon"
        :height="sheetHeight"
        @close="closeSheet"
      >
        <!-- 1. 账号详情 + 交互式逐图点勾 -->
        <template v-if="sheet === 'detail' && detailView">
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

            <!-- 详情内三标签切换 -->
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

            <!-- 标签一：未跑地图（点一下即刻记入） -->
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

            <!-- 标签二：已跑地图（点一下可取消误勾/掉翼） -->
            <template v-else-if="detailTab === 'collected'">
              <view v-if="collectedGroups.length === 0" class="sky-sheet-empty">
                <line-icon name="star" size="54rpx" />
                <text class="sky-sheet-empty__text">这一轮还没记过图，切到「还差」或点底部「记一笔」开始</text>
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

            <!-- 标签三：本号操作记录 -->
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

        <!-- 2. 添加 / 编辑账号 -->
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

        <!-- 3. 批量记一笔 -->
        <template v-else-if="sheet === 'record'">
          <view class="sky-sheet-stack">
            <view class="sky-sheet-group">
              <view class="sky-group-head">
                <text class="sky-field__label sky-field__label--inline">这次是哪几个号跑的</text>
                <button
                  v-if="store.accounts.length > 1"
                  class="sky-link-btn"
                  @tap="toggleAllRecordAccounts"
                >
                  {{ recordForm.accountIds.length === store.accounts.length ? '清空账号' : '全选账号' }}
                </button>
              </view>

              <view class="sky-account-picks">
                <view
                  v-for="view in store.accountViews"
                  :key="view.account.id"
                  :class="['sky-account-pick', { 'sky-account-pick--active': recordForm.accountIds.includes(view.account.id) }]"
                  @tap="toggleRecordAccount(view.account.id)"
                >
                  <view class="sky-account-pick__top">
                    <text class="sky-account-pick__name">{{ view.account.name }}</text>
                    <text v-if="recordDeltaOf(view) > 0" class="sky-account-pick__delta">
                      +{{ recordDeltaOf(view) }}
                    </text>
                  </view>
                  <text class="sky-account-pick__hint">
                    {{
                      recordForm.accountIds.includes(view.account.id)
                        ? `${view.currentWings} → ${previewWings(view, view.account.id)} 翼`
                        : `当前 ${view.currentWings} 翼`
                    }}
                  </text>
                </view>
              </view>
            </view>

            <view v-if="recordForm.accountIds.length === 0" class="sky-sheet-empty">
              <line-icon name="info" size="54rpx" />
              <text class="sky-sheet-empty__text">先点选上面要记录的账号</text>
            </view>

            <view v-else-if="availableMapGroups.length === 0" class="sky-sheet-empty sky-sheet-empty--done">
              <line-icon name="check-done" size="58rpx" />
              <text class="sky-sheet-empty__text">选中的账号本轮全图都跑完啦</text>
            </view>

            <template v-else>
              <view class="sky-map-toolbar">
                <text class="sky-map-toolbar__info">
                  未跑剩余 {{ availableChildCount }} 图 · {{ availableTotalWings }} 翼
                </text>
                <button class="sky-link-btn" @tap="togglePickAllAvailable">
                  {{ isAllAvailablePicked ? '清空已选' : '全选剩余' }}
                </button>
              </view>

              <view class="sky-map-groups">
                <view v-for="group in availableMapGroups" :key="group.id" class="sky-map-group">
                  <view class="sky-map-group__head">
                    <view class="sky-map-group__title-wrap">
                      <text class="sky-map-group__name">{{ group.name }}</text>
                      <text class="sky-map-group__wings">
                        剩 {{ group.children.length }} 张 · {{ group.remainingWings }} 翼
                      </text>
                    </view>
                    <button
                      :class="['sky-map-group__toggle', { 'sky-map-group__toggle--active': isGroupFullyPicked(group) }]"
                      @tap="toggleGroupAll(group)"
                    >
                      {{ isGroupFullyPicked(group) ? '取消本组' : '全选本组' }}
                    </button>
                  </view>

                  <view class="sky-map-group__children">
                    <view
                      v-for="child in group.children"
                      :key="child.id"
                      :class="['sky-map-pick', { 'sky-map-pick--active': isChildPicked(child.id) }]"
                      @tap="toggleChild(child.id)"
                    >
                      <text class="sky-map-pick__name">{{ child.name }}</text>
                      <text v-if="child.hint" class="sky-map-pick__hint">{{ child.hint }}</text>
                      <text class="sky-map-pick__wings">+{{ child.wings }}</text>
                      <text v-if="isChildPartiallyRun(child.id)" class="sky-map-pick__partial">部分已跑</text>
                    </view>
                  </view>
                </view>
              </view>
            </template>

            <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
          </view>
        </template>

        <!-- 4. 智能对账 -->
        <template v-else-if="sheet === 'reconcile' && reconcileAccount">
          <view class="sky-sheet-stack">
            <view class="sky-reconcile__stats">
              <view class="sky-reconcile__stat">
                <text class="sky-reconcile__stat-label">工具当前算得</text>
                <text class="sky-reconcile__stat-num">{{ reconcileToolWings }} 翼</text>
                <text class="sky-reconcile__stat-sub">{{ reconcileWingLevel.level }}翼</text>
              </view>
              <view class="sky-reconcile__stat">
                <text class="sky-reconcile__stat-label">基础 + 本轮已跑</text>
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
                placeholder="输入游戏里当前翼数，例如 186"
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

              <!-- 工具比游戏多：一键校准基础翼 或 去取消已勾小图 -->
              <view v-if="reconcileDiff !== null && reconcileDiff > 0" class="sky-reconcile__actions">
                <button
                  v-if="suggestedBaseWings !== null"
                  class="sky-reconcile__fix sky-reconcile__fix--primary"
                  hover-class="sw-btn--pressed"
                  @tap="applyQuickBaseCalibration"
                >
                  一键校准基础翼（{{ reconcileAccount.baseWings }} → {{ suggestedBaseWings }}）
                </button>
                <button
                  v-if="reconcileCollectedWings > 0"
                  class="sky-reconcile__fix"
                  hover-class="sw-btn--pressed"
                  @tap="openAccountDetail(reconcileAccount.id, 'collected')"
                >
                  去取消已勾小图
                </button>
              </view>

              <!-- 游戏比工具多：智能匹配可能漏记的未跑图 -->
              <template v-else-if="reconcileDiff !== null && reconcileDiff < 0">
                <view v-if="reconcileMatchedMaps.length > 0" class="sky-reconcile__matches">
                  <text class="sky-reconcile__match-label">
                    正好相差 {{ Math.abs(reconcileDiff) }} 翼，点一下直接补记：
                  </text>
                  <view class="sky-detail__pills">
                    <button
                      v-for="item in reconcileMatchedMaps"
                      :key="item.child.id"
                      class="sky-detail__pill"
                      hover-class="sw-btn--pressed"
                      @tap="quickRecordMatchedMap(reconcileAccount.id, item.child.id)"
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
                    @tap="openRecordSheet(reconcileAccount.id)"
                  >
                    去记一笔补录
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
                对账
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

          <template v-else-if="sheet === 'record'">
            <view v-if="pickedChildIds.length > 0 && recordForm.accountIds.length > 0" class="sky-record-summary">
              <text class="sky-record-summary__title">
                已选 {{ pickedChildIds.length }} 张图 · 合计 +{{ totalRecordDelta }} 翼
              </text>
              <text class="sky-record-summary__line">{{ recordPreviewText }}</text>
            </view>
            <button
              class="sky-btn sky-btn--primary sky-sheet__submit"
              hover-class="sw-btn--pressed"
              :disabled="pickedChildIds.length === 0 || recordForm.accountIds.length === 0"
              @tap="submitRecord"
            >
              确认记一笔
            </button>
          </template>

          <button
            v-else-if="sheet === 'reconcile'"
            class="sky-btn sky-btn--primary sky-sheet__submit"
            hover-class="sw-btn--pressed"
            @tap="closeSheet"
          >
            完成对账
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
import { computed, reactive, ref } from 'vue'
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
  resolveSkyWingLevel,
  sumSkyMapChildWings
} from '../../constants/sky-wings'
import type { SkyMapChild, SkyWingLevelInfo } from '../../constants/sky-wings'
import { useSkyWingsStore } from '../../stores/sky-wings'
import type { SkyWingAccount, SkyWingHistoryEntry, SkyWingHistoryKind } from '../../stores/sky-wings'
import { useThemeStore } from '../../stores/theme'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type SheetName = 'detail' | 'account' | 'record' | 'reconcile' | 'reset' | 'history' | null
type DetailTab = 'missing' | 'collected' | 'history'

interface AvailableMapGroup {
  id: string
  name: string
  children: SkyMapChild[]
  remainingWings: number
}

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

// 记一笔
const recordForm = reactive({
  accountIds: [] as string[]
})
const pickedChildIds = ref<string[]>([])

// 对账
const reconcileAccountId = ref<string | null>(null)
const reconcileForm = reactive({ actualWings: '' })

// 献祭重置
const resetTargetIds = ref<string[]>([])
const resetDrafts = ref<Record<string, string>>({})

const fullAccountCount = computed(() =>
  store.accountViews.filter(view => view.isRoundFull).length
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

useDidShow(() => {
  void syncCloudState()
})

const topWingsInfo = computed(() => {
  if (store.accountViews.length === 0) return { wings: 0, level: 0 }
  let best = store.accountViews[0]
  for (const view of store.accountViews) {
    if (view.currentWings > best.currentWings) best = view
  }
  return { wings: best.currentWings, level: best.wingLevel.level }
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

const selectedRecordViews = computed(() =>
  store.accountViews.filter(view => recordForm.accountIds.includes(view.account.id))
)

/** 记一笔只展示至少一个选中账号还没跑过的小图；全跑完的大组直接隐藏。 */
const availableMapGroups = computed<AvailableMapGroup[]>(() => {
  const views = selectedRecordViews.value
  if (views.length === 0) return []
  return SKY_MAP_GROUPS.reduce<AvailableMapGroup[]>((groups, group) => {
    const children = group.children.filter(child =>
      views.some(view => !view.collectedChildIds.has(child.id))
    )
    if (children.length > 0) {
      groups.push({
        id: group.id,
        name: group.name,
        children,
        remainingWings: children.reduce((sum, child) => sum + child.wings, 0)
      })
    }
    return groups
  }, [])
})

const availableChildIds = computed(() =>
  availableMapGroups.value.flatMap(group => group.children.map(child => child.id))
)

const availableChildIdSet = computed(() => new Set(availableChildIds.value))
const availableChildCount = computed(() => availableChildIds.value.length)
const availableTotalWings = computed(() =>
  availableMapGroups.value.reduce((sum, group) => sum + group.remainingWings, 0)
)
const isAllAvailablePicked = computed(() =>
  availableChildIds.value.length > 0 &&
  availableChildIds.value.every(childId => pickedChildIds.value.includes(childId))
)

const totalRecordDelta = computed(() => {
  return selectedRecordViews.value.reduce((sum, view) => {
    return sum + recordDeltaOf(view)
  }, 0)
})

const recordPreviewText = computed(() => {
  return selectedRecordViews.value
    .map(view => {
      const nextWings = previewWings(view, view.account.id)
      const delta = nextWings - view.currentWings
      return delta > 0
        ? `${view.account.name} ${view.currentWings}→${nextWings}`
        : `${view.account.name} 无需补`
    })
    .join(' · ')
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

/** 当游戏比工具多翼时，找出未跑地图里刚好等于差值的单张小图，方便一键补记。 */
const reconcileMatchedMaps = computed(() => {
  if (!reconcileAccountId.value || reconcileDiff.value === null || reconcileDiff.value >= 0) {
    return [] as Array<{ groupName: string; child: SkyMapChild }>
  }
  const needed = Math.abs(reconcileDiff.value)
  const missingSet = new Set(store.getMissingChildIds(reconcileAccountId.value))
  const matches: Array<{ groupName: string; child: SkyMapChild }> = []
  SKY_MAP_GROUPS.forEach(group => {
    group.children.forEach(child => {
      if (missingSet.has(child.id) && child.wings === needed) {
        matches.push({ groupName: group.name, child })
      }
    })
  })
  return matches
})

const reconcileDiffText = computed(() => {
  if (reconcileDiff.value === null) return '填上游戏里当前显示的翼数，系统会自动判断差异原因'
  if (reconcileDiff.value === 0) return '完全对上了！工具记录和游戏内翼数一致'
  if (reconcileDiff.value > 0) {
    return `工具比游戏多 ${reconcileDiff.value} 翼：可能基础翼填高了，或某张图点错/被撞掉翼。`
  }
  return `游戏比工具多 ${Math.abs(reconcileDiff.value)} 翼：可能有跑过的地图还没记上。`
})

const resetAccounts = computed(() => {
  return resetTargetIds.value
    .map(accountId => store.getAccount(accountId))
    .filter((account): account is SkyWingAccount => Boolean(account))
})

const sheetTitle = computed(() => {
  switch (sheet.value) {
    case 'detail':
      return detailView.value?.account.name ?? '账号详情'
    case 'account':
      return editingAccountId.value ? '编辑光遇号' : '添加光遇号'
    case 'record':
      return '记一笔跑图'
    case 'reconcile':
      return reconcileAccount.value ? `对账 · ${reconcileAccount.value.name}` : '翼数对账'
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
    case 'record':
      return '只展示所选账号还没跑过的小图，多号互不重复加分'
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
    case 'detail':
      return 'star'
    case 'account':
      return 'edit'
    case 'record':
      return 'check-done'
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

const sheetHeight = computed(() => {
  if (sheet.value === 'detail' || sheet.value === 'record' || sheet.value === 'history') {
    return '84vh'
  }
  return '72vh'
})

const hasSheetFooter = computed(() => sheet.value !== null && sheet.value !== 'history')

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

function missingTagSummary (accountId: string) {
  const missingIds = store.getMissingChildIds(accountId)
  if (missingIds.length === 0) return { total: 0, tags: [] as string[], rest: 0 }
  const missing = new Set(missingIds)
  const labels: string[] = []
  SKY_MAP_GROUPS.forEach(group => {
    group.children.forEach(child => {
      if (missing.has(child.id)) {
        labels.push(`${group.name}·${child.name}`)
      }
    })
  })
  const tags = labels.slice(0, 3)
  return {
    total: labels.length,
    tags,
    rest: Math.max(0, labels.length - tags.length)
  }
}

function previewWings (view: { account: SkyWingAccount, currentWings: number, collectedChildIds: Set<string> }, accountId: string) {
  if (!recordForm.accountIds.includes(accountId)) return view.currentWings
  const additions = pickedChildIds.value.filter(childId => !view.collectedChildIds.has(childId))
  return view.currentWings + sumSkyMapChildWings(additions)
}

function recordDeltaOf (view: { account: SkyWingAccount, currentWings: number, collectedChildIds: Set<string> }) {
  return previewWings(view, view.account.id) - view.currentWings
}

function roundPercent (collectedWings: number) {
  return Math.max(0, Math.min(100, Math.round((collectedWings / SKY_WINGS_ROUND_CAPACITY) * 100)))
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

function openRecordSheet (presetAccountId?: string) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  if (presetAccountId) {
    recordForm.accountIds = [presetAccountId]
  } else {
    const incompleteIds = store.accountViews
      .filter(view => !view.isRoundFull)
      .map(view => view.account.id)
    recordForm.accountIds = incompleteIds.length > 0
      ? incompleteIds
      : store.accounts.map(account => account.id)
  }
  pickedChildIds.value = []
  sheet.value = 'record'
}

function toggleAllRecordAccounts () {
  triggerLightHaptic()
  if (recordForm.accountIds.length === store.accounts.length) {
    recordForm.accountIds = []
    pickedChildIds.value = []
    return
  }
  recordForm.accountIds = store.accounts.map(account => account.id)
}

function toggleRecordAccount (accountId: string) {
  triggerLightHaptic()
  recordForm.accountIds = recordForm.accountIds.includes(accountId)
    ? recordForm.accountIds.filter(id => id !== accountId)
    : [...recordForm.accountIds, accountId]
  const validSet = availableChildIdSet.value
  pickedChildIds.value = pickedChildIds.value.filter(childId => validSet.has(childId))
}

function togglePickAllAvailable () {
  triggerLightHaptic()
  if (isAllAvailablePicked.value) {
    pickedChildIds.value = []
    return
  }
  pickedChildIds.value = [...availableChildIds.value]
}

function isChildPicked (childId: string) {
  return pickedChildIds.value.includes(childId)
}

function isChildPartiallyRun (childId: string) {
  const views = selectedRecordViews.value
  if (views.length <= 1) return false
  return views.some(view => view.collectedChildIds.has(childId))
}

function toggleChild (childId: string) {
  triggerLightHaptic()
  pickedChildIds.value = isChildPicked(childId)
    ? pickedChildIds.value.filter(id => id !== childId)
    : [...pickedChildIds.value, childId]
}

function isGroupFullyPicked (group: AvailableMapGroup) {
  return group.children.length > 0 && group.children.every(child => isChildPicked(child.id))
}

function toggleGroupAll (group: AvailableMapGroup) {
  triggerLightHaptic()
  const groupIds = group.children.map(child => child.id)
  if (isGroupFullyPicked(group)) {
    pickedChildIds.value = pickedChildIds.value.filter(id => !groupIds.includes(id))
    return
  }
  pickedChildIds.value = Array.from(new Set([...pickedChildIds.value, ...groupIds]))
}

function submitRecord () {
  sheetError.value = ''
  if (recordForm.accountIds.length === 0) {
    sheetError.value = '至少选一个光遇号'
    return
  }
  if (pickedChildIds.value.length === 0) {
    sheetError.value = '先勾上这次跑过的小图'
    return
  }
  const added = store.recordRun(recordForm.accountIds, pickedChildIds.value)
  triggerMediumHaptic()
  closeSheet()
  Taro.showToast({
    title: added > 0 ? `已记入 +${added} 翼` : '这些图都已经记过了',
    icon: added > 0 ? 'success' : 'none'
  })
}

function openReconcileSheet (accountId: string) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  reconcileAccountId.value = accountId
  reconcileForm.actualWings = ''
  sheet.value = 'reconcile'
}

function applyQuickBaseCalibration () {
  if (!reconcileAccount.value || suggestedBaseWings.value === null) return
  const nextBase = suggestedBaseWings.value
  const changed = store.adjustBaseWings(
    reconcileAccount.value.id,
    nextBase,
    `对账校准：游戏实显 ${reconcileActualNumber.value} 翼`
  )
  if (!changed) return
  triggerMediumHaptic()
  Taro.showToast({ title: `基础翼已校准为 ${nextBase}`, icon: 'success' })
}

function quickRecordMatchedMap (accountId: string, childId: string) {
  const delta = store.toggleAccountChild(accountId, childId)
  if (delta <= 0) return
  triggerMediumHaptic()
  Taro.showToast({ title: `已补记 +${delta} 翼`, icon: 'success' })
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
  pickedChildIds.value = []
}

function historyKindLabel (kind: SkyWingHistoryKind) {
  if (kind === 'run') return '记一笔'
  if (kind === 'reset') return '献祭重置'
  return '微调校准'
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
  padding: 16rpx 28rpx 0;
  box-sizing: border-box;
}

.sky-body {
  flex: 1;
  min-height: 0;
  box-sizing: border-box;
}

.sky-list-spacer {
  height: 28rpx;
}

.sky-migrate {
  margin-bottom: 16rpx;
  padding: 20rpx 22rpx;
  border: 1rpx solid var(--border-strong);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 72%, var(--paper-warm) 100%);
}

.sky-migrate__head {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.sky-migrate__title {
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.35;
}

.sky-migrate__desc {
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.5;
}

.sky-migrate__actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 16rpx;
}

.sky-migrate__btn {
  display: flex;
  flex: 1;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 23rpx;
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
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 14rpx;
  padding: 12rpx 18rpx;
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
  background: var(--accent);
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
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-sync-strip--warn .sky-sync-strip__text {
  color: var(--danger);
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

.sw-header-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10rpx;
  margin-right: 14rpx;
}

.sw-header-history {
  display: flex;
  height: 64rpx;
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

.sw-header-add {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: 1rpx solid var(--border);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
  line-height: 1;
  box-shadow: var(--shadow-sm);
}

.sw-header-history::after,
.sw-header-add::after,
.sky-btn::after,
.sky-hero__reset-all::after,
.sky-card__act::after,
.sky-detail__tab::after,
.sky-detail__group-btn::after,
.sky-detail__pill::after,
.sky-chip::after,
.sky-preset::after,
.sky-step-btn::after,
.sky-link-btn::after,
.sky-map-group__toggle::after,
.sky-history__undo::after,
.sky-reconcile__fix::after,
.sky-sync-strip__btn::after,
.sky-migrate__btn::after {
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

.sky-btn--primary[disabled] {
  opacity: 0.45;
  box-shadow: none;
}

/* 空态 */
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

/* 顶部樱花丝绒总览卡 */
.sky-hero {
  position: relative;
  overflow: hidden;
  padding: 26rpx 24rpx 20rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.sky-hero__orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.sky-hero__orb--a {
  top: -54rpx;
  right: -34rpx;
  width: 200rpx;
  height: 200rpx;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
}

.sky-hero__orb--b {
  bottom: -64rpx;
  left: -34rpx;
  width: 170rpx;
  height: 170rpx;
  background: radial-gradient(circle, var(--deco-petal) 0%, transparent 72%);
  opacity: 0.45;
}

.sky-hero__metrics {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4rpx 0 18rpx;
}

.sky-hero__metric {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.sky-hero__num-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.sky-hero__num {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 40rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.sky-hero__num--accent {
  color: var(--primary-strong);
}

.sky-hero__level-tag {
  padding: 3rpx 10rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 18rpx;
  font-weight: 700;
  line-height: 1.2;
}

.sky-hero__label {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-hero__divider {
  width: 1rpx;
  height: 44rpx;
  background: var(--border-soft);
}

.sky-hero__foot {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.sky-hero__note {
  flex: 1;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.sky-hero__reset-all {
  display: flex;
  height: 48rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1;
}

/* 账号卡片 */
.sky-card {
  margin-top: 18rpx;
  padding: 24rpx 24rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.sky-card--pressed {
  transform: scale(0.99);
  opacity: 0.95;
}

.sky-card__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.sky-card__title-wrap {
  min-width: 0;
  flex: 1;
}

.sky-card__name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-card__name {
  color: var(--text);
  font-size: 31rpx;
  font-weight: 700;
  line-height: 1.25;
}

.sky-card__level-pill {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.2;
}

.sky-card__milestone {
  display: block;
  margin-top: 8rpx;
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.sky-card__meta {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.sky-card__score-box {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: flex-end;
  gap: 4rpx;
}

.sky-card__score {
  display: flex;
  align-items: baseline;
}

.sky-card__wings {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 54rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.sky-card__wings-unit {
  margin-left: 4rpx;
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 700;
}

.sky-card__base-sub {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 600;
}

.sky-card__progress {
  position: relative;
  z-index: 2;
  margin-top: 18rpx;
}

.sky-card__progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.sky-card__progress-text {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card__progress-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-card__progress-num--full {
  color: var(--accent-strong);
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
  background: var(--accent);
}

.sky-card__missing-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
  margin-top: 14rpx;
}

.sky-card__done-pill {
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-card__missing-label {
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-card__missing-tag {
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
}

.sky-card__missing-tag--muted {
  background: var(--gray-bg);
  color: var(--text-secondary);
}

/* 卡片直达底栏 */
.sky-card__actions {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 18rpx;
  padding-top: 16rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.sky-card__act {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-card__act--primary {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.sky-card__act--muted {
  background: var(--card);
  color: var(--text-tertiary);
}

/* 底部常驻主按钮 */
.sky-foot {
  flex-shrink: 0;
  padding: 14rpx 0 calc(20rpx + env(safe-area-inset-bottom));
  background: transparent;
}

.sky-foot__record {
  height: 86rpx;
  font-size: 28rpx;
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

.sky-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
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

.sky-field__label--inline {
  margin-bottom: 0;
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

.sky-link-btn {
  display: flex;
  height: 48rpx;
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

/* 详情弹窗 */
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
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--accent-bg);
}

.sky-detail__done-text {
  color: var(--accent-strong);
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
  border-color: transparent;
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.sky-detail__pill-hint--done {
  color: var(--accent-strong);
  opacity: 0.78;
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

/* 批量记一笔 */
.sky-account-picks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}

.sky-account-pick {
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
}

.sky-account-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-account-pick__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8rpx;
}

.sky-account-pick__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-account-pick__delta {
  flex-shrink: 0;
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
}

.sky-account-pick__hint {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.sky-map-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4rpx;
}

.sky-map-toolbar__info {
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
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

.sky-sheet-empty--done {
  border-color: var(--accent);
  background: var(--accent-bg);
}

.sky-sheet-empty__text {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.sky-map-groups {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.sky-map-group {
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
}

.sky-map-group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  margin-bottom: 12rpx;
}

.sky-map-group__title-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.sky-map-group__name {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.sky-map-group__wings {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.sky-map-group__toggle {
  display: flex;
  height: 46rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1;
}

.sky-map-group__toggle--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.sky-map-group__children {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-map-pick {
  display: flex;
  max-width: 100%;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  padding: 10rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-sizing: border-box;
}

.sky-map-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-map-pick__name {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
}

.sky-map-pick__hint {
  color: var(--text-tertiary);
  font-size: 19rpx;
  font-weight: 500;
}

.sky-map-pick__wings {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
}

.sky-map-pick__partial {
  padding: 2rpx 8rpx;
  border-radius: var(--radius-pill);
  background: var(--gray-bg);
  color: var(--text-tertiary);
  font-size: 18rpx;
}

.sky-record-summary {
  margin-bottom: 12rpx;
  padding: 12rpx 16rpx;
  border: 1rpx dashed var(--border);
  border-radius: 16rpx;
  background: var(--primary-bg);
}

.sky-record-summary__title {
  display: block;
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-record-summary__line {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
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
  background: var(--accent-bg);
  color: var(--accent-strong);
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

/* 智能对账 */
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
  border-color: var(--accent);
  background: var(--accent-bg);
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
  color: var(--accent-strong);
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
  font-size: 26rpx;
  font-weight: 700;
}

.sky-reset-item__prev {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.sky-reset-stepper {
  display: grid;
  grid-template-columns: 84rpx minmax(0, 1fr) 84rpx 84rpx;
  gap: 10rpx;
  align-items: center;
}

.sky-reset-stepper__input {
  height: 64rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 700;
  text-align: center;
}
</style>
