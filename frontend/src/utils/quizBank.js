/**
 * 观心阁 · 分类自测题库
 *
 * 设计主线：**一个页面 + 多套分类自测**，不要做成一页一套。
 * 各套题的差别只在「题目 / 选项 / 判分方式 / 结果文案」，渲染管线完全共用。
 * 加第三套题只需往 QUIZ_LIST 追加一项，Quiz.vue 不用改。
 * （与 backgrounds.js 的内置布景表、Batch.vue 的 SCENE_LIST 同一约定。）
 *
 * 两种判分方式：
 *   score —— 各题得分求和，落进 levels 区间（心境自测）
 *   tally —— 若干维度分别计数，取最高者为类型（商品喜好自测）
 *
 * 约定：
 *   · 答案存的是**选项索引**，不是分值。取分值时用 questions/options 反查，
 *     这样「统一选项」与「逐题选项」两种模式能共用同一份 answers。
 *   · 颜色一律走 :root 设计令牌，不要写死 hex，否则换肤时要回头洗一遍。
 */

/* ============================================================================
 *  套一 · 心境自测
 *  （原「近期情况情感自测」，题面、选项与档位文案保持不变，仅补 short 短标签）
 * ========================================================================== */

const MOOD_OPTIONS = [
  { label: '完全没有', value: 0 },
  { label: '有几天', value: 1 },
  { label: '一半以上天数', value: 2 },
  { label: '几乎每天', value: 3 }
]

const MOOD_QUESTIONS = [
  { text: '最近两周，你是否感到心情低落、沮丧或没有希望？', short: '心情低落' },
  { text: '你是否对平时感兴趣的事情失去了兴趣或乐趣？', short: '兴趣减退' },
  { text: '你是否感到疲惫、精力不足、做事提不起劲？', short: '精力不足' },
  { text: '你是否入睡困难、易醒或睡眠质量差？', short: '睡眠欠佳' },
  { text: '你是否感到紧张、焦虑或坐立不安？', short: '紧张焦虑' },
  { text: '你是否对未来感到悲观或迷茫？', short: '对将来迷茫' },
  { text: '你是否难以集中注意力、容易走神？', short: '注意力涣散' },
  { text: '你是否容易烦躁、发脾气或没有耐心？', short: '烦躁易怒' },
  { text: '你是否觉得自己没有价值、拖累了别人？', short: '自我价值感低' },
  { text: '你是否感到孤独，缺少可以倾诉的人？', short: '孤独少援' }
]

const MOOD_LEVELS = [
  {
    max: 4,
    headline: '状态良好',
    color: 'var(--jade)',
    desc: '近期你的整体情绪状态良好，请继续保持积极的生活方式。',
    advice: [
      '继续保持规律作息，保证每晚 7-8 小时的充足睡眠。',
      '坚持适量运动，如散步、慢跑或球类，有助于维持好心情。',
      '多与家人朋友交流，保持健康的社交连接，平衡好学习与休息。'
    ]
  },
  {
    max: 9,
    headline: '状态不错，略有波动',
    color: 'var(--jade-dp)',
    desc: '你的整体状态不错，近期可能偶有小情绪波动，这属于正常现象。',
    advice: [
      '保证睡眠质量，减少熬夜，给身体足够的恢复时间。',
      '每周安排 3 次以上中等强度运动，帮助释放压力。',
      '感到疲惫或烦躁时，试着做几次深呼吸或短暂休息，及时自我调节。'
    ]
  },
  {
    max: 14,
    headline: '存在轻度压力',
    color: 'var(--gold-2)',
    desc: '近期你可能存在轻度的压力或情绪困扰，需要适当关注和调节。',
    advice: [
      '主动调整生活节奏：规律作息、减少熬夜、增加户外活动。',
      '找信任的亲友倾诉，或通过写情绪日记的方式梳理感受。',
      '减少无效刷手机时间，给自己设定可完成的小目标，找回掌控感。',
      '如果这种状态持续两周以上仍未缓解，建议考虑寻求专业支持。'
    ]
  },
  {
    max: 19,
    headline: '情绪状态需重点关注',
    color: 'var(--cinnabar)',
    desc: '你的得分提示近期情绪状态波动较明显，可能已对生活产生一定影响，请认真对待。',
    advice: [
      '请重视当前的感受，尽快给自己安排放松和恢复的时间。',
      '与家人、朋友或信任的师长坦诚沟通你的真实感受，不要独自硬扛。',
      '减少高负荷安排，适当降低对自己的要求，接纳情绪的存在。',
      '强烈建议考虑寻求学校心理中心、专业心理咨询的帮助。'
    ]
  },
  {
    max: Infinity,
    headline: '需要重点关注与支持',
    color: 'var(--vermilion)',
    desc: '你的得分提示近期情绪困扰较为明显，请务必重视并尽快采取行动。',
    advice: [
      '请不要独自承受，立即向信任的家人、朋友或师长求助。',
      '建议尽快联系专业心理机构、心理咨询师或医院心理科进行评估和帮助。',
      '如果出现持续情绪低落、失眠加重或任何自我伤害的想法，请务必第一时间寻求专业帮助。',
      '可随时拨打全国心理援助热线 12356（24 小时），获取免费专业的支持。'
    ]
  }
]

const moodQuiz = {
  id: 'mood',
  name: '心境自测',
  paper: '心境',
  cardDesc: '看看最近两周的情绪水位',
  cardMeta: '10 题 · 约 2 分钟',
  sub: '依近期情况自评情绪状态',
  intro: '请根据最近两周的实际情况，选择最符合你的选项',
  icon: 'Sunny',
  tag: '观心',
  accent: 'var(--vermilion)',
  optionMode: 'shared',
  options: MOOD_OPTIONS,
  questions: MOOD_QUESTIONS,
  scoreMode: 'score',
  levels: MOOD_LEVELS,
  concernFrom: 1,
  scaleLabels: ['良好', '一般', '需关注'],
  guideMetric: '五档水位',   // 选卷视图「三卷各有所观」里显示的度量名
  highlightLabel: '近期较明显的感受',
  disclaimer: '本测评仅供一般性情绪自评参考，不构成医疗诊断',
  resultNote:
    '本测评结果仅基于你自选的 10 个问题计算，作为一般性参考，不代表任何医学诊断。' +
    '如果你正经历持续的情绪困扰，请及时与信任的人沟通，并考虑寻求专业心理支持或就医。'
}

/* ============================================================================
 *  套二 · 商品喜好自测
 *  四个倾向维度分别计数，取最高者为「类型」。
 * ========================================================================== */

const GOODS_DIMS = [
  { key: 'real', name: '精算务实', color: 'var(--gold-2)' },
  { key: 'qual', name: '品质安心', color: 'var(--jade)' },
  { key: 'look', name: '颜值主张', color: 'var(--zitan)' },
  { key: 'buzz', name: '口碑跟随', color: 'var(--vermilion)' }
]

const GOODS_QUESTIONS = [
  {
    text: '挑一件日常用品时，你最先看的是？',
    options: [
      { label: '价格划不划算', key: 'real' },
      { label: '用料和做工', key: 'qual' },
      { label: '外观好不好看', key: 'look' },
      { label: '别人的评价', key: 'buzz' }
    ]
  },
  {
    text: '两款商品功能差不多，价格差三成，你会？',
    options: [
      { label: '买便宜的，省下的钱还能干别的', key: 'real' },
      { label: '买贵的，耐用省心', key: 'qual' },
      { label: '买更好看的那款', key: 'look' },
      { label: '看哪款买的人多', key: 'buzz' }
    ]
  },
  {
    text: '商品到手后，最让你心里一沉的是？',
    options: [
      { label: '花了冤枉钱，不值这个价', key: 'real' },
      { label: '细节糙、用料差，不经用', key: 'qual' },
      { label: '实物比图丑，拍照都懒得拍', key: 'look' },
      { label: '评论区都说好，我却踩了雷', key: 'buzz' }
    ]
  },
  {
    text: '什么最容易让你马上下单？',
    options: [
      { label: '限时直降、满减凑单', key: 'real' },
      { label: '老牌子、有质保', key: 'qual' },
      { label: '设计戳中我、颜值高', key: 'look' },
      { label: '博主种草、朋友都在用', key: 'buzz' }
    ]
  },
  {
    text: '一款新品上市，你的第一反应通常是？',
    options: [
      { label: '等等看会不会降价', key: 'real' },
      { label: '看看用的什么材料和工艺', key: 'qual' },
      { label: '先看图，好不好看最重要', key: 'look' },
      { label: '等有人说好再考虑', key: 'buzz' }
    ]
  },
  {
    text: '如果让你给一件商品写评价，你会重点写？',
    options: [
      { label: '性价比怎么样', key: 'real' },
      { label: '质量靠不靠得住', key: 'qual' },
      { label: '实物观感上不上镜', key: 'look' },
      { label: '值不值得大家入手', key: 'buzz' }
    ]
  },
  {
    text: '面对大促，你一般是？',
    options: [
      { label: '提前加购、算好最优凑单', key: 'real' },
      { label: '只买自己认准的老牌子', key: 'qual' },
      { label: '买早就看好、一直舍不得的那件', key: 'look' },
      { label: '翻销量榜和好评榜找爆款', key: 'buzz' }
    ]
  },
  {
    text: '购物车里躺了很久的东西，你最后决定买，通常是因为？',
    options: [
      { label: '终于降价了', key: 'real' },
      { label: '确认品质确实过硬', key: 'qual' },
      { label: '越看越好看', key: 'look' },
      { label: '好评和销量一直很高', key: 'buzz' }
    ]
  },
  {
    text: '你更偏爱的商品风格是？',
    options: [
      { label: '便宜大碗，实用至上', key: 'real' },
      { label: '经典耐看，经久耐用', key: 'qual' },
      { label: '有设计感，与众不同', key: 'look' },
      { label: '人气爆款，大家都在买', key: 'buzz' }
    ]
  },
  {
    text: '如果只能保留一条购物原则，你选？',
    options: [
      { label: '不花冤枉钱', key: 'real' },
      { label: '只买放心的', key: 'qual' },
      { label: '只买喜欢的', key: 'look' },
      { label: '买大家验证过的', key: 'buzz' }
    ]
  }
]

const GOODS_TYPES = {
  real: {
    name: '精算务实型',
    alias: '货比三家的掌账人',
    color: 'var(--gold-2)',
    desc: '你挑东西时心里有杆秤，价格与性价比是第一位的。同样的东西，你总能找到更划算的那一份。',
    focus: ['价格与性价比', '凑单与折扣'],
    advice: [
      '比价是你的长处，但别忘了把时间也算进成本里 —— 省下的十几块钱，可能花掉了你半小时。',
      '低价商品要留意参数是否缩水，先翻差评里有没有提到「与描述不符」。',
      '给自己列一个「不必比价」的清单（纸巾、牙刷这类），把精力留给真正值钱的决定。'
    ]
  },
  qual: {
    name: '品质安心型',
    alias: '为放心多付一点的人',
    color: 'var(--jade)',
    desc: '你愿意为「放心」多付一点。用料、工艺、售后，这些不太显眼的地方，恰恰是你最在意的。',
    focus: ['用料与做工', '售后与质保'],
    advice: [
      '溢价要花在刀刃上：优先给高频使用、长期持有的东西买单。',
      '留意「贵」和「好」并不总是同一件事，下单前看一眼材质与工艺说明。',
      '认准可靠的售后与质保，这往往比一时的低价更值钱。'
    ]
  },
  look: {
    name: '颜值主张型',
    alias: '先看脸再谈别的',
    color: 'var(--zitan)',
    desc: '好看对你是刚需。一件东西如果不够好看，功能再强也难以让你真心喜欢。',
    focus: ['外观与设计', '实物观感'],
    advice: [
      '为设计付费没问题，但建议同时看一眼用料与做工 —— 颜值之外还得耐看。',
      '买家秀和主图差距大的商品，优先看带实拍图的评价。',
      '把「会不会长期喜欢」也算进来，避免一时心动最后变成闲置。'
    ]
  },
  buzz: {
    name: '口碑跟随型',
    alias: '相信多数人的选择',
    color: 'var(--vermilion)',
    desc: '你相信多数人的选择。评价、销量、朋友的推荐，是你判断一件商品值不值得的重要依据。',
    focus: ['评价与销量', '朋友推荐'],
    advice: [
      '热度值得参考，但要留心刷出来的好评 —— 优先看带图长评和差评区。',
      '爆款未必适合你，先对照自己的真实需求，别被氛围推着下单。',
      '把「大家说好」和「我需要」分开判断，能少踩不少坑。'
    ]
  }
}

const goodsQuiz = {
  id: 'goods',
  name: '商品喜好自测',
  paper: '好物',
  cardDesc: '看看你挑东西时，秤偏在哪一头',
  cardMeta: '10 题 · 约 2 分钟',
  sub: '测一测你的购物取向与评价偏好',
  intro: '回想最近几次真实的下单经历，选最接近你的那一项',
  icon: 'ShoppingCart',
  tag: '好物',
  accent: 'var(--gold-2)',
  optionMode: 'perQuestion',
  questions: GOODS_QUESTIONS,
  scoreMode: 'tally',
  dims: GOODS_DIMS,
  types: GOODS_TYPES,
  guideMetric: '四种取向',
  highlightLabel: '你挑东西时最看重',
  // 类型型结果「带去问诊」的句子骨架（见 typeDraft）
  draftLead: '我的购物倾向是',
  draftFocusLabel: '挑东西时最看重',
  draftAsk: '想请你帮我分析一下这种消费心理。',
  disclaimer: '本测评仅供一般性偏好参考，不构成任何消费建议',
  resultNote:
    '本测评结果仅基于你自选的 10 个问题计算，用于了解自己的消费取向，不构成任何消费建议。' +
    '倾向没有好坏之分，了解它，只是为了在下单与写评价时更清楚自己要什么。'
}

/* ============================================================================
 *  套三 · 情绪辨识自测
 *  和本系统的主线（读一段文字里的情绪）互相照应：系统读文本，这套题读「你自己怎么读情绪」。
 *  同样四个维度计次，取最高者为类型。
 * ========================================================================== */

const READ_DIMS = [
  { key: 'read', name: '察言', color: 'var(--zitan)' },
  { key: 'detail', name: '观微', color: 'var(--gold-2)' },
  { key: 'empathy', name: '共情', color: 'var(--jade)' },
  { key: 'steady', name: '自持', color: 'var(--vermilion)' }
]

/* 每题四个选项各指向一个维度 —— 全是「你更可能怎么做」，不设正确答案 */
const READ_QUESTIONS = [
  {
    text: '朋友发来三个字：「行吧，你忙。」你会？',
    options: [
      { label: '这话不对劲，八成是生气了', key: 'read' },
      { label: '回想最近哪句话没说对', key: 'detail' },
      { label: '先安抚一句：这两天确实忙，不是躲你', key: 'empathy' },
      { label: '忙完再说，情绪的事不急在此刻', key: 'steady' }
    ]
  },
  {
    text: '一篇文章读完，你最先记住的是？',
    options: [
      { label: '作者话里还藏着别的意思', key: 'read' },
      { label: '哪一句突然加重了语气', key: 'detail' },
      { label: '读完心里泛起的那种感受', key: 'empathy' },
      { label: '它到底想说明一个什么结论', key: 'steady' }
    ]
  },
  {
    text: '群里有人阴阳怪气地说了句什么，你的第一反应是？',
    options: [
      { label: '听得出这话是冲谁说的', key: 'read' },
      { label: '记得他前几天也是这样', key: 'detail' },
      { label: '想私聊问问他是不是不舒服', key: 'empathy' },
      { label: '不接话，等他自己把话说清楚', key: 'steady' }
    ]
  },
  {
    text: '同事说：「这个方案挺好的，就是……」你会？',
    options: [
      { label: '等着听「就是」后面那句', key: 'read' },
      { label: '注意他刚才语气有没有变', key: 'detail' },
      { label: '先问一句：你是不是有顾虑', key: 'empathy' },
      { label: '记下来，回头自己先改一版', key: 'steady' }
    ]
  },
  {
    text: '一条差评写着「东西还行，就是和描述不太一样」，你怎么读？',
    options: [
      { label: '这是委婉的不满，重点在后半句', key: 'read' },
      { label: '想知道具体差在哪一处', key: 'detail' },
      { label: '会想到买家拆箱时的心情', key: 'empathy' },
      { label: '归到「描述不符」里，按问题处理', key: 'steady' }
    ]
  },
  {
    text: '朋友哭着讲完一件事，你说的第一句话通常是？',
    options: [
      { label: '「你刚才那句，是不是还有前情」', key: 'read' },
      { label: '「先说说细节，我帮你理理」', key: 'detail' },
      { label: '「先别管别的，你现在难受吗」', key: 'empathy' },
      { label: '「先缓一缓，慢慢说」', key: 'steady' }
    ]
  },
  {
    text: '你判断一个人今天状态不好，多半是靠？',
    options: [
      { label: '他说话的方式和平时不一样了', key: 'read' },
      { label: '回消息的速度、坐姿、小动作', key: 'detail' },
      { label: '说不上来，就是能感觉到', key: 'empathy' },
      { label: '他有没有反复提起同一件事', key: 'steady' }
    ]
  },
  {
    text: '看完一部电影，你更想聊的是？',
    options: [
      { label: '台词里那些没明说的暗示', key: 'read' },
      { label: '某个镜头的一个小细节', key: 'detail' },
      { label: '哪个角色最让你放不下', key: 'empathy' },
      { label: '这个故事到底讲了什么', key: 'steady' }
    ]
  },
  {
    text: '别人说完一句话，你常常会？',
    options: [
      { label: '自动在心里补出他没说的部分', key: 'read' },
      { label: '注意到他这次用词和上次的不同', key: 'detail' },
      { label: '先感到他的情绪，再听内容', key: 'empathy' },
      { label: '先分清哪部分是事实、哪部分是感受', key: 'steady' }
    ]
  },
  {
    text: '如果只能改一处，你希望自己在情绪上更擅长？',
    options: [
      { label: '更听得懂话外音', key: 'read' },
      { label: '更留意那些细微的变化', key: 'detail' },
      { label: '更能接住别人的情绪', key: 'empathy' },
      { label: '更不容易被别人的情绪带走', key: 'steady' }
    ]
  }
]

const READ_TYPES = {
  read: {
    name: '察言型',
    alias: '字里行间的读者',
    color: 'var(--zitan)',
    desc: '你读文字往往比读人更准。语序、语气词、标点的变化，在你眼里都是信号 —— '
      + '这和本系统做的事很像：不看结论，看措辞。',
    focus: ['言外之意', '语气与措辞'],
    advice: [
      '你的敏感是长处，但也容易「补」出对方没说过的意思。把推断和原话分开记，能少误会一半。',
      '遇到重要的话，先复述一遍你听到的，确认再回应 —— 你的直觉多半对，但值得验证。',
      '读得出别人的情绪之后，记得也把这套敏锐用在自己身上。'
    ]
  },
  detail: {
    name: '观微型',
    alias: '细节的捕手',
    color: 'var(--gold-2)',
    desc: '你靠细节下判断：回消息的速度、坐姿的变化、前后用词的不同，都被你不声不响地记下。'
      + '别人说不清你怎么知道的，你自己也常说不清。',
    focus: ['细微变化', '前后对照'],
    advice: [
      '细节很可靠，但单点的变化可能只是偶然 —— 多攒几次观察再下结论。',
      '把你注意到的细节说出来，别人往往才知道你一直在意他们。',
      '留意自己是否在过度搜证：不是每一个迟回的消息都和你有关。'
    ]
  },
  empathy: {
    name: '共情型',
    alias: '先接住情绪的人',
    color: 'var(--jade)',
    desc: '你习惯先回应情绪，再谈事情。别人来找你，多半不是要一个答案，是想被听见。'
      + '这份耐心很珍贵，也最容易被消耗。',
    focus: ['情绪优先', '被听见'],
    advice: [
      '先接情绪是你的本能，但也要留一句「你自己怎么想」—— 别把对方的情绪全接到自己身上。',
      '共情不等于同意。你可以理解他的难过，同时不同意他的做法。',
      '给自己留恢复的时间：长期承接别人的情绪，需要有地方把情绪放下来。'
    ]
  },
  steady: {
    name: '自持型',
    alias: '稳得住的人',
    color: 'var(--vermilion)',
    desc: '你不容易被情绪卷走，遇事先分清哪部分是事实、哪部分是感受。'
      + '身边的人慌的时候，往往是你在把节奏拉回来。',
    focus: ['分辨事实', '稳住节奏'],
    advice: [
      '稳是稀缺的能力，但别把「不慌」当成「不必表达」—— 你的感受也值得被说出来。',
      '别人需要的不一定是解决方案。先问一句「你想聊聊，还是想让我出主意」，会省很多力。',
      '给自己也留一个可以不必稳住的场合。'
    ]
  }
}

const readQuiz = {
  id: 'read',
  name: '情绪辨识自测',
  paper: '识心',
  cardDesc: '看看你读不读得出话里的情绪',
  cardMeta: '10 题 · 约 2 分钟',
  sub: '测一测你读情绪的习惯',
  intro: '回想真实发生过的情况，选最像你第一反应的那一项',
  icon: 'View',
  tag: '识心',
  accent: 'var(--jade)',
  optionMode: 'perQuestion',
  questions: READ_QUESTIONS,
  scoreMode: 'tally',
  dims: READ_DIMS,
  types: READ_TYPES,
  guideMetric: '四维习惯',
  highlightLabel: '你读情绪时的长处',
  draftLead: '我在情绪辨识上更像',
  draftFocusLabel: '长处是',
  draftAsk: '想请你陪我想想，这个长处该怎么用，短板又该怎么补。',
  disclaimer: '本测评仅供一般性自我了解参考，不构成心理测量或诊断',
  resultNote:
    '本测评结果仅基于你自选的 10 个问题计算，用于了解自己读情绪的习惯，不构成任何心理测量或诊断。' +
    '四种倾向没有高下之分 —— 敏感的人容易累，稳的人容易显得远，各有各要补的地方。'
}

/* ============================================================================
 *  对外接口
 * ========================================================================== */

export const QUIZ_LIST = [moodQuiz, goodsQuiz, readQuiz]

export function findQuiz(id) {
  return QUIZ_LIST.find(q => q.id === id) || null
}

/** 新建一份空白答卷（长度与题量对齐，未答为 undefined） */
export function emptyAnswers(quiz) {
  return new Array(quiz.questions.length).fill(undefined)
}

/** 某一题该用哪组选项 */
export function optionsOf(quiz, index) {
  if (quiz.optionMode === 'shared') return quiz.options
  const q = quiz.questions[index]
  return (q && q.options) || []
}

/** 判分：按 quiz.scoreMode 分派，返回统一形状的结果对象 */
export function computeResult(quiz, answers) {
  return quiz.scoreMode === 'score'
    ? scoreResult(quiz, answers)
    : tallyResult(quiz, answers)
}

/* ---------- 分数型：求和 → 落区间 ---------- */
function scoreResult(quiz, answers) {
  const perMax = Math.max(...quiz.options.map(o => o.value))
  const maxScore = quiz.questions.length * perMax
  const score = answers.reduce((sum, a, i) => {
    const opt = quiz.options[a]
    return sum + (opt ? opt.value : 0)
  }, 0)

  const level = quiz.levels.find(l => score <= l.max) || quiz.levels[quiz.levels.length - 1]

  // 「较明显的感受」= 得分最高（且高于 concernFrom）的那几题
  const top = answers.reduce((m, a) => Math.max(m, a || 0), 0)
  const highlights = top > quiz.concernFrom
    ? quiz.questions.filter((_, i) => (answers[i] || 0) === top).map(q => q.short)
    : []

  return {
    kind: 'score',
    headline: level.headline,
    color: level.color,
    desc: level.desc,
    advice: level.advice,
    highlights,
    highlightLabel: quiz.highlightLabel,
    score,
    maxScore,
    percent: maxScore ? (score / maxScore) * 100 : 0,
    scaleLabels: quiz.scaleLabels,
    draft: moodDraft(quiz, score, maxScore, level, highlights)
  }
}

function moodDraft(quiz, score, maxScore, level, highlights) {
  let s = `【观心阁 · ${quiz.name}】总分 ${score}/${maxScore}，等级「${level.headline}」。`
  if (highlights.length) s += `较明显的感受是：${highlights.join('、')}。`
  s += '想和你聊聊我最近的状态。'
  return s
}

/* ---------- 计次型：四维计数 → 取最高为类型 ---------- */
function tallyResult(quiz, answers) {
  const counts = {}
  quiz.dims.forEach(d => { counts[d.key] = 0 })
  quiz.questions.forEach((q, i) => {
    const opt = (q.options || [])[answers[i]]
    if (opt && counts[opt.key] !== undefined) counts[opt.key]++
  })

  const ranked = [...quiz.dims].sort((a, b) => {
    const diff = counts[b.key] - counts[a.key]
    if (diff !== 0) return diff
    // ⚠️ 并列时按**本套题**的维度声明顺序兜底，保证结果可复现。
    // 原来这里写死 GOODS_DIM_ORDER —— 只对商品题成立：第二套计次题一旦并列，
    // indexOf 全返回 -1，兜底等于没有（退化成依赖引擎的稳定排序）。
    const order = quiz.dims.map(d => d.key)
    return order.indexOf(a.key) - order.indexOf(b.key)
  })
  const topDim = ranked[0]
  const secondDim = ranked[1]
  const type = quiz.types[topDim.key]
  const tie = counts[secondDim.key] === counts[topDim.key]

  const total = quiz.questions.length
  const dims = quiz.dims.map(d => ({
    key: d.key,
    name: d.name,
    color: d.color,
    count: counts[d.key],
    percent: total ? (counts[d.key] / total) * 100 : 0,
    active: d.key === topDim.key
  }))

  let desc = type.desc
  if (tie) desc += `你身上也带着「${quiz.types[secondDim.key].name}」的影子，两种倾向并行。`

  return {
    kind: 'type',
    headline: type.name,
    alias: type.alias,
    color: type.color,
    desc,
    advice: type.advice,
    highlights: type.focus,
    highlightLabel: quiz.highlightLabel,
    dims,
    draft: typeDraft(quiz, type)
  }
}

/**
 * 类型型结果的「带去问诊」草稿。
 * 原来这个函数叫 goodsDraft，把「购物倾向 / 挑东西时最看重 / 消费心理」焊死在代码里，
 * 加第二套计次题就会发出跟题无关的话。现在句子骨架留在各套题的配置里
 * （draftLead / draftFocusLabel / draftAsk），判分代码不再认识任何一套题的语义。
 */
function typeDraft(quiz, type) {
  const lead = quiz.draftLead || '我的倾向是'
  const focus = quiz.draftFocusLabel || '最看重'
  return `【观心阁 · ${quiz.name}】${lead}「${type.name}」——${type.alias}，`
    + `${focus}${type.focus.join('、')}。`
    + (quiz.draftAsk || '')
}
