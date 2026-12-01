/**
 * 察势堂 · 研判报告导出
 *
 * ⚠️ docx 这个库解包后 3.3MB，**必须动态 import**：静态引入会把它全塞进入口包，
 * 而导出是低频操作（答辩也就点一两次），懒加载成独立 chunk 才不拖慢首屏。
 *
 * 报告结构刻意做成「表 + 图 + 口径说明」三件套：
 * 表给人核对数字，图给人看趋势，口径说明防止答辩时被问「这个百分比怎么算的」答不上来。
 */
import { CATEGORY_LIST, categoryName } from './categories'

/* 古风配色，打印出来仍清晰（不用浅金做正文色，会被打印机吃掉） */
const INK = '2E2419'
const MUTED = '7A6A52'
const GOLD = '8A6A2F'
const HEAD_BG = 'F7F1E1'

const PAGE_W = 11906          // A4 宽（twips），用于算表格列宽
const MARGIN = 1134           // 上下左右边距
const USABLE = PAGE_W - MARGIN * 2

/** 图表截成 PNG 字节。duck-typing 掉 echarts，避免这个模块反向依赖图表库 */
export function captureChart (chart) {
  if (!chart || typeof chart.getDataURL !== 'function') return null
  const w = chart.getWidth ? chart.getWidth() : 0
  const h = chart.getHeight ? chart.getHeight() : 0
  if (!w || !h) return null
  const url = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#FFFDF6' })
  if (!url || !url.startsWith('data:image')) return null
  const bin = atob(url.split(',')[1])
  const data = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i)
  return { data, ratio: h / w }
}

const pct = (n, total) => (total ? `${((n / total) * 100).toFixed(1)}%` : '—')

/** 报告要用到的数据全在这里算好，docx 模块只管排版，别混在一起 */
function collect (overview) {
  const d = overview.distribution || {}
  const pos = Number(d['1'] || 0)
  const neu = Number(d['0'] || 0)
  const neg = Number(d['-1'] || 0)
  const total = Number(overview.total || 0)
  const reviewed = Number(overview.reviewedCount || 0)
  const corrected = Number(overview.correctedCount || 0)
  const agree = reviewed ? (((reviewed - corrected) / reviewed) * 100).toFixed(1) : null
  const days = new Set((overview.trend || []).map(r => r.d)).size
  const byCat = overview.byCategory || {}
  return {
    pos, neu, neg, total, reviewed, corrected, agree, days,
    reviewRate: total ? ((reviewed / total) * 100).toFixed(1) : '0.0',
    weekly: overview.trendGranularity === 'week',
    byCat
  }
}

export function buildFileName (catLabel, windowLabel) {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  // 文件名不能带 / \ : * ? " < > |
  const safe = s => String(s).replace(/[\\/:*?"<>|]/g, '')
  return `情感分析研判报告_${safe(catLabel)}_${safe(windowLabel)}_${ymd}.docx`
}

/**
 * 生成报告 Blob。
 * @param {object} o
 * @param {object} o.overview  /stats/overview 的 data
 * @param {string} o.catLabel  「全部」/「个人情感」/「商品分析」
 * @param {string} o.windowLabel 「近 30 天」
 * @param {object} o.images    { pie, line, bar }，来自 captureChart()
 */
export async function buildReportDocx ({ overview, catLabel, windowLabel, images = {} }) {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
    WidthType, AlignmentType, ImageRun, BorderStyle, ShadingType,
    PageNumber, Footer, VerticalAlign } = await import('docx')

  const s = collect(overview)
  const now = new Date()
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ` +
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

  /* ---------- 排版小工具 ---------- */
  const run = (text, opt = {}) => new TextRun({ text: String(text), font: '宋体', size: 21, color: INK, ...opt })
  const para = (text, opt = {}) => new Paragraph({
    spacing: { after: 120, line: 320 },
    children: [run(text, opt)],
    ...(opt.align ? { alignment: opt.align } : {})
  })
  /** 章节标题：带一条金色下边线的段落，比纯加粗更像正式报告 */
  const heading = text => new Paragraph({
    spacing: { before: 260, after: 140 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GOLD, space: 4 } },
    children: [new TextRun({ text, font: '黑体', size: 26, bold: true, color: '4A3720' })]
  })
  const cell = (text, { bold = false, head = false, align = AlignmentType.LEFT, width } = {}) =>
    new TableCell({
      width: width ? { size: width, type: WidthType.DXA } : undefined,
      shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: HEAD_BG } : undefined,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({
        alignment: align,
        spacing: { after: 0 },
        children: [new TextRun({
          text: String(text), font: '宋体', size: 20,
          bold: bold || head, color: head ? '4A3720' : INK
        })]
      })]
    })
  const table = (widths, rows) => new Table({
    width: { size: USABLE, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'C9B78F' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'C9B78F' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'C9B78F' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'C9B78F' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: 'DDD2B8' },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: 'DDD2B8' }
    },
    rows: rows.map((cells, i) => new TableRow({
      tableHeader: i === 0,
      children: cells.map((c, j) => cell(c, {
        head: i === 0,
        align: j === 0 || i === 0 ? AlignmentType.CENTER : AlignmentType.RIGHT,
        width: widths[j]
      }))
    }))
  })
  /**
   * ⚠️ 必须恒返回数组：调用处是 `children.push(...fig(...))`，
   * 返回单个 Paragraph 会变成「展开一个非可迭代对象」直接抛错。
   */
  const fig = (img, caption, maxW = 500) => {
    if (!img) {
      return [para('（图表未能截取，请刷新页面后重试）', { color: MUTED, size: 18 })]
    }
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 40 },
        children: [new ImageRun({
          type: 'png',
          data: img.data,
          transformation: { width: maxW, height: Math.round(maxW * img.ratio) }
        })]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
        children: [new TextRun({ text: caption, font: '宋体', size: 18, color: MUTED })]
      })
    ]
  }

  /* ---------- 正文 ---------- */
  const children = []

  // 封面标题
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 60 },
    children: [new TextRun({ text: '情感分析研判报告', font: '黑体', size: 40, bold: true, color: '3A2C18' })]
  }))
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 60 },
    children: [new TextRun({ text: '在线文本情感分析系统 · 察势堂', font: '宋体', size: 20, color: MUTED })]
  }))
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 240 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: GOLD, space: 6 } },
    children: [new TextRun({
      text: `分类范围：${catLabel}　|　时间窗口：${windowLabel}　|　生成于 ${stamp}`,
      font: '宋体', size: 19, color: GOLD
    })]
  }))

  // 一、概览
  children.push(heading('一、数据概览'))
  children.push(table([Math.round(USABLE / 3), Math.round(USABLE / 3), USABLE - Math.round(USABLE / 3) * 2], [
    ['指标', '数值', '说明'],
    ['分析总量', `${s.total} 条`, `范围内${catLabel}的全部记录`],
    ['正向占比', `${overview.positiveRate ?? 0}%`, `正向 ${s.pos} 条 / 总量 ${s.total} 条`],
    ['有数据的' + (s.weekly ? '周' : '天') + '数', `${s.days}`, s.weekly ? '趋势按周归并后的有数据周数' : '趋势中有记录的天数'],
    ['人工复核', `${s.reviewed} 条（${s.reviewRate}%）`, `改判 ${s.corrected} 条`],
    ['模型与人工一致率', s.agree === null ? '—' : `${s.agree}%`, s.agree === null ? '尚无复核记录' : `(${s.reviewed} - ${s.corrected}) ÷ ${s.reviewed}`]
  ]))

  // 二、分布
  children.push(heading('二、情感分布'))
  children.push(table([Math.round(USABLE / 3), Math.round(USABLE / 3), USABLE - Math.round(USABLE / 3) * 2], [
    ['情感倾向', '条数', '占比'],
    ['正向', `${s.pos}`, pct(s.pos, s.total)],
    ['中性', `${s.neu}`, pct(s.neu, s.total)],
    ['负向', `${s.neg}`, pct(s.neg, s.total)],
    ['合计', `${s.pos + s.neu + s.neg}`, '100.0%']
  ]))
  children.push(...fig(images.pie, '图 1　情感分布占比'))

  // 三、趋势
  children.push(heading('三、情感趋势'))
  children.push(para(
    s.weekly
      ? `由于时间窗口较长，趋势已按周归并，横轴刻度为各周的周一，共 ${overview.trendDays || 0} 周。`
      : `统计范围为最近 ${overview.trendDays || 0} 天，仅包含有记录的日子。`,
    { color: MUTED, size: 19 }
  ))
  children.push(...fig(images.line, `图 2　${windowLabel}情感趋势`))

  // 四、分类构成
  children.push(heading('四、分类构成'))
  const catIds = Object.keys(s.byCat || {})
  if (catIds.length) {
    const ordered = CATEGORY_LIST.map(c => c.id).filter(id => catIds.includes(id))
      .concat(catIds.filter(id => !CATEGORY_LIST.some(c => c.id === id)))
    const catTotal = ordered.reduce((sum, id) => sum + Number(s.byCat[id] || 0), 0) || 0
    children.push(table([Math.round(USABLE / 2), Math.round(USABLE / 4), USABLE - Math.round(USABLE / 2) - Math.round(USABLE / 4)], [
      ['分类', '条数', '占比'],
      ...ordered.map(id => [categoryName(id), `${Number(s.byCat[id] || 0)}`, pct(Number(s.byCat[id] || 0), catTotal)]),
      ['合计', `${catTotal}`, '100.0%']
    ]))
    children.push(para('分类构成为全部记录的分布，不随上方分类筛选变化，但跟随时间窗口。', { color: MUTED, size: 18 }))
  } else {
    children.push(para('范围内暂无分类数据。', { color: MUTED }))
  }
  children.push(...fig(images.bar, '图 3　分类构成', 600))

  // 五、趋势明细（数据多时截断，报告不必把 365 行都印出来）
  const trend = overview.trend || []
  if (trend.length) {
    const CAP = 40
    const dates = [...new Set(trend.map(r => String(r.d)))].sort()
    const shown = dates.slice(-CAP)
    children.push(heading('五、趋势明细'))
    const rowOf = d => {
      // ⚠️ 后端趋势点的字段是 `cnt` 不是 `count`（踩过：写 count 全表变 0）
      const pick = t => Number((trend.find(r => String(r.d) === d && String(r.type) === String(t)) || {}).cnt || 0)
      return [d, `${pick(1)}`, `${pick(0)}`, `${pick(-1)}`]
    }
    const w = Math.round(USABLE / 4)
    children.push(table([w, w, w, USABLE - w * 3], [
      ['日期', '正向', '中性', '负向'],
      ...shown.map(rowOf)
    ]))
    if (dates.length > CAP) {
      children.push(para(`共 ${dates.length} 个${s.weekly ? '周' : '日期'}，此处仅列出最近 ${CAP} 个。`, { color: MUTED, size: 18 }))
    }
  }

  // 六、口径说明
  children.push(heading('六、判定口径说明'))
  children.push(para('1. 判定由词典法情感引擎给出：字符级正向最大匹配配合区间占用，同一片段不重复计分。', { size: 19 }))
  children.push(para('2. 词表共 200 条情感词，含否定词反转与程度副词加权；「不过」「不得不」等假否定、「最后」「最终」等非程度词已排除。', { size: 19 }))
  children.push(para('3. 人工复核结论不参与分布统计，只用于计算复核覆盖率与模型一致率，避免人工结论覆盖模型结果后历史数据前后不一致。', { size: 19 }))
  children.push(para('4. 时间窗口上限 365 天；窗口超过 62 天时趋势按周归并，统计口径随之变为「周」。', { size: 19 }))
  children.push(para('5. 报告中的图表为导出时刻页面图表的静态快照。', { size: 19 }))

  const doc = new Document({
    creator: '察势堂',
    title: '情感分析研判报告',
    description: `分类范围 ${catLabel}，时间窗口 ${windowLabel}`,
    styles: { default: { document: { run: { font: '宋体', size: 21, color: INK } } } },
    sections: [{
      properties: {
        page: {
          size: { width: PAGE_W, height: 16838 },
          margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN }
        }
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({
              font: '宋体', size: 18, color: MUTED,
              children: ['察势堂 · 情感分析研判报告　第 ', PageNumber.CURRENT, ' 页 / 共 ', PageNumber.TOTAL_PAGES, ' 页']
            })]
          })]
        })
      },
      children
    }]
  })

  return Packer.toBlob(doc)
}

/** 触发浏览器下载。用 a[download] 而不是 window.open，避免被拦弹窗 */
export function saveBlob (blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // 立刻 revoke 会让部分浏览器取消下载，留一点余量
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
