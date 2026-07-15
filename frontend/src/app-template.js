const appTemplate = `
  <section v-if="showMobileGuide" class="mobile-guide mobile-only">
    <div class="guide-brand"><img :src="appLogo" :alt="appBrand" /><strong>运营管理平台</strong></div>
    <div class="guide-visual" :class="'guide-' + guidePage">
      <el-icon v-if="guidePage===0"><DataBoard /></el-icon>
      <el-icon v-else-if="guidePage===1"><Bell /></el-icon>
      <el-icon v-else><Pointer /></el-icon>
    </div>
    <h1>{{ ['经营数据随身掌握', '关键事项及时预警', '指纹验证安心进入'][guidePage] }}</h1>
    <p>{{ ['项目、合同、回款和趋势汇总在一处查看', '认证年审和运营事务及时提醒', '在“我的”中开启指纹登录，访问更便捷'][guidePage] }}</p>
    <div class="guide-dots"><i v-for="index in 3" :key="index" :class="{active: guidePage===index-1}"></i></div>
    <button class="guide-next" type="button" @click="nextGuide">{{ guidePage===2 ? '进入平台' : '下一步' }}</button>
    <button v-if="guidePage<2" class="guide-skip" type="button" @click="finishGuide">跳过</button>
  </section>
  <div v-else-if="!token" class="login-page">
    <section class="login-visual">
      <div class="login-time">{{ loginTimeText }}</div>
      <div class="login-brand-center">
        <div class="login-logo brand-logo"><img :src="appLogo" :alt="appBrand" /></div>
        <h1 class="login-platform">{{ appPlatformTitle }}</h1>
        <div class="login-brand-desc">{{ appPlatformEn }}</div>
      </div>
      <section class="login-support">
        <div class="login-support-copy">
          <strong>技术支持：{{ appCompany }}</strong>
          <span><em>系统设计：马飞</em><em>综合开发：魏世杰</em></span>
          <small>如有业务或技术问题，请扫描二维码寻求技术支持</small>
        </div>
        <div class="login-support-qr"><img :src="loginSupportQr" alt="技术支持二维码" /></div>
      </section>
    </section>
    <section class="login-panel">
      <div class="login-card">
        <div class="login-card-logo"><img :src="appLogo" :alt="appBrand" /></div>
        <h1>欢迎登录</h1>
        <el-form :model="loginForm" label-position="top" @keyup.enter="login">
          <el-form-item label="账号">
            <el-input class="login-input-wrap" v-model="loginForm.username">
              <template #prefix><el-icon><User /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item label="密码">
            <el-input class="login-input-wrap" v-model="loginForm.password" type="password" show-password>
              <template #prefix><el-icon><Lock /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-button class="login-main-btn" :loading="loading" @click="login"><el-icon><Right /></el-icon>登录</el-button>
        </el-form>
        <div class="login-copyright">© 2018-2026 {{ appCompany }} 版权所有</div>
        <button v-if="biometricEnabled" class="biometric-login mobile-only" type="button" @click="biometricLogin"><el-icon><Pointer /></el-icon>指纹登录</button>
      </div>
    </section>
  </div>

  <el-container v-else class="app-shell">
    <header v-if="active!=='mobileProfile'" class="mobile-appbar mobile-only" :class="{'mobile-page-titlebar': active!=='dashboard'}">
      <button v-if="mobileCanBack" class="mobile-back" type="button" title="返回" @click="goMobileBack"><el-icon><ArrowLeft /></el-icon></button>
      <template v-if="active==='dashboard'">
        <img :src="appLogo" :alt="appBrand" />
        <div><strong>{{ appBrand }}</strong><span>运营管理平台</span></div>
      </template>
      <strong v-else class="mobile-current-title">{{ mobilePageTitle }}</strong>
    </header>
    <el-aside width="220px">
      <div class="brand">
        <div class="brand-mark brand-logo"><img :src="appLogo" :alt="appBrand" /></div>
        <div class="brand-name">
          <strong>{{ appBrand }}</strong>
        </div>
      </div>
        <el-menu :default-active="active" @select="selectMenu">
        <el-menu-item v-if="can('dashboard:view')" index="dashboard"><el-icon><DataBoard /></el-icon>运营大屏</el-menu-item>
        <el-sub-menu v-if="isSystemAdmin || can('crm:view') || can('opportunities:view')" index="crmManage">
          <template #title><el-icon><TrendCharts /></el-icon>商机管理</template>
          <el-menu-item v-if="isSystemAdmin || can('crm:view')" index="privateCustomers">私域客户档案</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('crm:view')" index="publicCustomers">公海客户池</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('crm:view')" index="publicCustomersTyy">公海客户池（天衣云）</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('crm:view') || can('opportunities:view')" index="customerProfiles">客户画像</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('opportunities:view')" index="opportunities">商机跟踪</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('quotations:view')" index="quotations">报价单管理</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="projectTrack">
          <template #title><el-icon><FolderOpened /></el-icon>项目跟踪</template>
          <el-menu-item v-if="can('projects:view')" index="projects">项目台账</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && can('projects:view')" index="softTrack">软著跟踪</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && can('paper:view')" index="paperTrack">论文跟踪</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && can('projects:view')" index="patentTrack">专利跟踪</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && (can('trademark:view') || can('projects:view'))" index="trademarkTrack">商标跟踪</el-menu-item>
          <el-menu-item v-if="can('cert:view')" index="certifications">认证跟踪</el-menu-item>
          <el-menu-item v-if="can('cert:view')" index="certAnnualReview">认证跟踪（年审）</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && can('projects:view')" index="otherTrack">其他项目跟踪</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="operationTrack">
          <template #title><el-icon><Tickets /></el-icon>运营事务管理</template>
          <el-menu-item v-if="!isSalesConsultant" index="announcements">信息发布</el-menu-item>
          <el-menu-item v-if="can('operationTracking:view') || can('reports:view') || isSystemAdmin" index="operationTracking">周报日报</el-menu-item>
          <el-menu-item v-if="can('productService:view') || can('projects:view')" index="productServices">外采管理</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || hasRole('operation_manager') || can('administration:view')" index="administration">行政管理</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && can('contracts:view')" index="contracts">合同管理</el-menu-item>
          <el-menu-item v-if="!isSalesConsultant && can('companyInfo:view')" index="companyInfo">公司信息</el-menu-item>
        </el-sub-menu>
        <el-sub-menu v-if="can('operatorPatent:view') && !isRetiredPage('operatorPatents')" index="topicTrack">
          <template #title><el-icon><Document /></el-icon>专题跟踪</template>
          <el-menu-item v-if="!isRetiredPage('operatorPatents')" index="operatorPatents">运营商专利专题</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="knowledgeManage">
          <template #title><el-icon><Collection /></el-icon>知识管理</template>
          <el-menu-item index="knowledgeHome">知识库</el-menu-item>
          <el-menu-item index="appDownloads">移动端下载</el-menu-item>
        </el-sub-menu>
        <el-sub-menu v-if="can('system:view')" index="system">
          <template #title><el-icon><Setting /></el-icon>系统管理</template>
          <el-menu-item index="systemUsers">用户管理</el-menu-item>
          <el-menu-item index="systemRoles">角色管理</el-menu-item>
          <el-menu-item index="systemPermissions">权限管理</el-menu-item>
          <el-menu-item index="systemLoginLogs">登录日志</el-menu-item>
          <el-menu-item index="dataBackup">数据备份专区</el-menu-item>
        </el-sub-menu>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header>
        <div class="header-brand">
          <div class="header-logo-mark"><img :src="appLogo" :alt="appBrand" /></div>
          <div>
            <h1><b>{{ appBrand }}</b>・AI 智慧营销管理平台</h1>
            <span>{{ appPlatformEn }}</span>
          </div>
          <em>增长 · 线索 · 转化</em>
        </div>
        <div class="header-spacer"></div>
        <div class="header-live-card">
          <div class="live-clock">
            <strong>{{ dashboardClockInfo.time }}</strong>
            <span>{{ dashboardClockInfo.date }}</span>
          </div>
          <i class="live-divider"></i>
          <div class="live-weather">
            <em class="weather-emoji">{{ dashboardWeather.emoji || '☁️' }}</em>
            <div>
              <b>{{ dashboardWeather.temp || '--' }}°C</b>
              <span>{{ dashboardWeather.city || '西安' }}</span>
            </div>
          </div>
        </div>
        <div class="header-notif" :class="{ dot: announcements && announcements.length }" @click="active='announcements'">
          <el-icon><Bell /></el-icon>
        </div>
        <div class="header-user-pill">
          <div class="header-user-av">{{ (user?.real_name || user?.username || '管').slice(0, 1) }}</div>
          <div>
            <strong>{{ user?.real_name || user?.username }}</strong>
            <span>{{ userRoleCodes.join('、') || user?.role_code || 'system_admin' }}</span>
          </div>
        </div>
        <div class="header-logout" @click="logout" title="退出登录">
          <el-icon><SwitchButton /></el-icon>
        </div>
      </el-header>
      <el-main class="mobile-swipe-surface" :class="mobileSlideDirection ? 'mobile-slide-' + mobileSlideDirection : ''" @touchstart.passive="onMobileTouchStart" @touchmove.passive="onMobileTouchMove" @touchend="onMobileTouchEnd">
        <section v-if="active==='dashboard'" class="dashboard-page">
          <div class="screen-title">
            <div>
              <h1>运营大屏</h1>
              <p>合同金额、采购额、净销售额、未回款额跟随当前筛选周期统计</p>
            </div>
            <div class="title-actions dashboard-period-controls">
              <el-radio-group v-model="dashboardPeriod.mode" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-radio-button label="all">全部</el-radio-button>
                <el-radio-button label="year">按年</el-radio-button>
                <el-radio-button label="quarter">按季度</el-radio-button>
                <el-radio-button label="month">按月</el-radio-button>
              </el-radio-group>
              <el-select v-if="dashboardPeriod.mode !== 'all'" v-model="dashboardPeriod.year" class="period-inline-select" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-option v-for="year in dashboardYears" :key="year" :label="year + '年'" :value="year" />
              </el-select>
              <el-select v-if="dashboardPeriod.mode === 'quarter'" v-model="dashboardPeriod.quarter" class="period-inline-select" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-option v-for="quarter in quarterOptions" :key="quarter" :label="'第' + quarter + '季度'" :value="quarter" />
              </el-select>
              <el-select v-if="dashboardPeriod.mode === 'month'" v-model="dashboardPeriod.month" class="period-inline-select" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-option v-for="month in monthOptions" :key="month" :label="month + '月'" :value="month" />
              </el-select>
              <el-tag effect="dark" type="info">当前周期：{{ dashboardPeriodText }}</el-tag>
            </div>
          </div>
          <div class="mobile-period-switch mobile-only">
            <button :class="{active: dashboardPeriod.mode==='month'}" @click="changeDashboardPeriod({...dashboardPeriod, mode:'month'})">本月</button>
            <button :class="{active: dashboardPeriod.mode==='quarter'}" @click="changeDashboardPeriod({...dashboardPeriod, mode:'quarter'})">本季</button>
            <button :class="{active: dashboardPeriod.mode==='year'}" @click="changeDashboardPeriod({...dashboardPeriod, mode:'year'})">本年</button>
          </div>
          <div class="mobile-period-detail mobile-only">
            <button type="button" @click="openPeriodDialog">{{ dashboardPeriod.year }}年 <el-icon><ArrowDown /></el-icon></button>
            <button type="button" @click="openPeriodDialog">第{{ dashboardPeriod.quarter }}季度 <el-icon><ArrowDown /></el-icon></button>
            <button type="button" @click="openPeriodDialog">{{ dashboardPeriod.month }}月 <el-icon><ArrowDown /></el-icon></button>
          </div>
          <div class="overview-strip desktop-overview">
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='projectTotal'}" @click="openOverviewDrilldown('projectTotal')"><label>项目总数</label><b>{{ dashboard.projectTotal || 0 }}</b><small>点击钻取科目明细</small></div>
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='salesTotal'}" @click="openOverviewDrilldown('salesTotal')"><label>销售总额</label><b>{{ money(dashboard.projectAmount) }}</b><small>口径：合同金额</small></div>
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='purchaseTotal'}" @click="openOverviewDrilldown('purchaseTotal')"><label>采购额</label><b>{{ money(dashboard.purchaseAmount) }}</b><small>按项目采购成本汇总</small></div>
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='netSalesTotal'}" @click="openOverviewDrilldown('netSalesTotal')"><label>净销售额</label><b>{{ money(dashboard.netSalesAmount) }}</b><small>销售总额 - 采购额</small></div>
            <div class="overview-card clickable warn" :class="{active:overviewDrilldownType==='unpaidTotal'}" @click="openOverviewDrilldown('unpaidTotal')"><label>未回款额</label><b>{{ money(dashboard.unpaidAmount) }}</b><small>销售总额 - 已回款</small></div>
            <div class="overview-card clickable opportunity" @click="selectMenu('opportunities')"><label>商机线索</label><b>{{ opportunityStats.leads || 0 }}</b><small>跟进中商机 {{ opportunityStats.active || 0 }} 项</small></div>
          </div>
          <section v-if="overviewDrilldownType" class="panel overview-drill-panel desktop-only">
            <div class="panel-title-row"><div><h2>{{ overviewDrilldownTitle }}</h2><span class="muted-text">按论文、软著、认证、专利、其他科目钻取，保留当前筛选周期</span></div><el-button text @click="overviewDrilldownType=''">收起</el-button></div>
            <div class="overview-subject-grid">
              <article v-for="row in overviewSubjectRows" :key="'overview-' + row.subject">
                <header><strong>{{ row.subject }}</strong><el-tag size="small">{{ row.projectCount }}项</el-tag></header>
                <div><span>销售</span><b>{{ money(row.salesAmount) }}</b></div>
                <div><span>采购</span><b>{{ money(row.purchaseAmount) }}</b></div>
                <div><span>净销售</span><b>{{ money(row.netSalesAmount) }}</b></div>
                <div><span>未回款</span><b class="danger">{{ money(row.unpaidAmount) }}</b></div>
              </article>
            </div>
            <el-table :data="overviewDetailRows" stripe class="overview-detail-table">
              <el-table-column prop="project_no" label="项目编号" width="130" />
              <el-table-column prop="subject" label="科目" width="90" />
              <el-table-column prop="customer_name" label="客户名称" min-width="160" show-overflow-tooltip />
              <el-table-column prop="project_name" label="项目名称" min-width="220" show-overflow-tooltip />
              <el-table-column prop="contract_amount" label="合同金额" width="120" align="right"><template #default="{row}">{{ money(row.contract_amount || row.project_amount) }}</template></el-table-column>
              <el-table-column prop="purchase_amount" label="采购额" width="110" align="right"><template #default="{row}">{{ money(row.purchase_amount) }}</template></el-table-column>
              <el-table-column prop="net_sales_amount" label="净销售额" width="120" align="right"><template #default="{row}">{{ money(row.net_sales_amount) }}</template></el-table-column>
              <el-table-column prop="unpaid_amount" label="未回款" width="110" align="right"><template #default="{row}"><span class="warn-money">{{ money(row.unpaid_amount) }}</span></template></el-table-column>
              <el-table-column prop="current_stage" label="状态" width="120" />
              <el-table-column prop="owner_name" label="负责人" width="100" />
            </el-table>
          </section>
          <div class="overview-strip mobile-overview mobile-only">
            <div class="mobile-kpi project"><el-icon><FolderOpened /></el-icon><label>项目总数</label><b>{{ dashboard.projectTotal || projects.length || 0 }}</b><small>个</small></div>
            <div class="mobile-kpi unpaid"><el-icon><Tickets /></el-icon><label>待回款</label><b>{{ money(dashboard.unpaidAmount) }}</b><small>元</small></div>
            <div class="mobile-kpi paid"><el-icon><Wallet /></el-icon><label>本期到账</label><b>{{ money(dashboard.paymentAmount) }}</b><small>元</small></div>
          </div>
          <section class="mobile-trend-panel mobile-only">
            <div class="mobile-panel-head"><strong>回款趋势 <small>（万元）</small></strong><span>按月 <el-icon><ArrowDown /></el-icon></span></div>
            <div class="mobile-trend-graph">
              <span>120</span><span>90</span><span>60</span><span>30</span><span>0</span>
              <div class="trend-bars" aria-label="月度回款柱状图">
                <div v-for="item in mobileTrendBars" :key="item.month" class="trend-bar-item" :style="{'--bar-height': item.value / 120 * 100 + '%'}">
                  <b>{{ item.value }}</b>
                  <i :style="{height: item.value / 120 * 100 + '%'}"></i>
                </div>
              </div>
            </div>
            <div class="trend-months"><span v-for="item in mobileTrendBars" :key="item.month">{{ item.month }}</span></div>
          </section>
          <section class="mobile-alert-panel mobile-only" v-if="false">
            <div class="mobile-panel-head"><strong>认证年审预警</strong><el-button text @click="openMobilePage('certifications')">查看全部</el-button></div>
            <article v-for="row in mobileReviewAlerts.slice(0, 2)" :key="'review-' + row.id" class="mobile-alert danger" @click="openCert(row)">
              <div><strong>{{ row.certified_company }}</strong><span>认证年审 · {{ row.next_review_date }}</span></div>
              <b>{{ daysLeftText(row.days_left) }}</b>
            </article>
            <div v-if="!mobileReviewAlerts.length" class="mobile-empty">当前没有年审预警事项</div>
          </section>
          <div class="mobile-actions mobile-only">
            <button type="button" @click="openProject()"><el-icon><UserFilled /></el-icon><span>新增项目</span></button>
            <button type="button" @click="openMobilePage('contracts')"><el-icon><Tickets /></el-icon><span>合同回款</span></button>
          </div>
          <div class="dashboard-top-info-grid desktop-only">
            <section class="panel dashboard-announcement-panel top-info-panel">
              <div class="panel-title-row"><div><h2>信息发布</h2><span class="muted-text">规范日常运营管理，保障业务有序开展</span></div><el-button v-if="canManageAnnouncements" text @click="selectMenu('announcements')">发布管理</el-button></div>
              <div v-if="!isSalesConsultant" class="opportunity-mini-kpis todo-mini-kpis">
                <article class="primary"><label>已发布</label><b>{{ publishedAnnouncements.length }}</b></article>
                <article class="warning"><label>置顶通知</label><b>{{ publishedAnnouncements.filter(row => row.pinned).length }}</b></article>
                <article class="danger"><label>草稿</label><b>{{ announcements.filter(row => row.status==='草稿').length }}</b></article>
              </div>
              <div class="dashboard-announcement-list todo-preview-list">
                <article v-for="row in dashboardAnnouncementRows" :key="'dash-top-ann-' + row.title" class="announcement-row" @click="viewAnnouncement(row)">
                  <div><strong>{{ row.title }}</strong><span>{{ row.summary }}</span></div><el-tag v-if="row.pinned" size="small" type="warning">置顶</el-tag>
                </article>
                <div v-if="!dashboardAnnouncementRows.length" class="empty-state">暂无已发布信息</div>
              </div>
            </section>
            <section class="panel dashboard-opportunity-panel top-info-panel">
              <div class="panel-title-row"><div><h2>商机中心</h2><span class="muted-text">商机线索、近期跟进和预计金额</span></div><el-button text @click="selectMenu('opportunities')">进入</el-button></div>
              <div class="opportunity-mini-kpis">
                <article><label>商机线索</label><b>{{ opportunityStats.leads }}</b></article>
                <article><label>跟进中</label><b>{{ opportunityStats.active }}</b></article>
                <article><label>预测金额</label><b>{{ money(opportunityStats.weighted) }}</b></article>
              </div>
              <div class="dashboard-opportunity-list">
                <article v-for="row in dashboardOpportunityRows" :key="'dash-top-opp-' + row.code" @click="openOpportunity(row)">
                  <div><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.stage }} · {{ row.nextDate || '未设置跟进日' }}</span></div><b>{{ money(row.amount) }}</b>
                </article>
                <div v-if="!dashboardOpportunityRows.length" class="empty-state">暂无跟进中商机</div>
              </div>
            </section>
          </div>
          <div class="dashboard-main-grid full-summary-layout desktop-only">
          <section class="panel dashboard-section">
            <div class="panel-title-row">
              <h2>论文、软著、认证、专利、商标、其他项目总览</h2>
              <span class="muted-text">仅统计项目数量，Y轴单位为项</span>
            </div>
            <div class="summary-filter-tags">
              <el-tag :effect="activeSummaryType === '' ? 'dark' : 'plain'" class="summary-filter-tag" @click="clearSummaryType">全部</el-tag>
              <el-tag v-for="type in projectTypes" :key="type" :effect="activeSummaryType === type ? 'dark' : 'plain'" class="summary-filter-tag" @click="selectSummaryType(type)">{{ type }}</el-tag>
            </div>
            <div class="project-overview-visual desktop-only" aria-label="六类项目数量图形总览">
              <div class="project-overview-donut-card">
                <div class="project-overview-donut" :style="projectOverviewDonutStyle">
                  <div>
                    <strong>{{ projectOverviewTotal }}</strong>
                    <span>六类项目总数</span>
                  </div>
                </div>
                <div class="project-overview-kpis">
                  <article><label>项目总数</label><b>{{ projectOverviewTotal }} 项</b></article>
                  <article><label>有数据分类</label><b>{{ projectOverviewActiveTypes }} 类</b></article>
                </div>
                <div class="project-overview-legend">
                  <span v-for="item in unifiedProjectChartRows" :key="'overview-legend-' + item.name" :class="'tone-' + item.tone"><i></i>{{ item.name }} {{ item.projectCount || 0 }}项</span>
                </div>
              </div>
              <div class="project-overview-bars">
                <div class="overview-chart-legend">
                  <span><i class="count"></i>项目数量</span>
                </div>
                <div class="overview-chart-grid">
                  <div v-for="tick in categoryChartScale" :key="'overview-tick-' + tick" class="overview-y-tick"><span>{{ tick }}</span></div>
                  <button
                    v-for="item in unifiedProjectChartRows"
                    :key="'overview-bar-' + item.name"
                    class="overview-bar-item"
                    :class="['tone-' + item.tone, {active: activeSummaryType===item.name, empty: item.isEmpty}]"
                    :style="{'--count-height': item.barHeight}"
                    :title="item.name + ': ' + (item.projectCount || 0) + '项'"
                    @click="toggleSummaryType(item.name)"
                  >
                    <div class="overview-bar-stack">
                      <span class="count-bar"><b>{{ item.projectCount || 0 }}</b></span>
                    </div>
                    <strong>{{ item.name }}</strong>
                  </button>
                </div>
              </div>
            </div>
          </section>
          <section v-if="!isSalesConsultant" :class="['panel', isSalesConsultant ? 'dashboard-section' : 'dashboard-announcement-panel top-info-panel']">
            <div class="panel-title-row"><div><h2>信息发布</h2><span class="muted-text">规范日常运营管理，保障业务有序开展</span></div><el-button v-if="canManageAnnouncements" text @click="selectMenu('announcements')">发布管理</el-button></div>
            <div class="opportunity-mini-kpis todo-mini-kpis">
              <article class="primary"><label>已发布</label><b>{{ publishedAnnouncements.length }}</b></article>
              <article class="warning"><label>置顶通知</label><b>{{ publishedAnnouncements.filter(row => row.pinned).length }}</b></article>
              <article class="danger"><label>草稿</label><b>{{ announcements.filter(row => row.status==='草稿').length }}</b></article>
            </div>
            <div class="dashboard-announcement-list todo-preview-list">
              <article v-for="row in dashboardAnnouncementRows" :key="'dash-ann-' + row.title" class="announcement-row" @click="viewAnnouncement(row)">
                <div><strong>{{ row.title }}</strong><span>{{ row.summary }}</span></div><el-tag v-if="row.pinned" size="small" type="warning">置顶</el-tag>
              </article>
              <div v-if="!dashboardAnnouncementRows.length" class="empty-state">暂无已发布信息</div>
            </div>
          </section>
          <section v-if="!isSalesConsultant" :class="['panel', isSalesConsultant ? 'dashboard-section' : 'dashboard-opportunity-panel top-info-panel']">
            <div class="panel-title-row"><div><h2>商机中心</h2><span class="muted-text">商机线索、近期跟进和预计金额</span></div><el-button text @click="selectMenu('opportunities')">进入</el-button></div>
            <div class="opportunity-mini-kpis">
              <article><label>商机线索</label><b>{{ opportunityStats.leads }}</b></article>
              <article><label>跟进中</label><b>{{ opportunityStats.active }}</b></article>
              <article><label>预测金额</label><b>{{ money(opportunityStats.weighted) }}</b></article>
            </div>
            <div class="dashboard-opportunity-list">
              <article v-for="row in dashboardOpportunityRows" :key="'dash-opp-' + row.code" @click="openOpportunity(row)">
                <div><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.stage }} · {{ row.nextDate || '未设置跟进日' }}</span></div><b>{{ money(row.amount) }}</b>
              </article>
              <div v-if="!dashboardOpportunityRows.length" class="empty-state">暂无跟进中商机</div>
            </div>
          </section>
          </div>
          <div class="dashboard-secondary-grid desktop-only">
          <section v-if="false" class="panel review-panel">
            <div class="panel-title-row"><div><h2>认证年审预警</h2><span class="muted-text">未来60天内需处理的年审事项</span></div><span class="muted-text">按到期时间升序</span></div>
            <div class="review-stat-grid">
              <div class="review-stat primary"><label>60天预警</label><b>{{ dashboard.certReviewStats?.within60 || 0 }}</b></div>
              <div class="review-stat warning"><label>30天预警</label><b>{{ dashboard.certReviewStats?.within30 || 0 }}</b></div>
              <div class="review-stat urgent"><label>15天预警</label><b>{{ dashboard.certReviewStats?.within15 || 0 }}</b></div>
              <div class="review-stat danger"><label>逾期暂停</label><b>{{ dashboard.certReviewStats?.overduePaused || 0 }}</b></div>
            </div>
            <div v-if="!dashboard.certReviewList || dashboard.certReviewList.length===0" class="empty-state">未来60天内暂无年审风险</div>
            <div v-else class="review-list">
              <div v-for="row in dashboard.certReviewList" :key="row.id" class="review-item" :class="reviewClass(row.review_level)">
                <div>
                  <strong>{{ row.certified_company }}</strong>
                  <span>{{ row.certification_body || '未填写认证机构' }} · {{ row.certification_subject || '未填写认证科目' }}</span>
                </div>
                <div class="review-countdown">
                  <el-tag :type="reviewTagType(row.review_level)" round>{{ row.review_level }}</el-tag>
                  <b>{{ daysLeftText(row.days_left) }}</b>
                  <span>{{ row.next_review_date }}</span>
                </div>
                <div class="review-contact">
                  <el-tag :type="row.certificate_status === '逾期' ? 'danger' : 'success'" round>{{ row.certificate_status }}</el-tag>
                  <span>{{ row.customer_contact || '未填写联系人' }}</span>
                  <span>{{ row.customer_phone || '未填写联系方式' }}</span>
                </div>
              </div>
            </div>
          </section>
            <section v-if="false" class="panel report-snapshot">
              <div class="panel-title-row"><h2>周报/月报概览</h2><el-button text @click="selectMenu('reports')">进入报表</el-button></div>
              <div class="report-tabs"><button :class="{active:reportMode==='周报'}" @click="reportMode='周报'">周报</button><button :class="{active:reportMode==='月报'}" @click="reportMode='月报'">月报</button></div>
              <article v-for="row in filteredReports.slice(0, 2)" :key="row.title" class="report-row"><div><strong>{{ row.title }}</strong><span>提交人：{{ row.owner }} · {{ row.updated }}</span></div><el-tag :type="row.status==='已提交' ? 'success' : row.status==='草稿' ? 'warning' : 'info'">{{ row.status }}</el-tag></article>
            </section>
          </div>
          <footer class="dashboard-footer desktop-only">
            <span>©2022-2026 {{ appCompany }}</span>
            <span>{{ appWebsite }}</span>
            <span>版权所有</span>
            <a href="https://beian.miit.gov.cn/#/Integrated/index" target="_blank" rel="noopener noreferrer">陕ICP备2023000383号</a>
            <a href="https://beian.mps.gov.cn/#/query/webSearch" target="_blank" rel="noopener noreferrer">陕公网安备61019002002329号</a>
          </footer>
        </section>

        <section v-if="active==='paperTrack'">
          <div class="metric-grid">
            <div class="metric"><label>论文总数</label><b>{{ paperSummary.total || 0 }}</b></div>
            <div class="metric"><label>撰写中</label><b>{{ paperSummary.writing || 0 }}</b></div>
            <div class="metric"><label>已录用</label><b>{{ paperSummary.accepted || 0 }}</b></div>
            <div class="metric"><label>已刊载</label><b>{{ paperSummary.published || 0 }}</b></div>
            <div class="metric"><label>已检索</label><b>{{ paperSummary.indexed || 0 }}</b></div>
            <div class="metric warn"><label>未检索</label><b>{{ paperSummary.notIndexed || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索客户、论文题目、期刊名称" clearable @keyup.enter="loadPapers" />
            <el-button @click="loadPapers">搜索</el-button>
            <el-button type="primary" @click="openPaper()">新增论文</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in papers" :key="row.id" @click="openPaper(row)">
              <header><strong>{{ row.paper_title || '未填写题目' }}</strong><el-tag size="small">{{ row.current_progress }}</el-tag></header>
              <p>{{ row.customer_name || '未填写客户' }} · {{ row.journal_name || '未填写期刊' }}</p>
              <div class="mobile-card-meta"><span>{{ row.acceptance_status }}</span><span>{{ row.indexed_status }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="papers" stripe>
            <el-table-column prop="paper_no" label="序号" width="120" />
            <el-table-column prop="customer_name" label="客户名称" min-width="170" />
            <el-table-column prop="business_time" label="商机时间" width="115" />
            <el-table-column prop="order_time" label="落单时间" width="115" />
            <el-table-column prop="paper_title" label="论文题目" min-width="220" />
            <el-table-column prop="author_info" label="作者信息" min-width="180" />
            <el-table-column prop="journal_name" label="期刊名称" min-width="160" />
            <el-table-column prop="journal_level" label="期刊级别" width="110" />
            <el-table-column prop="acceptance_status" label="录用状态" width="110" />
            <el-table-column prop="publish_date" label="刊载时间" width="115" />
            <el-table-column prop="indexed_status" label="检索状态" width="110" />
            <el-table-column prop="owner_name" label="负责人" width="100" />
            <el-table-column prop="remark" label="备注" min-width="160" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openPaper(row)">编辑</el-button>
                <el-button text type="danger" @click="deletePaper(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='trademarkTrack'">
          <div class="metric-grid">
            <div class="metric"><label>商标总数</label><b>{{ trademarkSummary.total || 0 }}</b></div>
            <div class="metric"><label>资料收集中</label><b>{{ trademarkSummary.collecting || 0 }}</b></div>
            <div class="metric"><label>已提交</label><b>{{ trademarkSummary.submitted || 0 }}</b></div>
            <div class="metric"><label>受理中</label><b>{{ trademarkSummary.accepted || 0 }}</b></div>
            <div class="metric"><label>已完成</label><b>{{ trademarkSummary.finished || 0 }}</b></div>
            <div class="metric warn"><label>待归档</label><b>{{ trademarkSummary.archivePending || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索客户、商标名称、申请主体、类别、代理机构、申请号" clearable @keyup.enter="loadTrademarks" />
            <el-button @click="loadTrademarks">搜索</el-button>
            <el-button type="primary" @click="openTrademark()">新增商标</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in trademarks" :key="row.id" @click="openTrademark(row)">
              <header><strong>{{ row.trademark_name || '未填写商标' }}</strong><el-tag size="small">{{ row.current_progress }}</el-tag></header>
              <p>{{ row.customer_name || '未填写客户' }} · {{ row.trademark_class || '未填写类别' }}</p>
              <div class="mobile-money"><span>报价 {{ money(row.order_amount) }}</span><span class="warn">回款 {{ money(row.payment_amount) }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="trademarks" stripe>
            <el-table-column prop="trademark_no" label="编号" width="120" />
            <el-table-column prop="customer_name" label="客户名称" min-width="170" />
            <el-table-column prop="trademark_name" label="商标名称" min-width="180" />
            <el-table-column prop="trademark_class" label="类别" width="120" />
            <el-table-column prop="trademark_type" label="类型" width="100" />
            <el-table-column prop="applicant_name" label="申请主体" min-width="170" />
            <el-table-column prop="agency_name" label="代理机构" min-width="160" />
            <el-table-column prop="application_no" label="申请号" min-width="140" />
            <el-table-column prop="order_amount" label="报价" width="110" align="right"><template #default="{row}">{{ money(row.order_amount) }}</template></el-table-column>
            <el-table-column prop="purchase_amount" label="成本" width="110" align="right"><template #default="{row}">{{ money(row.purchase_amount) }}</template></el-table-column>
            <el-table-column prop="payment_amount" label="回款" width="110" align="right"><template #default="{row}">{{ money(row.payment_amount) }}</template></el-table-column>
            <el-table-column prop="current_progress" label="当前进度" width="120" />
            <el-table-column prop="archive_status" label="归档状态" width="110">
              <template #default="{row}"><el-tag :type="row.certificate_file_count > 0 || row.archive_status === '已归档' ? 'success' : 'warning'">{{ row.archive_status || '未上传' }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="owner_name" label="负责人" width="100" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openTrademark(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteTrademark(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='projects'" class="mobile-single-page business-page">
          <div class="screen-title">
            <div>
              <h1>{{ projectType ? projectType + '跟踪' : '项目台账' }}</h1>
              <p>{{ projectType ? '用于对已签约' + projectType + '项目进行进度、金额、回款和负责人跟踪' : '所有已签约项目的统一运营台账' }}</p>
            </div>
          </div>
          <div class="project-summary-grid">
            <div class="summary-card"><label>项目总数</label><b>{{ projectSummary.total }}</b><span>条</span></div>
            <div class="summary-card"><label>项目金额</label><b>{{ money(projectSummary.projectAmount) }}</b><span>元</span></div>
            <div class="summary-card cost"><label>采购额</label><b>{{ money(projectSummary.purchaseAmount) }}</b><span>元</span></div>
            <div class="summary-card profit"><label>净销售额</label><b>{{ money(projectSummary.netSalesAmount) }}</b><span>元</span></div>
            <div class="summary-card paid"><label>回款金额</label><b>{{ money(projectSummary.paymentAmount) }}</b><span>元</span></div>
            <div class="summary-card warn"><label>未回款金额</label><b>{{ money(projectSummary.unpaidAmount) }}</b><span>元</span></div>
          </div>
          <div class="toolbar project-toolbar">
            <el-input v-model="keyword" placeholder="搜索项目名称、编号、客户" clearable @keyup.enter="loadProjects" />
            <el-button @click="loadProjects">搜索</el-button>
            <el-button v-if="!isSalesConsultant" @click="chooseLocalExcelAndSync">选择本地Excel并同步</el-button>
            <el-button v-if="!isSalesConsultant" @click="syncLatestExcel">同步最新状态</el-button>
            <el-button @click="downloadProjectReport">下载报表</el-button>
          </div>
          <el-tabs class="project-tabs" v-model="projectType" @tab-change="loadProjects">
            <el-tab-pane label="全部" name="" />
            <el-tab-pane v-for="type in projectTypes" :key="type" :label="type" :name="type" />
          </el-tabs>
          <div class="mobile-card-list mobile-business-list mobile-only">
            <article v-for="row in projects" :key="row.id" @click="openProject(row)">
              <header><strong>{{ row.project_name }}</strong><el-tag size="small" :type="progressTagType(row.current_stage)" round>{{ row.current_stage || row.status }}</el-tag></header>
              <p>{{ row.project_type || '项目' }} · {{ row.customer_name || '未填写客户' }}</p>
              <div class="mobile-card-meta"><span>项目编号：{{ row.excel_seq || '--' }}</span><span>预计完成：{{ row.planned_finish_date || '--' }}</span></div>
            </article>
          </div>
          <el-table class="project-ledger-table desktop-data-table" :data="projects" stripe height="calc(100vh - 390px)">
            <el-table-column prop="excel_seq" label="序号" width="100" fixed="left" align="center" />
            <el-table-column prop="customer_name" label="客户名称" min-width="180" fixed="left" show-overflow-tooltip />
            <el-table-column prop="project_name" label="项目名称" min-width="210" fixed="left" show-overflow-tooltip />
            <el-table-column prop="business_time" label="商机时间" width="115" align="center" />
            <el-table-column prop="order_time" label="落单时间" width="115" align="center" />
            <el-table-column prop="project_amount" label="项目金额" width="120" align="right" class-name="money-cell">
              <template #default="{row}">{{ money(row.project_amount) }}</template>
            </el-table-column>
            <el-table-column prop="purchase_unit" label="采购单位" min-width="170" show-overflow-tooltip />
            <el-table-column prop="purchase_amount" label="采购额" width="115" align="right" class-name="money-cell muted-money">
              <template #default="{row}">{{ money(row.purchase_amount) }}</template>
            </el-table-column>
            <el-table-column prop="net_sales_amount" label="净销售额" width="120" align="right" class-name="money-cell profit-money">
              <template #default="{row}">{{ money(row.net_sales_amount) }}</template>
            </el-table-column>
            <el-table-column prop="payment_time" label="回款时间" width="115" align="center" />
            <el-table-column prop="payment_amount" label="回款金额" width="120" align="right" class-name="money-cell paid-money">
              <template #default="{row}">{{ money(row.payment_amount) }}</template>
            </el-table-column>
            <el-table-column prop="unpaid_amount" label="未回款金额" width="130" align="right" class-name="money-cell warn-money">
              <template #default="{row}">{{ money(row.unpaid_amount) }}</template>
            </el-table-column>
            <el-table-column prop="current_stage" label="项目进度" width="130" align="center">
              <template #default="{row}">
                <el-tag :type="progressTagType(row.current_stage)" effect="light" round>{{ row.current_stage || '未填写' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="owner_name" label="负责人" width="100" align="center" />
            <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
            <el-table-column label="操作" width="120" fixed="right" align="center">
              <template #default="{row}">
                <el-button text @click="openProject(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteProject(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <section v-if="!isSalesConsultant" class="panel ledger-log-panel">
            <div class="ledger-log-head">
              <div>
                <h2>项目台账同步日志</h2>
                <span>默认隐藏，展开后查看最近5次同步记录</span>
              </div>
              <el-button text type="primary" @click="showSyncLogs=!showSyncLogs">{{ showSyncLogs ? '收起' : '展开' }}</el-button>
            </div>
            <el-table v-if="showSyncLogs" :data="syncLogs.slice(0, 5)" stripe>
              <el-table-column prop="file_name" label="文件名" min-width="220" show-overflow-tooltip />
              <el-table-column prop="started_at" label="开始时间" width="180" />
              <el-table-column prop="status" label="状态" width="100" />
              <el-table-column prop="total_rows" label="总行" width="80" />
              <el-table-column prop="inserted_rows" label="新增" width="80" />
              <el-table-column prop="updated_rows" label="更新" width="80" />
              <el-table-column prop="skipped_rows" label="跳过" width="80" />
              <el-table-column prop="failed_rows" label="失败" width="80" />
              <el-table-column prop="message" label="消息" min-width="160" show-overflow-tooltip />
            </el-table>
          </section>
        </section>

        <section v-if="active==='certifications'">
          <div class="screen-title module-title">
            <div>
              <h1>体系认证</h1>
              <p>认证项目、证书年审、客户联系人与资料归档</p>
            </div>
            <el-button type="primary" @click="openCert()">新增认证</el-button>
          </div>
          <div class="toolbar module-toolbar">
            <el-input v-model="keyword" placeholder="搜索受认证公司、认证机构、认证科目、联系人、联系方式" clearable @keyup.enter="loadCertifications" />
            <el-button @click="loadCertifications">搜索</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in certifications" :key="row.id" @click="openCert(row)">
              <header><strong>{{ row.certified_company }}</strong><el-tag size="small">{{ row.status }}</el-tag></header>
              <p>{{ row.certification_body || '未填写认证机构' }}</p>
              <div class="mobile-card-meta"><span>{{ row.certification_subject || '未填写科目' }}</span><span>{{ row.next_review_date || '未安排年审' }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="certifications" stripe>
            <el-table-column prop="cert_no" label="编号" width="130" />
            <el-table-column prop="certified_company" label="受认证公司" min-width="180" />
            <el-table-column prop="certification_body" label="认证机构" min-width="160" />
            <el-table-column prop="certification_subject" label="认证科目" min-width="220">
              <template #default="{row}">
                <div class="subject-tags">
                  <el-tag v-for="item in splitCertificationSubjects(row.certification_subject).selected.filter(x => x !== '其他')" :key="item" size="small" effect="plain">{{ item.split(' ')[0] }}</el-tag>
                  <el-tag v-if="splitCertificationSubjects(row.certification_subject).other" size="small" type="warning" effect="plain">{{ splitCertificationSubjects(row.certification_subject).other }}</el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="customer_contact" label="客户方联系人" width="130" />
            <el-table-column prop="customer_phone" label="联系方式" width="140" />
            <el-table-column prop="certification_standard" label="认证标准" min-width="140" />
            <el-table-column prop="cert_price" label="认证价格" width="110" />
            <el-table-column prop="purchase_price" label="采购价格" width="110" />
            <el-table-column prop="net_sales_amount" label="净销售额" width="110" />
            <el-table-column prop="annual_review_plan" label="年审时间安排" min-width="180" />
            <el-table-column prop="next_review_date" label="下次年审" width="120" />
            <el-table-column prop="review_status" label="年审状态" width="120">
              <template #default="{row}"><el-tag :type="row.review_status==='撤销' || row.review_status==='暂停' || row.review_status==='失效' ? 'danger' : (row.review_status==='已审核' || row.review_status==='已申报' || row.review_status==='已对接' ? 'success' : 'warning')">{{ row.review_status || row.status }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="owner_name" label="负责人" width="100" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button v-if="isSystemAdmin || can('cert:write')" text @click="openCert(row)">编辑</el-button>
                <el-button
                  v-if="isSystemAdmin"
                  tex
                  type="danger"
                  :loading="certForm.deletingId === row.id"
                  :disabled="certForm.deletingId != null"
                  @click="deleteCert(row)"
                >删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='certAnnualReview'">
          <div class="screen-title module-title">
            <div>
              <h1>认证跟踪（年审）</h1>
              <p>年审统计概览 · Excel 台账导入 · 数据报表</p>
            </div>
          </div>
          <div class="annual-review-tiles">
            <article v-for="item in annualReviewStats" :key="item.label" :class="['annual-review-tile', item.tone, { active: annualReviewFilter === item.filter }]" @click="applyAnnualReviewFilter(item.filter)">
              <label>{{ item.label }}</label>
              <b>{{ item.value }}</b>
              <span>{{ item.hint }}</span>
            </article>
          </div>
          <section class="annual-review-import">
            <el-upload :http-request="uploadAnnualReviewExcel" accept=".xlsx,.xls" :show-file-list="false" :disabled="annualReviewImporting">
              <div class="annual-review-import-drop">
                <el-icon><Upload /></el-icon>
                <div>
                  <strong>Excel 导入年审台账</strong>
                  <span>支持 .xlsx / .xls，自动识别主表、历史表、月份表</span>
                </div>
              </div>
            </el-upload>
            <div class="annual-review-import-metric"><label>识别</label><b>{{ annualReviewImportSummary.total }}</b></div>
            <div class="annual-review-import-metric"><label>新增</label><b>{{ annualReviewImportSummary.inserted }}</b></div>
            <div class="annual-review-import-metric"><label>更新</label><b>{{ annualReviewImportSummary.updated }}</b></div>
            <div class="annual-review-import-metric"><label>跳过</label><b>{{ annualReviewImportSummary.skipped }}</b></div>
            <el-button type="primary" :loading="annualReviewImporting" @click="loadAnnualReviewData">查看导入预览</el-button>
          </section>
          <section class="annual-review-report panel">
            <div class="panel-title-row">
              <div><h2>年审数据报表</h2><span class="muted-text">表头与内容按照 Excel 原样展示</span><span v-if="annualReviewFilter !== 'all'" class="active-filter-tag" @click="applyAnnualReviewFilter('all')">{{ annualReviewFilterLabel }} ×</span></div>
              <div class="panel-actions">
                <el-button @click="loadAnnualReviewData">刷新</el-button>
                <el-button @click="dedupAnnualReview" type="warning" plain :loading="annualReviewDedupLoading">重复信息删除</el-button>
                <el-button v-if="canDownloadAnnualReview" @click="downloadAnnualReview">下载</el-button>
              </div>
            </div>
            <div class="annual-review-filter-bar">
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'all' }" @click="applyAnnualReviewFilter('all')">全部<span class="count">{{ annualReviewSummary.total || 0 }}</span></span>
              <span class="filter-sep"></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'within60' }" @click="applyAnnualReviewFilter('within60')">60 天内<span class="count">{{ annualReviewSummary.within60 || 0 }}</span></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'within30' }" @click="applyAnnualReviewFilter('within30')">30 天内<span class="count">{{ annualReviewSummary.within30 || 0 }}</span></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'within15' }" @click="applyAnnualReviewFilter('within15')">15 天内<span class="count">{{ annualReviewSummary.within15 || 0 }}</span></span>
              <span class="filter-sep"></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'overdue' }" @click="applyAnnualReviewFilter('overdue')">已逾期<span class="count">{{ annualReviewSummary.overdue || 0 }}</span></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'handled' }" @click="applyAnnualReviewFilter('handled')">已对接<span class="count">{{ annualReviewSummary.handled || 0 }}</span></span>
              <span class="filter-sep"></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'recert' }" @click="applyAnnualReviewFilter('recert')">再认证<span class="count">{{ annualReviewSummary.recert || 0 }}</span></span>
              <span class="filter-chip" :class="{ active: annualReviewFilter === 'monthFocus' }" @click="applyAnnualReviewFilter('monthFocus')">本月<span class="count">{{ annualReviewSummary.monthFocus || 0 }}</span></span>
              <el-select v-model="annualReviewBodyFilter" placeholder="认证机构" size="small" clearable @change="applyBodyFilter" style="width:170px;">
                <el-option v-for="item in annualReviewBodyList" :key="item.name" :label="item.name + ' (' + item.count + ')'" :value="item.name" />
              </el-select>
              <div class="filter-search"><el-input v-model="annualReviewKeyword" placeholder="搜索公司名称..." size="small" @keyup.enter="loadAnnualReviewData" clearable @clear="loadAnnualReviewData" /></div>
              <span class="filter-result">共 {{ annualReviewTotal }} 条</span>
            </div>
            <el-table class="desktop-data-table" :data="annualReviewRows" stripe @selection-change="onAnnualReviewSelect">
              <el-table-column type="selection" width="44" />
              <el-table-column prop="seq" label="序号" width="70" />
              <el-table-column prop="company" label="公司名称" min-width="180">
                <template #default="{row}"><span :style="cellBg(row, '公司名称')">{{ row.company }}</span></template>
              </el-table-column>
              <el-table-column prop="standard" label="认证标准" width="100" />
              <el-table-column prop="subject" label="认证类型" width="90" />
              <el-table-column prop="expiry_date" label="证书有效期" width="110" />
              <el-table-column prop="review_action" label="该进行" width="80" />
              <el-table-column prop="contact" label="联系人" width="90" />
              <el-table-column prop="phone" label="电话" width="120" />
              <el-table-column prop="content" label="认证内容" min-width="180" show-overflow-tooltip />
              <el-table-column prop="body" label="认证机构" min-width="140" />
              <el-table-column prop="remark" label="备注" min-width="140">
                <template #default="{row}"><span :style="cellBg(row, '备注')">{{ row.remark }}</span></template>
              </el-table-column>
              <el-table-column prop="review_status" label="年审状态" width="100">
                <template #default="{row}"><el-tag :type="row.review_status==='撤销'||row.review_status==='暂停'||row.review_status==='失效'?'danger':(row.review_status==='已审核'||row.review_status==='已申报'||row.review_status==='已对接'||row.review_status==='年审完成'?'success':'warning')">{{ row.review_status || '待对接' }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="sheet_name" label="来源" width="90" />
              <el-table-column label="操作" width="70" fixed="right">
                <template #default="{row}"><el-button text size="small" @click="openAnnualReviewRemark(row)">备注</el-button></template>
              </el-table-column>
            </el-table>
            <div class="annual-review-pager">
              <span class="pager-info">{{ annualReviewPageSize === -1 ? '共 ' + annualReviewTotal + ' 条' : '第 ' + ((annualReviewPage-1)*annualReviewPageSize+1) + ' - ' + Math.min(annualReviewPage*annualReviewPageSize, annualReviewTotal) + ' 条，共 ' + annualReviewTotal + ' 条' }}</span>
              <div class="pager-controls" v-if="annualReviewPageSize !== -1">
                <el-button size="small" :disabled="annualReviewPage<=1" @click="annualReviewPage--; loadAnnualReviewData()">‹</el-button>
                <el-button v-for="p in annualReviewPages" :key="p" size="small" :type="p===annualReviewPage?'primary':''" @click="annualReviewPage=p; loadAnnualReviewData()" v-show="p!=='...'">{{ p }}</el-button>
                <span v-show="annualReviewPages.includes('...')" style="padding:0 4px;color:#c0c4cc;">...</span>
                <el-button size="small" :disabled="annualReviewPage>=Math.ceil(annualReviewTotal/annualReviewPageSize)" @click="annualReviewPage++; loadAnnualReviewData()">›</el-button>
              </div>
              <div class="pager-size">
                <span>每页</span><el-select v-model="annualReviewPageSize" size="small" style="width:90px" @change="annualReviewPage=1; loadAnnualReviewData()"><el-option v-for="o in [{v:10,l:'10 条'},{v:20,l:'20 条'},{v:30,l:'30 条'},{v:50,l:'50 条'},{v:100,l:'100 条'},{v:200,l:'200 条'},{v:500,l:'500 条'},{v:1000,l:'1000 条'},{v:-1,l:'全部'}]" :key="o.v" :label="o.l" :value="o.v" /></el-select>
              </div>
            </div>
            <div v-if="annualReviewSelected.length > 0" class="annual-review-batch-bar">
              <span>已选 {{ annualReviewSelected.length }} 行</span>
              <el-button size="small" type="warning" plain @click="openBatchModify">批量修改</el-button>
              <el-button size="small" type="danger" plain @click="batchDeleteAnnualReviewRows">批量删除</el-button>
              <el-button size="small" @click="annualReviewTable?.clearSelection()">取消选择</el-button>
            </div>
          </section>
        </section>

        <!-- 年审备注弹窗 -->
        <el-dialog v-model="annualReviewRemarkVisible" title="备注信息" width="480px">
          <p style="color:#909399;margin-bottom:12px;">{{ annualReviewRemarkRow?.company }} ｜ 当前状态：{{ annualReviewRemarkRow?.review_status || '无' }}</p>
          <el-input v-model="annualReviewRemarkText" type="textarea" :rows="4" placeholder="输入备注内容..." />
          <template #footer><el-button @click="annualReviewRemarkVisible=false">取消</el-button><el-button type="primary" @click="saveAnnualReviewRemark">保存备注</el-button></template>
        </el-dialog>

        <!-- 年审批量修改弹窗 -->
        <el-dialog v-model="annualReviewBatchModifyVisible" title="批量修改" width="480px">
          <p style="color:#909399;margin-bottom:16px;">将修改选中的 {{ annualReviewSelected.length }} 条记录（留空则不修改）</p>
          <div style="margin-bottom:14px;"><label style="font-weight:600;font-size:13px;">年审状态</label><el-select v-model="annualReviewBatchStatus" placeholder="不修改" clearable style="width:100%;margin-top:4px;"><el-option v-for="s in ['待对接','已对接','已审核','已申报','年审完成','暂停','撤销','失效']" :key="s" :label="s" :value="s" /></el-select></div>
          <div style="margin-bottom:14px;"><label style="font-weight:600;font-size:13px;">该进行</label><el-select v-model="annualReviewBatchAction" placeholder="不修改" clearable style="width:100%;margin-top:4px;"><el-option v-for="s in ['监1','监2','再认','监督']" :key="s" :label="s" :value="s" /></el-select></div>
          <div style="margin-bottom:14px;"><label style="font-weight:600;font-size:13px;">追加备注</label><el-input v-model="annualReviewBatchRemark" placeholder="为空则不修改已有备注" style="margin-top:4px;" /></div>
          <template #footer><el-button @click="annualReviewBatchModifyVisible=false">取消</el-button><el-button type="primary" @click="saveBatchModify">下一步：管理员验证</el-button></template>
        </el-dialog>

        <el-dialog v-model="annualReviewAuthVisible" title="系统管理员身份验证" width="460px" :close-on-click-modal="false">
          <div class="annual-review-auth-box">
            <el-alert :title="annualReviewPendingOp==='delete' ? '批量删除属于高危操作，仅系统管理员可授权。' : '批量修改将先备份原始数据，仅系统管理员可授权。'" type="warning" :closable="false" show-icon />
            <el-form label-width="0">
              <el-form-item><el-input v-model="annualReviewAuthForm.username" placeholder="系统管理员账号" prefix-icon="User" clearable /></el-form-item>
              <el-form-item><el-input v-model="annualReviewAuthForm.password" type="password" placeholder="系统管理员密码" prefix-icon="Lock" show-password @keyup.enter="submitAnnualReviewAuth" /></el-form-item>
            </el-form>
            <div v-if="annualReviewAuthError" class="annual-review-auth-error">{{ annualReviewAuthError }}</div>
          </div>
          <template #footer>
            <el-button @click="annualReviewAuthVisible=false">取消</el-button>
            <el-button type="primary" :loading="annualReviewAuthSubmitting" @click="submitAnnualReviewAuth">确认授权</el-button>
          </template>
        </el-dialog>

        <el-dialog v-model="annualReviewDeleteConfirmVisible" title="最后确认：批量删除年审数据" width="520px" :close-on-click-modal="false">
          <div class="annual-review-delete-confirm">
            <p>即将删除 <strong>{{ annualReviewSelected.length }}</strong> 条年审数据。系统会在删除前自动保存完整备份。</p>
            <p>删除后可在 <strong>系统管理 → 数据备份专区</strong> 中查看和恢复。</p>
            <el-checkbox v-model="annualReviewDeleteConfirmChecked">我已知晓风险，确认删除这些年审数据</el-checkbox>
          </div>
          <template #footer>
            <el-button @click="annualReviewDeleteConfirmVisible=false">取消</el-button>
            <el-button type="danger" :disabled="!annualReviewDeleteConfirmChecked" @click="executeAnnualReviewBatchDelete">确认删除</el-button>
          </template>
        </el-dialog>

        <section v-if="active==='operatorPatents'">
          <div class="metric-grid">
            <div class="metric"><label>专利总数</label><b>{{ operatorPatentSummary.total || 0 }}</b></div>
            <div class="metric"><label>订单金额</label><b>{{ money(operatorPatentSummary.orderTotal) }}</b></div>
            <div class="metric"><label>采购金额</label><b>{{ money(operatorPatentSummary.purchaseTotal) }}</b></div>
            <div class="metric"><label>回款金额</label><b>{{ money(operatorPatentSummary.paymentTotal) }}</b></div>
            <div class="metric warn"><label>未回款金额</label><b>{{ money(operatorPatentSummary.unpaidTotal) }}</b></div>
            <div class="metric warn"><label>档案待补齐数量</label><b>{{ operatorPatentSummary.archivePending || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索编号、运营商客户、委托公司、联系人、专利名称" clearable @keyup.enter="loadOperatorPatents" />
            <el-button @click="loadOperatorPatents">搜索</el-button>
            <el-button type="primary" @click="openOperatorPatent()">新增运营商专利</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in operatorPatents" :key="row.id" @click="openOperatorPatent(row)">
              <header><strong>{{ row.patent_name }}</strong><el-tag size="small">{{ row.current_progress }}</el-tag></header>
              <p>{{ row.operator_customer || '未填写运营商' }} · {{ row.belong_company || '未填写委托公司' }}</p>
              <div class="mobile-money"><span>订单 {{ money(row.order_amount || row.quote_amount) }}</span><span class="warn">回款 {{ money(row.payment_amount) }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="operatorPatents" stripe>
            <el-table-column prop="patent_no" label="编号" width="120" />
            <el-table-column prop="operator_customer" label="运营商客户" min-width="150" />
            <el-table-column prop="belong_company" label="委托公司" min-width="160" />
            <el-table-column prop="patent_name" label="专利名称" min-width="200" />
            <el-table-column prop="patent_type" label="专利类型" width="110" />
            <el-table-column prop="customer_contact" label="客户对接人" width="120" />
            <el-table-column prop="order_amount" label="订单金额" width="110" align="right"><template #default="{row}">{{ money(row.order_amount || row.quote_amount) }}</template></el-table-column>
            <el-table-column prop="purchase_amount" label="采购金额" width="110" align="right"><template #default="{row}">{{ money(row.purchase_amount || row.purchase_cost) }}</template></el-table-column>
            <el-table-column prop="payment_amount" label="回款金额" width="110" align="right"><template #default="{row}">{{ money(row.payment_amount) }}</template></el-table-column>
            <el-table-column label="档案状态" width="170">
              <template #default="{row}">
                <el-tag :type="row.disclosure_file_count > 0 && row.search_report_file_count > 0 ? 'success' : 'warning'" round>{{ row.archive_status || '待补齐' }}</el-tag>
                <span class="archive-mini">交底{{ row.disclosure_file_count || 0 }} / 检索{{ row.search_report_file_count || 0 }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openOperatorPatent(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteOperatorPatent(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='announcements'" class="announcement-page">
          <div class="screen-title"><div><h1>信息发布</h1><p>发布的信息公开阅读，管理员可发布、编辑、删除</p></div><el-button v-if="canManageAnnouncements" type="primary" @click="openAnnouncement()">发布信息</el-button></div>
          <div class="report-tabs page-tabs announcement-tabs"><button class="active" @click="selectMenu('announcements')">通知中心</button><button v-if="canManageGlobalPopups" @click="selectMenu('globalPopups')">弹窗管理</button></div>
          <section class="panel announcement-admin-panel">
            <el-table :data="canManageAnnouncements ? announcements : publishedAnnouncements" stripe>
              <el-table-column prop="title" label="通知标题" min-width="260" show-overflow-tooltip />
              <el-table-column prop="scope" label="发布范围" width="140" />
              <el-table-column prop="publisher" label="发布人" width="110" />
              <el-table-column prop="publishDate" label="发布日期" width="120" />
              <el-table-column prop="expireDate" label="有效期至" width="120" />
              <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.status==='已发布' ? 'success' : 'warning'">{{ row.status }}</el-tag></template></el-table-column>
              <el-table-column label="置顶" width="80"><template #default="{row}"><el-tag v-if="row.pinned" type="warning" size="small">置顶</el-tag><span v-else class="muted-text">否</span></template></el-table-column>
              <el-table-column label="操作" width="220" fixed="right"><template #default="{row}"><el-button text @click="viewAnnouncement(row)">打开</el-button><el-button v-if="canManageAnnouncements" text @click="openAnnouncement(row)">编辑</el-button><el-button v-if="canManageAnnouncements" text type="danger" @click="deleteAnnouncement(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
          <section class="panel">
            <div class="panel-title-row"><h2>信息摘要</h2><span class="muted-text">运营大屏同步展示已发布信息</span></div>
            <div class="announcement-strip">
              <article v-for="row in publishedAnnouncements" :key="'ann-card-' + row.title" class="announcement-row" @click="viewAnnouncement(row)">
                <div><strong>{{ row.title }}</strong><span>{{ row.summary }}</span></div><el-tag v-if="row.pinned" type="warning" size="small">置顶</el-tag>
              </article>
            </div>
          </section>
        </section>

        <section v-if="active==='globalPopups'" class="announcement-page">
          <div class="screen-title">
            <div><h1>弹窗管理</h1><p>面向全员或指定范围发布强提醒，支持确认统计和停用</p></div>
            <el-button v-if="canManageGlobalPopups" type="primary" @click="openGlobalPopup()">新增弹窗</el-button>
          </div>
          <section class="panel announcement-admin-panel">
            <el-table :data="globalPopups" stripe>
              <el-table-column prop="title" label="弹窗标题" min-width="240" show-overflow-tooltip />
              <el-table-column prop="level" label="级别" width="90">
                <template #default="{row}"><el-tag :type="row.level==='紧急' ? 'danger' : row.level==='重要' ? 'warning' : 'info'">{{ row.level }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="receiveScope" label="接收范围" width="105" />
              <el-table-column prop="repeatMode" label="重复" width="90">
                <template #default="{row}">{{ row.repeatMode === 'daily' ? '每日' : '一次' }}</template>
              </el-table-column>
              <el-table-column label="附件" width="90">
                <template #default="{row}"><el-tag v-if="row.attachmentUrl" size="small">有</el-tag><span v-else class="muted-text">无</span></template>
              </el-table-column>
              <el-table-column prop="effectiveAt" label="生效时间" width="150" />
              <el-table-column prop="expireAt" label="失效时间" width="150"><template #default="{row}">{{ row.expireAt || '不限' }}</template></el-table-column>
              <el-table-column prop="status" label="状态" width="95">
                <template #default="{row}"><el-tag :type="row.status==='已发布' ? 'success' : row.status==='已停用' ? 'info' : 'warning'">{{ row.status }}</el-tag></template>
              </el-table-column>
              <el-table-column label="确认情况" width="130">
                <template #default="{row}">{{ row.confirmedCount || 0 }} / {{ row.totalRecipients || 0 }}</template>
              </el-table-column>
              <el-table-column label="操作" width="285" fixed="right">
                <template #default="{row}">
                  <el-button text @click="viewGlobalPopupReceipts(row)">明细</el-button>
                  <el-button v-if="row.status!=='已发布'" text @click="openGlobalPopup(row)">编辑</el-button>
                  <el-button v-if="row.status!=='已发布'" text type="primary" @click="publishGlobalPopup(row)">发布</el-button>
                  <el-button v-if="row.status==='已发布'" text type="warning" @click="stopGlobalPopup(row)">停用</el-button>
                  <el-button v-if="row.status!=='已发布'" text type="danger" @click="deleteGlobalPopup(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </section>
        </section>

        <section v-if="false && active==='crmWorkbench'" class="opportunity-page">
          <div class="screen-title"><div><h1>电销行动工作台</h1><p>只展示今日待跟、高意向、待报价和合同谈判事项，全部统计来自数据库</p></div><el-button v-if="can('crm:create')" type="primary" @click="openCrmCustomer('private')">新增私域客户</el-button></div>
          <div class="metric-grid opportunity-metrics">
            <div class="metric"><label>私域客户</label><b>{{ crmCustomerStats.privateTotal }}</b></div>
            <div class="metric"><label>公海客户</label><b>{{ crmCustomerStats.publicTotal }}</b></div>
            <div class="metric warn"><label>今日/逾期待跟</label><b>{{ crmCustomerStats.todayFollow }}</b></div>
            <div class="metric"><label>高意向客户</label><b>{{ crmCustomerStats.highIntent }}</b></div>
            <div class="metric warn"><label>超期未成交</label><b>{{ crmCustomerStats.overdueRelease }}</b></div>
            <div class="metric"><label>跟进中商机</label><b>{{ opportunityStats.active }}</b></div>
          </div>
          <section class="panel opportunity-flow-panel">
            <div class="panel-title-row"><h2>电销转化流程</h2><span class="muted-text">公海领取、私域跟进、创建商机、成交后转项目/合同</span></div>
            <div class="opportunity-flow">
              <article><strong>公海客户池</strong><span>批量沉淀未分配客户，支持销售领取到私域。</span></article>
              <article><strong>私域客户档案</strong><span>维护客户档案、意向标签、下次跟进日期和沟通备注。</span></article>
              <article><strong>商机跟踪</strong><span>从私域客户档案转入，跟踪报价、合同、实施全过程。</span></article>
            </div>
          </section>
          <section class="panel opportunity-follow-panel">
            <div class="panel-title-row"><h2>今日行动</h2><span class="muted-text">工作台只呈现需要推进的事项，客户全量档案维护在私域客户档案中完成</span></div>
            <div class="report-chart-grid">
              <article>
                <h3>今日/逾期待跟客户</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in crmTodayFollowRows" :key="'today-crm-' + row.id" @click="openCrmCustomer('private', row)"><strong>{{ row.customerName }}</strong><span>{{ row.contactName || '未填联系人' }} · {{ row.nextFollowDate }}</span></div>
                  <div v-if="!crmTodayFollowRows.length" class="muted-text">暂无待跟客户</div>
                </div>
              </article>
              <article>
                <h3>高意向客户</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in crmHighIntentRows" :key="'intent-crm-' + row.id" @click="openOpportunity({ crmCustomerId: row.id, sourceCustomerPool: row.poolType || 'private', customer: row.customerName, contact: row.contactName, phone: row.contactPhone, type: (Array.isArray(row.serviceInterest) ? row.serviceInterest.join(',') : (row.serviceInterest || '认证')), title: row.customerName + '-' + (Array.isArray(row.serviceInterest) ? row.serviceInterest.join(',') : (row.serviceInterest || '业务咨询')), source: row.source || '私域客户', owner: row.ownerName || user?.real_name, customerProfile: row })"><strong>{{ row.customerName }}</strong><span>{{ row.serviceInterest || '未填意向业务' }} · {{ row.customerLevel }}</span></div>
                  <div v-if="!crmHighIntentRows.length" class="muted-text">暂无高意向客户</div>
                </div>
              </article>
              <article>
                <h3>待报价商机</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in opportunityQuoteRows" :key="'quote-op-' + row.id" @click="openOpportunity(row)"><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.stage }}</span></div>
                  <div v-if="!opportunityQuoteRows.length" class="muted-text">暂无待报价商机</div>
                </div>
              </article>
              <article>
                <h3>合同谈判商机</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in opportunityNegotiationRows" :key="'nego-op-' + row.id" @click="openOpportunity(row)"><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ money(row.amount) }}</span></div>
                  <div v-if="!opportunityNegotiationRows.length" class="muted-text">暂无合同谈判商机</div>
                </div>
              </article>
              <article>
                <h3>超期未成交客户</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in crmOverdueReleaseRows" :key="'overdue-crm-' + row.id" @click="openReleaseCrmCustomer(row)"><strong>{{ row.customerName }}</strong><span>私域 {{ row.privateHeldDays || 0 }} 天 · 点击释放</span></div>
                  <div v-if="!crmOverdueReleaseRows.length" class="muted-text">暂无超期客户</div>
                </div>
              </article>
            </div>
          </section>
        </section>

        <section v-if="active==='privateCustomers'" class="opportunity-page private-archive-page">
          <div v-if="crmTimeoutWarningVisible" style="margin-bottom:12px">
            <el-alert v-for="w in crmTimeoutWarnings" :key="w.id" :title="'客户【' + w.customerName + '】将在' + w.daysLeft + '天后到达转公海时间（' + w.releaseAt + '），请及时跟进'"
              type="warning" show-icon :closable="true" @close="acknowledgeTimeoutWarning(w.id)"
              style="margin-bottom:8px" />
          </div>
          <div class="screen-title private-archive-title"><div><h1>私域客户档案</h1><p>沉淀客户关系资产，AI 识别需求与成交机会</p></div><div class="title-actions"><el-button v-if="can('crm:update')" @click="autoReleaseOverdueCustomers">自动释放</el-button><el-button @click="openCrmImport">导入客户</el-button><el-button v-if="can('crm:create')" type="primary" @click="openCrmCustomer('private')">新增客户</el-button></div></div>

          <div class="private-archive-kpis">
            <article :class="{active:crmPrivateFilterStats.active==='all'}" @click="crmPrivateFilterStats.select('all')"><span class="kpi-icon blue">客</span><div><label>私域客户总数</label><b>{{ crmCustomerStats.privateTotal || privateCustomers.length || 0 }}</b></div></article>
            <article :class="{active:crmPrivateFilterStats.active==='high'}" @click="crmPrivateFilterStats.select('high')"><span class="kpi-icon orange">高</span><div><label>高意向客户</label><b>{{ crmCustomerStats.highIntent || 0 }}</b></div></article>
            <article :class="{active:crmPrivateFilterStats.active==='new'}" @click="crmPrivateFilterStats.select('new')"><span class="kpi-icon cyan">新</span><div><label>本周新增</label><b>{{ privateCustomers.filter(row => row.createdAt && new Date(row.createdAt).getTime() >= Date.now() - 604800000).length }}</b></div></article>
            <article :class="{active:crmPrivateFilterStats.active==='follow'}" @click="crmPrivateFilterStats.select('follow')"><span class="kpi-icon blue">跟</span><div><label>今日及逾期待跟</label><b>{{ crmCustomerStats.todayFollow || 0 }}</b></div></article>
            <article :class="{active:crmPrivateFilterStats.active==='amount'}" @click="crmPrivateFilterStats.select('amount')"><span class="kpi-icon purple">额</span><div><label>预计成交额</label><b>{{ money(customerProfileMetrics.amount || 0) }}</b></div></article>
          </div>

          <div class="private-archive-workspace">
            <section class="panel private-archive-list-panel">
              <div class="private-list-head">
                <div class="private-list-heading"><h2>客户档案列表</h2><span>当前展示 {{ crmPrivateFilterStats.filteredTotal }} / {{ privateCustomers.length }} 条</span></div>
                <div class="private-list-search"><el-input v-model="crmCustomerKeyword" placeholder="搜索客户名称、联系人、电话或标签" clearable @keyup.enter="loadCrmCustomers('private')" /><el-button type="primary" @click="loadCrmCustomers('private')">搜索</el-button></div>
              </div>
              <div class="private-filter-bar">
                <div class="private-filter-segments"><el-button :type="!crmPrivateMarkerColor ? 'primary' : ''" @click="crmPrivateMarkerColor=''; loadCrmCustomers('private')">全部客户</el-button><el-button :type="crmPrivateMarkerColor==='high' ? 'primary' : ''" @click="crmPrivateMarkerColor='high'; loadCrmCustomers('private')">高意向</el-button><el-button :type="crmPrivateMarkerColor==='middle' ? 'primary' : ''" @click="crmPrivateMarkerColor='middle'; loadCrmCustomers('private')">重点培育</el-button><el-button :type="crmPrivateMarkerColor==='low' ? 'primary' : ''" @click="crmPrivateMarkerColor='low'; loadCrmCustomers('private')">沉睡唤醒</el-button></div>
                <details class="private-advanced-filter"><summary>高级筛选 <span>{{ crmPrivateFilterSummary }}</span></summary><div class="crm-private-filter-row"><el-date-picker v-model="crmPrivateCreatedRange" type="daterange" range-separator="至" start-placeholder="录入开始" end-placeholder="录入结束" value-format="YYYY-MM-DD" /><el-date-picker v-model="crmPrivateReleaseRange" type="daterange" range-separator="至" start-placeholder="转公海开始" end-placeholder="转公海结束" value-format="YYYY-MM-DD" /><el-select v-model="crmPrivateCommunicationStatus" placeholder="沟通状态" clearable><el-option v-for="item in crmCommunicationStatusOptions" :key="item" :label="item" :value="item" /></el-select><el-button-group><el-button @click="setCrmPrivateReleaseDue('3days')">3天内转公海</el-button><el-button @click="setCrmPrivateReleaseDue('7days')">7天内转公海</el-button><el-button type="danger" @click="setCrmPrivateReleaseDue('overdue')">已超期</el-button></el-button-group><el-button type="primary" @click="loadCrmCustomers('private')">查询</el-button><el-button @click="resetCrmPrivateFilters">重置</el-button></div></details>
              </div>
              <el-table class="private-archive-table" :data="crmPrivatePagedRows" stripe height="clamp(520px, calc(100vh - 360px), 760px)" @row-click="row => openCrmCustomer('private', row)">
                <el-table-column prop="customerName" label="客户名称" min-width="180" fixed="left" show-overflow-tooltip><template #default="{row}"><strong class="private-customer-name">{{ row.customerName }}</strong></template></el-table-column>
                <el-table-column prop="contactName" label="联系人" width="90" />
                <el-table-column prop="contactPhone" label="联系电话" width="130"><template #default="{row}"><span class="private-contact-phone">{{ row.contactPhone || row.phone || '-' }}</span></template></el-table-column>
                <el-table-column prop="source" label="客户来源" width="100" show-overflow-tooltip />
                <el-table-column label="需求标签" min-width="160"><template #default="{row}"><div class="private-demand-tags"><el-tag v-for="tag in (Array.isArray(row.serviceInterest) ? row.serviceInterest : [row.serviceInterest]).filter(Boolean).slice(0,2)" :key="tag" size="small">{{ tag }}</el-tag></div></template></el-table-column>
                <el-table-column label="意向等级" width="100"><template #default="{row}"><span :class="['crm-intent-box', row.markerColor || 'middle']">{{ crmMarkerColorOptions.find(item => item.value === (row.markerColor || 'middle'))?.label || '中意向' }}</span></template></el-table-column>
                <el-table-column label="最近互动" width="130"><template #default="{row}"><div class="private-interaction"><strong>{{ row.latestCommunicationTime || row.lastFollowAt || '-' }}</strong><span>{{ row.latestCommunicationMethod || row.communicationStatus || '' }}</span></div></template></el-table-column>
                <el-table-column prop="ownerName" label="负责人" width="88"><template #default="{row}">{{ row.ownerName || row.createdByName || '-' }}</template></el-table-column>
                <el-table-column label="下一步动作" min-width="300" fixed="right"><template #default="{row}"><div class="private-next-action" @click.stop><div class="private-action-buttons"><el-button size="small" @click="openCrmCustomer('private', row)">持续跟进</el-button><el-button v-if="opportunities.some(item => String(item.crmCustomerId) === String(row.id) && !item.archived)" size="small" type="success" @click="openOpportunity(opportunities.find(item => String(item.crmCustomerId) === String(row.id) && !item.archived))">查看商机</el-button><el-button v-else-if="can('opportunities:create')" size="small" type="primary" @click="openOpportunity({ crmCustomerId: row.id, sourceCustomerPool: row.poolType || 'private', customer: row.customerName, contact: row.contactName, phone: row.contactPhone, type: (Array.isArray(row.serviceInterest) ? row.serviceInterest.join(',') : (row.serviceInterest || '认证')), title: row.customerName + '-' + (Array.isArray(row.serviceInterest) ? row.serviceInterest.join(',') : (row.serviceInterest || '业务咨询')), source: row.source || '私域客户', owner: row.ownerName || user?.real_name, customerProfile: row })">转商机</el-button><el-button v-if="can('crm:update')" size="small" type="warning" plain @click="openReleaseCrmCustomer(row)">转公海</el-button></div><small v-if="row.markerColor==='high'">高意向客户，建议补齐预算与决策人后转商机</small><small v-else-if="row.releaseAt && row.releaseAt < new Date().toISOString().slice(0,10)">已超过释放日期，建议确认后转公海</small><small v-else>建议持续跟进并更新下一次联系时间</small></div></template></el-table-column>
              </el-table>
              <div class="private-table-foot private-pagination">
                <span>第 {{ (crmPrivatePage - 1) * crmPrivatePageSize + 1 }}-{{ Math.min(crmPrivatePage * crmPrivatePageSize, crmPrivateDisplayTotal) }} 条，共 {{ crmPrivateDisplayTotal }} 条</span>
                <el-pagination background layout="prev, pager, next, sizes" :current-page="crmPrivatePage" :page-size="crmPrivatePageSize" :page-sizes="[10, 20, 50, 100]" :total="crmPrivateDisplayTotal" @current-change="handleCrmPrivatePageChange" @size-change="handleCrmPrivatePageSizeChange" />
              </div>
            </section>
            <button type="button" class="private-profile-drawer-tab" @click="selectMenu('customerProfiles')"><span>⚙</span><b>客户画像</b></button>
          </div>

          <div class="private-archive-insights">
            <section class="panel"><div class="panel-title-row"><h2>客户分层分布</h2><span class="muted-text">按真实意向标记统计</span></div><div class="private-level-chart"><div class="private-level-donut"><strong>{{ privateCustomers.length }}</strong><span>客户总数</span></div><div class="private-level-legend"><span><i class="high"></i>高意向 {{ privateCustomers.filter(row => row.markerColor==='high').length }}</span><span><i class="middle"></i>重点培育 {{ privateCustomers.filter(row => row.markerColor==='middle').length }}</span><span><i class="low"></i>低意向 {{ privateCustomers.filter(row => row.markerColor==='low').length }}</span></div></div></section>
            <section class="panel"><div class="panel-title-row"><h2>客户来源分布</h2><span class="muted-text">当前私域客户来源</span></div><div class="private-source-bars"><article v-for="source in ['电话营销','客户转介绍','公海捞回','官网咨询']" :key="source"><label>{{ source }}</label><div><i :style="{width: Math.max(8, privateCustomers.length ? privateCustomers.filter(row => row.source===source).length / privateCustomers.length * 100 : 0) + '%'}"></i></div><b>{{ privateCustomers.filter(row => row.source===source).length }}</b></article></div></section>
            <section class="panel"><div class="panel-title-row"><h2>今日跟进提醒</h2><el-button text @click="selectMenu('crmWorkbench')">查看更多</el-button></div><div class="private-reminder-list"><article v-for="row in crmTodayFollowRows.slice(0,5)" :key="'private-reminder-' + row.id" @click="openCrmCustomer('private', row)"><time>{{ row.nextFollowDate || '今天' }}</time><div><strong>{{ row.customerName }}</strong><span>{{ row.contactName || '联系人待补' }} · {{ row.communicationStatus || '待跟进' }}</span></div><el-tag size="small" type="warning">待进行</el-tag></article><el-empty v-if="!crmTodayFollowRows.length" description="今日暂无待跟客户" /></div></section>
          </div>
        </section>

        <section v-if="active==='publicCustomers'" class="opportunity-page">
          <template v-if="!crmPublicCustomerDetail">
            <div class="screen-title"><div><h1>公海客户池</h1><p>未分配、释放或待开发客户，领取后进入个人私域客户档案；每日认领上限50条</p></div><div><span style="margin-right:12px;color:#666;font-size:14px">今日已认领：{{ crmTodayClaimCount }}/{{ crmDailyClaimMax }}</span><el-button @click="openCrmImport">导入客户</el-button><el-button type="primary" @click="openCrmCustomer('public')">新增公海客户</el-button></div></div>
            <div class="toolbar project-toolbar">
              <el-input v-model="crmCustomerKeyword" placeholder="搜索公司名称、联系人、联系电话" clearable style="width:220px" />
              <el-select v-model="crmPublicFilterServiceInterest" placeholder="认证项目" clearable style="width:180px"><el-option v-for="item in crmServiceInterestOptions" :key="item" :label="item" :value="item" /></el-select>
              <el-select v-model="crmPublicFilterCustomerLevel" placeholder="重要程度" clearable style="width:130px"><el-option label="高意向" value="高意向" /><el-option label="中意向" value="中意向" /><el-option label="低意向" value="低意向" /></el-select>
              <el-input v-model="crmPublicFilterPublicDaysMin" placeholder="公海天数≥" clearable style="width:120px" type="number" />
              <el-input v-model="crmPublicFilterPublicDaysMax" placeholder="公海天数≤" clearable style="width:120px" type="number" />
              <el-input v-model="crmPublicFilterPrevOwner" placeholder="前业务员" clearable style="width:130px" />
              <el-button-group><el-button :type="crmPublicViewMode==='list'?'primary':''" @click="crmPublicViewMode='list'">列表</el-button><el-button :type="crmPublicViewMode==='card'?'primary':''" @click="crmPublicViewMode='card'">卡片</el-button></el-button-group>
              <el-button type="primary" @click="loadCrmCustomers('public')">查询</el-button>
            </div>
            <template v-if="crmPublicViewMode==='list'">
            <el-table class="project-ledger-table crm-public-table" :data="pagedRows('publicCustomers', publicCustomers)" stripe height="calc(100vh - 340px)" @row-click="openPublicCrmCustomerDetail">
              <el-table-column prop="customerName" label="公司名称" min-width="220" fixed="left" show-overflow-tooltip />
              <el-table-column prop="serviceInterest" label="认证项目" width="170" show-overflow-tooltip />
              <el-table-column prop="customerLevel" label="重要程度" width="100" />
              <el-table-column prop="region" label="地区" width="140" show-overflow-tooltip />
              <el-table-column prop="contactName" label="联系人" width="100" />
              <el-table-column prop="contactPhone" label="联系电话" width="140" />
              <el-table-column label="公海天数" width="100"><template #default="{row}">{{ row.publicSeaDays || '-' }}天</template></el-table-column>
              <el-table-column prop="createdAt" label="录入时间" width="140" />
              <el-table-column prop="publicSourceAt" label="转公海时间" width="140" />
              <el-table-column prop="publicSourceOwnerName" label="前业务员" width="110" />
              <el-table-column label="操作" width="210" fixed="right"><template #default="{row}"><el-button text type="primary" @click.stop="claimCrmCustomer(row)">领取</el-button><el-button v-if="isSystemAdmin || hasRole('super_admin') || hasRole('operation_manager') || hasRole('investment_manager')" text @click.stop="openAssignCrmCustomer(row)">分配</el-button><el-button v-if="isSystemAdmin" text type="danger" @click.stop="openCrmDelete(row)">删除</el-button></template></el-table-column>
            </el-table>          <div class="table-pagination-bar desktop-only" v-if="tableTotal(publicCustomers) > 0">
            <el-pagination background layout="total, sizes, prev, pager, next" :current-page="tablePage('publicCustomers').page" :page-size="tablePage('publicCustomers').pageSize" :page-sizes="[10, 20, 50, 100]" :total="tableTotal(publicCustomers)" @current-change="setTablePage('publicCustomers', $event)" @size-change="setTablePageSize('publicCustomers', $event)" />
          </div>
            </template>
            <template v-else>
            <div class="crm-public-card-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px;padding:16px 0;overflow-y:auto;height:calc(100vh - 340px)">
              <el-card v-for="row in pagedRows('publicCustomers', publicCustomers)" :key="row.id" shadow="hover" class="crm-public-card" style="cursor:pointer" @click="openPublicCrmCustomerDetail(row)">
                <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:8px">
                  <strong style="font-size:15px">{{ row.customerName }}</strong>
                  <el-tag :type="row.customerLevel==='高意向'?'danger':row.customerLevel==='中意向'?'warning':'info'" size="small">{{ row.customerLevel || '中意向' }}</el-tag>
                </div>
                <div style="color:#666;font-size:13px;line-height:1.8">
                  <div>认证项目：{{ row.serviceInterest || '-' }}</div>
                  <div>联系人：{{ row.contactName || '-' }} · {{ row.contactPhone || '-' }}</div>
                  <div>公海天数：{{ row.publicSeaDays || '-' }}天 · 前业务员：{{ row.publicSourceOwnerName || '-' }}</div>
                </div>
                <div style="margin-top:12px;display:flex;gap:8px">
                  <el-button size="small" type="primary" @click.stop="claimCrmCustomer(row)">领取</el-button>
                  <el-button v-if="isSystemAdmin || hasRole('super_admin') || hasRole('operation_manager') || hasRole('investment_manager')" size="small" @click.stop="openAssignCrmCustomer(row)">分配</el-button>
                  <el-button v-if="isSystemAdmin" size="small" type="danger" @click.stop="openCrmDelete(row)">删除</el-button>
                </div>
              </el-card>
            </div>
<!-- card-view-public-pagination-marker -->
              <div class="table-pagination-bar desktop-only" v-if="tableTotal(publicCustomers) > 0">
                <el-pagination background layout="total, sizes, prev, pager, next" :current-page="tablePage('publicCustomers').page" :page-size="tablePage('publicCustomers').pageSize" :page-sizes="[10, 20, 50, 100]" :total="tableTotal(publicCustomers)" @current-change="setTablePage('publicCustomers', $event)" @size-change="setTablePageSize('publicCustomers', $event)" />
              </div>
            </template>
          </template>

          <template v-else>
            <section class="crm-public-detail-head">
              <div><h1>{{ crmPublicCustomerDetail.customerName }}</h1><span>公海客户</span></div>
              <div><el-button @click="closePublicCrmCustomerDetail">返回公海客户池</el-button><el-button type="primary" @click="claimCrmCustomer(crmPublicCustomerDetail)">领取客户</el-button><el-button v-if="isSystemAdmin" type="danger" @click="openCrmDelete(crmPublicCustomerDetail)">删除</el-button></div>
            </section>
            <section class="crm-public-info-card">
              <h2>基础信息</h2>
              <div class="crm-public-info-grid">
                <article><label>公司名称</label><strong>{{ crmPublicCustomerDetail.customerName || '-' }}</strong></article>
                <article><label>认证项目</label><strong>{{ crmPublicCustomerDetail.serviceInterest || '-' }}</strong></article>
                <article><label>重要程度</label><strong>{{ crmPublicCustomerDetail.customerLevel || '-' }}</strong></article>
                <article><label>地区</label><strong>{{ crmPublicCustomerDetail.region || '-' }}</strong></article>
                <article><label>联系人</label><strong>{{ crmPublicCustomerDetail.contactName || '-' }}</strong></article>
                <article><label>联系电话</label><strong>{{ crmPublicCustomerDetail.contactPhone || '-' }}</strong></article>
                <article><label>公海天数</label><strong>{{ crmPublicCustomerDetail.publicSeaDays || '-' }}天</strong></article>
                <article><label>前业务员</label><strong>{{ crmPublicCustomerDetail.publicSourceOwnerName || '-' }}</strong></article>
                <article><label>录入时间</label><strong>{{ crmPublicCustomerDetail.createdAt || '-' }}</strong></article>
                <article><label>转公海时间</label><strong>{{ crmPublicCustomerDetail.publicSourceAt || '-' }}</strong></article>
                <article><label>录入人</label><strong>{{ crmPublicCustomerDetail.createdByName || '-' }}</strong></article>
                <article><label>当前权限</label><strong>系统登记用户可查看</strong></article>
              </div>
            </section>
            <section class="crm-public-record-card">
              <div class="crm-public-record-head"><div><h2>沟通记录</h2><p>记录可无限次新增；登记人和记录时间由系统自动生成，提交后不可修改。</p></div></div>
              <div class="crm-public-record-form">
                <div class="crm-public-form-meta"><span>登记人：<strong>{{ user?.real_name || user?.username }}</strong></span><span>记录时间：<strong>提交时自动生成</strong></span></div>
                <el-input v-model="crmPublicCommunicationContent" type="textarea" :rows="4" placeholder="请输入本次沟通内容" />
                <div class="crm-public-form-actions"><el-button @click="crmPublicCommunicationContent=''">清空</el-button><el-button type="primary" @click="submitPublicCommunicationRecord">提交记录</el-button></div>
              </div>
              <div class="crm-public-record-list">
                <el-collapse v-if="crmCommunicationRecords.length">
                  <el-collapse-item v-for="row in crmCommunicationRecords" :key="row.id" :name="row.id">
                    <template #title><div class="crm-public-record-title"><strong>{{ crmPublicCustomerDetail.customerName }}</strong><span>{{ row.operatorName || '未知登记人' }} · {{ row.communicationTime || row.createdAt }}</span></div></template>
                    <div class="crm-public-record-body">{{ row.content }}</div>
                  </el-collapse-item>
                </el-collapse>
                <el-empty v-else description="暂无沟通记录" />
              </div>
            </section>
          </template>
        </section>

        <section v-if="active==='publicCustomersTyy'" class="opportunity-page">
          <template v-if="!crmTyyPublicCustomerDetail">
            <div class="screen-title crm-tyy-title"><div><h1>公海客户池（天衣云）</h1><p>天衣云同步客户数据，可认领至私域；每日认领上限50条</p></div><div><span class="crm-tyy-claim">今日已认领：<strong>{{ crmTyyTodayClaimCount }}/{{ crmTyyDailyClaimMax }}</strong></span><el-upload :http-request="uploadTyyExcel" accept=".xlsx,.xls" :show-file-list="false"><el-button>导入天衣云数据</el-button></el-upload><el-button type="primary" @click="openCrmCustomer('public')">新增客户</el-button></div></div>
            <div class="crm-tyy-tiles">
              <button v-for="tile in crmTyyLevelTiles" :key="tile.label" class="crm-tyy-tile" :class="['is-' + tile.tone, { active: crmTyyFilterCustomerLevel === tile.value || (!crmTyyFilterCustomerLevel && !tile.value) }]" @click="setTyyLevelFilter(tile.value)">
                <span><em></em>{{ tile.label }}</span>
                <strong>{{ Number(tile.count || 0).toLocaleString('zh-CN') }}</strong>
                <small>{{ tile.desc }}</small>
              </button>
            </div>
            <div class="toolbar project-toolbar crm-tyy-filter">
              <div class="crm-tyy-filter-main">
                <el-input v-model="crmTyyKeyword" placeholder="公司名称、联系人、联系电话" clearable />
                <el-select v-model="crmTyyFilterServiceInterest" placeholder="认证项目" clearable filterable><el-option v-for="item in crmServiceInterestOptions" :key="item" :label="item" :value="item" /></el-select>
                <el-select v-model="crmTyyFilterCustomerLevel" placeholder="重要程度" clearable><el-option label="高意向" value="高意向" /><el-option label="中意向" value="中意向" /><el-option label="低意向" value="低意向" /><el-option label="无等级" value="无等级" /></el-select>
                <el-input v-model="crmTyyFilterPrevOwner" placeholder="前业务员" clearable />
                <el-button type="primary" @click="loadTyyCustomers(true)">查询</el-button>
                <el-button @click="resetTyyFilters">重置</el-button>
                <el-button @click="crmTyyMoreFilters=!crmTyyMoreFilters">{{ crmTyyMoreFilters ? '收起筛选' : '更多筛选' }}</el-button>
              </div>
              <div v-if="crmTyyMoreFilters" class="crm-tyy-filter-more">
                <el-date-picker v-model="crmTyyFilterPublicSourceStart" type="date" value-format="YYYY-MM-DD" placeholder="进入公海开始" />
                <el-date-picker v-model="crmTyyFilterPublicSourceEnd" type="date" value-format="YYYY-MM-DD" placeholder="进入公海结束" />
                <el-date-picker v-model="crmTyyFilterCreatedStart" type="date" value-format="YYYY-MM-DD" placeholder="建立开始" />
                <el-date-picker v-model="crmTyyFilterCreatedEnd" type="date" value-format="YYYY-MM-DD" placeholder="建立结束" />
                <el-select v-model="crmTyyFilterPublicDays" placeholder="公海天数" clearable><el-option label="0-30天" value="0-30" /><el-option label="31-90天" value="31-90" /><el-option label="90天以上" value="90+" /></el-select>
                <el-select v-model="crmTyyFilterPhoneState" placeholder="电话状态" clearable><el-option label="有联系电话" value="has" /><el-option label="无联系电话" value="missing" /></el-select>
                <el-select v-model="crmTyyFilterSource" placeholder="来源" clearable><el-option label="天衣云导入" value="天衣云" /><el-option label="Excel导入" value="Excel导入" /><el-option label="手工新增" value="手工" /></el-select>
                <el-select v-model="crmTyySortBy" placeholder="排序"><el-option label="进入公海时间" value="publicSourceAt" /><el-option label="建立时间" value="createdAt" /><el-option label="公海天数" value="publicDays" /><el-option label="最近更新" value="updatedAt" /></el-select>
              </div>
            </div>
            <div class="crm-tyy-table-card">
              <div class="crm-tyy-table-head"><div>当前筛选 <strong>{{ crmTyyTotal }}</strong> 条</div><div>每页 {{ crmTyyPageSize }} 条</div></div>
            <el-table v-loading="crmTyyLoading" class="project-ledger-table crm-public-table crm-tyy-table" :data="crmTyyCustomers" stripe height="calc(100vh - 430px)" @row-click="openTyyCustomerDetail">
              <el-table-column prop="customerName" label="公司名称" min-width="240" fixed="left" show-overflow-tooltip />
              <el-table-column prop="serviceInterest" label="认证项目" width="180" show-overflow-tooltip />
              <el-table-column label="重要程度" width="100"><template #default="{row}"><span class="crm-tyy-level" :class="{'is-high': row.customerLevel==='高意向', 'is-mid': row.customerLevel==='中意向', 'is-low': row.customerLevel==='低意向'}">{{ row.customerLevel || '无等级' }}</span></template></el-table-column>
              <el-table-column prop="contactName" label="联系人" width="110" />
              <el-table-column prop="contactPhone" label="联系电话" width="150" />
              <el-table-column label="公海天数" width="100"><template #default="{row}">{{ row.publicSeaDays || '-' }}天</template></el-table-column>
              <el-table-column prop="publicSourceOwnerName" label="前业务员" width="110" />
              <el-table-column prop="createdAt" label="建立时间" width="140" />
              <el-table-column prop="publicSourceAt" label="进入公海时间" width="150" />
              <el-table-column label="操作" width="160" fixed="right"><template #default="{row}"><el-button text type="primary" @click.stop="claimTyyCustomer(row)">认领</el-button><el-button v-if="isSystemAdmin || hasRole('super_admin') || hasRole('operation_manager') || hasRole('investment_manager')" text @click.stop="openAssignCrmCustomer(row)">分配</el-button></template></el-table-column>
            </el-table>
              <div class="crm-tyy-pagination">
                <span>第 {{ crmTyyTotal ? ((crmTyyPage - 1) * crmTyyPageSize + 1) : 0 }}-{{ Math.min(crmTyyPage * crmTyyPageSize, crmTyyTotal) }} 条，共 {{ crmTyyTotal }} 条</span>
                <el-pagination background layout="prev, pager, next, sizes" :current-page="crmTyyPage" :page-size="crmTyyPageSize" :page-sizes="[10,20,50,100,200]" :total="crmTyyTotal" @current-change="handleTyyPageChange" @size-change="handleTyyPageSizeChange" />
              </div>
            </div>
          </template>
          <template v-else>
            <section class="crm-public-detail-head">
              <div><h1>{{ crmTyyPublicCustomerDetail.customerName }}</h1><span>天衣云公海客户</span></div>
              <div><el-button @click="closeTyyCustomerDetail">返回天衣云公海</el-button><el-button type="primary" @click="claimTyyCustomer(crmTyyPublicCustomerDetail)">认领客户</el-button></div>
            </section>
            <section class="crm-public-info-card">
              <h2>基础信息</h2>
              <div class="crm-public-info-grid">
                <article><label>公司名称</label><strong>{{ crmTyyPublicCustomerDetail.customerName || '-' }}</strong></article>
                <article><label>认证项目</label><strong>{{ crmTyyPublicCustomerDetail.serviceInterest || '-' }}</strong></article>
                <article><label>重要程度</label><strong>{{ crmTyyPublicCustomerDetail.customerLevel || '-' }}</strong></article>
                <article><label>联系人</label><strong>{{ crmTyyPublicCustomerDetail.contactName || '-' }}</strong></article>
                <article><label>联系电话</label><strong>{{ crmTyyPublicCustomerDetail.contactPhone || '-' }}</strong></article>
                <article><label>公海天数</label><strong>{{ crmTyyPublicCustomerDetail.publicSeaDays || '-' }}天</strong></article>
                <article><label>前业务员</label><strong>{{ crmTyyPublicCustomerDetail.publicSourceOwnerName || '-' }}</strong></article>
                <article><label>建立时间</label><strong>{{ crmTyyPublicCustomerDetail.createdAt || '-' }}</strong></article>
                <article><label>进入公海时间</label><strong>{{ crmTyyPublicCustomerDetail.publicSourceAt || '-' }}</strong></article>
                <article><label>录入人</label><strong>{{ crmTyyPublicCustomerDetail.createdByName || '-' }}</strong></article>
                <article><label>保护期</label><strong>{{ crmTyyPublicCustomerDetail.protectedUntil || '无' }}</strong></article>
              </div>
            </section>
            <section class="crm-public-record-card">
              <div class="crm-public-record-head"><div><h2>沟通记录</h2><p>记录可无限次新增；登记人和记录时间由系统自动生成</p></div></div>
              <div class="crm-public-record-form">
                <div class="crm-public-form-meta"><span>登记人：<strong>{{ user?.real_name || user?.username }}</strong></span><span>记录时间：<strong>提交时自动生成</strong></span></div>
                <el-input v-model="crmTyyCommunicationContent" type="textarea" :rows="4" placeholder="请输入本次沟通内容" />
                <div class="crm-public-form-actions"><el-button @click="crmTyyCommunicationContent=''">清空</el-button><el-button type="primary" @click="submitTyyCommunicationRecord">提交记录</el-button></div>
              </div>
              <div class="crm-public-record-list">
                <el-collapse v-if="crmTyyCommunicationRecords.length">
                  <el-collapse-item v-for="row in crmTyyCommunicationRecords" :key="row.id" :name="row.id">
                    <template #title><div class="crm-public-record-title"><strong>{{ crmTyyPublicCustomerDetail.customerName }}</strong><span>{{ row.operatorName || '未知登记人' }} · {{ row.communicationTime || row.createdAt }}</span></div></template>
                    <div class="crm-public-record-body">{{ row.content }}</div>
                  </el-collapse-item>
                </el-collapse>
                <el-empty v-else description="暂无沟通记录" />
              </div>
            </section>
          </template>
        </section>

        <section v-if="active==='customerProfiles'" class="opportunity-page customer-profile-page">
          <div class="screen-title module-title">
            <div>
              <h1>客户画像</h1>
              <p>基于私域客户档案的实际需求、价格敏感度、时间节点和决策人，形成五维画像、AI判断和跟进策略。</p>
            </div>
            <div class="title-actions">
              <el-button :loading="customerProfileLoading" :disabled="customerAiLoading" @click="loadCustomerProfiles">刷新数据</el-button>
              <el-button type="primary" :loading="customerAiLoading" :disabled="customerProfileLoading" @click="generateCustomerProfileActionPlan">生成智能画像</el-button>
            </div>
          </div>

          <input id="customer-profile-step-identify" class="customer-profile-step-toggle" type="radio" name="customer-profile-step" checked>
          <input id="customer-profile-step-ai" class="customer-profile-step-toggle" type="radio" name="customer-profile-step">
          <input id="customer-profile-step-marketing" class="customer-profile-step-toggle" type="radio" name="customer-profile-step">
          <input id="customer-profile-step-review" class="customer-profile-step-toggle" type="radio" name="customer-profile-step">
          <div class="customer-profile-flow">
            <label for="customer-profile-step-identify"><strong>1. 需求画像</strong><span>五维评分、标签、基础档案</span></label>
            <label for="customer-profile-step-ai"><strong>2. AI判断</strong><span>摘要、成交判断、风险策略</span></label>
            <label for="customer-profile-step-marketing"><strong>3. AI跟进</strong><span>话术、方案、报价策略</span></label>
            <label for="customer-profile-step-review"><strong>4. 复盘沉淀</strong><span>时间线、待办、风险预警</span></label>
          </div>

          <div class="metric-grid opportunity-metrics">
            <div class="metric"><label>画像客户数</label><b>{{ customerProfileMetrics.total }}</b></div>
            <div class="metric warn"><label>高价值客户</label><b>{{ customerProfileMetrics.highValue }}</b></div>
            <div class="metric"><label>平均评分</label><b>{{ customerProfileMetrics.avgScore }}</b></div>
            <div class="metric"><label>预计金额</label><b>{{ money(customerProfileMetrics.amount) }}</b></div>
            <div class="metric danger"><label>风险客户</label><b>{{ customerProfileMetrics.risk }}</b></div>
          </div>

          <div class="toolbar module-toolbar">
            <el-input v-model="customerProfileKeyword" placeholder="搜索客户、联系人、业务类型、负责人" clearable />
            <el-button @click="customerProfileKeyword=''">重置</el-button>
            <el-tag type="info">当前选中：{{ selectedCustomerProfile?.customerName || '暂无客户' }}</el-tag>
          </div>

          <div class="customer-profile-layout">
            <section class="panel customer-profile-list-panel">
              <div class="panel-title-row"><h2>客户画像列表</h2><span class="muted-text">点击客户切换右侧画像详情</span></div>
              <div class="customer-profile-list">
                <article
                  v-for="row in pagedRows('customerProfiles', filteredCustomerProfiles)"
                  :key="row.id"
                  :class="{active: selectedCustomerProfile?.id === row.id}"
                  @click="selectCustomerProfile(row)"
                >
                  <header>
                    <strong>{{ row.customerName }}</strong>
                    <el-tag size="small" :type="row.riskLevel === '高' ? 'danger' : row.score >= 80 ? 'success' : 'warning'">{{ row.level }}</el-tag>
                  </header>
                  <p>{{ row.serviceInterest || row.latestOpportunity?.type || '业务咨询' }} · {{ row.ownerName || row.latestOpportunity?.owner || '未分配' }}</p>
                  <div class="customer-profile-card-foot">
                    <span>{{ row.demandMotives?.join('、') || '需求待识别' }}</span>
                    <span>{{ row.decisionRoles?.join('、') || '决策人待确认' }}</span>
                    <span>评分 {{ row.score }}</span>
                    <span>成交率 {{ row.probability }}%</span>
                    <span>{{ money(row.estimatedAmount || row.latestOpportunity?.amount || 0) }}</span>
                    <span>{{ row.stage }}</span>
                    <span>{{ row.contactName || '联系人待补' }} · {{ row.contactPhone || '电话待补' }}</span>
                    <span>下次跟进 {{ row.nextFollowDate || row.latestOpportunity?.nextDate || '待安排' }}</span>
                  </div>
                </article>
                <el-empty v-if="!filteredCustomerProfiles.length" description="暂无客户画像数据" />
              </div>          <div class="table-pagination-bar desktop-only" v-if="tableTotal(filteredCustomerProfiles) > 0">
            <el-pagination background layout="total, sizes, prev, pager, next" :current-page="tablePage('customerProfiles').page" :page-size="tablePage('customerProfiles').pageSize" :page-sizes="[10, 20, 50, 100]" :total="tableTotal(filteredCustomerProfiles)" @current-change="setTablePage('customerProfiles', $event)" @size-change="setTablePageSize('customerProfiles', $event)" />
          </div>
            </section>

            <section class="panel customer-profile-main-panel" v-if="selectedCustomerProfile">
              <div class="customer-profile-head">
                <div class="customer-profile-avatar">{{ selectedCustomerProfile.shortName }}</div>
                <div>
                  <h2>{{ selectedCustomerProfile.customerName }}</h2>
                  <p>{{ selectedCustomerProfile.industry || '未填写行业' }} · {{ selectedCustomerProfile.region || '未填写地区' }} · {{ selectedCustomerProfile.source || '私域客户' }}</p>
                  <div class="customer-profile-tags">
                    <el-tag v-for="tag in selectedCustomerProfile.tags" :key="tag" size="small" :type="customerProfileTagType(tag)">{{ tag }}</el-tag>
                  </div>
                </div>
              </div>
              <div class="customer-ai-status">
                <el-tag size="small" :type="selectedCustomerProfile.aiSource === 'deepseek' ? 'success' : selectedCustomerProfile.aiStatus === 'fallback' ? 'warning' : 'info'">
                  {{ selectedCustomerProfile.aiSource === 'deepseek' ? 'DeepSeek智能画像' : selectedCustomerProfile.aiStatus === 'fallback' ? 'AI失败·规则回退' : '规则画像' }}
                </el-tag>
                <span v-if="selectedCustomerProfile.aiConfidence">置信度 {{ Math.round(selectedCustomerProfile.aiConfidence * 100) }}%</span>
                <span v-if="selectedCustomerProfile.aiGeneratedAt">更新于 {{ selectedCustomerProfile.aiGeneratedAt }}</span>
              </div>
              <el-alert v-if="selectedCustomerProfile.aiStale" title="客户资料已有变化，建议重新生成智能画像" type="warning" :closable="false" show-icon />
              <el-alert v-else-if="!selectedCustomerProfile.aiEnabled && selectedCustomerProfile.aiStatus !== 'ready'" title="DeepSeek尚未启用，当前展示稳定的规则画像" type="info" :closable="false" show-icon />
              <section class="customer-ai-assessment-card">
                <div class="customer-ai-assessment-score"><b>{{ selectedCustomerProfile.score }}</b><span>综合评分</span></div>
                <div class="customer-ai-assessment-main">
                  <div class="customer-ai-assessment-title"><h3>AI综合评判</h3><el-tag type="success">{{ selectedCustomerProfile.level }}</el-tag><span>置信度 {{ Math.round(selectedCustomerProfile.aiConfidence * 100) }}%</span></div>
                  <p>{{ selectedCustomerProfile.assessmentConclusion }}</p>
                  <div class="customer-ai-signal-row"><span v-for="item in selectedCustomerProfile.positiveSignals" :key="'positive-' + item" class="positive">+ {{ item }}</span><span v-for="item in selectedCustomerProfile.riskSignals" :key="'risk-' + item" class="risk">! {{ item }}</span></div>
                  <div class="customer-ai-next-action"><b>下一步最佳行动</b><span>{{ selectedCustomerProfile.nextAction }}</span></div>
                </div>
              </section>
              <div class="customer-profile-detail-grid">
                <article><label>联系人</label><strong>{{ selectedCustomerProfile.contactName || '-' }}</strong><span>{{ selectedCustomerProfile.contactPhone || '-' }}</span></article>
                <article><label>意向业务</label><strong>{{ selectedCustomerProfile.serviceInterest || selectedCustomerProfile.latestOpportunity?.type || '-' }}</strong><span>{{ selectedCustomerProfile.demandMotives?.join('、') || '实际需求待补' }}</span></article>
                <article><label>五维评分</label><strong>{{ selectedCustomerProfile.score }} / 100</strong><span>{{ selectedCustomerProfile.level }}</span></article>
                <article><label>决策人</label><strong>{{ selectedCustomerProfile.decisionRoles?.join('、') || '待确认' }}</strong><span>成交概率 {{ selectedCustomerProfile.probability }}%</span></article>
              </div>
              <div class="customer-profile-type-board">
                <article class="customer-profile-type-card">
                  <div class="customer-profile-card-title"><label>需求画像等级</label><em>观察</em></div>
                  <strong>{{ selectedCustomerProfile.level }}</strong>
                  <span>来自私域客户档案五维评分：需求匹配、时间紧迫、需求明确、决策人、价格接受。</span>
                </article>
                <article class="customer-profile-type-card">
                  <div class="customer-profile-card-title"><label>客户实际需求</label><em>待补</em></div>
                  <strong>{{ selectedCustomerProfile.demandMotives?.join('、') || '需求待确认' }}</strong>
                  <span>推荐组合：{{ selectedCustomerProfile.certPackage || 'ISO9001基础版' }}</span>
                </article>
                <article class="customer-profile-type-card">
                  <div class="customer-profile-card-title"><label>决策点建议</label><em>收口</em></div>
                  <strong>主：{{ selectedCustomerProfile.decisionPoint?.primary || '必要性' }}</strong>
                  <div class="customer-profile-factor-list">
                    <span>主 {{ selectedCustomerProfile.decisionPoint?.primary || '必要性' }}</span>
                    <span v-for="point in selectedCustomerProfile.decisionPoint?.secondary || []" :key="'secondary-' + point">次 {{ point }}</span>
                    <span v-for="point in selectedCustomerProfile.decisionPoint?.watch || []" :key="'watch-' + point">观察 {{ point }}</span>
                  </div>
                  <span>{{ selectedCustomerProfile.decisionPoint?.reason || selectedCustomerProfile.profileType?.playbook || '补齐认证用途、预算和时间节点' }}</span>
                </article>
                <article class="customer-profile-type-card">
                  <div class="customer-profile-card-title"><label>画像风险</label><em>风险</em></div>
                  <strong>{{ selectedCustomerProfile.profileType?.blocker || selectedCustomerProfile.blocker }}</strong>
                  <span>{{ selectedCustomerProfile.profileType?.risk || selectedCustomerProfile.blocker }}</span>
                </article>
              </div>
              <div class="customer-profile-ai-grid">
                <div class="customer-profile-score">
                  <svg class="customer-profile-radar-svg" viewBox="0 0 220 220" role="img" aria-label="客户画像雷达图">
                    <polygon points="110,26 188,85 158,178 62,178 32,85" fill="#f8fafc" stroke="#d9e3ee" />
                    <polygon points="110,52 163,92 143,155 77,155 57,92" fill="none" stroke="#d9e3ee" />
                    <polygon points="110,78 139,99 127,132 93,132 81,99" fill="none" stroke="#d9e3ee" />
                    <line x1="110" y1="26" x2="110" y2="194" stroke="#d9e3ee" />
                    <line x1="32" y1="85" x2="188" y2="85" stroke="#d9e3ee" />
                    <line x1="188" y1="85" x2="62" y2="178" stroke="#d9e3ee" />
                    <line x1="158" y1="178" x2="32" y2="85" stroke="#d9e3ee" />
                    <line x1="62" y1="178" x2="110" y2="26" stroke="#d9e3ee" />
                    <polygon :points="selectedCustomerProfile.radarPoints" fill="rgba(37,99,235,.22)" stroke="#2563eb" stroke-width="3" />
                    <text x="110" y="16" text-anchor="middle">匹配</text>
                    <text x="205" y="88" text-anchor="middle">紧迫</text>
                    <text x="164" y="208" text-anchor="middle">明确</text>
                    <text x="56" y="208" text-anchor="middle">决策</text>
                    <text x="15" y="88" text-anchor="middle">价格</text>
                  </svg>
                  <div class="customer-profile-radar-caption"><b>{{ selectedCustomerProfile.score }}</b><span>综合画像评分</span></div>
                  <div class="customer-profile-radar-bars">
                    <div v-for="item in selectedCustomerProfile.radarBars" :key="item.label" class="customer-profile-barline">
                      <span>{{ item.label }}</span>
                      <div><i :style="{ width: item.value + '%' }"></i></div>
                      <span>{{ item.score || item.value }}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <div class="customer-profile-ai-card">
                    <h3>AI客户摘要</h3>
                    <p>{{ selectedCustomerProfile.aiSummary }}</p>
                  </div>
                  <div class="customer-profile-ai-card">
                    <h3>AI成交判断</h3>
                    <p>{{ selectedCustomerProfile.dealJudgement }}</p>
                  </div>
                  <div class="customer-profile-ai-card success">
                    <h3>AI跟进策略</h3>
                    <p>{{ selectedCustomerProfile.nextAction }}</p>
                  </div>
                  <div class="customer-profile-ai-card warn">
                    <h3>风险推导链</h3>
                    <p>{{ selectedCustomerProfile.riskChain }}</p>
                    <div class="customer-profile-risk-tags"><span v-for="tag in selectedCustomerProfile.riskTags" :key="tag">{{ tag }}</span></div>
                  </div>
                  <div class="customer-profile-ai-card evidence" v-if="selectedCustomerProfile.aiEvidence?.length">
                    <h3>判断依据</h3>
                    <div class="customer-ai-evidence-list">
                      <p v-for="item in selectedCustomerProfile.aiEvidence.slice(0, 6)" :key="item.code">
                        <b>{{ item.code }}</b><span>{{ item.content }}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section class="panel customer-profile-side-panel" v-if="selectedCustomerProfile">
              <div class="panel-title-row"><h2>AI营销生成器</h2></div>
              <div class="customer-profile-strategy-card">
                <strong>{{ selectedCustomerProfile.level }} · {{ selectedCustomerProfile.demandMotives?.join('、') || '需求待识别' }}</strong>
                <p>{{ selectedCustomerProfile.profileType?.nextAction || selectedCustomerProfile.nextAction }}</p>
              </div>
              <el-radio-group v-model="customerProfileScene" class="customer-profile-scenes">
                <el-radio-button label="quote">报价后跟进</el-radio-button>
                <el-radio-button label="budget">确认预算</el-radio-button>
                <el-radio-button label="material">催资料</el-radio-button>
                <el-radio-button label="contract">催合同</el-radio-button>
                <el-radio-button label="silent">沉默唤醒</el-radio-button>
                <el-radio-button label="lost">流失复联</el-radio-button>
              </el-radio-group>
              <el-select v-model="customerProfileTone" class="customer-profile-tone">
                <el-option label="稳健专业" value="稳健专业" />
                <el-option label="亲和推进" value="亲和推进" />
                <el-option label="主管介入" value="主管介入" />
              </el-select>
              <el-input v-model="customerProfileContext" type="textarea" :rows="4" placeholder="补充客户上下文，如预算、投标时间、上次沟通重点" />
              <div class="customer-profile-side-actions">
                <el-button type="primary" :loading="customerAiLoading" @click="generateCustomerProfileScript">生成话术</el-button>
                <el-button :disabled="customerAiLoading" @click="copyCustomerProfileScript">复制</el-button>
              </div>
              <div class="customer-ai-script-meta">
                <el-tag size="small" :type="customerProfileScriptSource === 'deepseek' ? 'success' : 'info'">{{ customerProfileScriptSource === 'deepseek' ? 'DeepSeek生成' : '安全回退话术' }}</el-tag>
              </div>
              <div class="customer-profile-script">{{ customerProfileScript }}</div>
              <div class="customer-profile-side-actions">
                <el-button text type="success" @click="submitCustomerAiFeedback('useful')">有帮助</el-button>
                <el-button text type="danger" @click="submitCustomerAiFeedback('not-useful')">需改进</el-button>
              </div>
              <div class="customer-assistant-divider"></div>
              <div class="panel-title-row customer-assistant-title"><h2>AI运营助手</h2><el-tag size="small" :type="customerAssistantSource === 'deepseek' ? 'success' : 'info'">{{ customerAssistantSource === 'deepseek' ? 'DeepSeek' : '规则保障' }}</el-tag></div>
              <div class="customer-assistant-messages">
                <div v-for="(msg, index) in customerAssistantMessages" :key="index" :class="['customer-assistant-message', msg.role]">{{ msg.text }}</div>
                <div v-if="customerAssistantSending" class="customer-assistant-message assistant loading">正在结合当前画像分析…</div>
              </div>
              <div class="customer-assistant-suggestions"><button v-for="item in customerAssistantSuggestions" :key="item" type="button" @click="sendCustomerProfileAssistant(item)">{{ item }}</button></div>
              <el-input v-model="customerAssistantInput" type="textarea" :rows="2" maxlength="800" show-word-limit placeholder="询问评分依据、风险、下一步或沟通建议" @keydown.ctrl.enter.prevent="sendCustomerProfileAssistant()" />
              <div class="customer-profile-side-actions"><el-button type="primary" :loading="customerAssistantSending" :disabled="!customerAssistantInput.trim()" @click="sendCustomerProfileAssistant()">发送</el-button><span class="muted-text">Ctrl + Enter</span></div>
            </section>
          </div>

          <div class="customer-profile-review-grid" v-if="selectedCustomerProfile">
            <section class="panel">
              <div class="panel-title-row">
                <h2>跟进时间线与AI复盘</h2>
                <el-button text :loading="customerAiLoading" @click="generateCustomerProfileActionPlan">刷新AI复盘</el-button>
              </div>
              <div class="customer-profile-timeline">
                <article v-for="item in selectedCustomerProfile.timeline" :key="item.key">
                  <time>{{ item.date || '未记录日期' }}</time>
                  <div><strong>{{ item.title }}</strong><p>{{ item.content }}</p></div>
                </article>
              </div>
            </section>
            <section class="panel">
              <div class="panel-title-row">
                <h2>AI待办清单</h2>
                <el-button text @click="createCustomerProfileTasks">生成待办</el-button>
              </div>
              <div class="customer-profile-task-list">
                <label v-for="(task, index) in customerProfileTasks" :key="index">
                  <el-checkbox v-model="task.done" />
                  <span>{{ task.text }}</span>
                </label>
              </div>
            </section>
          </div>
        </section>

        <section v-if="active==='opportunities'" class="opportunity-page">
          <div class="screen-title"><div><h1>商机跟踪</h1><p>从私域客户档案转入商机，不可直接新增；以跟进中、成交、丢单管理商机结果</p></div></div>
          <div class="metric-grid opportunity-metrics">
            <div class="metric"><label>商机总数</label><b>{{ opportunityStats.total }}</b></div>
            <div class="metric warn"><label>跟进中</label><b>{{ opportunityStats.active }}</b></div>
            <div class="metric"><label>预计金额</label><b>{{ money(opportunityStats.amount) }}</b></div>
            <div class="metric"><label>成单归档</label><b>{{ opportunityStats.win }}</b></div>
            <div class="metric"><label>丢单归档</label><b>{{ opportunityStats.lost }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="opportunityKeyword" placeholder="搜索商机编号、客户、联系人、业务类型、负责人" clearable />
            <el-button @click="opportunityStageFilter='全部'; opportunityKeyword=''">重置</el-button>
          </div>
          <section class="panel">
            <div class="panel-title-row"><h2>待跟进商机</h2><span class="muted-text">结果为“跟进中”的商机固定在此推进</span></div>
            <el-table :data="pagedRows('waitingOpportunities', waitingOpportunities)" stripe>
              <el-table-column prop="code" label="商机编号" width="140" />
              <el-table-column prop="customer" label="客户名称" min-width="170" show-overflow-tooltip />
              <el-table-column prop="title" label="商机名称" min-width="220" show-overflow-tooltip />
              <el-table-column prop="type" label="业务类型" width="100" />
              <el-table-column prop="amount" label="预计金额" width="120" align="right"><template #default="{row}">{{ money(row.amount) }}</template></el-table-column>
              <el-table-column label="结果" width="90"><template #default><el-tag type="warning">跟进中</el-tag></template></el-table-column>
              <el-table-column label="最新跟进" min-width="240" show-overflow-tooltip><template #default="{row}">{{ latestOpportunityRecord(row)?.record || '暂无跟进记录' }}</template></el-table-column>
              <el-table-column prop="owner" label="负责人" width="100" />
              <el-table-column label="操作" width="300" fixed="right"><template #default="{row}"><el-button v-if="can('opportunities:update')" text @click="openOpportunity(row)">跟进编辑</el-button><el-button v-if="can('opportunities:update')" text type="success" @click="archiveOpportunity(row,'成交')">成单归档</el-button><el-button v-if="can('opportunities:update')" text type="danger" @click="archiveOpportunity(row,'丢单')">丢单归档</el-button></template></el-table-column>
            </el-table>          <div class="table-pagination-bar desktop-only" v-if="tableTotal(waitingOpportunities) > 0">
            <el-pagination background layout="total, sizes, prev, pager, next" :current-page="tablePage('waitingOpportunities').page" :page-size="tablePage('waitingOpportunities').pageSize" :page-sizes="[10, 20, 50, 100]" :total="tableTotal(waitingOpportunities)" @current-change="setTablePage('waitingOpportunities', $event)" @size-change="setTablePageSize('waitingOpportunities', $event)" />
          </div>
          </section>
          <section class="panel">
            <div class="panel-title-row"><h2>归档记录</h2><el-radio-group v-model="opportunityView"><el-radio-button label="win">成单归档</el-radio-button><el-radio-button label="lost">丢单归档</el-radio-button></el-radio-group></div>
            <el-table :data="pagedRows('archivedOpportunities', filteredOpportunities)" stripe>
              <el-table-column prop="code" label="商机编号" width="140" />
              <el-table-column prop="customer" label="客户名称" min-width="170" />
              <el-table-column prop="title" label="商机名称" min-width="220" show-overflow-tooltip />
              <el-table-column prop="archiveDate" label="归档日期" width="120" />
              <el-table-column prop="archiveNote" :label="opportunityView==='win' ? '成单说明' : '丢单原因'" min-width="240" show-overflow-tooltip />
              <el-table-column prop="owner" label="负责人" width="100" />
              <el-table-column label="操作" width="260" fixed="right"><template #default="{row}"><el-button text @click="openOpportunity(row)">查看记录</el-button><el-button v-if="opportunityView==='win' && can('opportunities:update') && !row.convertedContractId" text type="success" @click="convertOpportunityToContract(row)">转合同</el-button><el-button v-if="opportunityView==='win' && row.convertedContractId" text type="primary" @click="convertOpportunityToContract(row)">查看合同</el-button><el-button v-if="opportunityView==='lost' && can('opportunities:update')" text type="danger" @click="returnOpportunityToPublic(row)">转公海客户池</el-button><el-button v-if="!isSalesConsultant && can('opportunities:delete')" text type="danger" @click="deleteOpportunity(row)">删除</el-button></template></el-table-column>
            </el-table>          <div class="table-pagination-bar desktop-only" v-if="tableTotal(filteredOpportunities) > 0">
            <el-pagination background layout="total, sizes, prev, pager, next" :current-page="tablePage('archivedOpportunities').page" :page-size="tablePage('archivedOpportunities').pageSize" :page-sizes="[10, 20, 50, 100]" :total="tableTotal(filteredOpportunities)" @current-change="setTablePage('archivedOpportunities', $event)" @size-change="setTablePageSize('archivedOpportunities', $event)" />
          </div>
          </section>
        </section>

        <section v-if="active==='quotations'" class="quotation-page" v-loading="quotationLoading">
          <div class="screen-title quotation-title">
            <div><h1>报价单管理</h1><p>从商机生成报价，支持审批、正式 PDF、版本留痕和客户结果跟踪</p></div>
            <el-button v-if="isSystemAdmin || can('quotations:write')" type="primary" @click="openQuotation()"><el-icon><Plus /></el-icon>新建报价单</el-button>
          </div>
          <div class="quotation-kpis desktop-only">
            <article><span>报价单总数</span><strong>{{ quotationStats.total }}</strong><small>当前查询范围</small></article>
            <article><span>草稿</span><strong>{{ quotationStats.draft }}</strong><small>可继续编辑</small></article>
            <article class="warn"><span>待审批</span><strong>{{ quotationStats.pending }}</strong><small>内容已锁定</small></article>
            <article><span>报价总额</span><strong>{{ money(quotationStats.amount) }}</strong><small>含税金额合计</small></article>
          </div>
          <div class="toolbar quotation-toolbar">
            <el-input v-model="quotationKeyword" clearable placeholder="搜索报价编号、客户或商机" @keyup.enter="loadQuotations"><template #prefix><el-icon><Search /></el-icon></template></el-input>
            <el-select v-model="quotationStatus" @change="loadQuotations"><el-option v-for="item in ['全部','草稿','待审批','已驳回','已通过','已发送','客户已接受','已作废']" :key="item" :label="item" :value="item" /></el-select>
            <el-button @click="quotationKeyword=''; quotationStatus='全部'; loadQuotations()">重置</el-button>
          </div>
          <section class="panel quotation-ledger">
            <div class="panel-title-row"><h2>报价单台账</h2><span class="muted-text">正式提交后锁定内容，修改需新建版本</span></div>
            <el-table :data="quotations" stripe empty-text="暂无报价单">
              <el-table-column prop="quote_no" label="报价编号" width="155" />
              <el-table-column prop="version_no" label="版本" width="72"><template #default="{row}">V{{ row.version_no || 1 }}</template></el-table-column>
              <el-table-column prop="customer_name" label="客户名称" min-width="190" show-overflow-tooltip />
              <el-table-column prop="opportunity_title" label="关联商机" min-width="180" show-overflow-tooltip />
              <el-table-column prop="total_amount" label="含税金额" width="130" align="right"><template #default="{row}">{{ money(row.total_amount) }}</template></el-table-column>
              <el-table-column prop="seal_name" label="电子印章" min-width="150"><template #default="{row}">{{ row.seal_name || '未选择' }}</template></el-table-column>
              <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="quotationStatusType(row.status)">{{ row.status }}</el-tag></template></el-table-column>
              <el-table-column prop="quote_date" label="报价日期" width="115" />
              <el-table-column prop="owner_name" label="负责人" width="100" />
              <el-table-column label="操作" width="390" fixed="right">
                <template #default="{row}">
                  <div class="quotation-workflow-actions">
                    <el-button text @click="openQuotation(row)">{{ row.status==='草稿' ? '编辑' : '查看' }}</el-button>
                    <el-button v-if="row.status==='待审批' && canApproveQuotation" text type="success" :loading="quotationWorkflowLoading===String(row.id)+'-approve'" @click="approveQuotation(row)">通过</el-button>
                    <el-button v-if="row.status==='待审批' && canApproveQuotation" text type="danger" @click="rejectQuotation(row)">驳回</el-button>
                    <el-button v-if="row.formal_file_path" text type="primary" :loading="quotationWorkflowLoading===String(row.id)+'-download'" @click="downloadFormalQuotation(row)">正式PDF</el-button>
                    <el-button v-if="['已驳回','已通过','已发送','客户已接受','已作废'].includes(row.status) && (isSystemAdmin || can('quotations:write'))" text @click="copyQuotationVersion(row)">新版本</el-button>
                    <el-button v-if="row.status==='已通过'" text type="primary" @click="markQuotationSent(row)">标记发送</el-button>
                    <el-button v-if="row.status==='已发送'" text type="success" @click="acceptQuotation(row)">客户接受</el-button>
                    <el-button v-if="['已通过','已发送'].includes(row.status) && canApproveQuotation" text type="danger" @click="voidQuotation(row)">作废</el-button>
                    <el-button text @click="openQuotationAudits(row)">记录</el-button>
                    <el-button v-if="row.status==='草稿' && (isSystemAdmin || can('quotations:write'))" text type="danger" @click="deleteQuotation(row)">删除</el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </section>

          <el-dialog v-model="quotationDialog" :title="quotationForm.id ? '编辑报价单' : '新建报价单'" width="94vw" top="3vh" destroy-on-close class="quotation-dialog" :before-close="confirmCloseQuotation">
            <el-alert v-if="quotationForm.status==='已驳回'" :title="'驳回原因：' + (quotationForm.rejectReason || '未填写')" type="error" :closable="false" show-icon class="quotation-workflow-alert" />
            <el-alert v-else-if="quotationForm.formalFileHash" :title="'正式文件已锁定 · SHA-256：' + quotationForm.formalFileHash" type="success" :closable="false" show-icon class="quotation-workflow-alert" />
            <div class="quotation-editor-grid">
              <el-form :model="quotationForm" label-position="top" :disabled="quotationForm.status!=='草稿'" class="quotation-form">
                <section class="quotation-form-section">
                  <h3>基本信息</h3>
                  <div class="quotation-form-grid">
                    <el-form-item label="关联商机" required class="quotation-opportunity-field">
                      <el-select v-model="quotationForm.opportunityId" clearable filterable remote remote-show-suffix reserve-keyword
                        placeholder="输入客户、商机名称、编号或联系人" no-data-text="请输入关键词搜索商机"
                        :remote-method="searchQuotationOpportunities" :loading="quotationOpportunityLoading" @change="onQuotationOpportunityChange">
                        <el-option v-for="row in quotationOpportunityOptions" :key="row.id" :label="(row.code || '') + ' ' + (row.customer || '') + ' - ' + (row.title || row.type || '商机')" :value="row.id">
                          <div class="quotation-opportunity-option"><strong>{{ row.customer || '未填写客户' }} · {{ row.title || row.type || '商机' }}</strong><span>{{ row.code || '无编号' }} · {{ row.owner || '未分配' }} · {{ row.stage || row.resultStatus || '未标阶段' }}</span></div>
                        </el-option>
                      </el-select>
                      <p v-if="selectedQuotationOpportunity" class="quotation-opportunity-hint">联系人：{{ selectedQuotationOpportunity.contact || '未填写' }}<template v-if="quotationOpportunityReferenceAmount"> · 商机参考金额：{{ money(quotationOpportunityReferenceAmount) }}</template></p>
                      <p v-else class="quotation-opportunity-hint">输入关键词后显示前30条有权限查看的商机。</p>
                    </el-form-item>
                    <el-form-item label="报价公司" class="quotation-company-field">
                      <div class="quotation-company-picker"><el-select v-model="quotationForm.companyId" filterable placeholder="请选择报价公司" no-data-text="暂无报价公司" @change="onQuotationCompanyChange"><el-option v-for="row in quotationCompanies" :key="row.id" :label="row.company_name + (row.status==='停用' ? '（已停用）' : '')" :value="row.id" :disabled="row.status==='停用'" /></el-select></div>
                      <div v-if="canManageQuotationCompanies" class="quotation-company-actions"><el-button text type="primary" @click="openQuotationCompany()">新增报价公司</el-button><el-button v-if="selectedQuotationCompany" text @click="openQuotationCompany(selectedQuotationCompany)">编辑当前公司</el-button></div>
                      <p v-else-if="!quotationCompanies.length" class="quotation-company-empty">暂无可选报价公司，请联系管理员录入。</p>
                    </el-form-item>
                    <el-form-item label="客户名称"><el-input v-model="quotationForm.customerName" /></el-form-item>
                    <el-form-item label="客户联系人"><el-input v-model="quotationForm.contactName" /></el-form-item>
                    <el-form-item label="报价日期"><el-date-picker v-model="quotationForm.quoteDate" type="date" value-format="YYYY-MM-DD" /></el-form-item>
                    <el-form-item label="报价有效期"><el-select v-model="quotationForm.validDays"><el-option label="15天" :value="15" /><el-option label="30天" :value="30" /><el-option label="60天" :value="60" /></el-select></el-form-item>
                    <el-form-item label="发票类型" required><div class="quotation-invoice-type"><el-radio-group v-model="quotationForm.invoiceType"><el-radio-button label="专票">专票</el-radio-button><el-radio-button label="普票">普票</el-radio-button></el-radio-group><p>发票类型写入正式报价文件，不改变明细税率和报价金额。</p></div></el-form-item>
                  </div>
                </section>
                <section class="quotation-form-section">
                  <div class="quotation-section-head"><h3>报价明细</h3><el-button @click="addQuotationItem"><el-icon><Plus /></el-icon>添加项目</el-button></div>
                  <div class="quotation-item-table">
                    <div class="quotation-item-head"><span>服务项目</span><span>数量</span><span>单位</span><span>单价</span><span>税率</span><span>含税金额</span><span></span></div>
                    <div v-for="(item,index) in quotationForm.items" :key="index" class="quotation-item-row">
                      <el-input v-model="item.itemName" placeholder="服务项目" />
                      <el-input-number v-model="item.quantity" :min="0" :precision="2" controls-position="right" />
                      <el-select v-model="item.unitName"><el-option v-for="unit in ['项','次','人天','套']" :key="unit" :label="unit" :value="unit" /></el-select>
                      <el-input-number v-model="item.unitPrice" :min="0" :precision="2" controls-position="right" />
                      <el-select v-model="item.taxRate"><el-option label="0%" :value="0" /><el-option label="1%" :value="0.01" /><el-option label="3%" :value="0.03" /><el-option label="6%" :value="0.06" /></el-select>
                      <strong>{{ money(Number(item.quantity||0)*Number(item.unitPrice||0)*(1+Number(item.taxRate||0))) }}</strong>
                      <el-button text type="danger" aria-label="删除报价项目" @click="removeQuotationItem(index)"><el-icon><Delete /></el-icon></el-button>
                    </div>
                  </div>
                  <div class="quotation-total-lines"><span>未税金额 <b>{{ money(quotationSubtotal) }}</b></span><span>税额 <b>{{ money(quotationTax) }}</b></span><strong>含税总价 {{ money(quotationTotal) }}</strong></div>
                </section>
                <section class="quotation-form-section">
                  <h3>商务条款</h3>
                  <div class="quotation-form-grid"><el-form-item label="付款方式"><el-input v-model="quotationForm.paymentTerms" /></el-form-item><el-form-item label="服务周期"><el-input v-model="quotationForm.serviceCycle" /></el-form-item><el-form-item label="报价说明" class="wide"><el-input v-model="quotationForm.notes" type="textarea" :rows="3" /></el-form-item></div>
                </section>
                <section class="quotation-form-section quotation-seal-control">
                  <div class="quotation-section-head"><div><h3>电子印章</h3><p>可以选择已有印章，也可以上传新图片替换当前印章。</p></div></div>
                  <el-form-item label="当前印章"><el-select v-model="quotationForm.sealId" clearable placeholder="请选择电子印章" @change="selectQuotationSeal"><el-option v-for="row in quotationSeals" :key="row.id" :label="row.seal_name" :value="row.id" /></el-select></el-form-item>
                  <div v-if="isSystemAdmin || can('quotations:seal')" class="quotation-seal-replace"><el-input v-model="quotationSealUploadName" placeholder="新印章名称，未填写则使用公司名称" /><el-upload :http-request="replaceQuotationSeal" :show-file-list="false" accept=".png,.jpg,.jpeg,image/png,image/jpeg"><el-button><el-icon><Upload /></el-icon>上传并替换印章</el-button></el-upload></div>
                  <div class="quotation-seal-position-control"><div><strong>正式文件位置</strong><span>X {{ Number(quotationForm.sealPositionX || 78).toFixed(1) }}% · Y {{ Number(quotationForm.sealPositionY || 82).toFixed(1) }}%</span></div><div><el-button @click="toggleQuotationSealPositioning">{{ quotationSealPositioning ? '位置调整中' : '位置已锁定' }}</el-button><el-button @click="resetQuotationSealPosition">恢复默认</el-button></div></div>
                  <p class="quotation-security-note">草稿预览始终显示“模拟预览，非正式文件”水印。正式用印需审批后生成。</p>
                </section>
              </el-form>

              <aside class="quotation-live-preview">
                <div class="quotation-preview-label"><strong>实时模拟预览</strong><el-tag type="info">非正式文件</el-tag></div>
                <div class="quotation-paper">
                  <div class="quotation-watermark">模拟预览 非正式文件</div>
                  <header><span>{{ quotationForm.companyName || '报价公司' }}</span><h2>报价单</h2><small>QUOTATION</small></header>
                  <div class="quotation-paper-meta"><span>客户：<b>{{ quotationForm.customerName || '待填写' }}</b></span><span>编号：{{ quotationForm.quoteNo || '保存后生成' }}</span><span>联系人：{{ quotationForm.contactName || '-' }}</span><span>日期：{{ quotationForm.quoteDate }}</span></div>
                  <table><thead><tr><th>服务项目</th><th>数量</th><th>单位</th><th>含税金额</th></tr></thead><tbody><tr v-for="(item,index) in quotationForm.items" :key="index"><td>{{ item.itemName || '待填写' }}</td><td>{{ item.quantity }}</td><td>{{ item.unitName }}</td><td>{{ money(Number(item.quantity||0)*Number(item.unitPrice||0)*(1+Number(item.taxRate||0))) }}</td></tr></tbody></table>
                  <div class="quotation-paper-total">报价总计：<strong>{{ money(quotationTotal) }}</strong></div>
                  <div class="quotation-paper-terms"><p><b>发票类型：</b>{{ quotationForm.invoiceType==='专票' ? '增值税专用发票' : quotationForm.invoiceType==='普票' ? '增值税普通发票' : '未指定' }}</p><p><b>付款方式：</b>{{ quotationForm.paymentTerms || '-' }}</p><p><b>服务周期：</b>{{ quotationForm.serviceCycle || '-' }}</p><p><b>报价说明：</b>{{ quotationForm.notes || '-' }}</p></div>
                  <div class="quotation-paper-sign quotation-seal-positioned" :class="{editing: quotationSealPositioning && quotationForm.status==='草稿'}" :style="{left: Number(quotationForm.sealPositionX || 78) + '%', top: Number(quotationForm.sealPositionY || 82) + '%'}" @pointerdown="startQuotationSealDrag" @pointermove="moveQuotationSealDrag" @pointerup="endQuotationSealDrag" @pointercancel="endQuotationSealDrag"><img v-if="quotationSealPreviewUrl" :src="quotationSealPreviewUrl" alt="当前电子印章预览" draggable="false" /><div v-else class="quotation-seal-placeholder">未选择印章</div></div>
                </div>
              </aside>
            </div>
            <template #footer><el-button :disabled="quotationSaving" @click="requestCloseQuotation">关闭</el-button><el-button :disabled="quotationSaving" @click="previewQuotation">单独预览</el-button><el-button v-if="quotationForm.status==='草稿'" :loading="quotationSaving" @click="saveQuotation(false)">保存草稿</el-button><el-button v-if="quotationForm.status==='草稿'" type="primary" :loading="quotationSaving" @click="saveQuotation(true)">提交审批</el-button></template>
          </el-dialog>

          <el-dialog v-model="quotationCompanyDialog" :title="quotationCompanyForm.id ? '编辑报价公司' : '新增报价公司'" width="720px" append-to-body destroy-on-close class="quotation-company-dialog">
            <el-alert title="报价人可选择公司名称，开户行及账号仅授权管理人员可维护。" type="info" :closable="false" show-icon />
            <el-form :model="quotationCompanyForm" label-position="top" class="quotation-company-form">
              <el-form-item label="公司全称" class="wide" required><el-input v-model="quotationCompanyForm.companyName" maxlength="200" show-word-limit /></el-form-item>
              <el-form-item label="公司简称"><el-input v-model="quotationCompanyForm.shortName" maxlength="100" /></el-form-item>
              <el-form-item label="统一社会信用代码"><el-input v-model="quotationCompanyForm.creditCode" maxlength="64" /></el-form-item>
              <el-form-item label="开票抬头"><el-input v-model="quotationCompanyForm.invoiceTitle" maxlength="200" placeholder="默认使用公司全称" /></el-form-item>
              <el-form-item label="纳税人识别号"><el-input v-model="quotationCompanyForm.invoiceTaxNo" maxlength="64" /></el-form-item>
              <el-form-item label="地址及电话" class="wide"><el-input v-model="quotationCompanyForm.invoiceAddressPhone" maxlength="500" /></el-form-item>
              <el-form-item label="开户行及账号" class="wide"><el-input v-model="quotationCompanyForm.invoiceBankAccount" maxlength="500" /></el-form-item>
              <el-form-item label="状态"><el-select v-model="quotationCompanyForm.status"><el-option label="正常" value="正常" /><el-option label="停用" value="停用" /></el-select></el-form-item>
              <el-form-item label="默认报价主体"><el-switch v-model="quotationCompanyForm.isDefault" active-text="设为默认" /></el-form-item>
            </el-form>
            <template #footer><el-button @click="quotationCompanyDialog=false">取消</el-button><el-button type="primary" :loading="quotationCompanySaving" @click="saveQuotationCompany">保存并选中</el-button></template>
          </el-dialog>

          <el-dialog v-model="quotationAuditDialog" title="报价单操作记录" width="760px" append-to-body>
            <el-table :data="quotationAudits" stripe empty-text="暂无操作记录">
              <el-table-column prop="created_at" label="时间" width="175" />
              <el-table-column prop="operator_name" label="操作人" width="110" />
              <el-table-column prop="action_type" label="动作" width="120"><template #default="{row}">{{ quotationAuditActionLabel(row.action_type) }}</template></el-table-column>
              <el-table-column prop="action_detail" label="详情" min-width="300" show-overflow-tooltip />
            </el-table>
            <template #footer><el-button @click="quotationAuditDialog=false">关闭</el-button></template>
          </el-dialog>

          <el-dialog v-model="quotationPreviewDialog" title="报价单模拟预览" width="760px" class="quotation-preview-dialog"><div class="quotation-paper standalone"><div class="quotation-watermark">模拟预览 非正式文件</div><header><span>{{ quotationForm.companyName || '报价公司' }}</span><h2>报价单</h2><small>QUOTATION</small></header><div class="quotation-paper-meta"><span>客户：<b>{{ quotationForm.customerName || '待填写' }}</b></span><span>编号：{{ quotationForm.quoteNo || '保存后生成' }}</span><span>联系人：{{ quotationForm.contactName || '-' }}</span><span>日期：{{ quotationForm.quoteDate }}</span></div><table><thead><tr><th>服务项目</th><th>数量</th><th>单位</th><th>含税金额</th></tr></thead><tbody><tr v-for="(item,index) in quotationForm.items" :key="index"><td>{{ item.itemName || '待填写' }}</td><td>{{ item.quantity }}</td><td>{{ item.unitName }}</td><td>{{ money(Number(item.quantity||0)*Number(item.unitPrice||0)*(1+Number(item.taxRate||0))) }}</td></tr></tbody></table><div class="quotation-paper-total">报价总计：<strong>{{ money(quotationTotal) }}</strong></div><div class="quotation-paper-terms"><p><b>发票类型：</b>{{ quotationForm.invoiceType==='专票' ? '增值税专用发票' : quotationForm.invoiceType==='普票' ? '增值税普通发票' : '未指定' }}</p><p><b>付款方式：</b>{{ quotationForm.paymentTerms || '-' }}</p><p><b>服务周期：</b>{{ quotationForm.serviceCycle || '-' }}</p><p><b>报价说明：</b>{{ quotationForm.notes || '-' }}</p></div><div class="quotation-paper-sign quotation-seal-positioned" :class="{editing: quotationSealPositioning && quotationForm.status==='草稿'}" :style="{left: Number(quotationForm.sealPositionX || 78) + '%', top: Number(quotationForm.sealPositionY || 82) + '%'}" @pointerdown="startQuotationSealDrag" @pointermove="moveQuotationSealDrag" @pointerup="endQuotationSealDrag" @pointercancel="endQuotationSealDrag"><img v-if="quotationSealPreviewUrl" :src="quotationSealPreviewUrl" alt="当前电子印章预览" draggable="false" /><div v-else class="quotation-seal-placeholder">未选择印章</div></div></div></el-dialog>
        </section>

        <section v-if="active==='companyInfo'" class="company-info-page">
          <div class="screen-title company-info-title">
            <div><h1>公司信息</h1><p>统一维护签约主体、证照资料、合同模板和业务账号</p></div>
            <el-button v-if="can('companyInfo:write')" type="primary" @click="openCompany()"><el-icon><Plus /></el-icon>新增公司</el-button>
          </div>
          <div class="company-info-kpis desktop-only">
            <article><span>有效公司主体</span><strong>{{ companyInfoSummary.companies }}</strong><small>合同签约与开票主体</small></article>
            <article><span>证照资料</span><strong>{{ companyInfoSummary.licenses }}</strong><small>营业执照及企业资质</small></article>
            <article><span>有效合同模板</span><strong>{{ companyInfoSummary.templates }}</strong><small>按公司和业务分类维护</small></article>
            <article :class="{warn: companyInfoSummary.alerts}"><span>证照到期提醒</span><strong>{{ companyInfoSummary.alerts }}</strong><small>60天内到期</small></article>
          </div>
          <div class="company-info-shell" v-loading="companyInfoLoading">
            <aside class="company-info-list">
              <div class="company-info-search"><el-input v-model="companyKeyword" clearable placeholder="搜索公司名称或信用代码" @keyup.enter="loadCompanyProfiles(false)"><template #prefix><el-icon><Search /></el-icon></template></el-input></div>
              <button v-for="row in companyProfiles" :key="row.id" type="button" :class="{active:String(selectedCompanyId)===String(row.id)}" @click="selectCompany(row)"><span><strong>{{ row.short_name || row.company_name }}</strong><small>{{ row.credit_code || '未填写统一社会信用代码' }}</small></span><el-tag v-if="row.is_default" size="small" type="primary">默认主体</el-tag></button>
              <div v-if="!companyProfiles.length" class="company-info-empty compact"><el-icon><OfficeBuilding /></el-icon><strong>暂无公司档案</strong><span>新增公司后可维护证照、模板和账号。</span></div>
            </aside>
            <main v-if="selectedCompany" class="company-info-detail">
              <header class="company-detail-head"><div><div class="company-detail-tags"><el-tag :type="selectedCompany.status==='正常' ? 'success' : 'info'">{{ selectedCompany.status }}</el-tag><el-tag v-if="selectedCompany.is_default">默认签约主体</el-tag></div><h2>{{ selectedCompany.company_name }}</h2><p>{{ selectedCompany.registered_address || '未填写注册地址' }}</p></div><div v-if="can('companyInfo:write')"><el-button @click="openCompany(selectedCompany)">编辑档案</el-button><el-button type="danger" plain @click="deleteCompany(selectedCompany)">删除</el-button></div></header>
              <el-tabs v-model="companyInfoTab" class="company-info-tabs">
                <el-tab-pane label="基本信息" name="basic"><div class="company-basic-grid"><section><h3>工商信息</h3><dl><div><dt>公司简称</dt><dd>{{ selectedCompany.short_name || '-' }}</dd></div><div><dt>统一社会信用代码</dt><dd>{{ selectedCompany.credit_code || '-' }}</dd></div><div><dt>法定代表人</dt><dd>{{ selectedCompany.legal_representative || '-' }}</dd></div><div><dt>注册资本</dt><dd>{{ selectedCompany.registered_capital || '-' }}</dd></div><div><dt>成立日期</dt><dd>{{ selectedCompany.established_date || '-' }}</dd></div><div><dt>联系电话</dt><dd>{{ selectedCompany.contact_phone || '-' }}</dd></div></dl></section><section><h3>开票信息</h3><dl><div><dt>单位名称</dt><dd>{{ selectedCompany.invoice_title || selectedCompany.company_name }}</dd></div><div><dt>纳税人识别号</dt><dd>{{ selectedCompany.invoice_tax_no || '-' }}</dd></div><div><dt>地址及电话</dt><dd>{{ selectedCompany.invoice_address_phone || '-' }}</dd></div><div><dt>开户行及账号</dt><dd>{{ selectedCompany.invoice_bank_account || '-' }}</dd></div></dl></section><section class="wide"><h3>经营信息</h3><dl><div><dt>经营地址</dt><dd>{{ selectedCompany.business_address || '-' }}</dd></div><div><dt>电子邮箱</dt><dd>{{ selectedCompany.contact_email || '-' }}</dd></div><div><dt>经营范围</dt><dd>{{ selectedCompany.business_scope || '-' }}</dd></div><div><dt>备注</dt><dd>{{ selectedCompany.remark || '-' }}</dd></div></dl></section></div></el-tab-pane>
                <el-tab-pane label="证照资料" name="licenses"><div class="company-tab-toolbar"><div><h3>证照资料</h3><span>营业执照、开户资料及企业资质统一归档</span></div><el-button v-if="can('companyInfo:write')" type="primary" @click="openCompanyLicense"><el-icon><Upload /></el-icon>上传证照</el-button></div><el-table :data="companyLicenses" stripe empty-text="暂无证照资料"><el-table-column prop="license_type" label="证照类型" min-width="150" /><el-table-column prop="certificate_no" label="证照编号" min-width="150" show-overflow-tooltip /><el-table-column label="有效期" min-width="180"><template #default="{row}">{{ row.long_term ? '长期有效' : ((row.valid_from || '-') + ' 至 ' + (row.valid_to || '-')) }}</template></el-table-column><el-table-column prop="status" label="状态" width="90"><template #default="{row}"><el-tag :type="row.status==='有效' ? 'success' : 'warning'">{{ row.status }}</el-tag></template></el-table-column><el-table-column prop="file_name" label="附件" min-width="180" show-overflow-tooltip /><el-table-column label="操作" width="150"><template #default="{row}"><el-button text @click="downloadCompanyFile(row)">下载</el-button><el-button v-if="can('companyInfo:write')" text type="danger" @click="deleteCompanyLicense(row)">删除</el-button></template></el-table-column></el-table></el-tab-pane>
                <el-tab-pane label="合同模板" name="templates"><div class="company-tab-toolbar"><div><h3>合同模板</h3><span>新版本独立保存，历史合同仍可追溯原模板版本</span></div><el-button v-if="can('companyInfo:write')" type="primary" @click="openCompanyTemplate"><el-icon><Upload /></el-icon>上传模板</el-button></div><el-table :data="companyTemplates" stripe empty-text="暂无合同模板"><el-table-column prop="template_name" label="模板名称" min-width="210" /><el-table-column prop="template_category" label="业务分类" width="120" /><el-table-column prop="version_no" label="版本" width="90" /><el-table-column prop="effective_date" label="生效日期" width="120" /><el-table-column prop="status" label="状态" width="90"><template #default="{row}"><el-tag :type="row.status==='启用' ? 'success' : 'info'">{{ row.status }}</el-tag></template></el-table-column><el-table-column label="操作" width="230"><template #default="{row}"><el-button text @click="downloadCompanyFile(row)">下载</el-button><el-button v-if="can('companyInfo:write')" text @click="toggleCompanyTemplate(row)">{{ row.status==='启用' ? '停用' : '启用' }}</el-button><el-button v-if="can('companyInfo:write')" text type="danger" @click="deleteCompanyTemplate(row)">删除</el-button></template></el-table-column></el-table></el-tab-pane>
                <el-tab-pane label="账号信息" name="accounts"><div class="company-tab-toolbar"><div><h3>账号信息</h3><span>银行与公共业务账号默认脱敏，查看完整内容会记录日志</span></div><el-button v-if="can('companyInfo:write')" type="primary" @click="openCompanyAccount()"><el-icon><Plus /></el-icon>新增账号</el-button></div><el-table :data="companyAccounts" stripe empty-text="暂无账号信息"><el-table-column prop="account_type" label="账号类型" width="120" /><el-table-column prop="account_name" label="账号名称" min-width="170" /><el-table-column prop="bank_name" label="开户银行/平台" min-width="150" /><el-table-column prop="account_value_masked" label="账号" min-width="190"><template #default="{row}"><span class="company-account-value" :class="{revealed:row.revealed}">{{ row.account_value_masked }}</span></template></el-table-column><el-table-column prop="manager_name" label="负责人" width="100" /><el-table-column prop="status" label="状态" width="85" /><el-table-column label="操作" width="235"><template #default="{row}"><el-button v-if="can('companyInfo:sensitive') && !row.revealed" text @click="revealCompanyAccount(row)">查看完整账号</el-button><el-button v-if="can('companyInfo:write')" text @click="openCompanyAccount(row)">编辑</el-button><el-button v-if="can('companyInfo:write')" text type="danger" @click="deleteCompanyAccount(row)">删除</el-button></template></el-table-column></el-table></el-tab-pane>
              </el-tabs>
            </main>
            <main v-else class="company-info-empty"><el-icon><OfficeBuilding /></el-icon><strong>建立公司资料中心</strong><span>先新增签约主体，再维护营业执照、合同模板和账号信息。</span><el-button v-if="can('companyInfo:write')" type="primary" @click="openCompany()">新增公司</el-button></main>
          </div>
        </section>

        <section v-if="active==='contracts'" class="mobile-single-page contracts-page contract-ops-v2 contract-ledger-unified-page">
          <div class="screen-title desktop-only contract-v2-title contract-ledger-title-v3">
            <div>
              <h1>合同管理</h1>
              <p>以合同台账为主入口，集中查看回款节点、预警事项和归档进度</p>
            </div>
            <div class="title-actions">
              <el-button @click="openContractByCategory('certification')">新增认证合同</el-button>
              <el-button type="primary" @click="openContractByCategory('other')">新增其他合同</el-button>
            </div>
          </div>

          <div class="contract-v2-kpis contract-ledger-kpis-v3 desktop-only">
            <article class="tone-blue"><i class="contract-kpi-mark"><el-icon><Tickets /></el-icon></i><span>合同总数</span><strong>{{ contractLedgerMoneySummary.total || 0 }}</strong><small>在管合同</small></article>
            <article class="tone-amber"><i class="contract-kpi-mark"><el-icon><Clock /></el-icon></i><span>待回款金额 / 实际回款金额</span><strong>{{ money(contractLedgerMoneySummary.unpaidTotal) }} / {{ money(contractLedgerMoneySummary.paymentTotal) }}</strong><small>按当前合同分类统计</small></article>
            <article class="danger tone-red"><i class="contract-kpi-mark"><el-icon><Bell /></el-icon></i><span>预警事项</span><strong>{{ contractLedgerMoneySummary.alertCount || 0 }}</strong><small>{{ contractLedgerMoneySummary.urgentCount || 0 }} 个紧急</small></article>
            <article class="tone-cyan"><i class="contract-kpi-mark"><el-icon><FolderOpened /></el-icon></i><span>归档待补齐</span><strong>{{ contractLedgerMoneySummary.archivePending || 0 }}</strong><small>资料完整度跟踪</small></article>
          </div>

          <div class="contract-ledger-node-summary-v4 desktop-only">
            <article v-for="item in contractLedgerNodeSummary" :key="item.key" :class="item.key">
              <header><strong>{{ item.label }}待回款 / 实际回款</strong><span>{{ item.percent }}%</span></header>
              <div class="contract-node-money-v4"><b>{{ money(item.unpaid) }}</b><em>/</em><b class="paid">{{ money(item.paid) }}</b></div>
              <footer><span>预计 {{ money(item.expected) }}</span><i><b :style="{width: item.percent + '%'}"></b></i></footer>
            </article>
          </div>

          <div class="contract-ledger-type-tabs-v3 desktop-only">
            <button v-for="tab in contractLedgerTypeTabs" :key="tab.key" type="button" :class="{active: contractLedgerType===tab.key}" @click="contractLedgerType=tab.key; contractLedgerFilter='all'; resetTablePage('contracts')">
              <div><strong>{{ tab.label }}</strong><span>{{ tab.desc }}</span></div>
              <b>{{ tab.count }}</b>
            </button>
          </div>
          <div class="contract-ledger-toolbar-v3 desktop-only">
            <el-input v-model="keyword" placeholder="搜索合同编号、合同名称、客户、委托公司、关联业务" clearable @keyup.enter="loadContracts">
              <template #prefix><el-icon><Search /></el-icon></template>
            </el-input>
            <div class="contract-ledger-filter-tabs-v3">
              <button v-for="tab in contractLedgerFilterTabs" :key="tab.key" type="button" :class="{active: contractLedgerFilter===tab.key}" @click="contractLedgerFilter=tab.key">
                <span>{{ tab.label }}</span><strong>{{ tab.count }}</strong>
              </button>
            </div>
          </div>

          <div class="screen-title mobile-only mobile-root-heading">
            <div><h1>合同管理</h1><p>合同、回款、预警、归档一屏跟进</p></div>
            <el-button type="primary" @click="openContractByCategory('certification')">新增合同</el-button>
          </div>

          <div class="mobile-filter-chips mobile-only">
            <button :class="{active: mobileContractFilter==='all'}" @click="mobileContractFilter='all'">全部</button>
            <button :class="{active: mobileContractFilter==='unpaid'}" @click="mobileContractFilter='unpaid'">待回款</button>
            <button :class="{active: mobileContractFilter==='alert'}" @click="mobileContractFilter='alert'">预警</button>
            <button :class="{active: mobileContractFilter==='archive'}" @click="mobileContractFilter='archive'">待归档</button>
            <button :class="{active: mobileContractFilter==='paid'}" @click="mobileContractFilter='paid'">已结清</button>
          </div>

          <div class="mobile-card-list mobile-contract-list mobile-only">
            <article v-for="row in filteredMobileContracts" :key="row.id" @click="openContractPrototype(row)">
              <header><strong>{{ row.contract_name }}</strong><el-tag size="small" :type="contractDueBadgeType(row)">{{ contractDueLabel(row) }}</el-tag></header>
              <p>{{ row.customer_name || row.client_company || '未填写客户' }} · {{ row.owner_name || '未分配' }}</p>
              <div class="mobile-money"><span>合同 {{ money(row.contract_amount) }}</span><span>已回 {{ money(row.payment_amount) }}</span></div>
              <div class="mobile-contract-foot"><b>待回款 {{ money(row.unpaid_amount) }}</b><span>查看闭环 <el-icon><ArrowRight /></el-icon></span></div>
            </article>
            <div v-if="!filteredMobileContracts.length" class="mobile-empty">当前筛选条件下暂无合同</div>
          </div>

          <section class="contract-ledger-unified-v3 desktop-only">
            <div class="contract-ledger-list-v3">
              <div class="contract-ledger-list-head-v3">
                <div><h2>{{ contractLedgerType === 'other' ? '其他合同台账' : '认证合同台账' }}</h2><span>{{ contractLedgerType === 'other' ? '其他合同使用首付款、阶段款、尾款节点' : '认证合同使用初审、监审1、监审2回款节点' }}</span></div>
                <small>当前 {{ tableTotal(contractLedgerRows) }} 条</small>
              </div>

              <article v-for="row in pagedRows('contracts', contractLedgerRows)" :key="row.id" class="contract-ledger-card-v3" @click="selectedContractPrototype=row">
                <div class="contract-ledger-card-main-v3">
                  <div class="contract-ledger-identity-v3">
                    <div class="contract-ledger-tags-v3">
                      <el-tag size="small">{{ row.contract_no }}</el-tag>
                      <el-tag size="small" :type="contractDueBadgeType(row)">{{ contractDueLabel(row) }}</el-tag>
                      <el-tag v-if="row.archiveMissing.length" size="small" type="danger" effect="light">资料缺失</el-tag>
                    </div>
                    <h3>{{ row.contract_name }}</h3>
                    <p>{{ row.customer_name || row.client_company || '未填写客户' }} · {{ row.contract_type || '未分类' }} · 负责人 {{ row.owner_name || '未分配' }}</p>
                    <div class="contract-ledger-money-strip-v3">
                      <article><label>合同金额</label><b>{{ money(row.contract_amount) }}</b></article>
                      <article class="paid"><label>实际回款</label><b>{{ money(row.payment_amount) }}</b></article>
                      <article class="unpaid"><label>待回款</label><b>{{ money(row.unpaid_amount) }}</b></article>
                    </div>
                  </div>

                  <div class="contract-ledger-payment-v3">
                    <div class="contract-ledger-payment-head-v3"><strong>{{ row.contract_category === 'other' ? '通用回款节点' : '认证回款节点' }}</strong><span>点击节点登记实际回款</span></div>
                    <div class="contract-ledger-payment-nodes-v3">
                      <button v-for="plan in row.paymentPlans" :key="plan.stage + plan.date" type="button" class="contract-ledger-node-v3" :class="contractPaymentPlanTone(plan)" :style="{'--plan-progress': contractPaymentPlanPercent(plan) + '%'}" @click.stop="openContractPrototype(row)">
                        <div><strong>{{ plan.stage }}</strong><em>{{ contractPaymentPlanStatus(plan) }}</em></div>
                        <span>应回 <b>{{ money(plan.amount) }}</b></span>
                        <span>实回 <b>{{ money(plan.paid) }}</b></span>
                        <small>{{ plan.date || '未设日期' }}</small>
                      </button>
                    </div>
                  </div>

                  <div class="contract-ledger-status-v3">
                    <div class="contract-ledger-archive-v3">
                      <div><strong>归档完整度</strong><span>{{ row.archiveProgress }}%</span></div>
                      <i><b :style="{width: row.archiveProgress + '%'}"></b></i>
                      <p>{{ row.archiveMissing.length ? '待补：' + row.archiveMissing.join('、') : '资料完整，可归档' }}</p>
                    </div>
                    <div class="contract-ledger-actions-v3">
                      <el-button size="small" @click.stop="openContractPrototype(row)">查看闭环</el-button>
                      <el-button size="small" text @click.stop="openContract(row)">编辑</el-button>
                    </div>
                  </div>
                </div>
              </article>

              <div v-if="!contractLedgerRows.length" class="contract-ledger-empty-v3">
                <strong>当前筛选条件下暂无合同</strong>
                <p>可以切换筛选条件，或新增合同后在这里统一跟进回款、预警和归档。</p>
                <el-button type="primary" @click="openContractByCategory('certification')">新增合同</el-button>
              </div>

              <div class="table-pagination-bar desktop-only" v-if="tableTotal(contractLedgerRows) > 0">
                <el-pagination background layout="total, sizes, prev, pager, next" :current-page="tablePage('contracts').page" :page-size="tablePage('contracts').pageSize" :page-sizes="[10, 20, 50, 100]" :total="tableTotal(contractLedgerRows)" @current-change="setTablePage('contracts', $event)" @size-change="setTablePageSize('contracts', $event)" />
              </div>
            </div>

            <aside class="contract-ledger-side-v3" v-if="activeContractPrototype">
              <header><span>当前合同</span><strong>{{ activeContractPrototype.contract_name }}</strong><small>{{ activeContractPrototype.contract_no }}</small></header>
              <div class="contract-ledger-side-money-v3"><b>{{ money(activeContractPrototype.unpaid_amount) }}</b><span>待回款金额</span></div>
              <div class="contract-ledger-side-kv-v3"><span>下次回款</span><b>{{ activeContractPrototype.next_payment_date || '未设置' }}</b></div>
              <div class="contract-ledger-side-kv-v3"><span>归档完整度</span><b>{{ activeContractPrototype.archiveProgress }}%</b></div>
              <div class="contract-ledger-side-kv-v3"><span>负责人</span><b>{{ activeContractPrototype.owner_name || '未分配' }}</b></div>
              <div class="contract-ledger-todos-v3">
                <article v-for="todo in contractLedgerTodoRows" :key="todo.title + todo.content" :class="{danger: todo.level==='紧急', warn: todo.level==='重要'}">
                  <strong>{{ todo.title }}</strong><span>{{ todo.content }}</span>
                </article>
                <article v-if="!contractLedgerTodoRows.length"><strong>暂无待办</strong><span>当前合同暂无预警事项。</span></article>
              </div>
              <el-button type="primary" plain @click="openContractPrototype(activeContractPrototype)">打开闭环档案</el-button>
            </aside>
          </section>
        </section>
        <el-dialog v-model="contractPrototypeDrawer" width="72vw" top="8vh" class="contract-archive-dialog" :show-close="false">
          <div v-if="selectedContractPrototype" class="contract-archive-modal-v3">
            <header class="contract-archive-head-v3">
              <div class="contract-archive-identity-v3">
                <div class="contract-archive-tags-v3">
                  <el-tag>{{ selectedContractPrototype.contract_no }}</el-tag>
                  <el-tag :type="contractDueBadgeType(selectedContractPrototype)">{{ contractDueLabel(selectedContractPrototype) }}</el-tag>
                  <el-tag v-if="selectedContractPrototype.archiveMissing.length" type="danger" effect="light">资料待补齐</el-tag>
                </div>
                <h2>{{ selectedContractPrototype.contract_name }}</h2>
                <p>{{ selectedContractPrototype.customer_name || selectedContractPrototype.client_company || '未填写客户' }} · {{ selectedContractPrototype.contract_status }} · 负责人 {{ selectedContractPrototype.owner_name || '未分配' }}</p>
              </div>
              <div class="contract-archive-money-v3">
                <article><span>合同金额</span><strong>{{ money(selectedContractPrototype.contract_amount) }}</strong></article>
                <article class="paid"><span>已回款</span><strong>{{ money(selectedContractPrototype.payment_amount) }}</strong></article>
                <article class="unpaid"><span>待回款</span><strong>{{ money(selectedContractPrototype.unpaid_amount) }}</strong></article>
              </div>
              <button class="contract-archive-close-v3" type="button" @click="contractPrototypeDrawer=false">×</button>
            </header>

            <div class="contract-archive-body-v3">
              <main class="contract-archive-content-v3">
                <section class="contract-archive-card-v3">
                  <div class="contract-archive-card-head-v3"><h3>回款计划</h3><span>到账进度 {{ contractPaymentPercent(selectedContractPrototype) }}%</span></div>
                  <div class="contract-archive-progress-v3"><i :style="{width: contractPaymentPercent(selectedContractPrototype) + '%'}"></i></div>
                  <div class="contract-pay-timeline-v3">
                    <article v-for="(plan,index) in selectedContractPrototype.paymentPlans" :key="plan.stage" :class="['contract-pay-step-v3 editable', Number(plan.paid || 0) >= Number(plan.amount || 0) ? 'done' : (index === 1 ? 'risk' : 'pending')]">
                      <div class="step-icon-v3">{{ index + 1 }}</div>
                      <div class="contract-pay-step-meta-v3"><strong>{{ plan.stage }}</strong><span>计划到账：{{ plan.date }} · {{ Number(plan.paid || 0) >= Number(plan.amount || 0) ? '已到账' : '待到账' }}</span></div>
                      <div class="contract-pay-edit-v3 relaxed">
                        <label><span>预计回款金额</span><el-input-number v-model="plan.amount" :min="0" :precision="2" controls-position="right" @change="updateContractPaymentPlan(selectedContractPrototype)" /></label>
                        <label><span>预计到账时间</span><el-date-picker v-model="plan.date" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" @change="updateContractPaymentPlan(selectedContractPrototype)" /></label>
                        <label><span>实际回款金额</span><el-input-number v-model="plan.paid" :min="0" :precision="2" controls-position="right" @change="updateContractPaymentPlan(selectedContractPrototype)" /></label>
                      </div>
                    </article>
                  </div>
                </section>

                <section class="contract-archive-card-v3">
                  <div class="contract-archive-card-head-v3"><h3>电子档案袋</h3><span>完整度 {{ selectedContractPrototype.archiveProgress }}%</span></div>
                  <div class="archive-progress drawer-progress"><span :style="{width: selectedContractPrototype.archiveProgress + '%'}"></span></div>
                  <div class="archive-file-tags archive-tags-v3">
                    <el-tag v-for="file in selectedContractPrototype.archiveFiles" :key="file" size="small" effect="plain">{{ file }}</el-tag>
                    <el-tag v-for="file in selectedContractPrototype.archiveMissing" :key="'missing-' + file" size="small" type="danger" effect="light">缺 {{ file }}</el-tag>
                  </div>
                </section>

                <section class="contract-archive-card-v3">
                  <div class="contract-archive-card-head-v3"><h3>操作留痕</h3><span>最近 4 条</span></div>
                  <article v-for="item in contractPrototypeActions.slice(0, 4)" :key="item.id" class="contract-action-log-v3">
                    <time>{{ item.date }}</time>
                    <div><strong>{{ item.type }}</strong><span>{{ item.contractName }} · {{ item.owner }}</span><p>{{ item.content }}</p></div>
                  </article>
                </section>
              </main>

              <aside class="contract-action-panel-v3">
                <section class="contract-archive-card-v3 todo">
                  <div class="contract-archive-card-head-v3"><h3>当前待办</h3><span>{{ selectedContractPrototype.alerts.length + selectedContractPrototype.archiveMissing.length }} 项</span></div>
                  <article v-for="alert in selectedContractPrototype.alerts.slice(0, 2)" :key="alert.type + alert.message"><strong>{{ alert.type }}</strong><span>{{ alert.message }}</span></article>
                  <article v-if="selectedContractPrototype.archiveMissing.length"><strong>资料缺失</strong><span>缺少 {{ selectedContractPrototype.archiveMissing.join('、') }}</span></article>
                  <article v-if="!selectedContractPrototype.alerts.length && !selectedContractPrototype.archiveMissing.length"><strong>无待办</strong><span>当前合同闭环状态正常</span></article>
                </section>

                <nav class="contract-action-tabs-v3">                  <button type="button" :class="{active: contractArchiveAction==='follow'}" @click="contractArchiveAction='follow'">补充跟进</button>
                  <button type="button" :class="{active: contractArchiveAction==='alert'}" @click="contractArchiveAction='alert'">处理预警</button>
                  <button type="button" :class="{active: contractArchiveAction==='archive'}" @click="contractArchiveAction='archive'">完成归档</button>
                </nav>

                <section class="contract-archive-card-v3 contract-action-form-v3">
                  <template v-if="contractArchiveAction==='follow'">
                    <h3>补充跟进</h3>
                    <el-input placeholder="跟进方式，如电话 / 微信" />
                    <el-input type="textarea" :rows="4" placeholder="记录本次沟通、开票或资料跟进情况" />
                    <el-button type="primary" @click="addContractFollow(selectedContractPrototype)">添加跟进</el-button>
                  </template>
                  <template v-else-if="contractArchiveAction==='alert'">
                    <h3>处理预警</h3>
                    <el-input type="textarea" :rows="5" placeholder="填写预警处理结论和复核时间" />
                    <el-button type="warning" @click="markContractAlertHandled(selectedContractPrototype.alerts[0] || selectedContractPrototype)">标记处理</el-button>
                  </template>
                  <template v-else>
                    <h3>完成归档</h3>
                    <p class="muted-text">{{ selectedContractPrototype.archiveMissing.length ? '仍缺少：' + selectedContractPrototype.archiveMissing.join('、') : '资料完整，可完成归档。' }}</p>
                    <el-button type="primary" @click="archiveContractPrototype(selectedContractPrototype)">完成归档</el-button>
                  </template>
                </section>
              </aside>
            </div>

            <footer class="contract-archive-footer-v3">
              <span>居中档案面板替代左侧抽屉，回款、预警、归档和留痕集中处理。</span>
              <div><el-button @click="contractPrototypeDrawer=false">关闭</el-button><el-button type="primary" @click="addContractFollow(selectedContractPrototype)">保存处理结果</el-button></div>
            </footer>
          </div>
        </el-dialog>

        <section v-if="active==='administration'" class="business-page administration-page" v-loading="administrationLoading">
          <div class="screen-title administration-screen-title">
            <div><h1>行政管理</h1><p>统一管理用车、报销、差旅、印章、办公用品、快递收发和访客接待。</p></div>
            <div class="title-actions"><el-button @click="loadAdministration"><el-icon><Refresh /></el-icon>刷新</el-button><el-button type="primary" @click="openAdministrationRequest()">新建申请</el-button></div>
          </div>
          <div class="administration-nav">
            <button :class="{active:administrationSection==='dashboard'}" @click="selectAdministrationSection('dashboard')">行政工作台</button>
            <button v-for="item in administrationCategories" :key="item.key" :class="{active:administrationSection===item.key}" @click="selectAdministrationSection(item.key)">{{ item.label }}</button>
            <button :class="{active:administrationSection==='ledger'}" @click="selectAdministrationSection('ledger')">行政台账</button>
          </div>
          <div class="project-summary-grid administration-metrics">
            <div class="summary-card"><label>待处理事项</label><b>{{ administrationMetrics.pending }}</b><span>项</span></div>
            <div class="summary-card"><label>今日用车</label><b>{{ administrationMetrics.todayVehicle }}</b><span>项</span></div>
            <div class="summary-card cost"><label>本月报销</label><b>{{ money(administrationMetrics.reimbursementAmount) }}</b><span>元</span></div>
            <div class="summary-card profit"><label>本月完成率</label><b>{{ administrationMetrics.completedRate }}</b><span>%</span></div>
          </div>

          <template v-if="administrationSection==='dashboard'">
            <div class="administration-dashboard-grid">
              <section class="panel administration-recent-panel">
                <div class="panel-title-row"><div><h2>近期行政事项</h2><span class="muted-text">普通员工查看本人申请，行政主管查看全部事项</span></div><el-button text @click="selectAdministrationSection('ledger')">查看全部</el-button></div>
                <el-table :data="administrationRows.slice(0,8)" stripe>
                  <el-table-column prop="request_no" label="申请单号" width="170" />
                  <el-table-column label="事项类型" width="110"><template #default="{row}">{{ administrationCategoryLabel(row.category) }}</template></el-table-column>
                  <el-table-column prop="title" label="申请主题" min-width="190" show-overflow-tooltip />
                  <el-table-column prop="applicant_name" label="申请人" width="100" />
                  <el-table-column label="状态" width="100"><template #default="{row}"><el-tag :type="administrationStatusType(row.status)">{{ row.status }}</el-tag></template></el-table-column>
                  <el-table-column label="操作" width="90"><template #default="{row}"><el-button text @click="viewAdministrationRequest(row)">查看</el-button></template></el-table-column>
                </el-table>
                <el-empty v-if="!administrationRows.length" description="暂无行政事项，点击右上角新建申请" />
              </section>
              <aside class="administration-side-stack">
                <section class="panel"><div class="panel-title-row"><h2>快捷申请</h2></div><div class="administration-quick-grid"><button v-for="item in administrationCategories" :key="item.key" @click="openAdministrationRequest(item.key)"><b>{{ item.short }}</b><span>{{ item.label }}</span><small>{{ item.description }}</small></button></div></section>
                <section class="panel administration-reminder-panel"><div class="panel-title-row"><h2>办理说明</h2></div><div class="administration-reminder"><strong>统一申请，过程留痕</strong><p>申请提交后进入部门审批，行政或财务人员在详情中推进处理状态。</p></div><div class="administration-reminder"><strong>业务数据相互关联</strong><p>报销和差旅可填写关联业务类型及编号，为后续合同、项目联动预留接口。</p></div></section>
              </aside>
            </div>
          </template>

          <template v-else>
            <section class="panel administration-ledger-panel">
              <div class="panel-title-row">
                <div><h2>{{ currentAdministrationCategory?.label || '行政台账' }}</h2><span class="muted-text">{{ currentAdministrationCategory?.description || '汇总全部行政申请和处理状态' }}</span></div>
                <div class="administration-filters"><el-input v-model="administrationKeyword" clearable placeholder="搜索单号、主题、申请人" @keyup.enter="loadAdministration" /><el-select v-model="administrationStatus" clearable placeholder="全部状态"><el-option v-for="status in ['待审批','行政处理','财务审核','待付款','已完成','已归档','已驳回','已取消']" :key="status" :label="status" :value="status" /></el-select><el-button @click="loadAdministration">查询</el-button><el-button @click="resetAdministrationFilters">重置</el-button><el-button type="primary" @click="openAdministrationRequest(currentAdministrationCategory?.key)">新建申请</el-button></div>
              </div>
              <el-table :data="administrationRows" stripe>
                <el-table-column prop="request_no" label="申请单号" width="175" />
                <el-table-column label="类型" width="105"><template #default="{row}">{{ administrationCategoryLabel(row.category) }}</template></el-table-column>
                <el-table-column prop="title" label="申请主题" min-width="190" show-overflow-tooltip />
                <el-table-column prop="applicant_name" label="申请人" width="100" />
                <el-table-column prop="department" label="部门" width="120" show-overflow-tooltip />
                <el-table-column prop="expected_date" label="办理日期" width="115" />
                <el-table-column label="金额" width="115"><template #default="{row}">{{ money(row.amount) }}</template></el-table-column>
                <el-table-column label="状态" width="105"><template #default="{row}"><el-tag :type="administrationStatusType(row.status)">{{ row.status }}</el-tag></template></el-table-column>
                <el-table-column prop="current_node" label="当前节点" width="120" />
                <el-table-column label="操作" width="150" fixed="right"><template #default="{row}"><el-button text @click="viewAdministrationRequest(row)">查看</el-button><el-button v-if="row.status==='待审批' || row.status==='已驳回'" text @click="openAdministrationRequest(row.category,row)">编辑</el-button><el-button v-if="canManageAdministration" text type="danger" @click="deleteAdministrationRequest(row)">删除</el-button></template></el-table-column>
              </el-table>
              <el-empty v-if="!administrationRows.length" description="暂无符合条件的行政事项" />
            </section>
          </template>
        </section>

        <section v-if="false && active==='productServices'" class="business-page product-service-page">
          <div class="screen-title"><div><h1>外采管理</h1><p>维护供应商和外采产品服务库，项目台账可复用供应商数据。</p></div><el-button :loading="productServiceLoading" @click="loadProductServices"><el-icon><Refresh /></el-icon>刷新</el-button></div>
          <div class="project-summary-grid"><div class="summary-card"><label>供应商数量</label><b>{{ supplierSummary.total }}</b><span>家</span></div><div class="summary-card"><label>合作中</label><b>{{ supplierSummary.active }}</b><span>家</span></div><div class="summary-card cost"><label>外采产品服务</label><b>{{ productServiceSummary.total }}</b><span>项</span></div><div class="summary-card profit"><label>启用项</label><b>{{ productServiceSummary.active }}</b><span>项</span></div></div>
          <div class="product-service-layout"><section class="panel"><div class="panel-title-row"><div><h2>供应商管理</h2><span class="muted-text">项目台账中的供应商来源于这里</span></div><div class="title-actions"><el-input v-model="productServiceKeyword" placeholder="搜索供应商" clearable @keyup.enter="loadProductServices" /><el-button @click="loadProductServices">搜索</el-button><el-button v-if="canMaintainProductServices" type="primary" @click="openSupplier">新增供应商</el-button></div></div><el-table :data="suppliers" v-loading="productServiceLoading" stripe height="360"><el-table-column prop="supplier_name" label="供应商名称" min-width="180" show-overflow-tooltip /><el-table-column prop="supplier_type" label="类型" width="110" /><el-table-column prop="contact_name" label="联系人" width="100" /><el-table-column prop="contact_phone" label="联系电话" width="130" /><el-table-column prop="status" label="状态" width="90" /><el-table-column prop="item_count" label="产品/服务" width="110" /><el-table-column prop="purchase_total" label="项目采购" width="110" /><el-table-column v-if="canMaintainProductServices" label="操作" width="130" fixed="right"><template #default="{row}"><el-button text @click="openSupplier(row)">编辑</el-button><el-button text type="danger" @click="deleteSupplier(row)">停用</el-button></template></el-table-column></el-table></section><section class="panel"><div class="panel-title-row"><div><h2>外采产品服务库</h2><span class="muted-text">按供应商维护可提供的产品或服务</span></div><el-button v-if="canMaintainProductServices" type="primary" @click="openProductServiceItem">新增产品/服务</el-button></div><el-table :data="productServiceItems" v-loading="productServiceLoading" stripe height="360"><el-table-column prop="item_name" label="产品/服务" min-width="180" show-overflow-tooltip /><el-table-column prop="item_type" label="类型" width="90" /><el-table-column prop="supplier_display_name" label="供应商" width="150" show-overflow-tooltip /><el-table-column prop="spec_content" label="规格/说明" min-width="180" show-overflow-tooltip /><el-table-column prop="unit" label="单位" width="80" /><el-table-column prop="reference_price" label="参考价" width="110" /><el-table-column prop="status" label="状态" width="90" /><el-table-column v-if="canMaintainProductServices" label="操作" width="130" fixed="right"><template #default="{row}"><el-button text @click="openProductServiceItem(row)">编辑</el-button><el-button text type="danger" @click="deleteProductServiceItem(row)">停用</el-button></template></el-table-column></el-table></section></div>
        </section>
        <section v-if="active==='productServices'" class="business-page product-service-page">
          <div class="screen-title"><div><h1>外采管理</h1><p>维护供应商和外采产品服务库，项目台账可复用供应商数据。</p></div><el-button :loading="productServiceLoading" @click="loadProductServices"><el-icon><Refresh /></el-icon>刷新</el-button></div>
          <div class="project-summary-grid"><div class="summary-card"><label>供应商数量</label><b>{{ supplierSummary.total }}</b><span>家</span></div><div class="summary-card"><label>合作中</label><b>{{ supplierSummary.active }}</b><span>家</span></div><div class="summary-card cost"><label>外采产品服务</label><b>{{ productServiceSummary.total }}</b><span>项</span></div><div class="summary-card profit"><label>启用项</label><b>{{ productServiceSummary.active }}</b><span>项</span></div></div>
          <div class="product-service-layout"><section class="panel"><div class="panel-title-row"><div><h2>供应商管理</h2><span class="muted-text">项目台账中的供应商来源于这里</span></div><div class="title-actions"><el-input v-model="productServiceKeyword" placeholder="搜索供应商" clearable @keyup.enter="loadProductServices" /><el-button @click="loadProductServices">搜索</el-button><el-button v-if="canMaintainProductServices" type="primary" @click="openSupplier">新增供应商</el-button></div></div><el-table :data="suppliers" v-loading="productServiceLoading" stripe height="360"><el-table-column prop="supplier_name" label="供应商名称" min-width="180" show-overflow-tooltip /><el-table-column prop="supplier_type" label="类型" width="110" /><el-table-column prop="contact_name" label="联系人" width="100" /><el-table-column prop="contact_phone" label="联系电话" width="130" /><el-table-column prop="status" label="状态" width="90" /><el-table-column prop="item_count" label="产品/服务" width="110" /><el-table-column prop="purchase_total" label="项目采购" width="110" /><el-table-column v-if="canMaintainProductServices" label="操作" width="130" fixed="right"><template #default="{row}"><el-button text @click="openSupplier(row)">编辑</el-button><el-button text type="danger" @click="deleteSupplier(row)">停用</el-button></template></el-table-column></el-table></section><section class="panel"><div class="panel-title-row"><div><h2>外采产品服务库</h2><span class="muted-text">按供应商维护可提供的产品或服务</span></div><el-button v-if="canMaintainProductServices" type="primary" @click="openProductServiceItem">新增产品/服务</el-button></div><el-table :data="productServiceItems" v-loading="productServiceLoading" stripe height="360"><el-table-column prop="item_name" label="产品/服务" min-width="180" show-overflow-tooltip /><el-table-column prop="item_type" label="类型" width="90" /><el-table-column prop="supplier_display_name" label="供应商" width="150" show-overflow-tooltip /><el-table-column prop="spec_content" label="规格/说明" min-width="180" show-overflow-tooltip /><el-table-column prop="unit" label="单位" width="80" /><el-table-column prop="reference_price" label="参考价" width="110" /><el-table-column prop="status" label="状态" width="90" /><el-table-column v-if="canMaintainProductServices" label="操作" width="130" fixed="right"><template #default="{row}"><el-button text @click="openProductServiceItem(row)">编辑</el-button><el-button text type="danger" @click="deleteProductServiceItem(row)">停用</el-button></template></el-table-column></el-table></section></div>
        </section>
        <section v-if="active==='operationTracking'" class="report-management operation-tracking-page">
          <div class="report-tabs page-tabs operations-merge-tabs"><button class="active">销售报告</button><button v-if="canViewOperationReportTabs" @click="reportCenterTab='salesDaily';loadSalesDailyDashboard()">销售积分</button><button @click="reportCenterTab='salesDaily';loadSalesDailyDashboard()">报告留存</button></div>
          <div v-if="isSalesConsultant" class="report-permission-note">销售顾问填报入口已保留：可继续填写和查看本人日报、周报、月报。</div>
          <div class="report-tabs page-tabs operations-merge-tabs"><button :class="{active:reportCenterTab==='work'}" @click="reportCenterTab='work';loadWorkDailyRows()">日报填报</button><button v-if="canViewOperationReportTabs" :class="{active:reportCenterTab==='salesDaily'}" @click="reportCenterTab='salesDaily';loadSalesDailyDashboard()">团队日报</button><button v-if="canViewOperationReportTabs" :class="{active:reportCenterTab==='weekly'}" @click="reportCenterTab='weekly'">团队周报</button><button v-if="canViewOperationReportTabs" :class="{active:reportCenterTab==='monthly'}" @click="reportCenterTab='monthly'">团队月报</button></div>
          <div class="screen-title">
            <div>
              <h1>周报日报</h1>
              <p>{{ isSalesConsultant ? '围绕本人工作日报和工作周报进行跟踪' : '围绕运营周报/月报、工作日报、工作周报和报告归档进行统一跟踪' }}</p>
            </div>
            <div class="report-title-actions">
              <el-button @click="exportGeneratedReport('word')">导出 Word</el-button>
              <el-button @click="exportGeneratedReport('pdf')">导出 PDF</el-button>
            </div>
          </div>
          <div class="report-tabs page-tabs">
            <button v-if="canViewOperationReportTabs" :class="{active:reportCenterTab==='weekly'}" @click="reportCenterTab='weekly'">运营周报</button>
            <button v-if="canViewOperationReportTabs" :class="{active:reportCenterTab==='monthly'}" @click="reportCenterTab='monthly'">运营月报</button>
            <button v-if="canViewOperationReportTabs" :class="{active:reportCenterTab==='salesDaily'}" @click="reportCenterTab='salesDaily';loadSalesDailyDashboard()">日报（销售顾问）</button>
            <button :class="{active:reportCenterTab==='work'}" @click="reportCenterTab='work'">工作周报</button>
          </div>

          <!-- ========== 运营周报 Tab ========== -->
          <section v-if="reportCenterTab==='weekly'" class="report-module">
            <section class="panel report-generator-panel">
              <div class="report-module-head">
                <div>
                  <h2>运营周报</h2>
                  <p>仅运营主管和系统管理员可生成。数据来源：① 员工工作周报 ② 商机管理 ③ 认证跟踪（年审）④ 合同管理新增合同</p>
                </div>
                <div class="report-action-row">
                  <el-button type="primary" :disabled="!canManageOperationReports" @click="generateWeeklyReport">AI生成运营周报</el-button>
                </div>
              </div>
              <div v-if="!canManageOperationReports" class="report-permission-note">当前账号仅可查看，运营周报生成权限限定为运营主管和系统管理员。</div>
              <!-- 核心指标卡片 -->
              <div class="report-stat-grid">
                <article v-for="item in weeklyStats" :key="item.label" :class="item.tone">
                  <label>{{ item.label }}</label>
                  <b>{{ item.value }}</b>
                  <span>{{ item.hint }}</span>
                </article>
              </div>
            </section>
            <!-- 商机管理统计 -->
            <section v-if="weeklyOperationStatsData?.opportunities" class="panel">
              <div class="panel-title-row"><h2>商机管理统计</h2><span class="muted-text">数据来源：商机管理</span></div>
              <div class="report-stat-grid">
                <article class="cyan"><label>跟进中商机</label><b>{{ weeklyOperationStatsData.summary?.trackingOpportunityCount || 0 }}</b></article>
                <article class="green"><label>本期新增</label><b>{{ weeklyOperationStatsData.summary?.periodNewOpportunityCount || 0 }}</b></article>
                <article class="cyan"><label>本期跟进商机</label><b>{{ weeklyOperationStatsData.summary?.periodFollowOpportunityCount || 0 }}</b><span>记录 {{ weeklyOperationStatsData.summary?.periodFollowRecordCount || 0 }} 条</span></article>
                <article class="green"><label>成交归档</label><b>{{ weeklyOperationStatsData.summary?.wonArchivePeriod || 0 }}</b></article>
                <article class="amber"><label>丢单归档</label><b>{{ weeklyOperationStatsData.summary?.lostArchivePeriod || 0 }}</b></article>
              </div>
              <el-table :data="opportunityReportRows(weeklyOperationStatsData)" stripe size="small">
                <el-table-column prop="employeeName" label="员工" width="120" />
                <el-table-column label="跟进中" width="100"><template #default="{row}">{{ row.trackingOpportunityCount || 0 }}</template></el-table-column>
                <el-table-column label="本期新增" width="100"><template #default="{row}">{{ row.periodNewOpportunityCount || 0 }}</template></el-table-column>
                <el-table-column label="本期跟进" width="100"><template #default="{row}">{{ row.periodFollowOpportunityCount || 0 }}</template></el-table-column>
                <el-table-column label="跟进记录" width="100"><template #default="{row}">{{ row.periodFollowRecordCount || 0 }}</template></el-table-column>
                <el-table-column label="本期成交" width="100"><template #default="{row}">{{ row.wonArchivePeriod || 0 }}</template></el-table-column>
                <el-table-column label="本期丢单" width="100"><template #default="{row}">{{ row.lostArchivePeriod || 0 }}</template></el-table-column>
                <el-table-column label="累计商机" min-width="100"><template #default="{row}">{{ row.totalOpportunityCount || 0 }}</template></el-table-column>
              </el-table>
            </section>
            <!-- 认证到期预警 -->
            <section v-if="weeklyOperationStatsData?.certificationAlerts" class="panel">
              <div class="panel-title-row"><h2>认证到期预警</h2><span class="muted-text">数据来源：认证跟踪（年审）</span></div>
              <div class="cert-alert-grid">
                <article class="cert-bucket overdue"><strong>已逾期</strong><b>{{ weeklyOperationStatsData.certificationAlerts.counts?.overdue || 0 }}</b><p v-for="r in weeklyOperationStatsData.certificationAlerts.overdue?.slice(0,5)" :key="r.id">{{ r.customerName }} ({{ r.expiryDate }}) - {{ r.ownerName }}</p></article>
                <article class="cert-bucket danger"><strong>7天内</strong><b>{{ weeklyOperationStatsData.certificationAlerts.counts?.within7Days || 0 }}</b><p v-for="r in weeklyOperationStatsData.certificationAlerts.within7Days?.slice(0,5)" :key="r.id">{{ r.customerName }} ({{ r.expiryDate }}) - {{ r.ownerName }}</p></article>
                <article class="cert-bucket warning"><strong>15天内</strong><b>{{ weeklyOperationStatsData.certificationAlerts.counts?.within15Days || 0 }}</b><p v-for="r in weeklyOperationStatsData.certificationAlerts.within15Days?.slice(0,5)" :key="r.id">{{ r.customerName }} ({{ r.expiryDate }}) - {{ r.ownerName }}</p></article>
                <article class="cert-bucket info"><strong>30天内</strong><b>{{ weeklyOperationStatsData.certificationAlerts.counts?.within30Days || 0 }}</b><p v-for="r in weeklyOperationStatsData.certificationAlerts.within30Days?.slice(0,5)" :key="r.id">{{ r.customerName }} ({{ r.expiryDate }}) - {{ r.ownerName }}</p></article>
              </div>
            </section>
            <!-- 本周新增合同 -->
            <section v-if="weeklyOperationStatsData?.newContracts" class="panel">
              <div class="panel-title-row"><h2>本周新增合同</h2><span class="muted-text">数据来源：合同管理</span></div>
              <el-table :data="weeklyOperationStatsData.newContracts" stripe size="small">
                <el-table-column prop="contractNo" label="合同编号" width="160" />
                <el-table-column prop="customerName" label="客户名称" min-width="180" />
                <el-table-column label="签单价" width="120"><template #default="{row}">¥{{ money(row.contractAmount) }}</template></el-table-column>
                <el-table-column label="回款" width="120"><template #default="{row}">¥{{ money(row.periodPaymentAmount) }}</template></el-table-column>
                <el-table-column prop="ownerName" label="负责人" width="100" />
                <el-table-column prop="contractStatus" label="合同状态" width="100"><template #default="{row}"><el-tag size="small">{{ row.contractStatus }}</el-tag></template></el-table-column>
                <el-table-column prop="paymentStatus" label="回款状态" width="100"><template #default="{row}"><el-tag size="small" :type="row.paymentStatus==='已回款'?'success':'warning'">{{ row.paymentStatus }}</el-tag></template></el-table-column>
              </el-table>
            </section>
            <!-- 员工工作周报提交情况 -->
            <section v-if="staffWorkWeeklies.length" class="panel">
              <div class="panel-title-row"><h2>员工工作周报提交情况</h2><span class="muted-text">数据来源：工作周报</span></div>
              <el-table :data="staffWorkWeeklies" stripe size="small">
                <el-table-column prop="owner" label="提交人" width="120" />
                <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.status==='已提交'?'success':'warning'">{{ row.status }}</el-tag></template></el-table-column>
                <el-table-column prop="title" label="报告名称" min-width="220" />
                <el-table-column prop="updated" label="更新时间" width="180" />
              </el-table>
            </section>
            <!-- AI生成报告草稿 -->
            <section v-if="aiReportDraftVisible" class="panel report-draft-panel">
              <div class="panel-title-row"><div><h2>{{ activeGeneratedTitle() }}</h2><span class="muted-text">AI基于工作周报、商机管理、认证跟踪、合同管理关键数据生成</span></div><div><el-button @click="saveGeneratedReport('草稿')">保存草稿</el-button><el-button @click="previewGeneratedReport">预览</el-button><el-button type="success" @click="saveGeneratedReport('已提交')">提交</el-button></div></div>
              <div class="draft-section-grid"><article v-for="section in weeklyReportSections" :key="section.title"><header><strong>{{ section.title }}</strong></header><p contenteditable="true" @input="onDraftEdit(section.title, $event)">{{ section.content }}</p></article></div>
            </section>
          </section>

          <!-- ========== 运营月报 Tab ========== -->
          <section v-if="reportCenterTab==='monthly'" class="report-module">
            <section class="panel report-generator-panel">
              <div class="report-module-head">
                <div>
                  <h2>运营月报</h2>
                  <p>仅运营主管和系统管理员可生成。数据来源：① 员工工作周报 ② 商机管理 ③ 认证跟踪（年审）④ 合同管理新增合同 + 月度环比趋势</p>
                </div>
                <div class="report-action-row">
                  <el-button type="primary" :disabled="!canManageOperationReports" @click="generateMonthlyReport">AI生成运营月报</el-button>
                </div>
              </div>
              <div v-if="!canManageOperationReports" class="report-permission-note">当前账号仅可查看，运营月报生成权限限定为运营主管和系统管理员。</div>
              <div class="report-stat-grid">
                <article v-for="item in monthlyStats" :key="item.label" :class="item.tone">
                  <label>{{ item.label }}</label>
                  <b>{{ item.value }}</b>
                  <span>{{ item.hint }}</span>
                </article>
              </div>
            </section>
            <!-- 商机管理统计 -->
            <section v-if="monthlyOperationStatsData?.opportunities" class="panel">
              <div class="panel-title-row"><h2>商机管理统计</h2><span class="muted-text">数据来源：商机管理</span></div>
              <div class="report-stat-grid">
                <article class="cyan"><label>跟进中商机</label><b>{{ monthlyOperationStatsData.summary?.trackingOpportunityCount || 0 }}</b></article>
                <article class="green"><label>本期新增</label><b>{{ monthlyOperationStatsData.summary?.periodNewOpportunityCount || 0 }}</b></article>
                <article class="cyan"><label>本期跟进商机</label><b>{{ monthlyOperationStatsData.summary?.periodFollowOpportunityCount || 0 }}</b><span>记录 {{ monthlyOperationStatsData.summary?.periodFollowRecordCount || 0 }} 条</span></article>
                <article class="green"><label>成交归档</label><b>{{ monthlyOperationStatsData.summary?.wonArchivePeriod || 0 }}</b></article>
                <article class="amber"><label>丢单归档</label><b>{{ monthlyOperationStatsData.summary?.lostArchivePeriod || 0 }}</b></article>
              </div>
              <el-table :data="opportunityReportRows(monthlyOperationStatsData)" stripe size="small">
                <el-table-column prop="employeeName" label="员工" width="120" />
                <el-table-column label="跟进中" width="100"><template #default="{row}">{{ row.trackingOpportunityCount || 0 }}</template></el-table-column>
                <el-table-column label="本期新增" width="100"><template #default="{row}">{{ row.periodNewOpportunityCount || 0 }}</template></el-table-column>
                <el-table-column label="本期跟进" width="100"><template #default="{row}">{{ row.periodFollowOpportunityCount || 0 }}</template></el-table-column>
                <el-table-column label="跟进记录" width="100"><template #default="{row}">{{ row.periodFollowRecordCount || 0 }}</template></el-table-column>
                <el-table-column label="本期成交" width="100"><template #default="{row}">{{ row.wonArchivePeriod || 0 }}</template></el-table-column>
                <el-table-column label="本期丢单" width="100"><template #default="{row}">{{ row.lostArchivePeriod || 0 }}</template></el-table-column>
                <el-table-column label="累计商机" min-width="100"><template #default="{row}">{{ row.totalOpportunityCount || 0 }}</template></el-table-column>
              </el-table>
            </section>
            <!-- 周趋势对比 -->
            <section v-if="monthlyOperationStatsData?.trends" class="panel">
              <div class="panel-title-row"><h2>周趋势对比</h2><span class="muted-text">数据来源：各周汇总</span></div>
              <el-table :data="monthlyOperationStatsData.trends.weeks" stripe size="small">
                <el-table-column prop="week" label="周次" width="80" />
                <el-table-column prop="startDate" label="起" width="110" />
                <el-table-column prop="endDate" label="止" width="110" />
                <el-table-column label="电话" width="80"><template #default="{row}">{{ row.callCount || 0 }}</template></el-table-column>
                <el-table-column label="微信" width="80"><template #default="{row}">{{ row.actualWechatCount || 0 }}</template></el-table-column>
                <el-table-column label="意向" width="80"><template #default="{row}">{{ row.actualIntentCount || 0 }}</template></el-table-column>
                <el-table-column label="合同数" width="80"><template #default="{row}">{{ row.contractCount || 0 }}</template></el-table-column>
                <el-table-column label="合同金额" width="120"><template #default="{row}">¥{{ money(row.contractAmount) }}</template></el-table-column>
              </el-table>
              <!-- 环比变化 -->
              <div class="mom-compare" v-if="monthlyOperationStatsData.trends.monthOverMonth" style="margin-top:12px;padding:10px;background:#f8fafc;border-radius:6px;">
                <span style="font-weight:700;">环比变化（上月{{ monthlyOperationStatsData.trends.monthOverMonth.previousLabel }}）：</span>
                <span>合同数 {{ monthlyOperationStatsData.trends.monthOverMonth.contractCount?.change || '-' }}</span>
                <span style="margin-left:12px;">合同金额 {{ monthlyOperationStatsData.trends.monthOverMonth.contractAmount?.change || '-' }}</span>
                <span style="margin-left:12px;">电话 {{ monthlyOperationStatsData.trends.monthOverMonth.callCount?.change || '-' }}</span>
              </div>
            </section>
            <!-- 认证年审统计 -->
            <section v-if="monthlyOperationStatsData?.certificationSummary" class="panel">
              <div class="panel-title-row"><h2>认证年审统计</h2><span class="muted-text">数据来源：认证跟踪（年审）</span></div>
              <div class="report-stat-grid" style="grid-template-columns: repeat(3,1fr);">
                <article class="green"><label>已逾期</label><b>{{ monthlyOperationStatsData.certificationSummary.overdue || 0 }}</b></article>
                <article class="amber"><label>本月到期</label><b>{{ monthlyOperationStatsData.certificationSummary.dueThisMonth || 0 }}</b></article>
                <article class="green"><label>本月完成</label><b>{{ monthlyOperationStatsData.certificationSummary.handledThisMonth || 0 }}</b></article>
              </div>
            </section>
            <!-- 合同回款汇总 -->
            <section v-if="monthlyOperationStatsData?.contractPipeline" class="panel">
              <div class="panel-title-row"><h2>合同回款汇总</h2><span class="muted-text">数据来源：合同管理</span></div>
              <el-table :data="monthlyOperationStatsData.contractPipeline.recent" stripe size="small">
                <el-table-column prop="contractNo" label="合同编号" width="160" />
                <el-table-column prop="customerName" label="客户名称" min-width="180" />
                <el-table-column label="签单价" width="120"><template #default="{row}">¥{{ money(row.contractAmount) }}</template></el-table-column>
                <el-table-column label="回款" width="120"><template #default="{row}">¥{{ money(row.periodPaymentAmount) }}</template></el-table-column>
                <el-table-column label="待回款" width="120"><template #default="{row}">¥{{ money(row.unpaidAmount) }}</template></el-table-column>
                <el-table-column prop="ownerName" label="负责人" width="100" />
                <el-table-column prop="contractStatus" label="状态" width="90"><template #default="{row}"><el-tag size="small">{{ row.contractStatus }}</el-tag></template></el-table-column>
              </el-table>
              <!-- 按状态汇总 -->
              <div v-if="monthlyOperationStatsData.contractPipeline.byStatus?.length" style="margin-top:12px;">
                <span v-for="s in monthlyOperationStatsData.contractPipeline.byStatus" :key="s.status" style="margin-right:16px;">
                  <el-tag size="small">{{ s.status }}</el-tag> {{ s.count }}份 / ¥{{ money(s.amount) }}
                </span>
              </div>
            </section>
            <!-- AI生成报告草稿 -->
            <section v-if="aiReportDraftVisible" class="panel report-draft-panel">
              <div class="panel-title-row"><div><h2>{{ activeGeneratedTitle() }}</h2><span class="muted-text">AI基于工作周报、商机管理、认证跟踪、合同管理及环比趋势数据生成</span></div><div><el-button @click="saveGeneratedReport('草稿')">保存草稿</el-button><el-button @click="previewGeneratedReport">预览</el-button><el-button type="success" @click="saveGeneratedReport('已提交')">提交</el-button></div></div>
              <div class="draft-section-grid"><article v-for="section in monthlyReportSections" :key="section.title"><header><strong>{{ section.title }}</strong></header><p contenteditable="true" @input="onDraftEdit(section.title, $event)">{{ section.content }}</p></article></div>
            </section>
          </section>

          <section v-if="reportCenterTab==='salesDaily'" class="report-module sales-daily-module" v-loading="salesDailyLoading">
            <section class="panel report-generator-panel">
              <div class="report-module-head">
                <div>
                  <h2>日报（销售顾问）</h2>
                  <p>按日期查看每个销售顾问当日工作日报，运营主管可维护，超级管理员和系统管理员仅查看与导出。</p>
                </div>
                <div class="report-action-row work-week-actions">
                  <el-date-picker v-model="salesDailyDate" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" style="width:150px" @change="loadSalesDailyDashboard" />
                  <el-select v-model="salesDailyStatusFilter" style="width:130px">
                    <el-option label="全部状态" value="全部" />
                    <el-option label="已提交" value="已提交" />
                    <el-option label="待关注" value="待关注" />
                    <el-option label="未提交" value="未提交" />
                  </el-select>
                  <el-button v-if="canMaintainSalesDaily" @click="createSalesDailyForMissing">新增日报</el-button>
                  <el-button v-if="canSendSalesDailyReminder" type="warning" @click="openSalesDailyReminder()">批量提醒未提交</el-button>
                  <el-button type="primary" @click="generateSalesDailyAiSummary">AI汇总生成</el-button>
                  <el-button @click="exportSalesDaily('word')">导出Word</el-button>
                  <el-button @click="exportSalesDaily('pdf')">导出PDF</el-button>
                </div>
              </div>
              <div v-if="!canMaintainSalesDaily" class="report-permission-note">当前账号为只读查看：可查看销售顾问日报并导出，不提供新增、编辑、删除入口。</div>
              <div class="report-stat-grid sales-daily-stats">
                <article v-for="item in salesDailySummaryCards" :key="item.label" :class="item.tone">
                  <label>{{ item.label }}</label>
                  <b>{{ item.value }}</b>
                  <span>{{ item.hint }}</span>
                </article>
              </div>
            </section>

            <div class="report-tabs sales-daily-sub-tabs">
              <button :class="{active:salesDailyViewTab==='overview'}" @click="salesDailyViewTab='overview'">汇总概览</button>
              <button :class="{active:salesDailyViewTab==='daily'}" @click="salesDailyViewTab='daily'">当天日报</button>
              <button :class="{active:salesDailyViewTab==='ai'}" @click="salesDailyViewTab='ai'">AI汇总</button>
              <button :class="{active:salesDailyViewTab==='export'}" @click="salesDailyViewTab='export'">导出记录</button>
            </div>

            <section v-if="salesDailyViewTab==='overview'" class="sales-daily-layout">
              <section class="panel sales-daily-table-panel">
                <div class="panel-title-row">
                  <div>
                    <h2>销售顾问日报概览</h2>
                    <span class="muted-text">{{ salesDailyData?.date || salesDailyDate }} · {{ salesDailyContext.period }} · {{ salesDailyContext.day }}</span>
                  </div>
                  <el-button @click="loadSalesDailyDashboard">刷新</el-button>
                </div>
                <el-table :data="salesDailyRows" stripe highlight-current-row @current-change="selectSalesDailyRow">
                  <el-table-column prop="ownerName" label="销售顾问" width="120" />
                  <el-table-column prop="status" label="状态" width="100">
                    <template #default="{row}">
                      <el-tag :type="!row.submitted ? 'danger' : row.status==='待关注' ? 'warning' : 'success'">{{ row.status }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column label="电话" width="115"><template #default="{row}">{{ row.callActual || 0 }} / {{ row.callTarget || 0 }}</template></el-table-column>
                  <el-table-column label="接通率" width="95"><template #default="{row}"><el-tag type="primary">{{ row.callRate || '0%' }}</el-tag></template></el-table-column>
                  <el-table-column label="意向" width="105"><template #default="{row}">{{ row.intentActual || 0 }} / {{ row.intentTarget || 0 }}</template></el-table-column>
                  <el-table-column label="微信" width="105"><template #default="{row}">{{ row.wechatActual || 0 }} / {{ row.wechatTarget || 0 }}</template></el-table-column>
                  <el-table-column prop="updated" label="最后提交" min-width="145" />
                  <el-table-column label="提醒状态" width="135">
                    <template #default="{row}">
                      <el-tag v-if="row.reminderCount" :type="row.reminderStatus==='已读' ? 'success' : 'warning'">{{ row.reminderStatus }} {{ row.reminderCount }}次</el-tag>
                      <span v-else class="muted-text">未提醒</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="操作" width="230" fixed="right">
                    <template #default="{row}">
                      <el-button text @click="selectSalesDailyRow(row)">详情</el-button>
                      <el-button v-if="canSendSalesDailyReminder && !row.submitted" text type="warning" @click="openSalesDailyReminder(row)">{{ row.reminderCount ? '再次提醒' : '提醒' }}</el-button>
                      <el-button v-if="canMaintainSalesDaily" text @click="editSalesDailyRow(row)">编辑</el-button>
                      <el-button v-if="canMaintainSalesDaily && row.submitted" text type="danger" @click="deleteSalesDailyRow(row)">删除</el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </section>

              <aside class="panel sales-daily-detail-panel">
                <div class="panel-title-row">
                  <div>
                    <h2>{{ selectedSalesDailyRow?.ownerName || '销售顾问详情' }}</h2>
                    <span class="muted-text">{{ selectedSalesDailyRow?.submitted ? (selectedSalesDailyRow.savedAt || selectedSalesDailyRow.updated || '已提交') : '未提交日报' }}</span>
                  </div>
                  <el-tag v-if="selectedSalesDailyRow" :type="!selectedSalesDailyRow.submitted ? 'danger' : selectedSalesDailyRow.status==='待关注' ? 'warning' : 'success'">{{ selectedSalesDailyRow.status }}</el-tag>
                </div>
                <template v-if="selectedSalesDailyRow">
                  <div class="sales-daily-detail-grid">
                    <article><label>电话目标/实际</label><b>{{ selectedSalesDailyRow.callTarget || 0 }} / {{ selectedSalesDailyRow.callActual || 0 }}</b></article>
                    <article><label>接通数量</label><b>{{ selectedSalesDailyRow.callConnected || 0 }}</b></article>
                    <article><label>意向客户</label><b>{{ selectedSalesDailyRow.intentTarget || 0 }} / {{ selectedSalesDailyRow.intentActual || 0 }}</b></article>
                    <article><label>微信新增</label><b>{{ selectedSalesDailyRow.wechatTarget || 0 }} / {{ selectedSalesDailyRow.wechatActual || 0 }}</b></article>
                  </div>
                  <div class="sales-daily-other">
                    <h3>其他事项</h3>
                    <p>{{ selectedSalesDailyRow.otherText || '暂无其他事项' }}</p>
                  </div>
                  <div class="sales-daily-other">
                    <h3>提醒状态</h3>
                    <p>{{ selectedSalesDailyRow.reminderCount ? (selectedSalesDailyRow.reminderStatus + ' · 已提醒 ' + selectedSalesDailyRow.reminderCount + ' 次 · ' + (selectedSalesDailyRow.lastRemindedAt || '')) : '今日暂未提醒' }}</p>
                  </div>
                  <div v-if="canMaintainSalesDaily" class="report-action-row">
                    <el-button @click="editSalesDailyRow(selectedSalesDailyRow)">编辑日报</el-button>
                    <el-button type="danger" :disabled="!selectedSalesDailyRow.submitted" @click="deleteSalesDailyRow(selectedSalesDailyRow)">删除日报</el-button>
                  </div>
                  <div v-if="canSendSalesDailyReminder && !selectedSalesDailyRow.submitted" class="report-action-row">
                    <el-button type="warning" @click="openSalesDailyReminder(selectedSalesDailyRow)">{{ selectedSalesDailyRow.reminderCount ? '再次提醒' : '发送提醒' }}</el-button>
                  </div>
                </template>
                <el-empty v-else description="暂无销售顾问数据" />
              </aside>
            </section>

            <section v-if="salesDailyViewTab==='daily'" class="panel sales-daily-daily-panel">
              <div class="panel-title-row">
                <div>
                  <h2>当天日报明细</h2>
                  <span class="muted-text">{{ salesDailyData?.date || salesDailyDate }} · 展示当前筛选状态下的销售顾问日报原始行</span>
                </div>
                <el-button @click="loadSalesDailyDashboard">刷新</el-button>
              </div>
              <div class="sales-daily-card-grid">
                <article v-for="row in salesDailyRows" :key="row.ownerId" class="sales-daily-person-card">
                  <header>
                    <div>
                      <strong>{{ row.ownerName }}</strong>
                      <span>{{ row.savedAt || row.updated || '暂无提交时间' }}</span>
                    </div>
                    <el-tag :type="!row.submitted ? 'danger' : row.status==='待关注' ? 'warning' : 'success'">{{ row.status }}</el-tag>
                  </header>
                  <template v-if="row.submitted && row.rows?.length">
                    <div v-for="item in row.rows" :key="item.id || item.no || item.project" class="sales-daily-line">
                      <strong>{{ item.project || '事项' }}</strong>
                      <span>目标 {{ item.target ?? '-' }}</span>
                      <span>实际 {{ item.actual ?? '-' }}</span>
                      <span v-if="item.connected !== null && item.connected !== undefined">接通 {{ item.connected }}</span>
                      <p>{{ item.content || item.remark || '暂无填写内容' }}</p>
                    </div>
                  </template>
                  <div v-else class="sales-daily-empty-line">当天未提交日报</div>
                  <footer v-if="canMaintainSalesDaily">
                    <el-button v-if="canSendSalesDailyReminder && !row.submitted" size="small" type="warning" @click="openSalesDailyReminder(row)">{{ row.reminderCount ? '再次提醒' : '提醒' }}</el-button>
                    <el-button size="small" @click="editSalesDailyRow(row)">{{ row.submitted ? '编辑日报' : '补录日报' }}</el-button>
                    <el-button v-if="row.submitted" size="small" type="danger" @click="deleteSalesDailyRow(row)">删除</el-button>
                  </footer>
                  <footer v-else-if="canSendSalesDailyReminder && !row.submitted">
                    <el-button size="small" type="warning" @click="openSalesDailyReminder(row)">{{ row.reminderCount ? '再次提醒' : '提醒' }}</el-button>
                  </footer>
                </article>
              </div>
              <el-empty v-if="!salesDailyRows.length" description="暂无销售顾问日报数据" />
            </section>

            <section v-if="salesDailyViewTab==='ai'" class="panel sales-daily-ai-panel">
              <div class="panel-title-row">
                <div>
                  <h2>AI汇总预览</h2>
                  <span class="muted-text">可直接随 Word/PDF 导出，作为当日销售日报汇总说明。</span>
                </div>
                <el-button type="primary" @click="generateSalesDailyAiSummary">重新生成</el-button>
              </div>
              <p class="sales-daily-ai-text">{{ salesDailyAiVisible ? salesDailyAiSummary : '点击“AI汇总生成”后展示当日销售顾问日报摘要、异常人员和明日建议。' }}</p>
            </section>

            <section v-if="salesDailyViewTab==='export'" class="panel sales-daily-export-panel">
              <div class="panel-title-row">
                <div>
                  <h2>导出记录</h2>
                  <span class="muted-text">按当前日期导出销售顾问日报汇总，导出内容包含概览、当天日报明细和AI汇总。</span>
                </div>
              </div>
              <div class="sales-daily-export-actions">
                <article>
                  <strong>Word 汇总</strong>
                  <span>适合内部流转、二次编辑和归档。</span>
                  <el-button type="primary" @click="exportSalesDaily('word')">导出 Word</el-button>
                </article>
                <article>
                  <strong>PDF 汇总</strong>
                  <span>适合固定版式留存、发送和打印。</span>
                  <el-button @click="exportSalesDaily('pdf')">导出 PDF</el-button>
                </article>
              </div>
            </section>
          </section>

          <section v-if="reportCenterTab==='work'" class="report-module">
            <section class="panel report-generator-panel">
              <div class="report-module-head">
                <div><h2>工作周报</h2><p>{{ workWeekLabel }}，按周一至周日记录每日工作，AI仅根据日报表格生成图文工作周报。</p></div>
                <div class="report-action-row work-week-actions">
                  <el-button @click="changeWorkWeek(-1)">上一周</el-button>
                  <el-button @click="resetWorkWeek">本周</el-button>
                  <el-button @click="changeWorkWeek(1)">下一周</el-button>
                  <el-select v-if="canManageOperationReports" v-model="selectedWorkReportOwnerId" placeholder="选择销售顾问" style="width:180px" @change="changeWorkReportOwner">
                    <el-option v-for="item in workReportOwnerOptions" :key="item.id" :label="item.name" :value="item.id" />
                  </el-select>
                  <el-button type="primary" @click="generateWorkReport">AI生成工作周报</el-button>
                </div>
              </div>
              <div class="daily-work-grid">
                <article v-for="day in weekDays" :key="day" :class="{ 'is-today': workDayMetas[day].isToday }">
                  <header>
                    <div class="daily-work-title" :class="{ 'is-today': workDayMetas[day].isToday }">
                      <strong>{{ workDayMetas[day].title }}</strong>
                      <em v-if="workDayMetas[day].isToday">今天</em>
                      <el-tag v-if="workDailySaved[day]" type="success" size="small">已保存</el-tag>
                      <span>{{ workDayMetas[day].city }} · {{ workDayMetas[day].weather }}<template v-if="workDayMetas[day].temperature"> · {{ workDayMetas[day].temperature }}</template></span>
                    </div>
                    <el-button
                      size="small"
                      :type="workDailySaved[day] ? 'success' : 'primary'"
                      :disabled="isSalesConsultant && workDailySaved[day]"
                      @click="saveWorkDailyRows(day)"
                    >{{ workDailySaved[day] ? '已保存' : '保存日报' }}</el-button>
                  </header>
                  <el-table :data="workDailyRows[day]" size="small" border>
                    <el-table-column prop="no" label="序号" width="60" />
                    <el-table-column prop="project" label="项目" min-width="130" />
                    <el-table-column label="基础目标" width="120"><template #default="{row}"><el-input-number v-if="row.project!=='其他'" v-model="row.baseTarget" :min="0" :controls="false" disabled /><span v-else class="muted-text">-</span></template></el-table-column>
                    <el-table-column label="挑战目标" width="120"><template #default="{row}"><el-input-number v-if="row.project!=='其他'" v-model="row.challengeTarget" :min="0" :controls="false" disabled /><span v-else class="muted-text">-</span></template></el-table-column>
                    <el-table-column label="基础目标完成率" width="135"><template #default="{row}"><span v-if="row.project!=='其他'">{{ row.baseTarget ? Math.round(Number(row.actual || 0) / Number(row.baseTarget) * 100) + '%' : '-' }}</span><span v-else class="muted-text">-</span></template></el-table-column>
                    <el-table-column label="挑战目标完成率" width="135"><template #default="{row}"><span v-if="row.project!=='其他'">{{ row.challengeTarget ? Math.round(Number(row.actual || 0) / Number(row.challengeTarget) * 100) + '%' : '-' }}</span><span v-else class="muted-text">-</span></template></el-table-column>
                    <el-table-column label="目标" width="120"><template #default="{row}"><el-input-number v-if="row.project!=='其他'" v-model="row.target" :min="0" :controls="false" :disabled="isSalesConsultant && workDailySaved[day]" /></template></el-table-column>
                    <el-table-column label="实际完成" width="120"><template #default="{row}"><el-input-number v-if="row.project!=='其他'" v-model="row.actual" :min="0" :controls="false" :disabled="isSalesConsultant && workDailySaved[day]" /></template></el-table-column>
                    <el-table-column label="接通" width="120"><template #default="{row}"><el-input-number v-if="row.project==='电话数量'" v-model="row.connected" :min="0" :controls="false" :disabled="isSalesConsultant && workDailySaved[day]" /><span v-else class="muted-text">-</span></template></el-table-column>
                    <el-table-column label="接通率" width="110"><template #default="{row}"><el-tag v-if="row.project==='电话数量'" type="primary">{{ callRate(row) }}</el-tag><span v-else class="muted-text">-</span></template></el-table-column>
                    <el-table-column label="备注/其他" min-width="240"><template #default="{row}"><el-input v-if="row.project==='其他'" v-model="row.content" placeholder="填写其他工作事项" :disabled="isSalesConsultant && workDailySaved[day]" /><el-input v-else v-model="row.remark" placeholder="可填写异常说明或重点客户" :disabled="isSalesConsultant && workDailySaved[day]" /></template></el-table-column>
                  </el-table>
                </article>
              </div>
            </section>
            <section v-if="workReportVisible" class="panel report-draft-panel">
              <div class="panel-title-row"><div><h2>{{ activeGeneratedTitle() }}</h2><span class="muted-text">由每日工作日报汇总生成</span><el-tag v-if="currentSavedWorkReport" type="success" size="small" style="margin-left:10px">已保存 · {{ currentSavedWorkReport.status }}</el-tag></div><div><el-button @click="saveGeneratedReport('草稿')">保存草稿</el-button><el-button @click="previewGeneratedReport">预览</el-button><el-button type="success" @click="saveGeneratedReport('已提交')">提交</el-button></div></div>
              <div class="draft-section-grid"><article v-for="section in workReportSections" :key="section.title"><header><strong>{{ section.title }}</strong></header><p contenteditable="true" @input="onDraftEdit(section.title, $event)">{{ section.content }}</p></article></div>
            </section>
          </section>

          <section class="panel">
            <div class="panel-title-row">
              <h2>报告留存</h2>
              <span class="muted-text">{{ isSalesConsultant ? '仅展示本人保存的工作周报' : '仅展示新报告中心保存后的记录，旧周报/月报业务入口已废弃' }}</span>
              <el-select v-if="canManageOperationReports" v-model="selectedReportOwner" clearable placeholder="筛选销售顾问周报" style="width:190px">
                <el-option v-for="item in workReportOwnerOptions" :key="item.id" :label="item.name" :value="item.name" />
              </el-select>
              <span v-if="isSystemAdmin && batchSelectedIds.length" style="margin-left:auto;display:flex;gap:8px;">
                <el-button type="warning" size="small" @click="handleBatchUpdate">批量修改 ({{ batchSelectedIds.length }})</el-button>
                <el-button type="danger" size="small" @click="handleBatchDelete">批量删除 ({{ batchSelectedIds.length }})</el-button>
              </span>
            </div>
            <el-table :data="reportArchiveRows" stripe @selection-change="onBatchSelect">
              <el-table-column v-if="isSystemAdmin" type="selection" width="50" />
              <el-table-column prop="title" label="报告名称" min-width="260" />
              <el-table-column prop="type" label="报告类型" width="120" />
              <el-table-column prop="period" label="统计周期" width="180" />
              <el-table-column prop="owner" label="提交人" width="110" />
              <el-table-column prop="updated" label="更新时间" width="180" />
              <el-table-column prop="status" label="状态" width="110"><template #default="{row}"><el-tag :type="row.status==='已提交' ? 'success' : row.status==='草稿' ? 'warning' : 'info'">{{ row.status }}</el-tag></template></el-table-column>
            <el-table-column label="操作" width="280"><template #default="{row}"><el-button v-if="canViewOperationReport(row)" text @click="viewReport(row)">查看</el-button><el-button v-if="canEditOperationReport(row)" text @click="editReport(row)">编辑</el-button><el-button v-if="canExportOperationReport(row)" text @click="exportSavedReport(row)">导出Word</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
        </section>

        <section v-if="['knowledgeHome','knowledgePaper','knowledgeCert','knowledgeTech','knowledgePatent','knowledgeTemplate'].includes(active)" class="knowledge-management">
          <div class="screen-title"><div><h1>{{ active==='knowledgeHome' ? '知识库' : knowledgeCategory }}</h1><p>知识文件分类沉淀，支持上传、预览、下载与业务复用</p></div><el-button type="primary" @click="openKnowledgeUpload"><el-icon><Upload /></el-icon>上传文件</el-button></div>
          <div class="toolbar knowledge-toolbar"><el-input v-model="knowledgeKeyword" placeholder="搜索文件名称或知识分类" clearable /><el-button>查询</el-button></div>
          <section class="panel">
            <el-table :data="filteredKnowledgeFiles" stripe>
              <el-table-column prop="title" label="文件名称" min-width="300" />
              <el-table-column prop="category" label="所属知识库" width="170" />
              <el-table-column prop="type" label="格式" width="100" />
              <el-table-column prop="owner" label="维护团队" width="120" />
              <el-table-column prop="uploader" label="上传者" width="120" />
              <el-table-column prop="updated" label="更新时间" width="140" />
              <el-table-column label="操作" width="270"><template #default="{row}"><el-button text @click="previewKnowledge(row)">预览</el-button><el-button text @click="downloadKnowledge(row)">下载</el-button><el-button text @click="ElMessage.success('已引用为业务模板')">引用模板</el-button><el-button v-if="canDeleteKnowledge(row)" text type="danger" @click="deleteKnowledge(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
        </section>

        <section v-if="active==='files'">
          <div class="toolbar">
            <el-upload :http-request="uploadFile" :data="{projectId: projects[0]?.id}" :show-file-list="false">
              <el-button type="primary">上传材料</el-button>
            </el-upload>
          </div>
          <el-table :data="files" stripe>
            <el-table-column prop="project_name" label="所属项目" />
            <el-table-column prop="file_name" label="文件名" />
            <el-table-column prop="file_type" label="类型" width="160" />
            <el-table-column prop="file_size" label="大小" width="110" />
            <el-table-column prop="uploaded_at" label="上传时间" width="180" />
          </el-table>
        </section>

        <section v-if="active==='systemUsers'">
          <div class="screen-title"><div><h1>用户管理</h1><p>账号、角色、状态和密码管理</p></div><el-button type="primary" @click="openUser()">新增用户</el-button></div>
          <div class="toolbar"><el-input v-model="keyword" placeholder="搜索用户名、姓名、手机" clearable @keyup.enter="loadSystemUsers" /><el-button @click="loadSystemUsers">搜索</el-button></div>
          <el-table :data="systemUsers" stripe>
            <el-table-column prop="username" label="用户名" width="130" />
            <el-table-column prop="real_name" label="姓名" width="130" />
            <el-table-column prop="phone" label="手机" width="130" />
            <el-table-column prop="email" label="邮箱" min-width="180" />
            <el-table-column prop="role_names" label="角色" min-width="220" />
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column prop="updated_at" label="更新时间" width="180" />
            <el-table-column label="操作" width="320" fixed="right">
              <template #default="{row}">
                <el-button text @click="openUser(row)">编辑</el-button>
                <el-button text @click="resetUserPassword(row)">重置密码</el-button>
                <el-button text :type="row.status==='disabled' ? 'success' : 'warning'" @click="toggleUserStatus(row)">{{ row.status==='disabled' ? '启用' : '禁用' }}</el-button>
                <el-button v-if="isSystemAdmin" text type="danger" @click="deleteUser(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='systemRoles'">
          <div class="screen-title"><div><h1>角色管理</h1><p>系统采用四类固定角色，权限由系统统一维护</p></div></div>
          <el-table :data="systemRoles" stripe>
            <el-table-column prop="role_code" label="角色编码" width="140" />
            <el-table-column prop="role_name" label="角色名称" width="160" />
            <el-table-column prop="role_desc" label="说明" />
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column label="操作" width="120" fixed="right">
              <template #default="{row}">
                <el-button text @click="editRolePermissions(row)">查看权限</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='systemPermissions'">
          <div class="screen-title"><div><h1>权限管理</h1><p>菜单、按钮和接口权限清单</p></div></div>
          <el-table :data="systemPermissions" stripe>
            <el-table-column prop="perm_code" label="权限编码" width="190" />
            <el-table-column prop="perm_name" label="权限名称" width="160" />
            <el-table-column prop="perm_type" label="类型" width="100" />
            <el-table-column prop="parent_code" label="上级权限" width="180" />
            <el-table-column prop="path_pattern" label="接口范围" show-overflow-tooltip />
            <el-table-column prop="status" label="状态" width="100" />
          </el-table>
        </section>

        <section v-if="active==='systemLoginLogs'">
          <div class="screen-title">
            <div><h1>登录日志</h1><p>记录账号登录时间、IP、位置、设备和状态</p></div>
            <el-button v-if="isSystemAdmin" type="danger" :disabled="!selectedLoginLogIds.length" @click="batchDeleteLoginLogs">批量删除（{{ selectedLoginLogIds.length }}）</el-button>
          </div>
          <div class="toolbar"><el-input v-model="keyword" placeholder="搜索账号、姓名或IP" clearable @keyup.enter="loadSystemLoginLogs" /><el-button @click="loadSystemLoginLogs">搜索</el-button></div>
          <el-table :data="systemLoginLogs" stripe @selection-change="onLoginLogSelectionChange">
            <el-table-column v-if="isSystemAdmin" type="selection" width="48" />
            <el-table-column prop="username" label="账号" width="130" />
            <el-table-column prop="real_name" label="姓名" width="120" />
            <el-table-column prop="role_code" label="角色" width="110" />
            <el-table-column prop="login_ip" label="登录IP" width="150" />
            <el-table-column prop="login_location" label="登录位置" min-width="180" show-overflow-tooltip />
            <el-table-column prop="device_type" label="设备" width="100" />
            <el-table-column prop="browser" label="浏览器" width="140" />
            <el-table-column prop="login_status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.login_status==='成功' ? 'success' : 'danger'">{{ row.login_status }}</el-tag></template></el-table-column>
            <el-table-column prop="fail_reason" label="失败原因" min-width="160" show-overflow-tooltip />
            <el-table-column prop="login_time" label="登录时间" width="180" />
            <el-table-column v-if="isSystemAdmin" label="操作" width="82" fixed="right"><template #default="{row}"><el-button text type="danger" @click="deleteLoginLog(row)">删除</el-button></template></el-table-column>
          </el-table>
        </section>

        <section v-if="active==='costs'">
          <div class="toolbar"><el-button type="primary" @click="costDialog=true">新增费用</el-button></div>
          <el-table :data="costs" stripe>
            <el-table-column prop="project_name" label="所属项目" />
            <el-table-column prop="cost_type" label="费用类型" width="100" />
            <el-table-column prop="amount" label="金额" width="120" />
            <el-table-column prop="payment_status" label="付款状态" width="120" />
            <el-table-column prop="invoice_status" label="开票状态" width="120" />
            <el-table-column prop="remark" label="备注" />
          </el-table>
        </section>
        <section v-if="active==='mobileAi' && canUseAi" class="mobile-ai-page">
          <section class="mobile-ai-insights mobile-only">
            <div class="mobile-panel-head"><strong>今日洞察</strong></div>
            <div class="insight-grid">
              <button type="button" @click="sendAiQuestion('查看未回款')"><span>待回款</span><b>{{ unpaidProjects.length }}<small>项</small></b></button>
              <button type="button" @click="sendAiQuestion('认证年审提醒')"><span>年审临期</span><b>{{ mobileReviewAlerts.length }}<small>项</small></b></button>
            </div>
          </section>
          <section class="mobile-ai-chat mobile-only">
            <div class="mobile-panel-head"><strong>快捷提问</strong></div>
            <div class="ai-suggestions">
              <el-button v-for="item in aiSuggestions" :key="item" size="small" round @click="sendAiQuestion(item)">{{ item }}</el-button>
            </div>
            <div class="ai-messages">
              <div v-for="(msg,index) in aiMessages" :key="index" class="ai-message-row" :class="msg.role"><span v-if="msg.role==='assistant'" class="assistant-mark">AI</span><div class="ai-message" :class="msg.role">{{ msg.text }}</div></div>
            </div>
            <div class="ai-input-row">
              <el-input v-model="aiQuestion" placeholder="请输入问题" @keyup.enter="sendAiQuestion()" />
              <el-button type="primary" :loading="aiSending" @click="sendAiQuestion()"><el-icon><Promotion /></el-icon></el-button>
            </div>
          </section>
        </section>
        <section v-if="active==='mobileProfile'" class="mobile-profile-page">
          <div class="mobile-profile-hero">
            <div class="profile-avatar"><img :src="appLogo" :alt="appBrand" /></div>
            <div><h1>{{ user?.real_name || user?.username || '用户' }}</h1><p>{{ appBrand }} · 企业管理咨询</p></div>
            <el-icon><ArrowRight /></el-icon>
          </div>
          <div class="mobile-profile-shortcuts">
            <button type="button"><el-icon><User /></el-icon><span>个人信息</span></button>
            <button type="button"><el-icon><UserFilled /></el-icon><span>团队管理</span></button>
            <button type="button"><el-icon><Star /></el-icon><span>收藏</span></button>
          </div>
          <div class="mobile-profile-actions">
            <button type="button" @click="enableNotifications"><el-icon><Bell /></el-icon><span>{{ notificationsEnabled ? '通知设置（已开启）' : '通知设置' }}</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button" @click="biometricEnabled ? disableBiometricLogin() : enableBiometricLogin()"><el-icon><Pointer /></el-icon><span>指纹登录{{ biometricEnabled ? '（已开启）' : '' }}</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button" @click="openMobilePage('appDownloads')"><el-icon><Download /></el-icon><span>APP下载</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button" @click="changePasswordVisible = true"><el-icon><Lock /></el-icon><span>修改密码</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button"><el-icon><InfoFilled /></el-icon><span>版本信息</span><el-icon><ArrowRight /></el-icon></button>
          </div>
          <div class="mobile-version-panel"><div><strong>V2.2</strong><em>最新版本</em><small>Build 28 · 发布日期：2026-05-29</small></div><a :href="appDownloadUrl(appVersions[0].file)" download><el-icon><Download /></el-icon></a></div>
          <button class="mobile-profile-logout" type="button" @click="logout"><el-icon><SwitchButton /></el-icon>退出登录</button>
        </section>
        <section v-if="active==='appDownloads'" class="app-download-page">
          <div class="screen-title">
            <div><h1>APP下载</h1><p>运营管理平台 Android 安装包与历史版本</p></div>
          </div>
          <div class="download-version-list">
            <article v-for="item in appVersions" :key="item.file" class="download-version">
              <img :src="appLogo" :alt="appBrand" />
              <div class="download-meta">
                <div class="download-title"><strong>运营管理平台 {{ item.version }}</strong><el-tag v-if="item.latest" type="success">最新版本</el-tag></div>
                <p>{{ item.name }} · 发布日期 {{ item.date }} · Android 6.0 及以上</p>
                <div class="download-features"><span v-for="feature in item.features" :key="feature">{{ feature }}</span></div>
              </div>
              <a class="download-link" :href="appDownloadUrl(item.file)" download><el-icon><Download /></el-icon>下载 APK</a>
            </article>
          </div>
        </section>
        <section v-if="active==='dataBackup'" class="data-backup-page">
          <div class="data-backup-head">
            <div>
              <h1>数据备份专区</h1>
            <p>集中查看批量操作和全量备份记录，支持明细审计、日志查看和文件下载。</p>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><el-button :loading="dataBackupLoading" @click="loadDataBackup"><el-icon><Refresh /></el-icon>刷新</el-button><el-button type="primary" :loading="dataBackupLoading" @click="createFullBackup">立即全量备份</el-button></div>
          </div>

          <div class="data-backup-panel" style="margin-bottom:16px"><div class="panel-title-row"><h2>全量备份记录</h2><span class="muted-text">备份文件和执行日志</span></div><el-table :data="fullBackupList" v-loading="dataBackupLoading" stripe row-key="id"><el-table-column type="expand" width="44"><template #default="{row}"><div style="padding:12px;background:#f8fafc;white-space:pre-wrap;font-size:12px">{{ fullBackupExpandedRows[row.id]?.logText || row.log_text || row.message || '暂无日志' }}</div></template></el-table-column><el-table-column prop="backup_no" label="备份编号" min-width="190" /><el-table-column prop="file_name" label="文件名" min-width="220" show-overflow-tooltip /><el-table-column prop="status" label="状态" width="100" /><el-table-column prop="created_at" label="创建时间" width="170" /><el-table-column label="操作" width="150" fixed="right"><template #default="{row}"><el-button text size="small" @click="loadFullBackupLogs(row)">查看日志</el-button><el-button text size="small" type="primary" @click="downloadFullBackup(row)">下载</el-button></template></el-table-column></el-table></div>

          <div class="data-backup-kpis">
            <article>
              <span>备份批次</span>
              <strong>{{ dataBackupStats.batches }}</strong>
              <em>当前筛选结果</em>
            </article>
            <article>
              <span>备份报表</span>
              <strong>{{ dataBackupStats.totalReports }}</strong>
              <em>可展开查看明细</em>
            </article>
            <article>
              <span>数据体积</span>
              <strong>{{ formatBackupSize(dataBackupStats.totalSize) }}</strong>
              <em>最近：{{ dataBackupStats.latest }}</em>
            </article>
            <article class="danger">
              <span>删除备份</span>
              <strong>{{ dataBackupStats.deleteBatches }}</strong>
              <em>恢复前需管理员验证</em>
            </article>
          </div>

          <div class="data-backup-panel">
            <div class="data-backup-filter">
              <el-input v-model="dataBackupKeyword" placeholder="搜索批次ID或报表名称" prefix-icon="Search" clearable @keyup.enter="loadDataBackup" />
              <el-date-picker v-model="dataBackupDateRange" type="daterange" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" />
              <el-select v-model="dataBackupReason" placeholder="备份原因" clearable>
                <el-option label="批量删除" value="BATCH_DELETE" />
                <el-option label="批量修改" value="BATCH_UPDATE" />
              </el-select>
              <el-button type="primary" icon="Search" @click="loadDataBackup">查询</el-button>
              <el-button icon="Refresh" @click="dataBackupKeyword='';dataBackupDateRange=null;dataBackupReason='';loadDataBackup()">重置</el-button>
            </div>

            <el-table v-loading="dataBackupLoading" class="data-backup-table" :data="dataBackupList" stripe row-key="backup_batch_id" height="calc(100vh - 360px)">
              <el-table-column type="expand" width="44">
                <template #default="{row}">
                  <div class="data-backup-detail">
                    <div class="data-backup-detail-head">
                      <div><strong>{{ row.backup_batch_id }}</strong><span>{{ row.report_count }} 条报表 · {{ formatBackupSize(row.total_size) }}</span></div>
                      <el-button v-if="!dataBackupExpandedRows[row.backup_batch_id]" text type="primary" :loading="dataBackupExpandedRows._loading === row.backup_batch_id" @click="dataBackupExpandedRows._loading=row.backup_batch_id;loadBackupDetail(row).then(()=>dataBackupExpandedRows._loading='')">加载明细</el-button>
                    </div>
                    <el-table v-if="dataBackupExpandedRows[row.backup_batch_id]" :data="dataBackupExpandedRows[row.backup_batch_id]" size="small">
                      <el-table-column prop="report_id" label="报表ID" width="90" />
                      <el-table-column prop="report_name" label="报表名称" min-width="240" show-overflow-tooltip />
                      <el-table-column label="数据大小" width="110">
                        <template #default="{row:r}">{{ formatBackupSize(r.data_size) }}</template>
                      </el-table-column>
                      <el-table-column prop="created_at" label="备份时间" width="160" />
                      <el-table-column label="操作" width="100" align="right">
                        <template #default="{row:r}"><el-button text size="small" @click="viewBackupData(r)">查看数据</el-button></template>
                      </el-table-column>
                    </el-table>
                    <div v-else class="data-backup-detail-empty">展开后可加载该批次的备份明细。</div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="backup_batch_id" label="备份批次ID" min-width="190" />
              <el-table-column label="数据类型" width="100" align="center">
                <template #default="{row}"><el-tag size="small" :type="row.target_type==='ANNUAL_REVIEW' ? 'success' : 'info'">{{ row.target_type==='ANNUAL_REVIEW' ? '年审数据' : '运营报告' }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="report_count" label="报表数量" width="100" align="center" />
              <el-table-column label="备份原因" width="110" align="center">
                <template #default="{row}">
                  <el-tag :type="row.backup_reason==='BATCH_DELETE'?'danger':'warning'" size="small">{{ row.backup_reason==='BATCH_DELETE' ? '批量删除' : '批量修改' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="operator_name" label="操作人" width="120" />
              <el-table-column prop="admin_name" label="授权管理员" width="130" />
              <el-table-column label="数据大小" width="110" align="right">
                <template #default="{row}">{{ formatBackupSize(row.total_size) }}</template>
              </el-table-column>
              <el-table-column prop="created_at" label="备份时间" width="170" />
              <el-table-column label="操作" width="190" fixed="right" align="right">
                <template #default="{row}">
                  <el-button text size="small" @click="openRestoreAuth(row)">恢复</el-button>
                  <el-divider direction="vertical" />
                  <el-button text size="small" type="danger" @click="openPurgeAuth(row)">彻底删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </section>
        <div v-if="active==='dashboard' && assistantVisible && canUseAi" class="ai-assistant desktop-ai-assistant">
          <transition name="ai-pop">
            <section v-if="aiOpen" class="ai-panel">
              <div class="ai-panel-head">
                <div><strong>AI运营助手</strong><span>项目、回款、年审、专利、报表与知识库</span></div>
                <el-button text @click="aiOpen=false">收起</el-button>
              </div>
              <div class="ai-messages">
                <div v-for="(msg,index) in aiMessages" :key="index" class="ai-message" :class="msg.role">
                  {{ msg.text }}
                </div>
              </div>
              <div class="ai-suggestions">
                <el-button v-for="item in aiSuggestions" :key="item" size="small" round @click="sendAiQuestion(item)">{{ item }}</el-button>
              </div>
              <div class="ai-input-row">
                <el-input v-model="aiQuestion" placeholder="例如：统计本月未回款项目" @keyup.enter="sendAiQuestion()" />
                <el-button type="primary" :loading="aiSending" @click="sendAiQuestion()">提问</el-button>
              </div>
            </section>
          </transition>
          <section v-if="!aiOpen" class="ai-idle-bubble">
            <button class="ai-hide" type="button" title="隐藏助手" @click="assistantVisible=false">×</button>
            <strong>AI助手</strong>
            <span>问我经营数据 / 检索知识库</span>
          </section>
          <button class="ai-avatar ai-bear-avatar" @click="aiOpen=!aiOpen" title="AI运营助手">
            <span class="ai-owl-orbit"><img :src="aiAssistantIcon" alt="AI助手" /></span>
            <span class="ai-badge">问</span>
          </button>
        </div>
        <button v-else-if="active==='dashboard' && canUseAi" class="ai-reopen desktop-ai-assistant" type="button" title="显示AI助手" @click="assistantVisible=true"><el-icon><ChatDotRound /></el-icon></button>
      </el-main>
      <nav class="mobile-bottom-nav mobile-only">
        <button :class="{active: active==='dashboard'}" @click="openMobilePage('dashboard')"><el-icon><DataBoard /></el-icon><span>工作台</span></button>
        <button :class="{active: active==='projects'}" @click="openMobilePage('projects')"><el-icon><FolderOpened /></el-icon><span>业务</span></button>
        <button :class="{active: active==='contracts'}" @click="openMobilePage('contracts')"><el-icon><Tickets /></el-icon><span>合同</span></button>
        <button v-if="canUseAi" :class="{active: active==='mobileAi'}" @click="openMobilePage('mobileAi')"><el-icon><ChatDotRound /></el-icon><span>AI</span></button>
        <button :class="{active: active==='mobileProfile'}" @click="openMobilePage('mobileProfile')"><el-icon><User /></el-icon><span>我的</span></button>
      </nav>
  <el-dialog v-model="reportViewDialog" title="报告查看" width="760px">
    <div v-if="selectedReport" class="report-viewer">
      <h2>{{ selectedReport.title }}</h2>
      <p>{{ selectedReport.type }} · {{ selectedReport.period }} · {{ selectedReport.owner }} · {{ selectedReport.status }}</p>
      <pre>{{ selectedReport.content }}</pre>
    </div>
    <template #footer><el-button @click="reportViewDialog=false">关闭</el-button><el-button type="primary" @click="reportViewDialog=false; editReport(selectedReport)">编辑</el-button></template>
  </el-dialog>
  <el-dialog v-model="reportEditDialog" title="编辑报告" width="820px">
    <el-form :model="reportEditForm" label-width="92px" class="report-edit-form">
      <el-form-item label="报告名称"><el-input v-model="reportEditForm.title" /></el-form-item>
      <el-form-item label="报告类型"><el-select v-model="reportEditForm.type" disabled><el-option label="运营周报" value="运营周报"/><el-option label="运营月报" value="运营月报"/><el-option label="工作周报" value="工作周报"/></el-select></el-form-item>
      <el-form-item label="统计周期"><el-input v-model="reportEditForm.period" /></el-form-item>
      <el-form-item label="提交人"><el-input v-model="reportEditForm.owner" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="reportEditForm.status"><el-option label="草稿" value="草稿"/><el-option label="待完善" value="待完善"/><el-option label="已提交" value="已提交"/></el-select></el-form-item>
      <el-form-item label="报告内容" class="report-content-field"><el-input v-model="reportEditForm.content" type="textarea" :rows="12" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="reportEditDialog=false">取消</el-button><el-button type="primary" @click="saveReportEdit">保存修改</el-button></template>
  </el-dialog>
  <el-dialog v-model="knowledgeUploadDialog" title="上传知识文件" width="720px">
    <el-form :model="knowledgeUploadForm" label-width="92px" class="knowledge-upload-form">
      <el-form-item label="文件">
        <el-upload drag :auto-upload="false" :limit="1" :on-change="handleKnowledgeFileChange">
          <el-icon><Upload /></el-icon>
          <div class="el-upload__text">拖拽文件到这里，或点击选择文件</div>
          <template #tip><div class="el-upload__tip">支持 PDF、DOCX、XLSX、PPTX、图片等知识文件</div></template>
        </el-upload>
      </el-form-item>
      <el-form-item label="知识标题"><el-input v-model="knowledgeUploadForm.title" placeholder="默认使用文件名，可手工修改" /></el-form-item>
      <el-form-item label="所属知识库"><el-select v-model="knowledgeUploadForm.category"><el-option v-for="item in knowledgeCategories.filter(item => item !== '全部')" :key="item" :label="item" :value="item" /></el-select></el-form-item>
      <el-form-item label="维护人"><el-input v-model="knowledgeUploadForm.owner" /></el-form-item>
      <el-form-item label="摘要说明"><el-input v-model="knowledgeUploadForm.summary" type="textarea" :rows="4" placeholder="可填写适用场景、关键词、版本说明" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="knowledgeUploadDialog=false">取消</el-button><el-button type="primary" @click="saveKnowledgeUpload">上传入库</el-button></template>
  </el-dialog>
  <el-dialog v-model="knowledgePreviewDialog" title="知识文件预览" width="720px">
    <div v-if="selectedKnowledgeFile" class="knowledge-preview">
      <h2>{{ selectedKnowledgeFile.title }}</h2>
      <p>{{ selectedKnowledgeFile.category }} · {{ selectedKnowledgeFile.type }} · {{ selectedKnowledgeFile.updated }} · 上传者：{{ selectedKnowledgeFile.uploader || selectedKnowledgeFile.owner }}</p>
      <div class="knowledge-preview-box">
        <strong>{{ selectedKnowledgeFile.type }} 文件预览</strong>
        <span>{{ selectedKnowledgeFile.summary || '正式版将接入在线预览服务；当前原型展示文件基础信息，并支持下载。' }}</span>
      </div>
    </div>
    <template #footer><el-button @click="knowledgePreviewDialog=false">关闭</el-button><el-button type="primary" @click="downloadKnowledge(selectedKnowledgeFile)">下载</el-button></template>
  </el-dialog>
  <el-dialog v-model="announcementDialog" title="信息发布" width="760px">
    <el-form :model="announcementForm" label-width="90px" class="project-form">
      <el-form-item label="通知标题" class="full"><el-input v-model="announcementForm.title" placeholder="请输入通知标题" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="发布范围"><el-input v-model="announcementForm.scope" placeholder="例如：全员、认证组、商务组" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="发布人"><el-input v-model="announcementForm.publisher" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="发布日期"><el-date-picker v-model="announcementForm.publishDate" value-format="YYYY-MM-DD" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="有效期至"><el-date-picker v-model="announcementForm.expireDate" value-format="YYYY-MM-DD" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="announcementForm.status" :disabled="!canManageAnnouncements"><el-option label="草稿" value="草稿" /><el-option label="已发布" value="已发布" /></el-select></el-form-item>
      <el-form-item label="置顶"><el-switch v-model="announcementForm.pinned" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="信息内容" class="full"><el-input v-model="announcementForm.summary" type="textarea" :rows="5" placeholder="填写信息正文或摘要，运营大屏展示摘要信息" :disabled="!canManageAnnouncements" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="announcementDialog=false">{{ canManageAnnouncements ? '取消' : '关闭' }}</el-button><el-button v-if="canManageAnnouncements" type="primary" @click="saveAnnouncement">{{ announcementForm.status === '已发布' ? '发布信息' : '保存草稿' }}</el-button></template>
  </el-dialog>

  <el-dialog v-model="announcementDetailDialog" width="760px" top="5vh" class="announcement-detail-dialog" :show-close="true">
    <article v-if="selectedAnnouncement" class="announcement-detail-page">
      <h1>{{ selectedAnnouncement.title }}</h1>
      <div class="announcement-detail-meta">
        <span v-if="selectedAnnouncement.publisher">发布人：{{ selectedAnnouncement.publisher }}</span>
        <span v-if="selectedAnnouncement.publishDate">发布时间：{{ selectedAnnouncement.publishDate }}</span>
        <span v-if="selectedAnnouncement.expireDate">有效期至：{{ selectedAnnouncement.expireDate }}</span>
        <span v-if="selectedAnnouncement.scope">发布范围：{{ selectedAnnouncement.scope }}</span>
      </div>
      <section class="announcement-document">
        <template v-if="String(selectedAnnouncement.summary || '').trim()">
          <p v-for="(paragraph, index) in String(selectedAnnouncement.summary || '').split(String.fromCharCode(10)).filter(Boolean)" :key="'ann-p-' + index">{{ paragraph }}</p>
        </template>
      </section>
    </article>
  </el-dialog>

  <el-dialog v-model="globalPopupDialog" title="弹窗管理" width="860px" class="global-popup-admin-dialog">
    <el-form :model="globalPopupForm" label-width="96px" class="project-form">
      <el-form-item label="弹窗标题" class="full"><el-input v-model="globalPopupForm.title" maxlength="100" show-word-limit placeholder="请输入弹窗标题" /></el-form-item>
      <el-form-item label="重要级别"><el-select v-model="globalPopupForm.level"><el-option label="普通" value="普通" /><el-option label="重要" value="重要" /><el-option label="紧急" value="紧急" /></el-select></el-form-item>
      <el-form-item label="接收范围"><el-select v-model="globalPopupForm.targetType"><el-option label="全员" value="all" /><el-option label="按角色" value="role" /><el-option label="按部门" value="department" /><el-option label="按人员" value="user" /></el-select></el-form-item>
      <el-form-item v-if="globalPopupForm.targetType==='role'" label="目标角色" class="full"><el-select v-model="globalPopupForm.targetRoleCodes" multiple collapse-tags collapse-tags-tooltip placeholder="请选择角色"><el-option v-for="role in globalPopupTargets.roles" :key="role.roleCode" :label="role.roleName" :value="role.roleCode" /></el-select></el-form-item>
      <el-form-item v-if="globalPopupForm.targetType==='department'" label="目标部门" class="full"><el-select v-model="globalPopupForm.targetDepartmentNames" multiple filterable allow-create default-first-option collapse-tags collapse-tags-tooltip placeholder="请选择或输入部门"><el-option v-for="dept in globalPopupTargets.departments" :key="dept.departmentName" :label="dept.departmentName" :value="dept.departmentName" /></el-select></el-form-item>
      <el-form-item v-if="globalPopupForm.targetType==='user'" label="目标人员" class="full"><el-select v-model="globalPopupForm.targetUserIds" multiple filterable collapse-tags collapse-tags-tooltip placeholder="请选择人员"><el-option v-for="item in globalPopupTargets.users" :key="item.id" :label="(item.realName || item.username) + ' · ' + (item.roleNames || item.roleCode || '')" :value="item.id" /></el-select></el-form-item>
      <el-form-item label="生效时间"><el-date-picker v-model="globalPopupForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm" /></el-form-item>
      <el-form-item label="失效时间"><el-date-picker v-model="globalPopupForm.expireAt" type="datetime" value-format="YYYY-MM-DD HH:mm" placeholder="不限" /></el-form-item>
      <el-form-item label="提醒频率"><el-select v-model="globalPopupForm.repeatMode"><el-option label="仅一次" value="once" /><el-option label="每日重复" value="daily" /></el-select></el-form-item>
      <el-form-item label="需要确认"><el-switch v-model="globalPopupForm.requireConfirm" /></el-form-item>
      <el-form-item label="内容格式"><el-radio-group v-model="globalPopupForm.contentFormat"><el-radio-button label="text">纯文本</el-radio-button><el-radio-button label="html">富文本</el-radio-button></el-radio-group></el-form-item>
      <el-form-item label="跳转地址" class="full"><el-input v-model="globalPopupForm.targetUrl" placeholder="可选，例如 /operationTracking 或完整链接" /></el-form-item>
      <el-form-item label="附件名称"><el-input v-model="globalPopupForm.attachmentName" placeholder="可选，例如 通知附件.pdf" /></el-form-item>
      <el-form-item label="附件类型"><el-input v-model="globalPopupForm.attachmentType" placeholder="PDF / Word / 图片 / 链接" /></el-form-item>
      <el-form-item label="附件链接" class="full"><el-input v-model="globalPopupForm.attachmentUrl" placeholder="可选，填写 http(s) 链接或系统内文件地址" /></el-form-item>
      <el-form-item label="弹窗内容" class="full"><el-input v-model="globalPopupForm.content" type="textarea" :rows="6" maxlength="2000" show-word-limit placeholder="请输入需要提示的内容；富文本模式可填写简单 HTML" /></el-form-item>
      <div v-if="globalPopupForm.contentFormat==='html' && globalPopupForm.content" class="global-popup-rich-preview full" v-html="globalPopupForm.content"></div>
    </el-form>
    <template #footer>
      <el-button @click="globalPopupDialog=false">取消</el-button>
      <el-button @click="saveGlobalPopup(false)">保存草稿</el-button>
      <el-button @click="saveGlobalPopup(false, true)">定时发布</el-button>
      <el-button type="primary" @click="saveGlobalPopup(true)">立即发布</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="globalPopupReceiptDialog" width="760px" title="弹窗确认明细">
    <div v-if="selectedGlobalPopup" class="panel-title-row">
      <h2>{{ selectedGlobalPopup.title }}</h2>
      <span class="muted-text">已确认 {{ selectedGlobalPopup.confirmedCount || 0 }} / {{ selectedGlobalPopup.totalRecipients || 0 }}</span>
    </div>
    <el-table :data="globalPopupReceipts" stripe height="420">
      <el-table-column prop="realName" label="员工" width="120" />
      <el-table-column prop="username" label="账号" width="120" />
      <el-table-column prop="roleCode" label="角色" width="135" />
      <el-table-column prop="deliveredAt" label="触达时间" width="150" />
      <el-table-column prop="confirmedAt" label="确认时间" width="150"><template #default="{row}">{{ row.confirmedAt || '-' }}</template></el-table-column>
      <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.status==='已确认' ? 'success' : 'warning'">{{ row.status }}</el-tag></template></el-table-column>
    </el-table>
  </el-dialog>

  <el-dialog v-model="salesDailyReminderDialog" title="发送日报提醒" width="560px">
    <div v-if="salesDailyReminderTarget" class="daily-reminder-dialog">
      <p>将向 <strong>{{ salesDailyReminderTarget.ownerName }}</strong> 发送“销售顾问日报未提交”弹窗提醒。</p>
      <el-alert title="销售顾问登录或进入系统后，将看到弹窗提醒其尽快补交今日日报。" type="warning" :closable="false" show-icon />
      <el-input v-model="salesDailyReminderRemark" type="textarea" :rows="4" placeholder="可填写提醒备注" />
    </div>
    <template #footer>
      <el-button @click="salesDailyReminderDialog=false">取消</el-button>
      <el-button type="primary" :loading="salesDailyReminderSending" @click="sendSalesDailyReminder">发送提醒</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="notificationDialog" width="520px" class="daily-notification-dialog" :show-close="false">
    <template #header>
      <div class="notification-title-row">
        <h3>{{ activeNotification?.title || '系统提醒' }}</h3>
        <el-tag v-if="isGlobalPopupNotification(activeNotification)" :type="activeNotification?.period==='紧急' ? 'danger' : activeNotification?.period==='重要' ? 'warning' : 'info'">{{ activeNotification?.period || '全员通知' }}</el-tag>
        <el-tag v-else-if="activeNotification?.sendMode==='auto'" type="info">自动提醒</el-tag>
        <el-tag v-else type="warning">手动提醒</el-tag>
      </div>
    </template>
    <div v-if="activeNotification" class="notification-body">
      <div v-if="isGlobalPopupNotification(activeNotification) && activeNotification.contentFormat==='html'" class="notification-rich-content" v-html="activeNotification.content || '你有一条待处理提醒。'"></div>
      <p v-else>{{ activeNotification.content || '你有一条待处理提醒。' }}</p>
      <div class="notification-meta">
        <span v-if="activeNotification.bizDate && !isGlobalPopupNotification(activeNotification)">日期：{{ activeNotification.bizDate }}</span>
        <span v-if="activeNotification.period && !isGlobalPopupNotification(activeNotification)">周期：{{ activeNotification.period }}</span>
        <span v-if="activeNotification.senderName">提醒人：{{ activeNotification.senderName }}</span>
      </div>
      <a v-if="isGlobalPopupNotification(activeNotification) && activeNotification.attachmentUrl" class="notification-attachment" :href="activeNotification.attachmentUrl" target="_blank" rel="noopener">
        {{ activeNotification.attachmentName || '查看附件' }}
      </a>
    </div>
    <template #footer>
      <el-button v-if="!isGlobalPopupNotification(activeNotification)" @click="closeNotificationPopup">稍后处理</el-button>
      <el-button v-if="isGlobalPopupNotification(activeNotification) && activeNotification?.targetUrl" @click="goNotificationTarget">查看详情</el-button>
      <el-button type="primary" @click="isGlobalPopupNotification(activeNotification) ? closeNotificationPopup() : goNotificationTarget()">{{ isGlobalPopupNotification(activeNotification) ? '我已知晓' : '去填写日报' }}</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="crmCustomerDialog" :title="crmCustomerPool==='public' ? '公海客户' : '私域客户'" width="920px">
    <el-form :model="crmCustomerForm" label-width="112px" class="project-form crm-customer-form">
      <el-alert class="full" title="为准确核算业绩，录入人由系统根据当前登录账号自动确定，不允许手工修改。" type="info" :closable="false" show-icon />
      <div v-if="crmCustomerForm.id" class="crm-auto-info full">
        <article><label>客户编号</label><strong>{{ crmCustomerForm.customerCode || '保存后生成' }}</strong></article>
        <article><label>录入时间</label><strong>{{ crmCustomerForm.createdAt || '保存后生成' }}</strong></article>
        <article><label>转公海时间</label><strong>{{ crmCustomerForm.releaseAt || '录入后2个月' }}</strong></article>
      </div>
      <el-alert v-if="crmCustomerReadOnly && crmCustomerForm.id" class="full" title="客户档案已录入保存，无法自行修改。如需调整客户名称、联系人、意向业务等信息，请联系运营主管协助处理。" type="warning" :closable="false" show-icon />
      <el-form-item label="客户名称" required><el-input v-model="crmCustomerForm.customerName" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="录入人"><el-input :model-value="crmCustomerForm.createdByName || user?.real_name || user?.username" disabled /></el-form-item>
      <el-form-item label="联系人" required><el-input v-model="crmCustomerForm.contactName" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="联系电话" required><el-input v-model="crmCustomerForm.contactPhone" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="地址"><el-input v-model="crmCustomerForm.address" placeholder="请输入客户详细地址，系统将自动匹配地区" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="地区" required><el-cascader v-model="crmCustomerForm.regionPath" :options="crmRegionOptions" :props="crmRegionCascaderProps" placeholder="请选择省 / 市 / 区县" filterable clearable :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="意向标记">
        <el-radio-group v-model="crmCustomerForm.markerColor" class="crm-intent-radio" :disabled="crmCustomerReadOnly">
          <el-radio-button v-for="item in crmMarkerColorOptions" :key="item.value" :label="item.value"><span :class="['crm-intent-box', item.value]">{{ item.label }}</span></el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="行业" :required="crmCustomerPool==='private'"><el-input v-model="crmCustomerForm.industry" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="意向业务" class="full" required>
        <el-checkbox-group v-model="crmCustomerForm.serviceInterest" class="crm-service-grid" :disabled="crmCustomerReadOnly">
          <el-checkbox-button v-for="item in crmServiceInterestOptions" :key="item" :label="item" :value="item"
            :disabled="(item==='ISO9001' && crmCustomerForm.serviceInterest.includes('ISO三体系')) || (item==='ISO三体系' && crmCustomerForm.serviceInterest.includes('ISO9001'))" />
        </el-checkbox-group>
      </el-form-item>
      <el-form-item v-if="crmCustomerPool==='private'" label="客户实际需求" class="full" required>
        <div class="crm-demand-entry">
          <el-checkbox-group v-model="crmCustomerForm.customerMotive" class="crm-motive-grid" :disabled="crmCustomerReadOnly">
            <el-checkbox-button v-for="item in crmCustomerMotiveOptions" :key="item" :label="item" :value="item" />
          </el-checkbox-group>
          <p class="crm-demand-hint">由销售顾问根据客户真实办理原因勾选，可多选；系统按最高匹配项计入需求匹配度。</p>
        </div>
      </el-form-item>
      <div v-if="crmCustomerPool==='private'" class="crm-demand-model full">
        <section class="crm-demand-factors">
          <header><strong>客户实际需求五维评分</strong><el-tag :type="crmDemandScore >= 85 ? 'success' : crmDemandScore >= 70 ? 'warning' : 'info'">{{ crmDemandLevel }}</el-tag></header>
          <div class="crm-demand-factor auto"><label>需求匹配度 <span>{{ crmDemandScoreParts.motive }}/30</span></label><div class="crm-demand-auto-row"><el-tag v-for="item in crmCustomerForm.customerMotive" :key="item" effect="plain">{{ item }} {{ crmDemandMotiveScores[item] || 0 }}</el-tag><span v-if="!crmCustomerForm.customerMotive.length">由客户实际需求自动计算</span></div></div>
          <div class="crm-demand-factor"><label>时间紧迫度 <span>{{ crmDemandScoreParts.urgency }}/25</span></label><el-radio-group v-model="crmCustomerForm.timeUrgency" :disabled="crmCustomerReadOnly"><el-radio-button v-for="item in crmTimeUrgencyOptions" :key="item" :label="item" :value="item" /></el-radio-group></div>
          <div class="crm-demand-factor"><label>需求明确度 <span>{{ crmDemandScoreParts.clarity }}/20</span></label><el-radio-group v-model="crmCustomerForm.needClarity" :disabled="crmCustomerReadOnly"><el-radio-button v-for="item in crmNeedClarityOptions" :key="item" :label="item" :value="item" /></el-radio-group></div>
          <div class="crm-demand-factor"><label>决策人完备度 <span>{{ crmDemandScoreParts.decision }}/15</span></label><el-checkbox-group v-model="crmCustomerForm.decisionRoles" :disabled="crmCustomerReadOnly"><el-checkbox-button v-for="item in crmDecisionRoleOptions" :key="item" :label="item" :value="item" /></el-checkbox-group></div>
          <div class="crm-demand-factor"><label>价格敏感度 <span>价格接受度 {{ crmDemandScoreParts.price }}/10</span></label><el-radio-group v-model="crmCustomerForm.priceSensitivity" :disabled="crmCustomerReadOnly"><el-radio-button v-for="item in crmPriceSensitivityOptions" :key="item" :label="item" :value="item" /></el-radio-group></div>
        </section>
        <aside class="crm-demand-radar">
          <div class="crm-demand-radar-head"><strong>需求雷达图</strong><span>{{ crmDemandScore }} / 100</span></div>
          <svg viewBox="0 0 160 160" role="img" aria-label="客户实际需求五维雷达图">
            <polygon v-for="ring in [1,2,3,4,5]" :key="ring" :points="crmDemandRadarRingPoints(ring)" class="crm-radar-grid" />
            <line v-for="(_, index) in crmDemandRadarRows" :key="index" x1="80" y1="80" :x2="crmDemandRadarAxisPoint(index).x" :y2="crmDemandRadarAxisPoint(index).y" class="crm-radar-axis" />
            <polygon :points="crmDemandRadarPoints" class="crm-radar-area" />
            <circle v-for="(row, index) in crmDemandRadarRows" :key="row.key" :cx="crmDemandRadarScorePoint(index, row.score, row.max).x" :cy="crmDemandRadarScorePoint(index, row.score, row.max).y" r="2.8" class="crm-radar-dot" />
          </svg>
          <div class="crm-demand-radar-legend"><span v-for="row in crmDemandRadarRows" :key="row.key">{{ row.label }} {{ row.score }}/{{ row.max }}</span></div>
          <p>{{ crmDemandStrategy }}</p>
        </aside>
      </div>
      <el-form-item label="客户数据来源"><el-select v-model="crmCustomerForm.source" :disabled="crmCustomerReadOnly"><el-option label="客户转介绍" value="客户转介绍" /><el-option label="电话营销" value="电话营销" /><el-option label="公海捞回" value="公海捞回" /></el-select></el-form-item>
      <el-form-item label="客户状态"><el-select v-model="crmCustomerForm.status" :disabled="crmCustomerReadOnly"><el-option label="新客户" value="新客户" /><el-option label="已接通" value="已接通" /><el-option label="有需求" value="有需求" /><el-option label="已报价" value="已报价" /><el-option label="待回访" value="待回访" /><el-option label="无效" value="无效" /></el-select></el-form-item>
      <el-form-item label="沟通状态"><el-select v-model="crmCustomerForm.communicationStatus" :disabled="crmCustomerReadOnly"><el-option v-for="item in crmCommunicationStatusOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
      <el-form-item label="下次跟进"><el-date-picker v-model="crmCustomerForm.nextFollowDate" value-format="YYYY-MM-DD" format="YYYY年MM月DD日" placeholder="请选择日期" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="置顶"><el-switch v-model="crmCustomerForm.pinned" :disabled="crmCustomerReadOnly" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="crmCustomerForm.remark" type="textarea" :rows="4" :disabled="crmCustomerReadOnly" /></el-form-item>
      <div class="form-section full crm-record-section-title"><span>沟通记录</span><el-button v-if="!crmCustomerReadOnly || crmCanAppendCommunication" @click="addCrmCommunicationRecord">新增一次沟通</el-button></div>
      <div class="report-permission-note full">销售顾问新增沟通记录不可修改或删除，如需调整请联系运营主管肖乐。</div>
      <div class="crm-communication-times full">
        <article v-for="(row, index) in crmCommunicationRecords" :key="row.id || index" class="crm-communication-time">
          <header><strong>第{{ index + 1 }}次沟通</strong><el-button v-if="crmCommunicationRecords.length > 1 && (!row.id || canManageCrmCustomer)" text type="danger" @click="removeCrmCommunicationRecord(index)">删除</el-button></header>
          <div class="crm-communication-fields">
            <el-form-item label="沟通时间"><el-input v-model="row.communicationTime" placeholder="YYYY-MM-DD HH:mm" :disabled="!!row.id && !canManageCrmCustomer" /></el-form-item>
            <el-form-item label="沟通方式"><el-radio-group v-model="row.communicationMethod" :disabled="!!row.id && !canManageCrmCustomer"><el-radio-button v-for="item in crmCommunicationMethodOptions" :key="item" :label="item" /></el-radio-group></el-form-item>
            <el-form-item label="沟通记录" class="full"><el-input v-model="row.content" type="textarea" :rows="3" placeholder="填写本次沟通内容" :disabled="!!row.id && !canManageCrmCustomer" /></el-form-item>
          </div>
        </article>
      </div>
    </el-form>
    <template #footer><el-button @click="crmCustomerDialog=false">关闭</el-button><el-button class="crm-customer-save-btn" type="primary" :disabled="!crmCanSaveCustomer" @click="saveCrmCustomer">{{ crmCanAppendCommunication ? '保存新增沟通' : '保存并提交信息' }}</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmClaimDialog" title="确认领取客户" width="460px">
    <div class="crm-claim-summary" v-if="crmClaimTarget">
      <p>公司名称：<strong>{{ crmClaimTarget.customerName }}</strong></p>
      <p>联系人：<strong>{{ crmClaimTarget.contactName || '-' }}</strong></p>
      <p>联系电话：<strong>{{ crmClaimTarget.contactPhone || '-' }}</strong></p>
      <p v-if="crmClaimTarget.serviceInterest">认证项目：<strong>{{ crmClaimTarget.serviceInterest }}</strong></p>
    </div>
    <p style="color:#666;font-size:13px">领取后系统将按进入私域时间自动生成<strong>2个月后</strong>的转公海时间。</p>
    <p style="color:#666;font-size:13px">今日已认领：<strong>{{ crmTodayClaimCount }}/{{ crmDailyClaimMax }}</strong></p>
    <template #footer>
      <el-button @click="crmClaimDialog=false">取消</el-button>
      <el-button type="primary" :disabled="crmTodayClaimCount >= crmDailyClaimMax" @click="confirmClaimCrmCustomer">确认领取</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="crmTyyClaimDialog" title="确认认领天衣云客户" width="460px">
    <div class="crm-claim-summary" v-if="crmTyyClaimTarget">
      <p>公司名称：<strong>{{ crmTyyClaimTarget.customerName }}</strong></p>
      <p>联系人：<strong>{{ crmTyyClaimTarget.contactName || '-' }}</strong></p>
      <p>联系电话：<strong>{{ crmTyyClaimTarget.contactPhone || '-' }}</strong></p>
      <p v-if="crmTyyClaimTarget.serviceInterest">认证项目：<strong>{{ crmTyyClaimTarget.serviceInterest }}</strong></p>
    </div>
    <p style="color:#666;font-size:13px">认领后系统将按进入私域时间自动生成<strong>2个月后</strong>的转公海时间。</p>
    <p style="color:#666;font-size:13px">今日已认领：<strong>{{ crmTyyTodayClaimCount }}/{{ crmTyyDailyClaimMax }}</strong></p>
    <template #footer>
      <el-button @click="crmTyyClaimDialog=false">取消</el-button>
      <el-button type="primary" :disabled="crmTyyTodayClaimCount >= crmTyyDailyClaimMax" @click="confirmClaimTyyCustomer">确认认领</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="crmImportDialog" title="导入公海客户" width="1180px" top="5vh">
    <div class="crm-import-toolbar">
      <el-button @click="downloadCrmImportTemplate">下载导入模板</el-button>
      <el-upload :http-request="previewCrmImport" accept=".xlsx,.xls" :show-file-list="false" :disabled="crmImportLoading">
        <el-button type="primary" :loading="crmImportLoading">选择Excel并校验</el-button>
      </el-upload>
      <span class="muted-text">上传后先写入数据库导入批次，确认同步后进入公海客户池。</span>
    </div>

    <div v-if="crmImportBatch" class="crm-import-result">
      <div class="metric-grid crm-import-metrics">
        <div class="metric"><label>总行数</label><b>{{ crmImportBatch.totalCount || 0 }}</b></div>
        <div class="metric"><label>可新增</label><b>{{ crmImportBatch.validCount || 0 }}</b></div>
        <div class="metric warn"><label>公海重复</label><b>{{ crmImportBatch.duplicateCount || 0 }}</b></div>
        <div class="metric danger"><label>错误/私域冲突</label><b>{{ crmImportBatch.errorCount || 0 }}</b></div>
      </div>
      <div class="toolbar project-toolbar crm-import-confirm">
        <strong>{{ crmImportBatch.fileName }} · {{ crmImportBatch.batchNo }}</strong>
        <div v-if="crmImportBatch.status==='PREVIEW'">
          <el-select v-model="crmImportStrategy" style="width:190px">
            <el-option label="跳过公海重复客户" value="SKIP" />
            <el-option label="更新公海重复客户" value="UPDATE" />
            <el-option label="合并非空字段" value="MERGE" />
          </el-select>
          <el-button type="primary" :loading="crmImportLoading" @click="confirmCrmImport">确认同步到公海</el-button>
        </div>
        <el-tag v-else type="success">已同步数据库</el-tag>
      </div>
      <el-table :data="crmImportBatch.rows || []" stripe height="360">
        <el-table-column prop="rowNo" label="行号" width="70" />
        <el-table-column prop="customerName" label="客户名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="contactName" label="联系人" width="100" />
        <el-table-column prop="contactPhone" label="联系电话" width="140" />
        <el-table-column prop="serviceInterest" label="意向业务" width="100" />
        <el-table-column prop="source" label="客户来源" width="120" />
        <el-table-column prop="sourcePrivateOwner" label="原私域负责人" width="120" />
        <el-table-column label="校验结果" width="130">
          <template #default="{row}">
            <el-tag v-if="row.validationStatus==='VALID'" type="success">可导入</el-tag>
            <el-tag v-else-if="row.validationStatus==='DUPLICATE'" type="warning">公海重复</el-tag>
            <el-tag v-else-if="row.validationStatus==='PRIVATE_DUPLICATE'" type="danger">私域冲突</el-tag>
            <el-tag v-else type="danger">数据错误</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="errorMessage" label="说明" min-width="230" show-overflow-tooltip />
      </el-table>
    </div>

    <div class="crm-import-history">
      <h3>最近导入批次</h3>
      <el-table :data="crmImportBatches" size="small" height="190">
        <el-table-column prop="fileName" label="文件" min-width="180" show-overflow-tooltip />
        <el-table-column prop="createdByName" label="导入人" width="100" />
        <el-table-column prop="createdAt" label="上传时间" width="150" />
        <el-table-column prop="totalCount" label="总数" width="70" />
        <el-table-column prop="successCount" label="成功" width="70" />
        <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.status==='CONFIRMED' ? 'success' : 'warning'">{{ row.status==='CONFIRMED' ? '已同步' : '待确认' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="90"><template #default="{row}"><el-button text @click="viewCrmImportBatch(row)">查看</el-button></template></el-table-column>
      </el-table>
    </div>
    <template #footer><el-button @click="crmImportDialog=false">关闭</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmReleaseDialog" title="释放到公海客户池" width="520px">
    <el-form :model="crmReleaseForm" label-width="92px">
      <el-form-item label="客户"><strong>{{ crmReleaseTarget?.customerName }}</strong></el-form-item>
      <el-form-item label="退回原因"><el-select v-model="crmReleaseForm.reasonType" placeholder="请选择原因（可选）" clearable><el-option label="质量差" value="质量差" /><el-option label="无意向" value="无意向" /></el-select></el-form-item>
      <el-form-item label="释放说明"><el-select v-model="crmReleaseForm.reason"><el-option label="暂无需求" value="暂无需求" /><el-option label="多次未接通" value="多次未接通" /><el-option label="客户暂缓" value="客户暂缓" /><el-option label="价格不合适" value="价格不合适" /><el-option label="重复客户" value="重复客户" /><el-option label="其他" value="其他" /></el-select></el-form-item>
      <el-form-item label="补充说明"><el-input v-model="crmReleaseForm.remark" type="textarea" :rows="4" /></el-form-item>
      <div class="muted-text">释放后将进入公海客户池，设置<strong>3天保护期</strong>（保护期内仅你可重新认领），逾期其他销售可认领。</div>
    </el-form>
    <template #footer><el-button @click="crmReleaseDialog=false">取消</el-button><el-button type="primary" @click="releaseCrmCustomer()">确认释放</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmAssignDialog" title="分配客户" width="500px">
    <el-form :model="crmAssignForm" label-width="100px">
      <el-form-item label="客户名称"><strong>{{ crmAssignTarget?.customerName }}</strong></el-form-item>
      <el-form-item label="目标销售" required>
        <el-select v-model="crmAssignForm.targetUserId" placeholder="请选择销售人员" filterable style="width:100%">
          <el-option v-for="u in crmAssignUserOptions" :key="u.value" :label="u.label" :value="u.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="备注"><el-input v-model="crmAssignForm.remark" placeholder="分配备注（可选）" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="crmAssignDialog=false">取消</el-button><el-button type="primary" @click="confirmAssignCrmCustomer">确认分配</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmDeleteDialog" title="删除客户" width="500px">
    <div v-if="crmDeleteTarget" style="margin-bottom:16px">
      <p>即将删除客户：<strong>{{ crmDeleteTarget.customerName }}</strong></p>
      <p style="color:#6B7280;font-size:13px">联系人：{{ crmDeleteTarget.contactName || '-' }} &nbsp; 电话：{{ crmDeleteTarget.contactPhone || '-' }}</p>
    </div>
    <el-form :model="crmDeleteAuthForm" label-width="100px">
      <el-form-item label="删除原因"><el-input v-model="crmDeleteAuthForm.reason" placeholder="请填写删除原因" /></el-form-item>
      <el-form-item label="管理员账号"><el-input v-model="crmDeleteAuthForm.username" placeholder="请输入系统管理员账号" /></el-form-item>
      <el-form-item label="管理员密码"><el-input v-model="crmDeleteAuthForm.password" type="password" placeholder="请输入密码" show-password /></el-form-item>
    </el-form>
    <p v-if="crmDeleteError" style="color:#DC2626;font-size:13px">{{ crmDeleteError }}</p>
    <p style="color:#6B7280;font-size:12px">删除后客户数据将备份至数据专区，可由系统管理员恢复。</p>
    <template #footer>
      <el-button @click="crmDeleteDialog=false">取消</el-button>
      <el-button type="danger" :loading="crmDeleteSubmitting" @click="executeCrmDelete">确认删除</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="crmPrivateFieldDialog" title="商机信息编辑" width="520px">
    <el-form :model="crmPrivateFieldForm" label-width="100px">
      <el-form-item label="客户"><strong>{{ crmPrivateFieldTarget?.customerName }}</strong></el-form-item>
      <el-form-item label="商机阶段"><el-select v-model="crmPrivateFieldForm.opportunityStage" clearable placeholder="请选择"><el-option v-for="s in crmOpportunityStageOptions" :key="s" :label="s" :value="s" /></el-select></el-form-item>
      <el-form-item label="预计金额"><el-input v-model="crmPrivateFieldForm.estimatedAmount" placeholder="元" type="number" /></el-form-item>
      <el-form-item label="预计成交日期"><el-date-picker v-model="crmPrivateFieldForm.expectedCloseDate" type="date" placeholder="选择日期" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="标签"><el-input v-model="crmPrivateFieldForm.tags" placeholder="多个标签用逗号分隔" /></el-form-item>
      <el-form-item v-if="crmPrivateFieldForm.opportunityStage==='丢单'" label="丢单原因"><el-input v-model="crmPrivateFieldForm.lossReason" type="textarea" :rows="3" placeholder="请填写丢单原因" /></el-form-item>
      <el-form-item label="下次跟进"><el-date-picker v-model="crmPrivateFieldForm.nextFollowDate" type="date" placeholder="选择日期" value-format="YYYY-MM-DD" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="crmPrivateFieldDialog=false">取消</el-button><el-button type="primary" @click="savePrivateFields">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="opportunityDialog" title="商机跟进编辑" width="1380px" top="3vh" class="opportunity-workbench-dialog opportunity-deal-dialog">
    <div class="opportunity-workbench deal">
      <section class="opportunity-deal-hero">
        <span class="opportunity-code">{{ opportunityForm.code || '保存后生成编号' }}</span>
        <div>
          <strong>{{ opportunityForm.customerProfile?.customerName || opportunityForm.customer || '未填写企业名称' }}</strong>
          <p>
            <span>联系人：{{ opportunityForm.customerProfile?.contactName || opportunityForm.contact || '未填写' }} / {{ opportunityForm.customerProfile?.contactPhone || opportunityForm.phone || '未填写' }}</span>
            <span>{{ opportunityForm.certificationScope || opportunityForm.customerProfile?.serviceInterest || opportunityForm.type || '未填写业务' }}</span>
            <span>{{ opportunityForm.customerProfile?.industry || '未填写行业' }} · {{ opportunityForm.customerProfile?.region || '未填写地区' }}</span>
          </p>
        </div>
        <article>
          <label>下一步</label>
          <b>{{ Number(opportunityForm.initialAuditQuote || 0) <= 0 ? '报价确认' : '推进成交' }}</b>
        </article>
      </section>

      <section class="opportunity-deal-strip">
        <article><label>原客户跟进摘要</label><strong>{{ (opportunityForm.customerProfile?.communicationRecords || [])[0]?.content || opportunityForm.customerProfile?.remark || '暂无原客户跟进摘要' }}</strong></article>
        <article><label>客户状态</label><strong>{{ opportunityForm.customerProfile?.status || '已转商机' }}</strong></article>
        <article><label>成交状态</label><strong>{{ opportunityForm.resultStatus || '跟进中' }}</strong></article>
        <article><label>下次跟进</label><strong>{{ opportunityForm.customerProfile?.nextFollowDate || '未填写' }}</strong></article>
        <article class="net"><label>初审净销售额</label><strong>{{ money(Number(opportunityForm.confirmedInitialAuditPrice || 0) - Number(opportunityForm.settlementPrice || 0)) }}</strong></article>
      </section>

      <el-form :model="opportunityForm" label-width="92px" class="opportunity-workbench-form">
        <div class="opportunity-deal-layout">
          <main>
            <section class="opportunity-block">
              <div class="opportunity-block-head">
                <div><h3>1. 客户画像</h3><small>只展示成交判断需要的私域档案关键字段</small></div>
                <el-button size="small" @click="opportunityForm.originExpanded = !opportunityForm.originExpanded">{{ opportunityForm.originExpanded ? '收起原跟进' : '展开原跟进（' + (opportunityForm.customerProfile?.communicationRecords || []).length + '）' }}</el-button>
              </div>
              <div class="opportunity-profile-table">
                <label>客户编号</label><strong>{{ opportunityForm.customerProfile?.customerCode || opportunityForm.customerProfile?.code || '未填写' }}</strong>
                <label>客户来源</label><strong>{{ opportunityForm.customerProfile?.source || opportunityForm.source || '未填写' }}</strong>
                <label>联系人</label><strong>{{ opportunityForm.customerProfile?.contactName || opportunityForm.contact || '未填写' }}</strong>
                <label>联系电话</label><strong>{{ opportunityForm.customerProfile?.contactPhone || opportunityForm.phone || '未填写' }}</strong>
                <label>微信</label><strong>{{ opportunityForm.customerProfile?.wechat || opportunityForm.customerProfile?.wechatNo || '未填写' }}</strong>
                <label>地区行业</label><strong>{{ opportunityForm.customerProfile?.region || '未填写地区' }} / {{ opportunityForm.customerProfile?.industry || '未填写行业' }}</strong>
                <label>意向业务</label><strong>{{ opportunityForm.customerProfile?.serviceInterest || opportunityForm.type || '未填写' }}</strong>
                <label>意向标记</label><strong>{{ opportunityForm.customerProfile?.markerColor || opportunityForm.customerProfile?.customerLevel || '未填写' }}</strong>
                <label>私域负责人</label><strong>{{ opportunityForm.customerProfile?.ownerName || opportunityForm.owner || user?.real_name || user?.username || '未填写' }}</strong>
                <label>私域周期</label><strong>{{ opportunityForm.customerProfile?.privateStartedAt || opportunityForm.customerProfile?.privateStartTime || opportunityForm.customerProfile?.privateStartAt || '未填写' }} 起，持有 {{ opportunityForm.customerProfile?.privateHeldDays || opportunityForm.customerProfile?.privateDays || '未填写' }} 天</strong>
              </div>
              <div v-show="opportunityForm.originExpanded" class="opportunity-origin-list deal">
                <article v-for="record in opportunityForm.customerProfile?.communicationRecords || []" :key="'origin-record-' + record.id" class="opportunity-origin-record">
                  <time>{{ record.communicationTime }}</time>
                  <div>
                    <strong>{{ record.communicationMethod || '沟通记录' }} · {{ record.operatorName || opportunityForm.customerProfile?.ownerName || '未填写' }}</strong>
                    <p>{{ record.content }}</p>
                    <section v-if="(record.supplements || []).length" class="opportunity-origin-supplements">
                      <p v-for="supplement in record.supplements" :key="'origin-supplement-' + supplement.id"><b>{{ supplement.createdByName || '补充' }}：</b>{{ supplement.content }}<small>{{ supplement.createdAt }}</small></p>
                    </section>
                  </div>
                </article>
                <div v-if="!(opportunityForm.customerProfile?.communicationRecords || []).length" class="empty-state">暂无可查看的原客户跟进记录</div>
              </div>
            </section>

            <section class="opportunity-block">
              <div class="opportunity-block-head"><div><h3>2. 报价与结算</h3><small>合并原报价信息和确认结算，避免重复录入认证公司和 CNAS</small></div></div>
              <div class="opportunity-price-grid merged">
                <el-form-item label="认证公司"><el-input v-model="opportunityForm.certificationCompany" placeholder="填写采购或合作结算主体" /></el-form-item>
                <el-form-item label="拟认证范围"><el-input v-model="opportunityForm.certificationScope" placeholder="例如：ISO9001、三体系、AAA信用认证" /></el-form-item>
                <el-form-item label="是否带CNAS">
                  <el-select v-model="opportunityForm.hasCnas">
                    <el-option label="带CNAS" value="带CNAS" />
                    <el-option label="不带CNAS" value="不带CNAS" />
                  </el-select>
                </el-form-item>
                <el-form-item label="初审报价"><el-input-number v-model="opportunityForm.initialAuditQuote" :min="0" :step="1000" :precision="2" /></el-form-item>
                <el-form-item label="确认价格"><el-input-number v-model="opportunityForm.confirmedInitialAuditPrice" :min="0" :step="1000" :precision="2" /></el-form-item>
                <el-form-item label="结算价格"><el-input-number v-model="opportunityForm.settlementPrice" :min="0" :step="1000" :precision="2" /></el-form-item>
                <article class="opportunity-net-card aligned">
                  <label>初审净销售额</label>
                  <strong>{{ money(Number(opportunityForm.confirmedInitialAuditPrice || 0) - Number(opportunityForm.settlementPrice || 0)) }}</strong>
                </article>
              </div>
              <el-alert v-if="Number(opportunityForm.confirmedInitialAuditPrice || 0) - Number(opportunityForm.settlementPrice || 0) < 0" type="warning" :closable="false" show-icon title="初审净销售额为负，请核查确认价格或结算价格。" />
            </section>

            <section class="opportunity-block">
              <div class="opportunity-block-head"><div><h3>3. 推进记录</h3><small>围绕报价、合同、实施三步推进成交</small></div></div>
              <div class="opportunity-stage-grid">
                <article v-for="group in [{key:'quote',label:'报价沟通'},{key:'contract',label:'合同拟定'},{key:'implementation',label:'实施计划'}]" :key="group.key" class="opportunity-stage-card">
                  <header><div><strong>{{ group.label }}</strong></div><el-button text type="primary" @click="addOpportunityRecord(group.key)">新增</el-button></header>
                  <div class="opportunity-stage-records">
                    <article v-for="(record,index) in opportunityForm[group.key + 'Records']" :key="group.key + index" class="opportunity-stage-record">
                      <el-date-picker v-model="record.date" value-format="YYYY-MM-DD" />
                      <el-input v-model="record.record" type="textarea" :rows="3" placeholder="请输入本次记录" />
                      <el-button text type="danger" @click="removeOpportunityRecord(group.key,index)">移除</el-button>
                    </article>
                    <div v-if="!opportunityForm[group.key + 'Records'].length" class="opportunity-record-empty">{{ group.key === 'quote' ? '等待补充报价口径' : group.key === 'contract' ? '报价确认后生成' : '成交后安排' }}</div>
                  </div>
                </article>
              </div>
            </section>
          </main>

          <aside>
            <section class="opportunity-block opportunity-next-card">
              <div class="opportunity-block-head"><div><h3>销售推进卡</h3></div></div>
              <article><label>下一步动作</label><strong>{{ Number(opportunityForm.initialAuditQuote || 0) <= 0 ? '确认报价与证书时间' : '确认成交条件并推进合同' }}</strong></article>
              <article><label>客户诉求</label><strong>{{ (Array.isArray(opportunityForm.customerProfile?.customerMotive) ? opportunityForm.customerProfile.customerMotive.join('、') : opportunityForm.customerProfile?.customerMotive) || (opportunityForm.customerProfile?.communicationRecords || [])[0]?.content || '未填写' }}</strong></article>
              <article><label>规模判断</label><strong>{{ opportunityForm.customerProfile?.employeeSize || opportunityForm.customerProfile?.staffSize || '规模待补充' }} / {{ opportunityForm.customerProfile?.industry || '未填写行业' }}</strong></article>
              <article class="warn"><label>风险提示</label><strong>{{ Number(opportunityForm.initialAuditQuote || 0) <= 0 ? '初审报价为0，需确认' : '请核查确认价格与结算价格' }}</strong></article>
            </section>

            <section class="opportunity-block">
              <div class="opportunity-block-head"><div><h3>私域时间轴</h3></div></div>
              <div class="opportunity-private-timeline">
                <article><b>{{ opportunityForm.customerProfile?.privateStartedAt || opportunityForm.customerProfile?.privateStartTime || opportunityForm.customerProfile?.privateStartAt || '未填写' }}</b><span>进入私域，负责人 {{ opportunityForm.customerProfile?.ownerName || opportunityForm.owner || '未填写' }}</span></article>
                <article><b>{{ opportunityForm.customerProfile?.lastFollowAt || opportunityForm.customerProfile?.lastFollowTime || '未填写' }}</b><span>最近一次跟进</span></article>
                <article><b>{{ opportunityForm.customerProfile?.nextFollowDate || '未填写' }}</b><span>计划下次跟进</span></article>
              </div>
            </section>

            <details class="opportunity-block opportunity-collapse" open>
              <summary><span>附件（{{ (opportunityForm.attachments || []).length }}）</span></summary>
              <div class="opportunity-attachment-box opportunity-workbench-attachments">
                <input type="file" multiple @change="handleOpportunityAttachmentChange" />
                <div v-if="opportunityForm.attachments && opportunityForm.attachments.length" class="opportunity-attachment-list">
                  <article v-for="(file,index) in opportunityForm.attachments" :key="file.name + index"><span>{{ file.category || file.file_category || '商机附件' }}</span><strong>{{ file.name || file.file_name }}</strong><small>{{ file.size ? Math.ceil(file.size / 1024) + 'KB' : '已归档' }}</small><el-button text type="danger" @click="removeOpportunityAttachment(index)">移除</el-button></article>
                </div>
              </div>
            </details>
          </aside>
        </div>
      </el-form>
    </div>
    <template #footer><el-button @click="opportunityDialog=false">取消</el-button><el-button type="primary" @click="saveOpportunity">保存并更新跟进</el-button></template>
  </el-dialog>
<el-dialog v-model="periodDialog" title="选择统计周期" width="460px">
    <div class="period-dialog-body">
      <el-radio-group v-model="dashboardPeriodDraft.mode" class="period-picker">
        <el-radio-button label="year">按年</el-radio-button>
        <el-radio-button label="quarter">按季度</el-radio-button>
        <el-radio-button label="month">按月</el-radio-button>
        <el-radio-button label="all">全部</el-radio-button>
      </el-radio-group>
      <div v-if="dashboardPeriodDraft.mode !== 'all'" class="period-form-grid">
        <label>年份</label>
        <el-select v-model="dashboardPeriodDraft.year" class="period-select">
          <el-option v-for="year in dashboardYears" :key="year" :label="year + '年'" :value="year" />
        </el-select>
        <template v-if="dashboardPeriodDraft.mode === 'quarter'">
          <label>季度</label>
          <el-select v-model="dashboardPeriodDraft.quarter" class="period-select">
            <el-option v-for="quarter in quarterOptions" :key="quarter" :label="'第' + quarter + '季度'" :value="quarter" />
          </el-select>
        </template>
        <template v-if="dashboardPeriodDraft.mode === 'month'">
          <label>月份</label>
          <el-select v-model="dashboardPeriodDraft.month" class="period-select">
            <el-option v-for="month in monthOptions" :key="month" :label="month + '月'" :value="month" />
          </el-select>
        </template>
      </div>
    </div>
    <template #footer>
      <el-button @click="periodDialog=false">取消</el-button>
      <el-button type="primary" @click="confirmDashboardPeriod">确定</el-button>
    </template>
  </el-dialog>
    <el-dialog v-model="supplierDialog" title="供应商管理" width="620px">
      <el-form :model="supplierForm" label-width="90px">
        <el-form-item label="供应商名称"><el-input v-model="supplierForm.supplierName" /></el-form-item>
        <el-form-item label="类型"><el-select v-model="supplierForm.supplierType"><el-option label="综合供应商" value="综合供应商" /><el-option label="产品供应商" value="产品供应商" /><el-option label="服务供应商" value="服务供应商" /></el-select></el-form-item>
        <el-form-item label="联系人"><el-input v-model="supplierForm.contactName" /></el-form-item>
        <el-form-item label="联系电话"><el-input v-model="supplierForm.contactPhone" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="supplierForm.status"><el-option label="合作中" value="合作中" /><el-option label="停用" value="停用" /></el-select></el-form-item>
        <el-form-item label="备注"><el-input v-model="supplierForm.remark" type="textarea" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="supplierDialog=false">取消</el-button><el-button type="primary" @click="saveSupplier">保存</el-button></template>
    </el-dialog>
    <el-dialog v-model="productServiceDialog" title="外采产品/服务" width="680px">
      <el-form :model="productServiceForm" label-width="100px">
        <el-form-item label="产品/服务"><el-input v-model="productServiceForm.itemName" /></el-form-item>
        <el-form-item label="类型"><el-select v-model="productServiceForm.itemType"><el-option label="产品" value="产品" /><el-option label="服务" value="服务" /></el-select></el-form-item>
        <el-form-item label="供应商"><el-select v-model="productServiceForm.supplierId" clearable filterable><el-option v-for="row in suppliers" :key="row.id" :label="row.supplier_name" :value="row.id" /></el-select></el-form-item>
        <el-form-item label="规格/说明"><el-input v-model="productServiceForm.specContent" /></el-form-item>
        <el-form-item label="单位"><el-input v-model="productServiceForm.unit" /></el-form-item>
        <el-form-item label="参考价"><el-input-number v-model="productServiceForm.referencePrice" :min="0" :precision="2" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="productServiceForm.status"><el-option label="启用" value="启用" /><el-option label="停用" value="停用" /></el-select></el-form-item>
        <el-form-item label="备注"><el-input v-model="productServiceForm.remark" type="textarea" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="productServiceDialog=false">取消</el-button><el-button type="primary" @click="saveProductServiceItem">保存</el-button></template>
    </el-dialog>
    </el-container>
  </el-container>

  <el-dialog v-model="projectDialog" title="项目信息" width="860px">
    <el-form :model="projectForm" label-width="100px" class="project-form">
      <el-form-item label="序号"><el-input v-model="projectForm.excelSeq" /></el-form-item>
      <el-form-item label="项目类型"><el-select v-model="projectForm.projectType"><el-option v-for="type in projectTypes" :key="type" :label="type" :value="type" /></el-select></el-form-item>
      <el-form-item label="客户名称"><el-input v-model="projectForm.customerName" /></el-form-item>
      <el-form-item label="项目名称"><el-input v-model="projectForm.projectName" /></el-form-item>
      <el-form-item label="商机时间"><el-date-picker v-model="projectForm.businessTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="落单时间"><el-date-picker v-model="projectForm.orderTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="项目金额"><el-input-number v-model="projectForm.projectAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购单位"><el-input v-model="projectForm.purchaseUnit" /></el-form-item>
      <el-form-item label="采购额"><el-input-number v-model="projectForm.purchaseAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="净销售额"><el-input-number v-model="projectForm.netSalesAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="回款时间"><el-date-picker v-model="projectForm.paymentTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="回款金额"><el-input-number v-model="projectForm.paymentAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="未回款金额"><el-input-number v-model="projectForm.unpaidAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="项目进度"><el-input v-model="projectForm.currentStage" /></el-form-item>
      <el-form-item label="负责人"><el-input v-model="projectForm.ownerName" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="projectForm.status"><el-option label="进行中" value="进行中" /><el-option label="待提交" value="待提交" /><el-option label="补正中" value="补正中" /><el-option label="已完成" value="已完成" /><el-option label="暂停" value="暂停" /></el-select></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="projectForm.remark" type="textarea" /></el-form-item>
      <div class="form-section full">资料上传</div>
      <el-form-item label="项目资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <template v-if="projectForm.projectType==='软著'">
              <el-upload :http-request="uploadProjectApply" :show-file-list="false"><el-button>上传申请表</el-button></el-upload>
              <el-upload :http-request="uploadProjectSource" :show-file-list="false"><el-button>上传源代码</el-button></el-upload>
              <el-upload :http-request="uploadProjectManual" :show-file-list="false"><el-button>上传操作说明书</el-button></el-upload>
            </template>
            <template v-else-if="projectForm.projectType==='专利'">
              <el-upload :http-request="uploadProjectDisclosure" :show-file-list="false"><el-button>上传交底书</el-button></el-upload>
              <el-upload :http-request="uploadProjectSearch" :show-file-list="false"><el-button>上传检索报告</el-button></el-upload>
            </template>
            <template v-else-if="projectForm.projectType==='其他'">
              <el-upload :http-request="uploadProjectDelivery" :show-file-list="false"><el-button>上传交付资料</el-button></el-upload>
              <el-upload :http-request="uploadProjectAcceptance" :show-file-list="false"><el-button>上传验收资料</el-button></el-upload>
            </template>
            <el-upload :http-request="uploadProjectOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in projectFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!projectFiles.length" class="mobile-empty">保存后可上传资料</div>
          </div>
          <el-table class="dialog-file-table" :data="projectFiles" size="small" empty-text="保存后可上传资料">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteProjectFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="projectDialog=false">取消</el-button><el-button type="primary" @click="saveProject">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="certDialog" title="体系认证信息" width="860px">
    <el-form :model="certForm" label-width="110px" class="project-form">
      <el-form-item label="受认证公司"><el-input v-model="certForm.certifiedCompany" /></el-form-item>
      <el-form-item label="认证机构"><el-input v-model="certForm.certificationBody" /></el-form-item>
      <el-form-item label="认证科目" class="full">
        <div class="cert-subject-picker">
          <el-checkbox-group v-model="certForm.certificationSubjects">
            <el-checkbox v-for="item in certificationSubjectOptions" :key="item" :label="item">{{ item }}</el-checkbox>
          </el-checkbox-group>
          <el-input v-if="certForm.certificationSubjects.includes('其他')" v-model="certForm.otherCertificationSubject" placeholder="请输入其他认证科目" />
        </div>
      </el-form-item>
      <el-form-item label="认证标准"><el-input v-model="certForm.certificationStandard" /></el-form-item>
      <div class="form-section full">客户信息</div>
      <el-form-item label="客户方联系人"><el-input v-model="certForm.customerContact" /></el-form-item>
      <el-form-item label="联系方式"><el-input v-model="certForm.customerPhone" /></el-form-item>
      <div class="form-section full">证书与年审</div>
      <el-form-item label="证书编号"><el-input v-model="certForm.certificateNo" /></el-form-item>
      <el-form-item label="初审时间"><el-date-picker v-model="certForm.initialAuditDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="发证日期"><el-date-picker v-model="certForm.issueDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="证书有效期"><el-date-picker v-model="certForm.expiryDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="下次年审"><el-date-picker v-model="certForm.nextReviewDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="认证状态"><el-select v-model="certForm.status"><el-option label="意向" value="意向" /><el-option label="资料准备" value="资料准备" /><el-option label="审核安排中" value="审核安排中" /><el-option label="整改中" value="整改中" /><el-option label="已发证" value="已发证" /><el-option label="年审待安排" value="年审待安排" /><el-option label="年审完成" value="年审完成" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="certForm.ownerName" /></el-form-item>
      <div class="form-section full">金额信息</div>
      <el-form-item label="认证价格"><el-input-number v-model="certForm.certPrice" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购价格"><el-input-number v-model="certForm.purchasePrice" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="净销售额"><el-input-number v-model="certForm.netSalesAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="年审安排" class="full"><el-input v-model="certForm.annualReviewPlan" type="textarea" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="certForm.remark" type="textarea" /></el-form-item>
      <div class="form-section full">资料上传</div>
      <el-form-item label="认证资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadCertOrder" :show-file-list="false"><el-button>上传合同/订单</el-button></el-upload>
            <el-upload :http-request="uploadCertApply" :show-file-list="false"><el-button>上传申请资料</el-button></el-upload>
            <el-upload :http-request="uploadCertPlan" :show-file-list="false"><el-button>上传审核计划</el-button></el-upload>
            <el-upload :http-request="uploadCertCertificate" :show-file-list="false"><el-button>上传证书</el-button></el-upload>
            <el-upload :http-request="uploadCertReview" :show-file-list="false"><el-button>上传年审资料</el-button></el-upload>
            <el-upload :http-request="uploadCertRectification" :show-file-list="false"><el-button>上传整改资料</el-button></el-upload>
            <el-upload :http-request="uploadCertOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in certFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!certFiles.length" class="mobile-empty">保存后可上传资料</div>
          </div>
          <el-table class="dialog-file-table" :data="certFiles" size="small" empty-text="保存后可上传资料">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteCertFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="certDialog=false">取消</el-button><el-button type="primary" @click="saveCert">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="operatorPatentDialog" title="运营商专利信息" width="920px">
    <el-form :model="operatorPatentForm" label-width="130px" class="project-form">
      <el-form-item label="编号"><el-input v-model="operatorPatentForm.patentNo" placeholder="保存后自动生成 DZL-0001" disabled /></el-form-item>
      <el-form-item label="运营商客户"><el-input v-model="operatorPatentForm.operatorCustomer" /></el-form-item>
      <el-form-item label="委托公司"><el-input v-model="operatorPatentForm.belongCompany" /></el-form-item>
      <el-form-item label="委托公司联系人"><el-input v-model="operatorPatentForm.clientCompanyContact" /></el-form-item>
      <el-form-item label="专利名称"><el-input v-model="operatorPatentForm.patentName" /></el-form-item>
      <el-form-item label="专利类型"><el-select v-model="operatorPatentForm.patentType"><el-option label="发明专利" value="发明专利" /><el-option label="实用新型" value="实用新型" /><el-option label="外观设计" value="外观设计" /><el-option label="技术交底书" value="技术交底书" /></el-select></el-form-item>
      <el-form-item label="客户对接人"><el-input v-model="operatorPatentForm.customerContact" /></el-form-item>
      <el-form-item label="专利摘要" class="full"><el-input v-model="operatorPatentForm.patentSummary" type="textarea" :rows="3" /></el-form-item>
      <el-form-item label="报价金额"><el-input-number v-model="operatorPatentForm.quoteAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="订单金额"><el-input-number v-model="operatorPatentForm.orderAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购金额"><el-input-number v-model="operatorPatentForm.purchaseAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="回款金额"><el-input-number v-model="operatorPatentForm.paymentAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="未回款金额"><el-input :model-value="money(Math.max(Number(operatorPatentForm.orderAmount || 0) - Number(operatorPatentForm.paymentAmount || 0), 0))" disabled /></el-form-item>
      <el-form-item label="采购供应商"><el-input v-model="operatorPatentForm.purchaseVendor" /></el-form-item>
      <el-form-item label="当前进度"><el-select v-model="operatorPatentForm.currentProgress"><el-option label="待交底" value="待交底" /><el-option label="检索中" value="检索中" /><el-option label="撰写中" value="撰写中" /><el-option label="待提交" value="待提交" /><el-option label="已授权" value="已授权" /></el-select></el-form-item>
      <el-form-item label="交底状态"><el-select v-model="operatorPatentForm.disclosureStatus"><el-option label="未提供" value="未提供" /><el-option label="已通知" value="已通知" /><el-option label="需补充" value="需补充" /><el-option label="已提供" value="已提供" /></el-select></el-form-item>
      <el-form-item label="检索状态"><el-select v-model="operatorPatentForm.searchReportStatus"><el-option label="未检索" value="未检索" /><el-option label="检索中" value="检索中" /><el-option label="需复核" value="需复核" /><el-option label="已完成" value="已完成" /></el-select></el-form-item>
      <el-form-item label="受理号"><el-input v-model="operatorPatentForm.acceptanceNo" /></el-form-item>
      <el-form-item label="申请日期"><el-date-picker v-model="operatorPatentForm.applicationDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="授权日期"><el-date-picker v-model="operatorPatentForm.authorizationDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="档案信息" class="full">
        <div class="dialog-file-zone">
          <div class="dialog-upload-actions">
            <el-upload :http-request="uploadDisclosureFile" :show-file-list="false"><el-button>上传技术交底书</el-button></el-upload>
            <el-upload :http-request="uploadSearchReportFile" :show-file-list="false"><el-button>上传检索报告</el-button></el-upload>
            <el-upload :http-request="uploadOtherPatentFile" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in operatorPatentFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!operatorPatentFiles.length" class="mobile-empty">保存后可上传档案资料</div>
          </div>
          <el-table class="dialog-file-table" :data="operatorPatentFiles" size="small" empty-text="保存后可上传档案资料">
            <el-table-column prop="file_category" label="类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="220" show-overflow-tooltip />
            <el-table-column prop="uploaded_at" label="上传时间" width="150" />
            <el-table-column label="操作" width="120"><template #default="{row}"><el-button text @click="openFileUrl(row.file_url)">下载</el-button><el-button text type="danger" @click="deleteOperatorPatentFile(row)">删除</el-button></template></el-table-column>
          </el-table>
        </div>
      </el-form-item>
      <el-form-item label="档案状态"><el-select v-model="operatorPatentForm.archiveStatus"><el-option label="待补齐" value="待补齐" /><el-option label="已上传" value="已上传" /><el-option label="已归档" value="已归档" /></el-select></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="operatorPatentForm.remark" type="textarea" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="operatorPatentDialog=false">取消</el-button><el-button type="primary" @click="saveOperatorPatent">保存</el-button></template>
  </el-dialog>


  <el-dialog v-model="companyDialog" :title="companyForm.id ? '编辑公司档案' : '新增公司档案'" width="860px"><el-form :model="companyForm" label-width="130px" class="project-form company-form"><div class="form-section full">工商信息</div><el-form-item label="公司全称" class="full"><el-input v-model="companyForm.companyName" /></el-form-item><el-form-item label="公司简称"><el-input v-model="companyForm.shortName" /></el-form-item><el-form-item label="统一社会信用代码"><el-input v-model="companyForm.creditCode" /></el-form-item><el-form-item label="法定代表人"><el-input v-model="companyForm.legalRepresentative" /></el-form-item><el-form-item label="注册资本"><el-input v-model="companyForm.registeredCapital" /></el-form-item><el-form-item label="成立日期"><el-date-picker v-model="companyForm.establishedDate" value-format="YYYY-MM-DD" /></el-form-item><el-form-item label="公司状态"><el-select v-model="companyForm.status"><el-option label="正常" value="正常" /><el-option label="停用" value="停用" /><el-option label="注销" value="注销" /></el-select></el-form-item><el-form-item label="注册地址" class="full"><el-input v-model="companyForm.registeredAddress" /></el-form-item><el-form-item label="经营地址" class="full"><el-input v-model="companyForm.businessAddress" /></el-form-item><el-form-item label="联系电话"><el-input v-model="companyForm.contactPhone" /></el-form-item><el-form-item label="电子邮箱"><el-input v-model="companyForm.contactEmail" /></el-form-item><el-form-item label="经营范围" class="full"><el-input v-model="companyForm.businessScope" type="textarea" :rows="3" /></el-form-item><div class="form-section full">开票信息</div><el-form-item label="开票单位名称"><el-input v-model="companyForm.invoiceTitle" /></el-form-item><el-form-item label="纳税人识别号"><el-input v-model="companyForm.invoiceTaxNo" /></el-form-item><el-form-item label="地址及电话" class="full"><el-input v-model="companyForm.invoiceAddressPhone" /></el-form-item><el-form-item label="开户行及账号" class="full"><el-input v-model="companyForm.invoiceBankAccount" /></el-form-item><el-form-item label="默认签约主体"><el-switch v-model="companyForm.isDefault" /></el-form-item><el-form-item label="备注" class="full"><el-input v-model="companyForm.remark" type="textarea" :rows="2" /></el-form-item></el-form><template #footer><el-button @click="companyDialog=false">取消</el-button><el-button type="primary" @click="saveCompany">保存</el-button></template></el-dialog>
  <el-dialog v-model="companyLicenseDialog" title="上传证照资料" width="620px"><el-form :model="companyLicenseForm" label-width="110px" class="project-form company-asset-form"><el-form-item label="证照类型"><el-select v-model="companyLicenseForm.licenseType"><el-option label="营业执照" value="营业执照" /><el-option label="基本存款账户信息" value="基本存款账户信息" /><el-option label="ISO认证证书" value="ISO认证证书" /><el-option label="其他企业资质" value="其他企业资质" /></el-select></el-form-item><el-form-item label="证照编号"><el-input v-model="companyLicenseForm.certificateNo" /></el-form-item><el-form-item label="发证机构" class="full"><el-input v-model="companyLicenseForm.issuer" /></el-form-item><el-form-item label="生效日期"><el-date-picker v-model="companyLicenseForm.validFrom" value-format="YYYY-MM-DD" /></el-form-item><el-form-item label="长期有效"><el-switch v-model="companyLicenseForm.longTerm" /></el-form-item><el-form-item v-if="!companyLicenseForm.longTerm" label="到期日期"><el-date-picker v-model="companyLicenseForm.validTo" value-format="YYYY-MM-DD" /></el-form-item><el-form-item label="状态"><el-select v-model="companyLicenseForm.status"><el-option label="有效" value="有效" /><el-option label="即将到期" value="即将到期" /><el-option label="已过期" value="已过期" /></el-select></el-form-item><el-form-item label="备注" class="full"><el-input v-model="companyLicenseForm.remark" type="textarea" :rows="2" /></el-form-item><el-form-item label="证照文件" class="full"><el-upload :http-request="uploadCompanyLicense" :show-file-list="false" accept=".pdf,.jpg,.jpeg,.png"><el-button type="primary"><el-icon><Upload /></el-icon>选择文件并上传</el-button><template #tip><div class="el-upload__tip">支持 PDF、JPG、PNG，选择文件后立即上传。</div></template></el-upload></el-form-item></el-form></el-dialog>
  <el-dialog v-model="companyTemplateDialog" title="上传合同模板" width="620px"><el-form :model="companyTemplateForm" label-width="110px" class="project-form company-asset-form"><el-form-item label="模板名称" class="full"><el-input v-model="companyTemplateForm.templateName" /></el-form-item><el-form-item label="业务分类"><el-select v-model="companyTemplateForm.templateCategory"><el-option label="体系认证" value="体系认证" /><el-option label="专利" value="专利" /><el-option label="软著" value="软著" /><el-option label="论文" value="论文" /><el-option label="其他" value="其他" /></el-select></el-form-item><el-form-item label="版本号"><el-input v-model="companyTemplateForm.versionNo" placeholder="例如 V1.0" /></el-form-item><el-form-item label="生效日期"><el-date-picker v-model="companyTemplateForm.effectiveDate" value-format="YYYY-MM-DD" /></el-form-item><el-form-item label="状态"><el-select v-model="companyTemplateForm.status"><el-option label="启用" value="启用" /><el-option label="停用" value="停用" /></el-select></el-form-item><el-form-item label="修订说明" class="full"><el-input v-model="companyTemplateForm.description" type="textarea" :rows="2" /></el-form-item><el-form-item label="模板文件" class="full"><el-upload :http-request="uploadCompanyTemplate" :show-file-list="false" accept=".doc,.docx,.pdf"><el-button type="primary"><el-icon><Upload /></el-icon>选择文件并上传</el-button><template #tip><div class="el-upload__tip">支持 Word、PDF，选择文件后立即上传。</div></template></el-upload></el-form-item></el-form></el-dialog>
  <el-dialog v-model="companyAccountDialog" :title="companyAccountForm.id ? '编辑账号信息' : '新增账号信息'" width="650px"><el-form :model="companyAccountForm" label-width="110px" class="project-form company-asset-form"><el-form-item label="账号类型"><el-select v-model="companyAccountForm.accountType"><el-option label="银行账户" value="银行账户" /><el-option label="企业邮箱" value="企业邮箱" /><el-option label="税务账号" value="税务账号" /><el-option label="业务平台账号" value="业务平台账号" /><el-option label="其他账号" value="其他账号" /></el-select></el-form-item><el-form-item label="账号名称"><el-input v-model="companyAccountForm.accountName" /></el-form-item><el-form-item label="账号内容" class="full"><el-input v-model="companyAccountForm.accountValue" :placeholder="companyAccountForm.id ? '留空表示不修改原账号' : '银行账号、邮箱或平台登录名'" /></el-form-item><el-form-item label="银行/平台"><el-input v-model="companyAccountForm.bankName" /></el-form-item><el-form-item label="开户支行"><el-input v-model="companyAccountForm.branchName" /></el-form-item><el-form-item label="绑定手机"><el-input v-model="companyAccountForm.boundPhone" /></el-form-item><el-form-item label="绑定邮箱"><el-input v-model="companyAccountForm.boundEmail" /></el-form-item><el-form-item label="负责人"><el-input v-model="companyAccountForm.managerName" /></el-form-item><el-form-item label="账号状态"><el-select v-model="companyAccountForm.status"><el-option label="启用" value="启用" /><el-option label="停用" value="停用" /></el-select></el-form-item><el-form-item label="账号用途" class="full"><el-input v-model="companyAccountForm.accountPurpose" /></el-form-item><el-form-item label="默认账号"><el-switch v-model="companyAccountForm.isDefault" /></el-form-item><el-form-item label="备注" class="full"><el-input v-model="companyAccountForm.remark" type="textarea" :rows="2" placeholder="请勿在此填写密码" /></el-form-item></el-form><template #footer><el-button @click="companyAccountDialog=false">取消</el-button><el-button type="primary" @click="saveCompanyAccount">保存</el-button></template></el-dialog>

    <el-dialog v-model="contractDialog" title="合同及回款管理" width="88vw" top="4vh" class="contract-workbench-dialog contract-ledger-dialog">
    <div class="contract-ledger-summary-bar">
      <span><label>合同编号</label><b>{{ contractForm.contractNo || '保存后自动生成' }}</b></span>
      <span><label>客户名称</label><b>{{ contractForm.customerName || '-' }}</b></span>
      <span><label>关联业务</label><b>{{ contractForm.relatedBizNo || contractForm.relatedBizName || '-' }}</b></span>
      <span><label>合同状态</label><el-tag round>{{ contractForm.contractStatus || '草拟中' }}</el-tag></span>
      <strong class="total">合同总金额 {{ money(contractTotalAmount()) }}</strong>
      <strong class="paid">已回款 {{ money(contractPaidAmount()) }}</strong>
    </div>
    <el-form :model="contractForm" label-width="92px" class="contract-ledger-form">
      <div v-if="contractForm.sourceOpportunityId" class="contract-source-card full">
        <div><strong>由成单商机转入</strong><span>{{ contractForm.sourceOpportunityCode || contractForm.relatedBizNo }} · {{ contractForm.sourceOpportunityName || contractForm.relatedBizName }}</span></div>
        <p>来源商机信息仅作签约参考，请在本页完善合同、回款和正式档案。</p>
      </div>
      <div class="contract-ledger-layout full">
        <div class="contract-ledger-left">
          <section class="contract-ledger-card">
            <h3>基础信息</h3>
            <div class="contract-ledger-grid">
              <el-form-item label="我方签约公司"><el-select v-model="contractForm.companyId" clearable filterable placeholder="选择公司主体" @change="contractForm.templateId=''; contractForm.templateVersion=''; loadContractTemplateOptions(contractForm.companyId)"><el-option v-for="item in companyProfiles" :key="item.id" :label="item.company_name" :value="item.id" /></el-select></el-form-item>
              <el-form-item label="合同模板"><el-select v-model="contractForm.templateId" clearable filterable placeholder="可选" @change="contractForm.templateVersion=(contractTemplateOptions.find(item=>String(item.id)===String(contractForm.templateId))?.version_no || '')"><el-option v-for="item in contractTemplateOptions" :key="item.id" :label="item.template_name + ' ' + item.version_no" :value="item.id" /></el-select></el-form-item>
              <el-form-item label="合同名称"><el-input v-model="contractForm.contractName" /></el-form-item>
              <el-form-item label="客户名称"><el-input v-model="contractForm.customerName" /></el-form-item>
              <el-form-item label="委托公司"><el-input v-model="contractForm.clientCompany" /></el-form-item>
              <el-form-item label="合同分类"><el-select v-model="contractForm.contractCategory"><el-option label="认证项目合同" value="certification" /><el-option label="其他合同" value="other" /></el-select></el-form-item>
              <el-form-item label="联系人"><el-input v-model="contractForm.contactName" /></el-form-item>
              <el-form-item label="联系电话"><el-input v-model="contractForm.contactPhone" /></el-form-item>
              <el-form-item label="业务类型"><el-input v-model="contractForm.relatedBizType" /></el-form-item>
              <el-form-item label="业务编号"><el-input v-model="contractForm.relatedBizNo" /></el-form-item>
              <el-form-item label="基础备注" class="wide"><el-input v-model="contractForm.basicNote" type="textarea" :rows="2" /></el-form-item>
            </div>
          </section>
          <section class="contract-ledger-card">
            <h3>合同信息</h3>
            <div class="contract-ledger-fees">
              <article><label>初审费</label><el-input-number v-model="contractForm.initialCertificationFee" :min="0" :precision="2" /></article>
              <article><label>第一次年审</label><el-input-number v-model="contractForm.annualSupervisionFee" :min="0" :precision="2" /></article>
              <article><label>第二次年审</label><el-input-number v-model="contractForm.enterpriseMaterialFee" :min="0" :precision="2" /></article>
              <article><label>其他费用</label><el-input v-model="contractForm.otherFeeName" placeholder="费用名称" /><el-input-number v-model="contractForm.otherFeeAmount" :min="0" :precision="2" /></article>
            </div>
            <el-form-item label="合同备注"><el-input v-model="contractForm.contractNote" type="textarea" :rows="2" /></el-form-item>
          </section>
          <section class="contract-ledger-card">
            <h3>流程信息</h3>
            <div class="contract-ledger-grid">
              <el-form-item label="合同状态"><el-select v-model="contractForm.contractStatus"><el-option label="草拟中" value="草拟中" /><el-option label="已签署" value="已签署" /><el-option label="履行中" value="履行中" /><el-option label="已完成" value="已完成" /><el-option label="已终止" value="已终止" /></el-select></el-form-item>
              <el-form-item label="签约日期"><el-date-picker v-model="contractForm.signDate" value-format="YYYY-MM-DD" /></el-form-item>
              <el-form-item label="生效日期"><el-date-picker v-model="contractForm.effectiveDate" value-format="YYYY-MM-DD" /></el-form-item>
              <el-form-item label="到期日期"><el-date-picker v-model="contractForm.expiryDate" value-format="YYYY-MM-DD" /></el-form-item>
              <el-form-item label="下次回款"><el-date-picker v-model="contractForm.nextPaymentDate" value-format="YYYY-MM-DD" /></el-form-item>
              <el-form-item label="快递单号"><el-input v-model="contractForm.contractCourierNo" /></el-form-item>
              <el-form-item label="风险提示" class="wide"><el-input v-model="contractForm.riskNote" type="textarea" :rows="2" /></el-form-item>
              <el-form-item label="流程备注" class="wide"><el-input v-model="contractForm.processNote" type="textarea" :rows="2" /></el-form-item>
            </div>
          </section>
        </div>
        <div class="contract-ledger-right">
          <section class="contract-ledger-card">
            <h3>回款信息</h3>
            <div class="contract-ledger-payment-table">
              <header><span>费用项目</span><span>是否回款</span><span>回款金额</span></header>
              <article><b>初审回款</b><el-checkbox v-model="contractForm.initialPaid">是否回款</el-checkbox><el-input-number v-model="contractForm.initialPaymentAmount" :min="0" :precision="2" :disabled="!contractForm.initialPaid" /></article>
              <article><b>监审一回款</b><el-checkbox v-model="contractForm.annualPaid">是否回款</el-checkbox><el-input-number v-model="contractForm.annualPaymentAmount" :min="0" :precision="2" :disabled="!contractForm.annualPaid" /></article>
              <article><b>监审二回款</b><el-checkbox v-model="contractForm.materialPaid">是否回款</el-checkbox><el-input-number v-model="contractForm.materialPaymentAmount" :min="0" :precision="2" :disabled="!contractForm.materialPaid" /></article>
              <article><el-input v-model="contractForm.otherFeeName" placeholder="其他费用名称" /><el-checkbox v-model="contractForm.otherPaid">是否回款</el-checkbox><el-input-number v-model="contractForm.otherPaymentAmount" :min="0" :precision="2" :disabled="!contractForm.otherPaid" /></article>
            </div>
            <div class="contract-ledger-totals three">
              <span>初审回款合计 <b>{{ money(contractForm.initialPaid ? contractForm.initialPaymentAmount : 0) }}</b></span>
              <span>监审1回款合计 <b>{{ money(contractForm.annualPaid ? contractForm.annualPaymentAmount : 0) }}</b></span>
              <span>监审2回款合计 <b>{{ money(contractForm.materialPaid ? contractForm.materialPaymentAmount : 0) }}</b></span>
            </div>
            <el-form-item label="待回款"><el-input :model-value="money(contractUnpaidAmount())" disabled /></el-form-item>
            <el-form-item label="回款备注"><el-input v-model="contractForm.paymentNote" type="textarea" :rows="2" /></el-form-item>
          </section>
          <section class="contract-ledger-card">
            <h3>档案资料</h3>
            <div class="contract-ledger-upload-grid">
              <el-upload :http-request="uploadContractScan" :show-file-list="false"><button type="button">合同扫描件<small>点击上传</small></button></el-upload>
              <el-upload :http-request="uploadContractOrder" :show-file-list="false"><button type="button">订单扫描件<small>点击上传</small></button></el-upload>
              <el-upload :http-request="uploadContractInvoice" :show-file-list="false"><button type="button">发票资料<small>点击上传</small></button></el-upload>
              <el-upload :http-request="uploadContractPayment" :show-file-list="false"><button type="button">回款凭证<small>点击上传</small></button></el-upload>
              <el-upload :http-request="uploadContractAcceptance" :show-file-list="false"><button type="button">验收资料<small>点击上传</small></button></el-upload>
              <el-upload :http-request="uploadContractOther" :show-file-list="false"><button type="button">其他资料<small>点击上传</small></button></el-upload>
            </div>
            <el-table class="dialog-file-table" :data="contractFiles" size="small" max-height="160" empty-text="保存后可上传合同档案">
              <el-table-column prop="file_category" label="资料类型" width="110" />
              <el-table-column prop="file_name" label="文件名" min-width="180" show-overflow-tooltip />
              <el-table-column label="操作" width="105"><template #default="{row}"><el-button text @click="openFileUrl(row.download_url || row.file_url)">下载</el-button><el-button text type="danger" @click="deleteContractFile(row)">删除</el-button></template></el-table-column>
            </el-table>
            <el-form-item label="档案备注"><el-input v-model="contractForm.archiveNote" type="textarea" :rows="2" /></el-form-item>
          </section>
        </div>
      </div>
    </el-form>
    <template #footer><div class="contract-ledger-footer"><el-button @click="contractDialog=false">取消</el-button><el-button @click="saveContract(false)">保存草稿</el-button><el-button type="primary" @click="saveContract(true)">保存并返回</el-button></div></template>
  </el-dialog>

  <el-dialog v-model="paperDialog" title="论文跟踪" width="860px">
    <el-form :model="paperForm" label-width="100px" class="project-form">
      <el-form-item label="客户名称"><el-input v-model="paperForm.customerName" /></el-form-item>
      <el-form-item label="论文题目"><el-input v-model="paperForm.paperTitle" /></el-form-item>
      <el-form-item label="商机时间"><el-date-picker v-model="paperForm.businessTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="落单时间"><el-date-picker v-model="paperForm.orderTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="作者信息"><el-input v-model="paperForm.authorInfo" /></el-form-item>
      <el-form-item label="期刊名称"><el-input v-model="paperForm.journalName" /></el-form-item>
      <el-form-item label="期刊级别"><el-select v-model="paperForm.journalLevel"><el-option label="EI" value="EI" /><el-option label="知网" value="知网" /><el-option label="万方" value="万方" /><el-option label="维普" value="维普" /><el-option label="龙源" value="龙源" /><el-option label="其他" value="其他" /></el-select></el-form-item>
      <el-form-item label="录用状态"><el-select v-model="paperForm.acceptanceStatus"><el-option label="未收到" value="未收到" /><el-option label="已收到" value="已收到" /><el-option label="已上传" value="已上传" /><el-option label="需补充" value="需补充" /></el-select></el-form-item>
      <el-form-item label="刊载时间"><el-date-picker v-model="paperForm.publishDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="检索状态"><el-select v-model="paperForm.indexedStatus"><el-option label="未检索" value="未检索" /><el-option label="检索中" value="检索中" /><el-option label="已检索" value="已检索" /><el-option label="无需检索" value="无需检索" /></el-select></el-form-item>
      <el-form-item label="当前进度"><el-select v-model="paperForm.currentProgress"><el-option label="选题中" value="选题中" /><el-option label="撰写中" value="撰写中" /><el-option label="初稿完成" value="初稿完成" /><el-option label="投稿中" value="投稿中" /><el-option label="审稿中" value="审稿中" /><el-option label="已录用" value="已录用" /><el-option label="已刊载" value="已刊载" /><el-option label="已检索" value="已检索" /><el-option label="已完成" value="已完成" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="paperForm.ownerName" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="paperForm.remark" type="textarea" /></el-form-item>
      <div class="form-section full">资料上传</div>
      <el-form-item label="论文资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadPaperDraft" :show-file-list="false"><el-button>上传论文稿件</el-button></el-upload>
            <el-upload :http-request="uploadPaperAcceptance" :show-file-list="false"><el-button>上传录用通知</el-button></el-upload>
            <el-upload :http-request="uploadPaperPublication" :show-file-list="false"><el-button>上传版面证明</el-button></el-upload>
            <el-upload :http-request="uploadPaperIndex" :show-file-list="false"><el-button>上传检索证明</el-button></el-upload>
            <el-upload :http-request="uploadPaperOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in paperFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!paperFiles.length" class="mobile-empty">保存后可上传资料</div>
          </div>
          <el-table class="dialog-file-table" :data="paperFiles" size="small" empty-text="保存后可上传资料">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deletePaperFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="paperDialog=false">取消</el-button><el-button type="primary" @click="savePaper">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="trademarkDialog" title="商标跟踪" width="900px">
    <el-form :model="trademarkForm" label-width="104px" class="project-form">
      <div class="form-section full">基础信息</div>
      <el-form-item label="客户名称"><el-input v-model="trademarkForm.customerName" /></el-form-item>
      <el-form-item label="归属公司"><el-input v-model="trademarkForm.belongCompany" /></el-form-item>
      <el-form-item label="商标名称"><el-input v-model="trademarkForm.trademarkName" /></el-form-item>
      <el-form-item label="商标类别"><el-input v-model="trademarkForm.trademarkClass" placeholder="例如：第9类、第35类" /></el-form-item>
      <el-form-item label="商标类型"><el-select v-model="trademarkForm.trademarkType"><el-option label="文字" value="文字" /><el-option label="图形" value="图形" /><el-option label="组合" value="组合" /><el-option label="其他" value="其他" /></el-select></el-form-item>
      <el-form-item label="申请主体"><el-input v-model="trademarkForm.applicantName" /></el-form-item>
      <el-form-item label="代理机构"><el-input v-model="trademarkForm.agencyName" /></el-form-item>
      <el-form-item label="客户联系人"><el-input v-model="trademarkForm.customerContact" /></el-form-item>
      <el-form-item label="联系方式"><el-input v-model="trademarkForm.customerPhone" /></el-form-item>

      <div class="form-section full">费用与进度</div>
      <el-form-item label="商标报价"><el-input-number v-model="trademarkForm.orderAmount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="采购成本"><el-input-number v-model="trademarkForm.purchaseAmount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="回款金额"><el-input-number v-model="trademarkForm.paymentAmount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="申请号"><el-input v-model="trademarkForm.applicationNo" /></el-form-item>
      <el-form-item label="注册号"><el-input v-model="trademarkForm.registrationNo" /></el-form-item>
      <el-form-item label="提交日期"><el-date-picker v-model="trademarkForm.submitDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="受理日期"><el-date-picker v-model="trademarkForm.acceptanceDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="完成日期"><el-date-picker v-model="trademarkForm.finishDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="当前进度"><el-select v-model="trademarkForm.currentProgress"><el-option label="需求确认" value="需求确认" /><el-option label="资料收集" value="资料收集" /><el-option label="代理确认" value="代理确认" /><el-option label="提交申请" value="提交申请" /><el-option label="受理中" value="受理中" /><el-option label="注册证下发" value="注册证下发" /><el-option label="已完成" value="已完成" /><el-option label="已归档" value="已归档" /><el-option label="待补资料" value="待补资料" /><el-option label="驳回/异常" value="驳回/异常" /></el-select></el-form-item>
      <el-form-item label="项目状态"><el-select v-model="trademarkForm.status"><el-option label="进行中" value="进行中" /><el-option label="待补资料" value="待补资料" /><el-option label="已完成" value="已完成" /><el-option label="暂停" value="暂停" /><el-option label="终止" value="终止" /></el-select></el-form-item>
      <el-form-item label="归档状态"><el-select v-model="trademarkForm.archiveStatus"><el-option label="未上传" value="未上传" /><el-option label="部分上传" value="部分上传" /><el-option label="已归档" value="已归档" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="trademarkForm.ownerName" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="trademarkForm.remark" type="textarea" :rows="3" /></el-form-item>

      <div class="form-section full">资料上传</div>
      <el-form-item label="商标资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadTrademarkEntrust" :show-file-list="false"><el-button>上传委托资料</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkLicense" :show-file-list="false"><el-button>上传营业执照</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkPattern" :show-file-list="false"><el-button>上传商标图样</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkReceipt" :show-file-list="false"><el-button>上传申请回执</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkAcceptance" :show-file-list="false"><el-button>上传受理通知</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkCertificate" :show-file-list="false"><el-button>上传证书/完成文件</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <el-table class="dialog-file-table" :data="trademarkFiles" size="small" empty-text="保存后可上传商标资料">
            <el-table-column prop="file_category" label="资料类型" width="130" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteTrademarkFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="trademarkDialog=false">取消</el-button><el-button type="primary" @click="saveTrademark">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="userDialog" title="用户信息" width="720px">
    <el-form :model="userForm" label-width="90px" class="project-form">
      <el-form-item label="用户名"><el-input v-model="userForm.username" :disabled="!!userForm.id" /></el-form-item>
      <el-form-item label="初始密码"><el-input v-model="userForm.password" type="password" show-password autocomplete="new-password" :disabled="!!userForm.id" /></el-form-item>
      <el-form-item label="姓名"><el-input v-model="userForm.realName" /></el-form-item>
      <el-form-item label="手机"><el-input v-model="userForm.phone" /></el-form-item>
      <el-form-item label="邮箱"><el-input v-model="userForm.email" /></el-form-item>
      <el-form-item label="角色"><el-select v-model="userForm.roleCodes" multiple collapse-tags collapse-tags-tooltip><el-option v-for="role in systemRoles" :key="role.role_code" :label="role.role_name" :value="role.role_code" /></el-select></el-form-item>
      <el-form-item label="状态"><el-select v-model="userForm.status"><el-option label="启用" value="enabled" /><el-option label="禁用" value="disabled" /></el-select></el-form-item>
    </el-form>
    <template #footer><el-button @click="userDialog=false">取消</el-button><el-button type="primary" @click="saveUser">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="changePasswordVisible" title="修改密码" width="400px">
    <el-form :model="changePasswordForm" label-width="80px">
      <el-form-item label="原密码"><el-input v-model="changePasswordForm.oldPassword" type="password" show-password /></el-form-item>
      <el-form-item label="新密码"><el-input v-model="changePasswordForm.newPassword" type="password" show-password /></el-form-item>
      <el-form-item label="确认密码"><el-input v-model="changePasswordForm.confirmPassword" type="password" show-password /></el-form-item>
    </el-form>
    <template #footer><el-button @click="changePasswordVisible = false">取消</el-button><el-button type="primary" @click="changeMyPassword">确认修改</el-button></template>
  </el-dialog>

  <el-dialog v-model="roleDialog" title="角色信息" width="680px">
    <el-form :model="roleForm" label-width="90px" class="project-form">
      <el-form-item label="角色编码"><el-input v-model="roleForm.roleCode" :disabled="!!roleForm.id" /></el-form-item>
      <el-form-item label="角色名称"><el-input v-model="roleForm.roleName" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="roleForm.status"><el-option label="启用" value="enabled" /><el-option label="禁用" value="disabled" /></el-select></el-form-item>
      <el-form-item label="说明" class="full"><el-input v-model="roleForm.roleDesc" type="textarea" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="roleDialog=false">取消</el-button><el-button type="primary" @click="saveRole">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="permissionDialog" :title="'权限范围 - ' + roleForm.roleName" width="760px">
    <el-checkbox-group v-model="selectedRolePermissions" class="permission-grid">
      <el-checkbox v-for="perm in systemPermissions" :key="perm.perm_code" :label="perm.perm_code" disabled>{{ perm.perm_name }}（{{ perm.perm_code }}）</el-checkbox>
    </el-checkbox-group>
    <template #footer><el-button type="primary" @click="permissionDialog=false">关闭</el-button></template>
  </el-dialog>

  <!-- 系统管理员身份验证弹窗 -->
  <el-dialog v-model="authModalVisible" title="系统管理员身份验证" width="460px" :close-on-click-modal="false">
    <div style="padding:0 4px;">
      <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:#fdf6ec;border:1px solid #faecd8;border-radius:4px;color:#e6a23c;font-size:13px;margin-bottom:16px;">
        <el-icon><component is="WarningFilled" /></el-icon>
        <span>{{ authOperationDesc }}需要系统管理员授权</span>
      </div>
      <el-form label-width="0" @submit.prevent>
        <el-form-item><el-input v-model="authForm.username" placeholder="请输入系统管理员账号" prefix-icon="User" clearable /></el-form-item>
        <el-form-item><el-input v-model="authForm.password" type="password" placeholder="请输入系统管理员密码" prefix-icon="Lock" show-password @keyup.enter="submitAuth" /></el-form-item>
      </el-form>
      <div style="font-size:12px;color:#909399;margin-top:-8px;">
        <el-icon><component is="InfoFilled" /></el-icon>
        仅限系统管理员（system_admin 角色）可授权此操作
      </div>
      <div v-if="authErrorMsg" style="display:flex;align-items:center;gap:6px;margin-top:12px;padding:8px 12px;background:#fef0f0;border:1px solid #fde2e2;border-radius:4px;color:#f56c6c;font-size:13px;">
        <el-icon><component is="CircleCloseFilled" /></el-icon>{{ authErrorMsg }}
      </div>
    </div>
    <template #footer>
      <el-button @click="cancelAuth">取 消</el-button>
      <el-button type="primary" :loading="authSubmitting" @click="submitAuth">确认授权</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="administrationDialog" :title="administrationForm.id ? '编辑行政申请' : '新建行政申请'" width="680px" :close-on-click-modal="false">
    <el-form label-position="top" class="administration-form">
      <div class="administration-form-grid">
        <el-form-item label="事项类型" required><el-select v-model="administrationForm.category" style="width:100%"><el-option v-for="item in administrationCategories" :key="item.key" :label="item.label" :value="item.key" /></el-select></el-form-item>
        <el-form-item label="所属部门"><el-input v-model="administrationForm.department" placeholder="请输入所属部门" /></el-form-item>
        <el-form-item label="申请主题" required class="span-2"><el-input v-model="administrationForm.title" maxlength="200" show-word-limit placeholder="请概括本次行政事项" /></el-form-item>
        <el-form-item label="期望办理日期"><el-date-picker v-model="administrationForm.expectedDate" value-format="YYYY-MM-DD" type="date" placeholder="选择日期" style="width:100%" /></el-form-item>
        <el-form-item label="预计或报销金额"><el-input-number v-model="administrationForm.amount" :min="0" :precision="2" style="width:100%" /></el-form-item>
        <el-form-item label="事项说明" class="span-2"><el-input v-model="administrationForm.description" type="textarea" :rows="4" maxlength="2000" show-word-limit placeholder="填写事由、地点、行程、用印文件、用品数量或来访信息" /></el-form-item>
        <el-form-item label="关联业务类型"><el-select v-model="administrationForm.relatedBizType" clearable style="width:100%"><el-option label="客户" value="CRM"/><el-option label="商机" value="OPPORTUNITY"/><el-option label="项目" value="PROJECT"/><el-option label="合同" value="CONTRACT"/></el-select></el-form-item>
        <el-form-item label="关联业务编号"><el-input v-model="administrationForm.relatedBizId" placeholder="可选" /></el-form-item>
        <el-form-item label="补充备注" class="span-2"><el-input v-model="administrationForm.remark" type="textarea" :rows="2" maxlength="1000" /></el-form-item>
      </div>
    </el-form>
    <template #footer><el-button @click="administrationDialog=false">取消</el-button><el-button type="primary" @click="saveAdministrationRequest">提交申请</el-button></template>
  </el-dialog>

  <el-dialog v-model="administrationDetailDialog" title="行政申请详情" width="720px">
    <div v-if="administrationSelected" class="administration-detail">
      <div class="administration-detail-head"><div><span>{{ administrationSelected.request_no }}</span><h2>{{ administrationSelected.title }}</h2></div><el-tag :type="administrationStatusType(administrationSelected.status)">{{ administrationSelected.status }}</el-tag></div>
      <div class="administration-detail-grid"><article><label>事项类型</label><strong>{{ administrationCategoryLabel(administrationSelected.category) }}</strong></article><article><label>申请人</label><strong>{{ administrationSelected.applicant_name || '-' }}</strong></article><article><label>所属部门</label><strong>{{ administrationSelected.department || '-' }}</strong></article><article><label>期望日期</label><strong>{{ administrationSelected.expected_date || '-' }}</strong></article><article><label>申请金额</label><strong>{{ money(administrationSelected.amount) }}</strong></article><article><label>当前节点</label><strong>{{ administrationSelected.current_node || '-' }}</strong></article></div>
      <div class="administration-detail-text"><label>事项说明</label><p>{{ administrationSelected.description || '未填写' }}</p></div>
      <div v-if="administrationSelected.remark" class="administration-detail-text"><label>处理备注</label><p>{{ administrationSelected.remark }}</p></div>
      <div v-if="canManageAdministration" class="administration-transition"><h3>推进处理状态</h3><div><el-select v-model="administrationTransitionStatus"><el-option v-for="status in ['待审批','行政处理','财务审核','待付款','已完成','已归档','已驳回','已取消']" :key="status" :label="status" :value="status" /></el-select><el-input v-model="administrationTransitionRemark" placeholder="填写审批或处理意见" /><el-button type="primary" @click="transitionAdministrationRequest">确认更新</el-button></div></div>
    </div>
    <template #footer><el-button @click="administrationDetailDialog=false">关闭</el-button></template>
  </el-dialog>

  <!-- 删除二次确认弹窗 -->
  <el-dialog v-model="deleteConfirmVisible" title="最后确认 — 此操作不可逆" width="500px" :close-on-click-modal="false">
    <div style="padding:0 4px;">
      <p style="display:flex;align-items:center;gap:8px;color:#e6a23c;font-size:14px;margin-bottom:12px;">
        <el-icon><component is="WarningFilled" /></el-icon>
        您即将永久删除以下 <strong>{{ batchSelectedReports.length }}</strong> 条报表：
      </p>
      <div style="max-height:200px;overflow-y:auto;background:#f5f7fa;border:1px solid #e4e7ed;border-radius:4px;padding:10px 14px;margin-bottom:14px;">
        <div v-for="(item, idx) in batchSelectedReports.slice(0,10)" :key="item.id" style="line-height:26px;font-size:13px;color:#303133;">
          <span style="color:#909399;margin-right:6px;">{{ idx + 1 }}.</span>{{ item.name }}
        </div>
        <div v-if="batchSelectedReports.length > 10" style="color:#909399;font-size:12px;margin-top:4px;">...等共 {{ batchSelectedReports.length }} 条报表</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:#f0f9eb;border:1px solid #e1f3d8;border-radius:4px;color:#67c23a;font-size:13px;margin-bottom:14px;">
        <el-icon><component is="SuccessFilled" /></el-icon>
        <span>数据已自动备份，可在「<strong>系统管理 → 数据备份专区</strong>」中恢复</span>
      </div>
      <el-checkbox v-model="deleteConfirmChecked">我已知晓风险，确认删除这些报表</el-checkbox>
    </div>
    <template #footer>
      <el-button @click="cancelDeleteConfirm">取 消</el-button>
      <el-button type="danger" :disabled="!deleteConfirmChecked" @click="executeBatchDelete">确认删除</el-button>
    </template>
  </el-dialog>

  <!-- 恢复备份授权弹窗 -->
  <el-dialog v-model="restoreAuthVisible" title="管理员验证 - 恢复备份" width="420px" :close-on-click-modal="false">
    <el-form label-width="0">
      <el-form-item><el-input v-model="restoreAuthForm.username" placeholder="管理员账号" prefix-icon="User" /></el-form-item>
      <el-form-item><el-input v-model="restoreAuthForm.password" type="password" placeholder="管理员密码" prefix-icon="Lock" show-password @keyup.enter="submitRestore" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="restoreAuthVisible=false">取 消</el-button>
      <el-button type="primary" @click="submitRestore">确认恢复</el-button>
    </template>
  </el-dialog>

  <!-- 彻底删除授权弹窗 -->
  <el-dialog v-model="purgeAuthVisible" title="系统管理员身份验证" width="460px" :close-on-click-modal="false">
    <div style="padding:0 4px;">
      <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:#fdf6ec;border:1px solid #faecd8;border-radius:4px;color:#e6a23c;font-size:13px;margin-bottom:16px;">
        彻底删除备份需要系统管理员授权
      </div>
      <el-form label-width="0">
        <el-form-item><el-input v-model="authForm.username" placeholder="管理员账号" prefix-icon="User" clearable /></el-form-item>
        <el-form-item><el-input v-model="authForm.password" type="password" placeholder="管理员密码" prefix-icon="Lock" show-password @keyup.enter="submitPurgeAuth" /></el-form-item>
      </el-form>
      <div v-if="authErrorMsg" style="display:flex;align-items:center;gap:6px;margin-top:12px;padding:8px 12px;background:#fef0f0;border:1px solid #fde2e2;border-radius:4px;color:#f56c6c;font-size:13px;">{{ authErrorMsg }}</div>
    </div>
    <template #footer>
      <el-button @click="purgeAuthVisible=false;authErrorMsg=''">取 消</el-button>
      <el-button type="primary" :loading="authSubmitting" @click="submitPurgeAuth">确认授权</el-button>
    </template>
  </el-dialog>

  <!-- 彻底删除二次确认 -->
  <el-dialog v-model="purgeConfirmVisible" title="最后确认 — 彻底删除备份" width="460px" :close-on-click-modal="false">
    <div style="padding:0 4px;">
      <p style="color:#e6a23c;font-size:14px;">
        <el-icon><component is="WarningFilled" /></el-icon>
        彻底删除备份批次 <strong>{{ purgeTargetBatchId }}</strong> 后无法恢复！
      </p>
      <el-checkbox v-model="purgeConfirmChecked">我已知晓风险，确认彻底删除</el-checkbox>
    </div>
    <template #footer>
      <el-button @click="purgeConfirmVisible=false">取 消</el-button>
      <el-button type="danger" :disabled="!purgeConfirmChecked" @click="executePurge">确认删除</el-button>
    </template>
  </el-dialog>

  <!-- 查看备份数据弹窗 -->
  <el-dialog v-model="dataViewVisible" title="备份数据详情" width="800px">
    <pre style="max-height:500px;overflow:auto;background:#f5f7fa;padding:16px;border-radius:4px;font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-all;">{{ viewingBackupData }}</pre>
    <template #footer><el-button @click="dataViewVisible=false">关 闭</el-button></template>
  </el-dialog>
`

export default appTemplate
