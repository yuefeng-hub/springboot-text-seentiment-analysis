/**
 * 分析分类注册表 —— 全站唯一的分类元数据来源
 * ---------------------------------------------------------------
 * 系统把「情感分析」按分析对象分成两类，析言台（分析）、存照楼（历史）
 * 、察势堂（统计）三处共用这张表。
 *
 * 数据契约：{ id, name, short, sub, desc, accent, glyph }
 *   id     —— 与后端 sentiment_record.category 取值一一对应，不能改
 *   name   —— 完整名，用于卡片与表头
 *   short  —— 窄屏与标签用简称
 *   sub    —— 古风副题，配合全站皮
 *   desc   —— 一句话说明该分类分析的是什么
 *   accent —— 主题色，**取 CSS 变量名而非十六进制**，换肤时自动跟随
 *   glyph  —— 单字印章
 *
 * 加第三个分类：这里追加一项 + 后端 SentimentCategory 登记常量，
 * 三处页面自动跟上（筛选列、统计标签、分类列都会多一项）。
 */

/** 分类实体：只有这两个会落库 */
export const CATEGORY_LIST = [
  {
    id: 'personal',
    name: '个人情感',
    short: '个人',
    sub: '心迹 · 自我表达',
    desc: '记录心境与日常情绪，看自己这段时间是晴是雨',
    hint: '抒 怀 处 —— 写下此刻的心事，判定这段文字的情感倾向',
    placeholder: '写下此刻的心情，例如：今天终于把拖了很久的事做完了，整个人都松快了。',
    accent: 'var(--jade)',
    glyph: '心'
  },
  {
    id: 'product',
    name: '商品分析',
    short: '商品',
    sub: '品鉴 · 电商评论',
    desc: '研判商品评论的口碑风向，找出好评点与槽点',
    hint: '研 墨 待 书 —— 贴上一条商品评论，判定这条评论的情感倾向',
    placeholder: '粘贴一条商品评论，例如：这个商品质量非常好，物流也很快，强烈推荐！',
    accent: 'var(--gold-1)',
    glyph: '鉴'
  }
]

/** 筛选用：带「全部」的中性项，不落库 */
export const CAT_ALL = {
  id: 'all',
  name: '全部',
  short: '全部',
  sub: '两类合观',
  desc: '不分类别，通览全部分析记录',
  hint: '',
  placeholder: '',
  accent: 'var(--gold-4)',
  glyph: '合'
}

/** 分类筛选列表（全部 + 两类），供存照楼、察势堂使用 */
export const CATEGORY_FILTERS = [CAT_ALL, ...CATEGORY_LIST]

const META = CATEGORY_LIST.reduce((acc, c) => { acc[c.id] = c; return acc }, {})
const ALL_META = { [CAT_ALL.id]: CAT_ALL, ...META }

/** 按 id 取分类元数据；未知 id 回落「全部」，保证 UI 不空白 */
export function categoryMeta(id) {
  return ALL_META[id] || CAT_ALL
}

/** 分类中文名；未知值显示「未分类」，历史脏数据也不会露出英文 */
export function categoryName(id) {
  if (!id) return '未分类'
  const m = META[id]
  return m ? m.name : '未分类'
}

/** 该分类的主题色（CSS 变量名） */
export function categoryAccent(id) {
  return categoryMeta(id).accent
}

export default { CATEGORY_LIST, CATEGORY_FILTERS, CAT_ALL, categoryMeta, categoryName, categoryAccent }
