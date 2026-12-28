/**
 * 考前易混淆考点速记模块（独立数据与视图渲染，无业务状态耦合）
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

import { escapeHtml } from './utils.js';

export const CHEATSHEET_SECTIONS = [
  {
    id: 'cs-areas',
    num: '01',
    shortTitle: '区域代码',
    title: '区域代码【0】～【9】',
    subtitle: '必考重灾区，最易张冠李戴',
    categoryId: null,
    blocks: [
      {
        type: 'table',
        columns: ['代码', '对应控制区域', '高频陷阱'],
        rows: [
          ['【1】', '航站楼国内出发／到达厅', '同时含出发与到达（只写“国内到达厅”为错）；通用 T1/T2/T3'],
          ['【2】', '航站楼国际出发厅', '口诀：2 出 3 到，勿与【3】对调'],
          ['【3】', '航站楼国际到达厅', '国际到达是【3】，不是【4】'],
          ['【4】', '航站楼国内行李提取区', '勿与【3】国际到达、【5】行李分拣混淆'],
          ['【5】', '航站楼行李分拣（装卸）区', '仅有【6】区不能进分拣区，必须有【5】区'],
          ['【6】', '机坪', '有【6/7/8/9/0】可进机坪；仅有【1～4】不可进机坪'],
          ['【7】', '跑滑区', '跑道与滑行道区域'],
          ['【8】', '维修库区', '口诀：8 修'],
          ['【9】', '货运库区', '口诀：9 货'],
          ['【0】', '航空器客（货）舱', '不是跑滑区；仅有【6～9】不能进客舱']
        ]
      },
      {
        type: 'callout',
        tone: 'warn',
        label: '【0】区三重门槛',
        text: '有【0】区不等于随便进：须同时满足 ① 有航班保障任务 + ② 经航空器营运人代表同意；仅限客（货）舱，严禁送人、严禁未经批准进驾驶舱，完工后应立即离开。'
      }
    ]
  },
  {
    id: 'cs-deadlines',
    num: '02',
    shortTitle: '时间期限',
    title: '时间、次数与期限对比',
    subtitle: '数字极易串台，建议横向对照记忆',
    categoryId: null,
    blocks: [
      {
        type: 'table',
        columns: ['考点', '正确标准', '常见干扰陷阱'],
        rows: [
          ['记分累计 12 分收回证件', '3 个月内不得再申办', '勿与强制注销（6 个月）混淆'],
          ['强制注销证件', '6 个月内不得再申办', '勿与累计 12 分（3 个月）混淆'],
          ['考试作弊', '取消资格，半年（6 个月）内不得再申办', '禁止夹带任何考试资料'],
          ['申请考试后完成时限', '1 个月内完成', '判断题常改成“2 个月”（错）'],
          ['预约取消 / 缺考上限', '可取消 2 次；累计 2 次缺考需重新预约', '未按时赴考记一次缺考'],
          ['对违规记分提出申诉', '记分后 3 个工作日内', '核实后予以变更或消除'],
          ['长期通行证最长有效期', '3 年', '逾期证件不得继续使用'],
          ['通行证遗失上报', '立即向本单位和办证中心报失', '补办证件仍须重新考试']
        ]
      }
    ]
  },
  {
    id: 'cs-scoring',
    num: '03',
    shortTitle: '记分阶梯',
    title: '记分阶梯与长短期总分',
    subtitle: '盯紧 3 / 6 / 9 / 12 分对应的处置红线',
    categoryId: null,
    blocks: [
      {
        type: 'table',
        columns: ['记分档位', '对应处置', '必防坑点'],
        rows: [
          ['累计 3 分', '接受培训和考核', '不会暂停通行权限（说暂停为错）'],
          ['累计 6 分', '暂停通行权限 10 个工作日 + 培训考核', '从 6 分起才暂停权限'],
          ['累计 9 分', '暂停通行权限 15 个工作日 + 培训考核', '不会收回证件（说收回为错）'],
          ['累计 12 分', '收回证件，3 个月内不得再申办', '再次申办仍须培训并考试'],
          ['单项 12 分', '直接注销证件 + 列入严重违规失信人员名单', '未持证尾随进入控制区也直接列入失信名单']
        ]
      },
      {
        type: 'list',
        items: [
          { lead: '对个人处置不包括', text: '行政罚款（单选题问“不包括”直接选它）。' },
          { lead: '长期证 vs 短期证总分', text: '长期证一个周期总分 12 分（不是 20 分）；3 个月以上 12 个月以下短期证总分与有效期对应，如半年证为 6 分（并非全都是 12 分）。' },
          { lead: '跨周期清零', text: '记分周期内累计未达处置分数的，进入下一周期时上一周期记分清零。' }
        ]
      }
    ]
  },
  {
    id: 'cs-usage',
    num: '04',
    shortTitle: '使用安检',
    title: '办证、使用、安检与海关要点',
    subtitle: '高频判断与单选细节',
    categoryId: null,
    blocks: [
      {
        type: 'list',
        items: [
          { lead: '证件版面“不包含”', text: '持证人身份证号码（包含：免冠照片、姓名、单位、允许进入控制区、有效期、编号）。' },
          { lead: '培训与考试主体', text: '通识培训由“申办人所在单位”负责；统一考试由“白云机场办证中心”组织（微信公众号：白云机场控制区通行证管理平台）。长短期均须考试，不同区域题库不同，赴考带有效身份证件而非驾驶证。' },
          { lead: '工作调动须收回', text: '调离、退休、停职、辞职、辞退、开除、违法犯罪均须交回；即使新单位通行区域不变，也不得继续使用原证。' },
          { lead: '门禁逐一刷卡', text: '多人同行必须每人逐一在读卡器上验证通过，确保门禁正常关闭后再离开，严禁一人刷卡多人同过或尾随。' },
          { lead: '免批可带 vs 禁带', text: '无需批准可携带：水杯、书籍；未经批准严禁携带打火机/火种、裁纸刀、管制刀具、枪支弹药、警械、易燃易爆品。' },
          { lead: '乘机、接机与海关', text: '以旅客身份乘机须走旅客流程，不得凭通行证登机；接机须在控制区外旅客到达出口等候；机场工作人员不属于免税店销售对象；经过海关须走工作人员通道并佩戴证件，下班时海关有权要求背包过 X 光机；未经同意将海关监管货物运出道口属走私行为。' },
          { lead: '消防与可疑物', text: '灭火器气压表指针在绿区方可使用；未经公安消防机构同意不得清理或变动火灾现场；发现可疑物严禁马上移动。' }
        ]
      }
    ]
  },
  {
    id: 'cs-phones',
    num: '05',
    shortTitle: '应急电话',
    title: '五组必背应急与业务电话',
    subtitle: '仅办证中心为 8612 开头，其余四组全为 020-3606',
    categoryId: null,
    blocks: [
      {
        type: 'phones',
        items: [
          { name: '机场消防报警', number: '020-36063119', hint: '尾号 3119（119 火警）' },
          { name: '机场急救电话', number: '020-36066120', hint: '尾号 6120（120 急救）' },
          { name: '运行控制中心', number: '020-36062563', hint: '尾号 2563' },
          { name: '飞行区管理部', number: '020-36066744', hint: '尾号 6744' },
          { name: '机场办证中心', number: '020-86123616', hint: '唯一 8612 开头' }
        ]
      }
    ]
  },
  {
    id: 'cs-escort',
    num: '06',
    shortTitle: '引领人',
    title: '引领人专项易错点',
    subtitle: '申请引领人资质（题库 6）必看',
    categoryId: 'cat6',
    blocks: [
      {
        type: 'list',
        items: [
          { lead: '资质表述差异（注意题干）', text: '问“引领人需持有白云机场（ ）”选「控制区长期通行证」（说不需要长期证为错）；问“申办一次性（临时）通行证，申办单位需（ ）”选「指定持有控制区长、短期通行证的人进行引领」。' },
          { lead: '全程陪同 + 连带扣分', text: '严禁中途暂离或留联系方式让对方自行活动；被引领人违规（非吸烟区吸烟、逾期滞留、未穿反光衣、戴草帽被吸入发动机等）记分全部记入引领人。' },
          { lead: '双授权原则', text: '引领人与被引领人双方均须具备对应区域授权，持【6/7/0】的引领人不可带领仅持【6/7】的被引领人进入客舱。' }
        ]
      },
      {
        type: 'callout',
        tone: 'danger',
        label: '真题文字陷阱必防',
        text: '遇“带领未持有区域‘X’授权的被引领人去某区会被扣分”时，先核对数字 X 与区名是否一致！例如“未持有区域‘4’授权上国际到达会被扣分”答案为【错误】——因为 4 是国内行李提取区，国际到达对应的是 3。'
      }
    ]
  },
  {
    id: 'cs-airside',
    num: '07',
    shortTitle: '飞行区',
    title: '飞行区安全知识速记',
    subtitle: '申办 6、7 区（题库 7）必看，跑道与标线最易失分',
    categoryId: 'cat7',
    blocks: [
      {
        type: 'callout',
        tone: 'accent',
        label: '四条跑道三句口诀',
        text: '① 西边 01/19，东边 02/20；② 小数（01、02）在南端，大数（19、20）在北端；③ 由西向东看南端依次为 01L（西二）→ 01R（西一）→ 02L（东一）→ 02R（东二），北端 L/R 刚好左右互换。'
      },
      {
        type: 'table',
        columns: ['跑道名称', '红底白字完整编号', '南端编号', '北端编号'],
        rows: [
          ['西二跑道（最西）', '01L-19R', '01L', '19R'],
          ['西一跑道（西内侧）', '01R-19L', '01R', '19L'],
          ['东一跑道（东内侧）', '20R-02L', '02L', '20R'],
          ['东二跑道（最东）', '02R-20L', '02R', '20L']
        ]
      },
      {
        type: 'table',
        columns: ['标记牌底色', '含义类型', '判题关键'],
        rows: [
          ['红底白字', '强制性指令标记牌', '跑道编号、ILS 保护区（说“敏感区”为错）、禁入牌 → 未经管制允许禁入'],
          ['黑底黄字', '位置标记牌', '表示您当前所处滑行道位置（如 Q9、L21、Q11、Y19）'],
          ['黄底黑字', '方向 / 停机位标记牌', '带箭头指方向（←M→、↑P10）；纯编号（FX24/255/411/207）是停机位，不是滑行道']
        ]
      },
      {
        type: 'list',
        items: [
          { lead: '白色双实线 = 翼尖净距线', text: '不是服务车道边线、不是滑行道边线、不是跑道中线；未经批准禁止跨越进入滑行道区域。' },
          { lead: '滑行道标线与灯具', text: '滑行道中线为单线，滑行道边线为双线；图题地面灯具为滑行道边灯；即将进入跑道前滑行道一侧的警示灯为跑道警戒灯。' },
          { lead: '廊桥活动区', text: '除保障作业期间的廊桥操作人员、车辆外，其他地面保障人员一律不得进入（不是所有保障人员都可进入）。' },
          { lead: '服务车道边线与黄色阴影区', text: '黄色阴影区为航空器运行区严禁横穿；行人应沿右侧航站楼滴水檐下方通行。' },
          { lead: '避让与引导规则', text: '防撞灯开启、牵引车到位或航空器滑行时必须停止避让，严禁加速穿行；人工引导须等引导员动作结束，泊位引导系统须等显示“OK”字样后再通行；航空器推出等待站位图题选 3 号位。' },
          { lead: '帽子、雨伞、就餐与灭火箱', text: '停机位/飞行区内可以戴帽子但必须做好系留固定；下雨天停机位内禁止撑打雨伞；仅可在飞行区员工休息室内吃饭；机坪灭火箱有火情可使用，严禁丢垃圾或放书包工具。' }
        ]
      }
    ]
  }
];

function renderBlock(block) {
  if (block.type === 'table') {
    const headCells = block.columns.map((col) => `<th scope="col">${escapeHtml(col)}</th>`).join('');
    const bodyRows = block.rows
      .map((row) => {
        const tds = row
          .map((cell, idx) => `<td${idx === 0 ? ' class="cs-col-key"' : ''}>${escapeHtml(cell)}</td>`)
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');
    return `
      <div class="cs-table-wrap">
        <table class="cs-table">
          <thead><tr>${headCells}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>
    `;
  }

  if (block.type === 'callout') {
    const toneClass = block.tone ? ` is-${escapeHtml(block.tone)}` : '';
    return `
      <div class="cs-callout${toneClass}">
        <div class="cs-callout-label">${escapeHtml(block.label)}</div>
        <p class="cs-callout-text">${escapeHtml(block.text)}</p>
      </div>
    `;
  }

  if (block.type === 'list') {
    const lis = block.items
      .map(
        (item) => `
        <li class="cs-list-item">
          <span class="cs-list-lead">${escapeHtml(item.lead)}</span>
          <span class="cs-list-text">${escapeHtml(item.text)}</span>
        </li>
      `
      )
      .join('');
    return `<ul class="cs-list">${lis}</ul>`;
  }

  if (block.type === 'phones') {
    const cards = block.items
      .map(
        (item) => `
        <div class="cs-phone-card">
          <div class="cs-phone-name">${escapeHtml(item.name)}</div>
          <div class="cs-phone-num">${escapeHtml(item.number)}</div>
          <div class="cs-phone-hint">${escapeHtml(item.hint)}</div>
        </div>
      `
      )
      .join('');
    return `<div class="cs-phone-grid">${cards}</div>`;
  }

  return '';
}

export function renderCheatsheetView({
  tocEl,
  contentEl,
  isCategoryIncluded = () => true,
  t = (k) => k
} = {}) {
  if (!tocEl || !contentEl) return;

  tocEl.innerHTML = CHEATSHEET_SECTIONS.map(
    (sec) => `
      <button type="button" class="cs-toc-pill" data-cs-target="${escapeHtml(sec.id)}">
        <span class="cs-toc-num">${escapeHtml(sec.num)}</span>
        <span>${escapeHtml(sec.shortTitle)}</span>
      </button>
    `
  ).join('');

  contentEl.innerHTML = CHEATSHEET_SECTIONS.map((sec) => {
    let scopeBadge = '';
    if (sec.categoryId) {
      const included = isCategoryIncluded(sec.categoryId);
      scopeBadge = included
        ? `<span class="cs-scope-tag is-included">${escapeHtml(t('cheatsheet.scopeIncluded'))}</span>`
        : `<span class="cs-scope-tag is-excluded">${escapeHtml(t('cheatsheet.scopeExcluded'))}</span>`;
    }

    const blocksHtml = sec.blocks.map(renderBlock).join('');
    return `
      <article id="${escapeHtml(sec.id)}" class="glass-card cs-section">
        <header class="cs-section-head">
          <div class="cs-section-kicker">
            <span class="cs-section-num">${escapeHtml(sec.num)}</span>
            ${scopeBadge}
          </div>
          <h2 class="cs-section-title">${escapeHtml(sec.title)}</h2>
          <p class="cs-section-sub">${escapeHtml(sec.subtitle)}</p>
        </header>
        <div class="cs-section-body">
          ${blocksHtml}
        </div>
      </article>
    `;
  }).join('');
}

export function bindCheatsheetNavigation(tocEl) {
  if (!tocEl || tocEl.dataset.bound === '1') return;
  tocEl.dataset.bound = '1';
  tocEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cs-target]');
    if (!btn) return;
    const target = document.getElementById(btn.dataset.csTarget);
    if (!target) return;
    tocEl.querySelectorAll('.cs-toc-pill').forEach((pill) => {
      pill.classList.toggle('is-active', pill === btn);
    });
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
