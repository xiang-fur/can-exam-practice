/**
 * 国际化 (i18n) 模块（零依赖，支持跟随浏览器语言与手动切换）
 *
 * 支持语言：
 * - auto：自动跟随浏览器语言（navigator.languages / navigator.language）
 * - zh-CN：简体中文
 * - zh-TW：繁體中文
 * - en：English
 *
 * 说明：题库原始题干、选项与解析保留原始简体中文以确保考试内容准确，
 * 本模块负责全部界面文案、按钮、弹窗、引导与提示的本地化。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

export const SUPPORTED_LOCALES = ['zh-CN', 'zh-TW', 'en'];
export const DEFAULT_LOCALE = 'zh-CN';

const MESSAGES = {
  'zh-CN': {
    'app.pageTitle': '广州白云机场长期证考试刷题',
    'app.title': '白云机场长期证刷题',
    'app.subtitle': '长期证新办考试 · 2025 题库',
    'app.loading': '正在加载题库…',
    'app.footer': '本地离线进度存储 · 独立题库模块加载',
    'app.footerLicense': 'MIT + NO CLAUDE (MITNC-1.0)',
    'app.footerAuthor': '作者：XiangS',
    'app.footerSource': '项目代码',

    'locale.name.zh-CN': '简体中文',
    'locale.name.zh-TW': '繁體中文',
    'locale.name.en': 'English',
    'locale.auto': '自动',
    'locale.hintAuto': '当前已跟随浏览器语言（{lang}）· 题库原文保持简体中文',
    'locale.hintManual': '当前已手动选择 {lang}（浏览器默认：{sysLang}）· 题库原文保持简体中文',

    'error.title': '题库加载失败',
    'error.default': '无法读取题库 JSON 文件。',
    'error.fileProtocol': '检测到当前通过 file:// 本地文件方式打开，浏览器已拦截模块与 JSON 读取请求。',
    'error.generic': '加载题库时发生错误：{message}',
    'error.networkFallback': '网络或文件读取失败',
    'error.tipsTitle': '可能原因与解决方法：',
    'error.tip1': '请勿直接双击打开 <code>index.html</code>（浏览器的 <code>file://</code> 安全策略会阻止 ES 模块与本地 JSON 读取）。',
    'error.tip2': '请部署到 <strong>GitHub Pages</strong>，或在项目目录下启动本地 HTTP 服务后通过浏览器访问，例如：<code>python3 -m http.server 8000</code>。',
    'error.tip3': '请确认 <code>./data/manifest.json</code> 与各分类题库文件完整存在。',
    'error.retry': '重试加载',

    'aria.toggleTheme': '切换深浅色主题',
    'aria.scope': '题库范围选择',
    'aria.settings': '设置与数据管理',
    'aria.backHome': '返回首页',
    'aria.close': '关闭',
    'aria.closeSheet': '关闭答题卡',
    'aria.openSheet': '打开答题卡',
    'aria.clearSearch': '清空搜索',
    'aria.filterCategory': '按分类筛选',
    'aria.filterType': '按题型筛选',
    'aria.dismissGuide': '关闭并不再显示',
    'aria.favAdd': '收藏题目',
    'aria.favRemove': '取消收藏',
    'aria.zoomStem': '点击放大查看题目配图',
    'aria.zoomOption': '放大查看选项 {key} 图片',
    'aria.closeLightbox': '关闭大图预览',

    'title.theme': '切换主题',
    'title.scope': '题库范围',
    'title.settings': '设置',
    'title.fav': '收藏题目 (S)',

    'summary.progress': '总体刷题进度',
    'summary.unit': '题',
    'summary.accuracy': '总正确率',
    'summary.correctDetail': '答对 {correct} · 答错 {wrong}',
    'summary.single': '单选 {count}',
    'summary.judge': '判断 {count}',
    'summary.multiple': '多选 {count}',

    'home.modesTitle': '刷题模式',
    'home.categoriesTitle': '分类练习',
    'home.categoriesHint': '已纳入 {included} / {total} 个分类',
    'home.mode.sequential': '顺序练习',
    'home.mode.sequentialResume': '上次练至第 {index} 题',
    'home.mode.sequentialTotal': '当前范围共 {total} 题',
    'home.mode.random': '随机刷题',
    'home.mode.randomDesc': '打乱顺序强化记忆',
    'home.mode.exam': '模拟考试',
    'home.mode.examDesc': '计时组卷 · 自动评分',
    'home.mode.search': '搜题 / 背题',
    'home.mode.searchDesc': '关键词检索 · 看答案',
    'home.mode.wrong': '错题本',
    'home.mode.wrongDesc': '集中攻克易错题目',
    'home.mode.favorite': '收藏夹',
    'home.mode.favoriteDesc': '随时回顾重点题目',
    'home.mode.cheatsheet': '易混淆考点速记',
    'home.mode.cheatsheetDesc': '区域代码 · 记分阶梯 · 应急电话 · 四条跑道口诀',
    'cheatsheet.title': '易混淆考点速记',
    'cheatsheet.subtitle': '2025 题库高频坑点与口诀 · 7 大专题',
    'cheatsheet.scopeIncluded': '选考 · 已纳入范围',
    'cheatsheet.scopeExcluded': '选考 · 当前未纳入',
    'cheatsheet.startExam': '去模拟考试检验',
    'cheatsheet.backTop': '回到顶部',

    'cat.unstarted': '未开始',
    'cat.accuracy': '正确率 {acc}%',
    'cat.counts': '单选 {single} · 判断 {judge} · 共 {total} 题',
    'cat.continue': '继续练习',
    'cat.sequential': '顺序练习',
    'cat.random': '随机刷题',
    'cat.randomSuffix': '{name} · 随机',
    'cat.tagRequired': '必选',
    'cat.tagOptional': '可选',
    'cat.tagImages': '图文',
    'cat.tagExcluded': '未纳入当前范围',
    'cat.uncategorized': '未分类',

    'cat.name.cat1': '通行证简介',
    'cat.name.cat2': '通行证的培训考核',
    'cat.name.cat3': '通行证的使用',
    'cat.name.cat4': '记分管理',
    'cat.name.cat5': '基本知识',
    'cat.name.cat6': '引领人',
    'cat.name.cat7': '飞行区安全知识',

    'type.single': '单选题',
    'type.judge': '判断题',
    'type.multiple': '多选题',

    'quiz.subStatus': '第 {num} / {total} 题',
    'quiz.autoNext': '答对自动跳下一题',
    'quiz.removeWrong': '移出错题本',
    'quiz.resetWrong': '清空错题本',
    'quiz.resetProgress': '清空当前进度',
    'quiz.badgeWrong': '错题',
    'quiz.zoomHint': '点击放大',
    'quiz.stemImageAlt': '题目配图',
    'quiz.stemImageCaption': '第 {num} 题配图',
    'quiz.optImageAlt': '选项 {key} 配图',
    'quiz.optCaption': '选项 {key}',
    'quiz.optCorrect': '正确答案',
    'quiz.optWrong': '已选（错误）',
    'quiz.optLabel': '选项 {key}',
    'quiz.optSelected': '已选 {key}',
    'quiz.optSelect': '选择 {key}',
    'quiz.optLightboxSelect': '选择 选项 {key}',
    'quiz.submitMulti': '提交答案',
    'quiz.feedbackUnanswered': '未作答',
    'quiz.feedbackCorrect': '回答正确',
    'quiz.feedbackWrong': '回答错误',
    'quiz.autoNextHint': '即将跳下一题…',
    'quiz.correctAnswer': '正确答案：{answer}',
    'quiz.expCorrection': '正确应为',
    'quiz.expAnalysis': '解析',
    'quiz.prev': '上一题',
    'quiz.next': '下一题',
    'quiz.lastQuestion': '已是末题',
    'quiz.submitExam': '交卷',
    'quiz.shortcutHint': '快捷键：<code>A-D</code> / <code>1-4</code> 选择选项 · <code>←</code> <code>→</code> 切题 · <code>S</code> 收藏 · <code>G</code> 答题卡',

    'session.wrongTitle': '错题本重练',
    'session.favTitle': '收藏夹练习',
    'session.filteredTitle': '筛选练习（{count} 题）',
    'session.reviewWrongTitle': '考后错题解析',
    'session.reviewAllTitle': '模拟考试解析',

    'sheet.title': '答题卡',
    'sheet.answered': '已答 {count}',
    'sheet.unanswered': '未答 {count}',
    'sheet.correct': '答对 {count}',
    'sheet.wrong': '答错 {count}',
    'sheet.submitNow': '立即交卷',

    'exam.configTitle': '模拟考试设置',
    'exam.countLabel': '试卷题数',
    'exam.chip50': '50 题',
    'exam.chip100': '100 题（推荐）',
    'exam.chip150': '150 题',
    'exam.chipAll': '全库',
    'exam.customCountLabel': '自定义题数：',
    'exam.durationLabel': '考试时长',
    'exam.min30': '30 分钟',
    'exam.min45': '45 分钟',
    'exam.min60': '60 分钟（标准）',
    'exam.min90': '90 分钟',
    'exam.passLabel': '及格标准（百分制）',
    'exam.pass60': '60 分及格',
    'exam.pass80': '80 分及格',
    'exam.pass90': '90 分及格',
    'exam.note': '说明：从当前已选题库范围中随机抽题，交卷前可随时修改答案，交卷后自动评分并将错题加入错题本。',
    'exam.cancel': '取消',
    'exam.start': '开始考试',

    'result.title': '模拟考试成绩单',
    'result.done': '已完成交卷',
    'result.usedTime': '用时 {time}',
    'result.pass': '成绩合格',
    'result.fail': '暂未及格',
    'result.scoreUnit': '分',
    'result.passLine': '共 {total} 题 · 满分 100 分 · 及格线 {pass} 分',
    'result.statCorrect': '答对',
    'result.statWrong': '答错',
    'result.statUnanswered': '未答',
    'result.statTime': '用时',
    'result.reviewWrong': '查看错题与未答题（{count} 题）',
    'result.noWrong': '全部答对，无错题',
    'result.reviewAll': '查看全部试卷解析',
    'result.again': '再考一次',
    'result.overviewTitle': '题号总览（点击跳转解析）',

    'search.title': '搜题 / 背题模式',
    'search.matchedCount': '匹配 {matched} / {total} 题',
    'search.placeholder': '搜索题干或选项关键词…',
    'search.allCategories': '全部分类',
    'search.allTypes': '全部题型',
    'search.reciteToggle': '背题模式（显示全部答案）',
    'search.practiceFiltered': '刷当前结果',
    'search.empty': '未找到匹配的题目，请尝试更换关键词或筛选条件。',
    'search.reveal': '查看答案',
    'search.loadMore': '加载更多（剩余 {remaining} 题）',
    'search.loadMoreHint': '已显示 {shown} / {total} 题 · 下滑自动加载',
    'search.imageCaption': '#{num} 题目配图',

    'scope.title': '题库范围选择',
    'scope.summary': '已选 {selected} / {total} 个题库 · 共 {questions} 题',
    'scope.requiredLabel': '必选题库（默认锁定）',
    'scope.optionalLabel': '可选题库（按申办资质勾选）',
    'scope.optMetaIncluded': '共 {count} 题 · 将纳入刷题与模考范围',
    'scope.optMetaExcluded': '共 {count} 题 · 暂不纳入当前范围',
    'scope.note': '练习题库一、二、三、四、五为每个考生都要学习的内容，有6，7区的要学习《控制区通行证机坪飞行区专项安全知识》，申请引领人资质需要学习引领人的题。',
    'scope.save': '保存范围',

    'settings.title': '设置与数据管理',
    'settings.languageLabel': '界面语言（i18n）',
    'settings.themeLabel': '外观主题（浏览器自适应）',
    'settings.themeSystem': '跟随系统',
    'settings.themeLight': '浅色',
    'settings.themeDark': '深色',
    'settings.themeHintSystem': '当前已跟随浏览器系统外观（{sys}模式）',
    'settings.themeHintManual': '当前已手动固定为{cur}模式（系统为{sys}）',
    'settings.autoNextTitle': '答对自动跳下一题',
    'settings.autoNextDesc': '练习模式下选对后停留约 1.2 秒，再平滑进入下一题',
    'settings.removeWrongTitle': '错题答对自动移除',
    'settings.removeWrongDesc': '在错题本模式中答对题目后自动移出错题本',
    'settings.dataLabel': '本地数据清理（仅影响本设备浏览器）',
    'settings.clearProgress': '清空全部答题进度',
    'settings.clearWrong': '清空错题本',
    'settings.clearFav': '清空收藏夹',

    'confirm.defaultTitle': '确认操作',
    'confirm.cancel': '取消',
    'confirm.ok': '确认',
    'confirm.submitExamTitle': '确认交卷',
    'confirm.submitExamUnanswered': '当前还有 {unanswered} 道题未作答，确定现在交卷并查看成绩吗？',
    'confirm.submitExamAllDone': '全部 {total} 道题均已作答，确定交卷并查看成绩吗？',
    'confirm.submitExamOk': '确认交卷',
    'confirm.exitExamTitle': '退出模拟考试',
    'confirm.exitExamDesc': '当前考试尚未交卷，返回首页将放弃本次考试进度，确认退出吗？',
    'confirm.exitExamOk': '退出考试',
    'confirm.clearWrongTitle': '清空错题本',
    'confirm.clearWrongDesc': '确定要清空错题本中的全部 {count} 道错题吗？此操作不可撤销。',
    'confirm.clearWrongSimpleDesc': '确定要清空错题本中的全部 {count} 道题目吗？',
    'confirm.clearWrongOk': '清空错题本',
    'confirm.clearScopeTitle': '清空当前进度',
    'confirm.clearScopeAll': '全部题目',
    'confirm.clearScopeNamed': '「{name}」',
    'confirm.clearScopeDesc': '确定要清空{label}的已答记录并从第 1 题重新开始吗？（不影响收藏夹）',
    'confirm.clearAllProgressTitle': '清空全部答题进度',
    'confirm.clearAllProgressDesc': '确定要清空所有分类的答题进度和正确率记录吗？（错题本和收藏夹将保留）',
    'confirm.clearFavTitle': '清空收藏夹',
    'confirm.clearFavDesc': '确定要清空收藏夹中的全部 {count} 道题目吗？',
    'confirm.clearOk': '确认清空',

    'lightbox.defaultCaption': '图片预览',
    'lightbox.zoomIn': '放大细节',
    'lightbox.zoomOut': '还原大小',
    'lightbox.selectItem': '选择此项',
    'lightbox.tip': '点击背景或关闭按钮返回作答',

    'toast.webappInstalled': '已添加到主屏幕，支持离线全屏刷题',
    'toast.scopeSaved': '已保存题库范围（共 {total} 题）',
    'toast.noQuestions': '当前没有可练习的题目',
    'toast.catEmpty': '该分类暂无题目',
    'toast.wrongEmpty': '错题本为空，太棒了！',
    'toast.favEmpty': '收藏夹为空，答题时可点击右上角星标收藏',
    'toast.scopeEmpty': '当前题库范围暂无题目',
    'toast.examTimeUp': '考试时间到，已自动交卷',
    'toast.noWrongReview': '没有错题需要检视',
    'toast.removedWrongAuto': '答对了，已自动移出错题本',
    'toast.removedWrong': '已移出错题本',
    'toast.favAdded': '已加入收藏夹',
    'toast.favRemoved': '已取消收藏',
    'toast.themeDark': '已切换为深色模式',
    'toast.themeLight': '已切换为浅色模式',
    'toast.clearedWrong': '已清空错题本',
    'toast.clearedCurrent': '已清空当前进度',
    'toast.clearedAllProgress': '已清空全部答题进度',
    'toast.clearedFav': '已清空收藏夹',

    'webapp.installTitle': '添加到主屏幕，离线全屏刷题',
    'webapp.installDesc': '安装为桌面 WebApp 后，可无地址栏全屏刷题，断网也能正常使用全部题库。',
    'webapp.installBtn': '立即添加到主屏幕',
    'webapp.iosTitle': '添加到主屏幕',
    'webapp.iosDesc': '点击浏览器菜单中的「分享」图标，向下滑动选择「添加到主屏幕」，即可全屏离线刷题。',
    'webapp.androidTitle': '添加到手机主屏幕',
    'webapp.androidDesc': '点击浏览器右上角「菜单」，选择「添加到主屏幕」或「安装应用」，即可全屏离线刷题。',
    'webapp.desktopTitle': '支持安装为独立 WebApp',
    'webapp.desktopDesc': '点击浏览器地址栏右侧安装图标（或浏览器菜单中的「添加到程序坞 / 安装应用」），即可离线独立窗口刷题。'
  },

  'zh-TW': {
    'app.pageTitle': '廣州白雲機場長期證考試刷題',
    'app.title': '白雲機場長期證刷題',
    'app.subtitle': '長期證新辦考試 · 2025 題庫',
    'app.loading': '正在載入題庫…',
    'app.footer': '本地離線進度儲存 · 獨立題庫模組載入',
    'app.footerLicense': 'MIT + NO CLAUDE (MITNC-1.0)',
    'app.footerAuthor': '作者：XiangS',
    'app.footerSource': '專案程式碼',

    'locale.name.zh-CN': '简体中文',
    'locale.name.zh-TW': '繁體中文',
    'locale.name.en': 'English',
    'locale.auto': '自動',
    'locale.hintAuto': '目前跟隨瀏覽器語言（{lang}）· 題庫原文維持簡體中文',
    'locale.hintManual': '目前已手動選擇 {lang}（瀏覽器預設：{sysLang}）· 題庫原文維持簡體中文',

    'error.title': '題庫載入失敗',
    'error.default': '無法讀取題庫 JSON 檔案。',
    'error.fileProtocol': '偵測到目前透過 file:// 本機檔案方式開啟，瀏覽器已攔截模組與 JSON 讀取請求。',
    'error.generic': '載入題庫時發生錯誤：{message}',
    'error.networkFallback': '網路或檔案讀取失敗',
    'error.tipsTitle': '可能原因與解決方法：',
    'error.tip1': '請勿直接雙擊開啟 <code>index.html</code>（瀏覽器的 <code>file://</code> 安全策略會阻擋 ES 模組與本機 JSON 讀取）。',
    'error.tip2': '請部署至 <strong>GitHub Pages</strong>，或在專案目錄下啟動本機 HTTP 服務後透過瀏覽器存取，例如：<code>python3 -m http.server 8000</code>。',
    'error.tip3': '請確認 <code>./data/manifest.json</code> 與各分類題庫檔案完整存在。',
    'error.retry': '重試載入',

    'aria.toggleTheme': '切換深淺色主題',
    'aria.scope': '題庫範圍選擇',
    'aria.settings': '設定與資料管理',
    'aria.backHome': '返回首頁',
    'aria.close': '關閉',
    'aria.closeSheet': '關閉答題卡',
    'aria.openSheet': '開啟答題卡',
    'aria.clearSearch': '清空搜尋',
    'aria.filterCategory': '依分類篩選',
    'aria.filterType': '依題型篩選',
    'aria.dismissGuide': '關閉並不再顯示',
    'aria.favAdd': '收藏題目',
    'aria.favRemove': '取消收藏',
    'aria.zoomStem': '點擊放大檢視題目配圖',
    'aria.zoomOption': '放大檢視選項 {key} 圖片',
    'aria.closeLightbox': '關閉大圖預覽',

    'title.theme': '切換主題',
    'title.scope': '題庫範圍',
    'title.settings': '設定',
    'title.fav': '收藏題目 (S)',

    'summary.progress': '總體刷題進度',
    'summary.unit': '題',
    'summary.accuracy': '總正確率',
    'summary.correctDetail': '答對 {correct} · 答錯 {wrong}',
    'summary.single': '單選 {count}',
    'summary.judge': '判斷 {count}',
    'summary.multiple': '多選 {count}',

    'home.modesTitle': '刷題模式',
    'home.categoriesTitle': '分類練習',
    'home.categoriesHint': '已納入 {included} / {total} 個分類',
    'home.mode.sequential': '順序練習',
    'home.mode.sequentialResume': '上次練至第 {index} 題',
    'home.mode.sequentialTotal': '目前範圍共 {total} 題',
    'home.mode.random': '隨機刷題',
    'home.mode.randomDesc': '打亂順序強化記憶',
    'home.mode.exam': '模擬考試',
    'home.mode.examDesc': '計時組卷 · 自動評分',
    'home.mode.search': '搜題 / 背題',
    'home.mode.searchDesc': '關鍵字檢索 · 看答案',
    'home.mode.wrong': '錯題本',
    'home.mode.wrongDesc': '集中攻克易錯題目',
    'home.mode.favorite': '收藏夾',
    'home.mode.favoriteDesc': '隨時回顧重點題目',
    'home.mode.cheatsheet': '易混淆考點速記',
    'home.mode.cheatsheetDesc': '區域代碼 · 記分階梯 · 應急電話 · 四條跑道口訣',
    'cheatsheet.title': '易混淆考點速記',
    'cheatsheet.subtitle': '2025 題庫高頻坑點與口訣 · 7 大專題',
    'cheatsheet.scopeIncluded': '選考 · 已納入範圍',
    'cheatsheet.scopeExcluded': '選考 · 目前未納入',
    'cheatsheet.startExam': '去模擬考試檢驗',
    'cheatsheet.backTop': '回到頂部',

    'cat.unstarted': '未開始',
    'cat.accuracy': '正確率 {acc}%',
    'cat.counts': '單選 {single} · 判斷 {judge} · 共 {total} 題',
    'cat.continue': '繼續練習',
    'cat.sequential': '順序練習',
    'cat.random': '隨機刷題',
    'cat.randomSuffix': '{name} · 隨機',
    'cat.tagRequired': '必選',
    'cat.tagOptional': '可選',
    'cat.tagImages': '圖文',
    'cat.tagExcluded': '未納入目前範圍',
    'cat.uncategorized': '未分類',

    'cat.name.cat1': '通行證簡介',
    'cat.name.cat2': '通行證的培訓考核',
    'cat.name.cat3': '通行證的使用',
    'cat.name.cat4': '記分管理',
    'cat.name.cat5': '基本知識',
    'cat.name.cat6': '引領人',
    'cat.name.cat7': '飛行區安全知識',

    'type.single': '單選題',
    'type.judge': '判斷題',
    'type.multiple': '多選題',

    'quiz.subStatus': '第 {num} / {total} 題',
    'quiz.autoNext': '答對自動跳下一題',
    'quiz.removeWrong': '移出錯題本',
    'quiz.resetWrong': '清空錯題本',
    'quiz.resetProgress': '清空目前進度',
    'quiz.badgeWrong': '錯題',
    'quiz.zoomHint': '點擊放大',
    'quiz.stemImageAlt': '題目配圖',
    'quiz.stemImageCaption': '第 {num} 題配圖',
    'quiz.optImageAlt': '選項 {key} 配圖',
    'quiz.optCaption': '選項 {key}',
    'quiz.optCorrect': '正確答案',
    'quiz.optWrong': '已選（錯誤）',
    'quiz.optLabel': '選項 {key}',
    'quiz.optSelected': '已選 {key}',
    'quiz.optSelect': '選擇 {key}',
    'quiz.optLightboxSelect': '選擇 選項 {key}',
    'quiz.submitMulti': '提交答案',
    'quiz.feedbackUnanswered': '未作答',
    'quiz.feedbackCorrect': '回答正確',
    'quiz.feedbackWrong': '回答錯誤',
    'quiz.autoNextHint': '即將跳下一題…',
    'quiz.correctAnswer': '正確答案：{answer}',
    'quiz.expCorrection': '正確應為',
    'quiz.expAnalysis': '解析',
    'quiz.prev': '上一題',
    'quiz.next': '下一題',
    'quiz.lastQuestion': '已是末題',
    'quiz.submitExam': '交卷',
    'quiz.shortcutHint': '快捷鍵：<code>A-D</code> / <code>1-4</code> 選擇選項 · <code>←</code> <code>→</code> 切題 · <code>S</code> 收藏 · <code>G</code> 答題卡',

    'session.wrongTitle': '錯題本重練',
    'session.favTitle': '收藏夾練習',
    'session.filteredTitle': '篩選練習（{count} 題）',
    'session.reviewWrongTitle': '考後錯題解析',
    'session.reviewAllTitle': '模擬考試解析',

    'sheet.title': '答題卡',
    'sheet.answered': '已答 {count}',
    'sheet.unanswered': '未答 {count}',
    'sheet.correct': '答對 {count}',
    'sheet.wrong': '答錯 {count}',
    'sheet.submitNow': '立即交卷',

    'exam.configTitle': '模擬考試設定',
    'exam.countLabel': '試卷題數',
    'exam.chip50': '50 題',
    'exam.chip100': '100 題（推薦）',
    'exam.chip150': '150 題',
    'exam.chipAll': '全庫',
    'exam.customCountLabel': '自訂題數：',
    'exam.durationLabel': '考試時長',
    'exam.min30': '30 分鐘',
    'exam.min45': '45 分鐘',
    'exam.min60': '60 分鐘（標準）',
    'exam.min90': '90 分鐘',
    'exam.passLabel': '及格標準（百分制）',
    'exam.pass60': '60 分及格',
    'exam.pass80': '80 分及格',
    'exam.pass90': '90 分及格',
    'exam.note': '說明：從目前已選題庫範圍中隨機抽題，交卷前可隨時修改答案，交卷後自動評分並將錯題加入錯題本。',
    'exam.cancel': '取消',
    'exam.start': '開始考試',

    'result.title': '模擬考試成績單',
    'result.done': '已完成交卷',
    'result.usedTime': '用時 {time}',
    'result.pass': '成績合格',
    'result.fail': '暫未及格',
    'result.scoreUnit': '分',
    'result.passLine': '共 {total} 題 · 滿分 100 分 · 及格線 {pass} 分',
    'result.statCorrect': '答對',
    'result.statWrong': '答錯',
    'result.statUnanswered': '未答',
    'result.statTime': '用時',
    'result.reviewWrong': '檢視錯題與未答題（{count} 題）',
    'result.noWrong': '全部答對，無錯題',
    'result.reviewAll': '檢視全部試卷解析',
    'result.again': '再考一次',
    'result.overviewTitle': '題號總覽（點擊跳轉解析）',

    'search.title': '搜題 / 背題模式',
    'search.matchedCount': '符合 {matched} / {total} 題',
    'search.placeholder': '搜尋題幹或選項關鍵字…',
    'search.allCategories': '全部分類',
    'search.allTypes': '全部題型',
    'search.reciteToggle': '背題模式（顯示全部答案）',
    'search.practiceFiltered': '刷目前結果',
    'search.empty': '未找到符合的題目，請嘗試更換關鍵字或篩選條件。',
    'search.reveal': '檢視答案',
    'search.loadMore': '載入更多（剩餘 {remaining} 題）',
    'search.loadMoreHint': '已顯示 {shown} / {total} 題 · 下滑自動載入',
    'search.imageCaption': '#{num} 題目配圖',

    'scope.title': '題庫範圍選擇',
    'scope.summary': '已選 {selected} / {total} 個題庫 · 共 {questions} 題',
    'scope.requiredLabel': '必選題庫（預設鎖定）',
    'scope.optionalLabel': '可選題庫（依申辦資質勾選）',
    'scope.optMetaIncluded': '共 {count} 題 · 將納入刷題與模考範圍',
    'scope.optMetaExcluded': '共 {count} 題 · 暫不納入目前範圍',
    'scope.note': '練習題庫一、二、三、四、五為每個考生都要學習的內容，有6，7區的要學習《控制區通行證機坪飛行區專項安全知識》，申請引領人資質需要學習引領人的題。',
    'scope.save': '儲存範圍',

    'settings.title': '設定與資料管理',
    'settings.languageLabel': '介面語言（i18n）',
    'settings.themeLabel': '外觀主題（瀏覽器自適應）',
    'settings.themeSystem': '跟隨系統',
    'settings.themeLight': '淺色',
    'settings.themeDark': '深色',
    'settings.themeHintSystem': '目前跟隨瀏覽器系統外觀（{sys}模式）',
    'settings.themeHintManual': '目前已手動固定為{cur}模式（系統為{sys}）',
    'settings.autoNextTitle': '答對自動跳下一題',
    'settings.autoNextDesc': '練習模式下選對後停留約 1.2 秒，再平滑進入下一題',
    'settings.removeWrongTitle': '錯題答對自動移除',
    'settings.removeWrongDesc': '在錯題本模式中答對題目後自動移出錯題本',
    'settings.dataLabel': '本機資料清理（僅影響本裝置瀏覽器）',
    'settings.clearProgress': '清空全部答題進度',
    'settings.clearWrong': '清空錯題本',
    'settings.clearFav': '清空收藏夾',

    'confirm.defaultTitle': '確認操作',
    'confirm.cancel': '取消',
    'confirm.ok': '確認',
    'confirm.submitExamTitle': '確認交卷',
    'confirm.submitExamUnanswered': '目前還有 {unanswered} 道題未作答，確定現在交卷並檢視成績嗎？',
    'confirm.submitExamAllDone': '全部 {total} 道題均已作答，確定交卷並檢視成績嗎？',
    'confirm.submitExamOk': '確認交卷',
    'confirm.exitExamTitle': '離開模擬考試',
    'confirm.exitExamDesc': '目前考試尚未交卷，返回首頁將放棄本次考試進度，確認離開嗎？',
    'confirm.exitExamOk': '離開考試',
    'confirm.clearWrongTitle': '清空錯題本',
    'confirm.clearWrongDesc': '確定要清空錯題本中的全部 {count} 道錯題嗎？此操作不可復原。',
    'confirm.clearWrongSimpleDesc': '確定要清空錯題本中的全部 {count} 道題目嗎？',
    'confirm.clearWrongOk': '清空錯題本',
    'confirm.clearScopeTitle': '清空目前進度',
    'confirm.clearScopeAll': '全部題目',
    'confirm.clearScopeNamed': '「{name}」',
    'confirm.clearScopeDesc': '確定要清空{label}的已答紀錄並從第 1 題重新開始嗎？（不影響收藏夾）',
    'confirm.clearAllProgressTitle': '清空全部答題進度',
    'confirm.clearAllProgressDesc': '確定要清空所有分類的答題進度與正確率紀錄嗎？（錯題本與收藏夾將保留）',
    'confirm.clearFavTitle': '清空收藏夾',
    'confirm.clearFavDesc': '確定要清空收藏夾中的全部 {count} 道題目嗎？',
    'confirm.clearOk': '確認清空',

    'lightbox.defaultCaption': '圖片預覽',
    'lightbox.zoomIn': '放大細節',
    'lightbox.zoomOut': '還原大小',
    'lightbox.selectItem': '選擇此項',
    'lightbox.tip': '點擊背景或關閉按鈕返回作答',

    'toast.webappInstalled': '已加入主畫面，支援離線全螢幕刷題',
    'toast.scopeSaved': '已儲存題庫範圍（共 {total} 題）',
    'toast.noQuestions': '目前沒有可練習的題目',
    'toast.catEmpty': '該分類暫無題目',
    'toast.wrongEmpty': '錯題本為空，太棒了！',
    'toast.favEmpty': '收藏夾為空，答題時可點擊右上角星標收藏',
    'toast.scopeEmpty': '目前題庫範圍暫無題目',
    'toast.examTimeUp': '考試時間到，已自動交卷',
    'toast.noWrongReview': '沒有錯題需要檢視',
    'toast.removedWrongAuto': '答對了，已自動移出錯題本',
    'toast.removedWrong': '已移出錯題本',
    'toast.favAdded': '已加入收藏夾',
    'toast.favRemoved': '已取消收藏',
    'toast.themeDark': '已切換為深色模式',
    'toast.themeLight': '已切換為淺色模式',
    'toast.clearedWrong': '已清空錯題本',
    'toast.clearedCurrent': '已清空目前進度',
    'toast.clearedAllProgress': '已清空全部答題進度',
    'toast.clearedFav': '已清空收藏夾',

    'webapp.installTitle': '加入主畫面，離線全螢幕刷題',
    'webapp.installDesc': '安裝為桌面 WebApp 後，可無網址列全螢幕刷題，斷網也能正常使用全部題庫。',
    'webapp.installBtn': '立即加入主畫面',
    'webapp.iosTitle': '加入主畫面',
    'webapp.iosDesc': '點擊瀏覽器選單中的「分享」圖示，向下滑動選擇「加入主畫面」，即可全螢幕離線刷題。',
    'webapp.androidTitle': '加入手機主畫面',
    'webapp.androidDesc': '點擊瀏覽器右上角「選單」，選擇「加入主畫面」或「安裝應用程式」，即可全螢幕離線刷題。',
    'webapp.desktopTitle': '支援安裝為獨立 WebApp',
    'webapp.desktopDesc': '點擊瀏覽器網址列右側安裝圖示（或選單中的「加入 Dock / 安裝應用程式」），即可離線獨立視窗刷題。'
  },

  en: {
    'app.pageTitle': 'CAN Airport Long-Term Pass Exam Practice',
    'app.title': 'CAN Pass Exam Practice',
    'app.subtitle': 'Long-Term Pass Exam · 2025 Bank',
    'app.loading': 'Loading question bank…',
    'app.footer': 'Local offline storage · Modular bank loader',
    'app.footerLicense': 'MIT + NO CLAUDE (MITNC-1.0)',
    'app.footerAuthor': 'Author: XiangS',
    'app.footerSource': 'Source code',

    'locale.name.zh-CN': '简体中文',
    'locale.name.zh-TW': '繁體中文',
    'locale.name.en': 'English',
    'locale.auto': 'Auto',
    'locale.hintAuto': 'Following browser language ({lang}) · Questions stay in original Simplified Chinese',
    'locale.hintManual': 'Using {lang} (Browser default: {sysLang}) · Questions stay in original Simplified Chinese',

    'error.title': 'Failed to Load Question Bank',
    'error.default': 'Unable to read question bank JSON files.',
    'error.fileProtocol': 'Opened via file:// protocol. Browser security blocks ES modules and local JSON fetches.',
    'error.generic': 'Error loading question bank: {message}',
    'error.networkFallback': 'Network or file read error',
    'error.tipsTitle': 'Possible causes and solutions:',
    'error.tip1': 'Do not double-click <code>index.html</code> directly (<code>file://</code> blocks ES modules and JSON loading).',
    'error.tip2': 'Host via <strong>GitHub Pages</strong> or run a local HTTP server in the project folder, e.g. <code>python3 -m http.server 8000</code>.',
    'error.tip3': 'Verify that <code>./data/manifest.json</code> and all category files exist.',
    'error.retry': 'Retry',

    'aria.toggleTheme': 'Toggle light/dark theme',
    'aria.scope': 'Question bank scope',
    'aria.settings': 'Settings and data',
    'aria.backHome': 'Back to Home',
    'aria.close': 'Close',
    'aria.closeSheet': 'Close answer sheet',
    'aria.openSheet': 'Open answer sheet',
    'aria.clearSearch': 'Clear search',
    'aria.filterCategory': 'Filter by category',
    'aria.filterType': 'Filter by type',
    'aria.dismissGuide': 'Dismiss permanently',
    'aria.favAdd': 'Add to favorites',
    'aria.favRemove': 'Remove from favorites',
    'aria.zoomStem': 'Zoom question image',
    'aria.zoomOption': 'Zoom option {key} image',
    'aria.closeLightbox': 'Close image preview',

    'title.theme': 'Theme',
    'title.scope': 'Bank Scope',
    'title.settings': 'Settings',
    'title.fav': 'Favorite (S)',

    'summary.progress': 'Overall Progress',
    'summary.unit': 'Q',
    'summary.accuracy': 'Accuracy',
    'summary.correctDetail': 'Correct {correct} · Wrong {wrong}',
    'summary.single': 'Single {count}',
    'summary.judge': 'T/F {count}',
    'summary.multiple': 'Multi {count}',

    'home.modesTitle': 'Practice Modes',
    'home.categoriesTitle': 'Categories',
    'home.categoriesHint': '{included} / {total} active',
    'home.mode.sequential': 'Sequential',
    'home.mode.sequentialResume': 'Resume at #{index}',
    'home.mode.sequentialTotal': '{total} questions in scope',
    'home.mode.random': 'Random',
    'home.mode.randomDesc': 'Shuffled review drills',
    'home.mode.exam': 'Mock Exam',
    'home.mode.examDesc': 'Timed test · Auto grading',
    'home.mode.search': 'Search / Recite',
    'home.mode.searchDesc': 'Keyword search · Answers',
    'home.mode.wrong': 'Wrong Book',
    'home.mode.wrongDesc': 'Focus on missed items',
    'home.mode.favorite': 'Favorites',
    'home.mode.favoriteDesc': 'Review starred questions',
    'home.mode.cheatsheet': 'Confusing Points Cheat Sheet',
    'home.mode.cheatsheetDesc': 'Area codes · Scoring · Hotlines · Runways',
    'cheatsheet.title': 'Confusing Points Cheat Sheet',
    'cheatsheet.subtitle': '2025 High-Frequency Traps & Mnemonics · 7 Topics',
    'cheatsheet.scopeIncluded': 'Optional · In Scope',
    'cheatsheet.scopeExcluded': 'Optional · Not in Scope',
    'cheatsheet.startExam': 'Take a Mock Exam',
    'cheatsheet.backTop': 'Back to Top',

    'cat.unstarted': 'Not started',
    'cat.accuracy': '{acc}% acc',
    'cat.counts': 'Single {single} · T/F {judge} · {total} total',
    'cat.continue': 'Continue',
    'cat.sequential': 'Sequential',
    'cat.random': 'Random',
    'cat.randomSuffix': '{name} · Random',
    'cat.tagRequired': 'Required',
    'cat.tagOptional': 'Optional',
    'cat.tagImages': 'Images',
    'cat.tagExcluded': 'Excluded from scope',
    'cat.uncategorized': 'Other',

    'cat.name.cat1': 'Pass Overview',
    'cat.name.cat2': 'Training & Assessment',
    'cat.name.cat3': 'Pass Usage',
    'cat.name.cat4': 'Points Management',
    'cat.name.cat5': 'Basic Knowledge',
    'cat.name.cat6': 'Escort Qualification',
    'cat.name.cat7': 'Airside Safety',

    'type.single': 'Single Choice',
    'type.judge': 'True / False',
    'type.multiple': 'Multiple Choice',

    'quiz.subStatus': '{num} / {total}',
    'quiz.autoNext': 'Auto-next on correct',
    'quiz.removeWrong': 'Remove',
    'quiz.resetWrong': 'Clear Wrong Book',
    'quiz.resetProgress': 'Reset Progress',
    'quiz.badgeWrong': 'Missed',
    'quiz.zoomHint': 'Zoom',
    'quiz.stemImageAlt': 'Question diagram',
    'quiz.stemImageCaption': 'Question #{num} Image',
    'quiz.optImageAlt': 'Option {key} image',
    'quiz.optCaption': 'Option {key}',
    'quiz.optCorrect': 'Correct',
    'quiz.optWrong': 'Selected (Wrong)',
    'quiz.optLabel': 'Option {key}',
    'quiz.optSelected': 'Selected {key}',
    'quiz.optSelect': 'Choose {key}',
    'quiz.optLightboxSelect': 'Select Option {key}',
    'quiz.submitMulti': 'Submit Answer',
    'quiz.feedbackUnanswered': 'Unanswered',
    'quiz.feedbackCorrect': 'Correct',
    'quiz.feedbackWrong': 'Incorrect',
    'quiz.autoNextHint': 'Next question soon…',
    'quiz.correctAnswer': 'Correct answer: {answer}',
    'quiz.expCorrection': 'Should be',
    'quiz.expAnalysis': 'Note',
    'quiz.prev': 'Previous',
    'quiz.next': 'Next',
    'quiz.lastQuestion': 'Last Item',
    'quiz.submitExam': 'Submit',
    'quiz.shortcutHint': 'Shortcuts: <code>A-D</code> / <code>1-4</code> answer · <code>←</code> <code>→</code> navigate · <code>S</code> star · <code>G</code> sheet',

    'session.wrongTitle': 'Wrong Book Review',
    'session.favTitle': 'Favorites Practice',
    'session.filteredTitle': 'Filtered ({count})',
    'session.reviewWrongTitle': 'Exam Mistake Review',
    'session.reviewAllTitle': 'Full Exam Review',

    'sheet.title': 'Answer Sheet',
    'sheet.answered': 'Answered {count}',
    'sheet.unanswered': 'Left {count}',
    'sheet.correct': 'Correct {count}',
    'sheet.wrong': 'Wrong {count}',
    'sheet.submitNow': 'Submit Exam',

    'exam.configTitle': 'Mock Exam Setup',
    'exam.countLabel': 'Question Count',
    'exam.chip50': '50 Q',
    'exam.chip100': '100 Q (Rec)',
    'exam.chip150': '150 Q',
    'exam.chipAll': 'All',
    'exam.customCountLabel': 'Custom count:',
    'exam.durationLabel': 'Time Limit',
    'exam.min30': '30 min',
    'exam.min45': '45 min',
    'exam.min60': '60 min (Standard)',
    'exam.min90': '90 min',
    'exam.passLabel': 'Passing Score (out of 100)',
    'exam.pass60': '60 to pass',
    'exam.pass80': '80 to pass',
    'exam.pass90': '90 to pass',
    'exam.note': 'Questions are randomly sampled from your selected bank scope. You can revise answers before submitting; missed items are added to Wrong Book.',
    'exam.cancel': 'Cancel',
    'exam.start': 'Start Exam',

    'result.title': 'Exam Score Report',
    'result.done': 'Submitted',
    'result.usedTime': 'Time {time}',
    'result.pass': 'Passed',
    'result.fail': 'Not Passed',
    'result.scoreUnit': 'pts',
    'result.passLine': '{total} Q · Max 100 · Pass mark {pass}',
    'result.statCorrect': 'Correct',
    'result.statWrong': 'Wrong',
    'result.statUnanswered': 'Skipped',
    'result.statTime': 'Time',
    'result.reviewWrong': 'Review Missed & Skipped ({count})',
    'result.noWrong': 'Perfect Score!',
    'result.reviewAll': 'Review Full Paper',
    'result.again': 'Retake Exam',
    'result.overviewTitle': 'Question Map (Tap to inspect)',

    'search.title': 'Search / Recite',
    'search.matchedCount': '{matched} / {total} matched',
    'search.placeholder': 'Search stem or options…',
    'search.allCategories': 'All Categories',
    'search.allTypes': 'All Types',
    'search.reciteToggle': 'Show all answers',
    'search.practiceFiltered': 'Practice these',
    'search.empty': 'No matching questions found. Try another keyword or filter.',
    'search.reveal': 'Show Answer',
    'search.loadMore': 'Load More ({remaining} left)',
    'search.loadMoreHint': 'Showing {shown} / {total} · Scroll for more',
    'search.imageCaption': '#{num} Question Image',

    'scope.title': 'Question Bank Scope',
    'scope.summary': '{selected} / {total} banks · {questions} questions',
    'scope.requiredLabel': 'Required Banks (Locked)',
    'scope.optionalLabel': 'Optional Banks (By qualification)',
    'scope.optMetaIncluded': '{count} questions · Included in practice & exam',
    'scope.optMetaExcluded': '{count} questions · Excluded from current scope',
    'scope.note': 'Banks 1–5 are mandatory for all candidates. Zone 6/7 applicants must study Airside Safety (Bank 7); Escort qualification applicants must study Escort (Bank 6).',
    'scope.save': 'Save Scope',

    'settings.title': 'Settings & Data',
    'settings.languageLabel': 'Language (i18n)',
    'settings.themeLabel': 'Appearance (Adaptive)',
    'settings.themeSystem': 'System',
    'settings.themeLight': 'Light',
    'settings.themeDark': 'Dark',
    'settings.themeHintSystem': 'Following browser appearance ({sys})',
    'settings.themeHintManual': 'Fixed to {cur} (Browser system: {sys})',
    'settings.autoNextTitle': 'Auto-next on correct',
    'settings.autoNextDesc': 'Pause ~1.2s after a correct answer, then slide to the next question',
    'settings.removeWrongTitle': 'Auto-remove mastered mistakes',
    'settings.removeWrongDesc': 'Remove a question from Wrong Book once answered correctly there',
    'settings.dataLabel': 'Local Data Reset (This browser only)',
    'settings.clearProgress': 'Clear All Progress',
    'settings.clearWrong': 'Clear Wrong Book',
    'settings.clearFav': 'Clear Favorites',

    'confirm.defaultTitle': 'Confirm',
    'confirm.cancel': 'Cancel',
    'confirm.ok': 'Confirm',
    'confirm.submitExamTitle': 'Submit Exam',
    'confirm.submitExamUnanswered': '{unanswered} question(s) are still unanswered. Submit now and view your score?',
    'confirm.submitExamAllDone': 'All {total} questions answered. Submit now and view your score?',
    'confirm.submitExamOk': 'Submit',
    'confirm.exitExamTitle': 'Leave Mock Exam',
    'confirm.exitExamDesc': 'Your current exam is not submitted yet. Returning home will discard this attempt. Leave anyway?',
    'confirm.exitExamOk': 'Leave',
    'confirm.clearWrongTitle': 'Clear Wrong Book',
    'confirm.clearWrongDesc': 'Clear all {count} questions from Wrong Book? This cannot be undone.',
    'confirm.clearWrongSimpleDesc': 'Clear all {count} questions from Wrong Book?',
    'confirm.clearWrongOk': 'Clear',
    'confirm.clearScopeTitle': 'Reset Progress',
    'confirm.clearScopeAll': 'all questions',
    'confirm.clearScopeNamed': '"{name}"',
    'confirm.clearScopeDesc': 'Clear progress for {label} and restart from #1? (Favorites will be kept)',
    'confirm.clearAllProgressTitle': 'Clear All Progress',
    'confirm.clearAllProgressDesc': 'Clear progress and accuracy stats for all categories? (Wrong Book and Favorites will be kept)',
    'confirm.clearFavTitle': 'Clear Favorites',
    'confirm.clearFavDesc': 'Clear all {count} starred questions?',
    'confirm.clearOk': 'Clear',

    'lightbox.defaultCaption': 'Image Preview',
    'lightbox.zoomIn': 'Zoom In',
    'lightbox.zoomOut': 'Reset Zoom',
    'lightbox.selectItem': 'Select',
    'lightbox.tip': 'Tap background or close to return',

    'toast.webappInstalled': 'Added to Home Screen for offline fullscreen practice',
    'toast.scopeSaved': 'Scope saved ({total} questions)',
    'toast.noQuestions': 'No questions available to practice',
    'toast.catEmpty': 'No questions in this category',
    'toast.wrongEmpty': 'Wrong Book is empty — great job!',
    'toast.favEmpty': 'No favorites yet. Tap the star while practicing to save items.',
    'toast.scopeEmpty': 'No questions in current scope',
    'toast.examTimeUp': 'Time is up! Exam auto-submitted',
    'toast.noWrongReview': 'No missed questions to review',
    'toast.removedWrongAuto': 'Correct! Removed from Wrong Book',
    'toast.removedWrong': 'Removed from Wrong Book',
    'toast.favAdded': 'Added to Favorites',
    'toast.favRemoved': 'Removed from Favorites',
    'toast.themeDark': 'Switched to Dark mode',
    'toast.themeLight': 'Switched to Light mode',
    'toast.clearedWrong': 'Wrong Book cleared',
    'toast.clearedCurrent': 'Current progress cleared',
    'toast.clearedAllProgress': 'All progress cleared',
    'toast.clearedFav': 'Favorites cleared',

    'webapp.installTitle': 'Add to Home Screen for Offline Mode',
    'webapp.installDesc': 'Install as a standalone WebApp for fullscreen practice with full offline access.',
    'webapp.installBtn': 'Install WebApp',
    'webapp.iosTitle': 'Add to Home Screen',
    'webapp.iosDesc': 'Tap the browser "Share" icon and select "Add to Home Screen" for fullscreen offline practice.',
    'webapp.androidTitle': 'Add to Home Screen',
    'webapp.androidDesc': 'Open the browser menu and tap "Add to Home Screen" or "Install App" for offline practice.',
    'webapp.desktopTitle': 'Install as Standalone WebApp',
    'webapp.desktopDesc': 'Click the install icon in the address bar (or "Add to Dock / Install App" in browser menu) for offline use.'
  }
};

export function normalizeLocale(tag) {
  if (!tag || typeof tag !== 'string') return null;
  const lower = tag.trim().toLowerCase();
  if (lower.startsWith('zh')) {
    if (/(tw|hk|mo|hant)/.test(lower)) return 'zh-TW';
    return 'zh-CN';
  }
  if (lower.startsWith('en')) return 'en';
  return null;
}

export function detectBrowserLocale() {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
  for (const cand of candidates) {
    const matched = normalizeLocale(cand);
    if (matched) return matched;
  }
  return DEFAULT_LOCALE;
}

export class I18nManager {
  constructor({ getPreference, setPreference, onChange } = {}) {
    this.getPreference = getPreference || (() => 'auto');
    this.setPreference = setPreference || (() => {});
    this.onChange = onChange || (() => {});
    this.handleLangChange = () => this.apply();
  }

  init() {
    if (typeof window !== 'undefined') {
      window.addEventListener('languagechange', this.handleLangChange);
    }
    this.apply();
  }

  getBrowserLocale() {
    return detectBrowserLocale();
  }

  getEffectiveLocale() {
    const pref = this.getPreference();
    if (SUPPORTED_LOCALES.includes(pref)) return pref;
    return this.getBrowserLocale();
  }

  t(key, params = null) {
    const loc = this.getEffectiveLocale();
    const dict = MESSAGES[loc] || MESSAGES[DEFAULT_LOCALE];
    let text = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : MESSAGES[DEFAULT_LOCALE][key];
    if (typeof text !== 'string') return key;
    if (params && typeof params === 'object') {
      text = text.replace(/\{(\w+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
      );
    }
    return text;
  }

  getCategoryName(catOrId, fallback = '') {
    const catId = typeof catOrId === 'string' ? catOrId : catOrId && catOrId.categoryId;
    if (catId) {
      const key = `cat.name.${catId}`;
      const loc = this.getEffectiveLocale();
      const dict = MESSAGES[loc] || MESSAGES[DEFAULT_LOCALE];
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        return dict[key];
      }
    }
    if (typeof catOrId === 'object' && catOrId) {
      return catOrId.shortName || catOrId.category || fallback || this.t('cat.uncategorized');
    }
    return fallback || this.t('cat.uncategorized');
  }

  getQuestionTypeLabel(q) {
    if (q && q.type === 'judge') return this.t('type.judge');
    if (q && q.type === 'multiple') return this.t('type.multiple');
    return this.t('type.single');
  }

  getExplanationLabel(q) {
    if (q && q.type === 'judge' && String(q.answer) === 'F') {
      return this.t('quiz.expCorrection');
    }
    return this.t('quiz.expAnalysis');
  }

  applyDom(root = document) {
    if (!root) return;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = this.t(el.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = this.t(el.dataset.i18nHtml);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', this.t(el.dataset.i18nPlaceholder));
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', this.t(el.dataset.i18nAria));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', this.t(el.dataset.i18nTitle));
    });
  }

  apply() {
    const preference = this.getPreference();
    const effective = this.getEffectiveLocale();
    if (typeof document !== 'undefined') {
      document.documentElement.lang = effective;
      document.documentElement.setAttribute('data-locale', effective);
      document.title = this.t('app.pageTitle');
      this.applyDom(document);
    }
    this.onChange({ preference, effective });
  }

  setLocale(pref) {
    const valid = pref === 'auto' || SUPPORTED_LOCALES.includes(pref) ? pref : 'auto';
    this.setPreference(valid);
    this.apply();
    return { preference: valid, effective: this.getEffectiveLocale() };
  }
}
