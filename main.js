// =====================================================================
// main.js: 所有动画合集
// 引用：index.html 中 <script src="main.js">
// ===================================================================
// 只有 3D 两节用外部库 three.js（index.html 里先从 CDN 读进来），其余都不用库；声音用浏览器自带的 Web Audio
// 工具函数 → 数字切换 → 黄色测量框 → 十字光标 → 面板图 → 循环图 → 声音 → 3D 共用部分 → 3D 组装 → 实时预览 → 节点网络
// ===================================================================

// 循环图数据: config/timeline.json 2026-11-24 ver
// loop：循环长度，秒。
// gains：每个窗的亮度曲线，[秒, 亮度]，0 全黑、1 全亮，直线过渡
//   C：中心窗
//   S：三个沙伊纳窗共用一条。G：三个伽利略窗共用一条。
const DATA = {
  loop: 50,
  gains: {
    C: [
      // 沙伊纳 1611-10-21 大圆图：0–8 秒很暗地亮着，8.4 秒熄灭
      [[0, 0], [1, 0.25], [8, 0.25], [8.4, 0], [50, 0]],
      // 伽利略 38 张图版：8.4 秒起take over，43–44 秒全亮
      [[0, 0], [8, 0], [8.4, 0.6], [36, 0.6], [36.4, 0.8], [42.8, 0.8], [43, 1], [44, 1], [44.4, 0.6], [48.6, 0.6], [49.4, 0], [50, 0]]
    ],
    S: [
      [[0, 0], [1, 0.1], [8, 0.1], [8.4, 0.6], [23, 0.6], [23.4, 0.8], [25, 0.8], [25.4, 0.2], [27, 0.2], [27.4, 0.8], [29, 0.8], [29.4, 0.2], [31, 0.2], [31.4, 0.8], [33, 0.8], [33.4, 0.2], [35, 0.2], [35.4, 0.8], [36, 0.8], [36.4, 0.7], [42.8, 0.7], [43, 1], [44, 1], [44.4, 0.5], [47.6, 0.5], [48, 0], [50, 0]]
    ],
    G: [
      [[0, 0], [15, 0], [15.4, 0.6], [23, 0.6], [23.4, 0.2], [25, 0.2], [25.4, 0.8], [27, 0.8], [27.4, 0.2], [29, 0.2], [29.4, 0.8], [31, 0.8], [31.4, 0.2], [33, 0.2], [33.4, 0.8], [35, 0.8], [35.4, 0.2], [36, 0.2], [36.4, 0.7], [42.8, 0.7], [43, 1], [44, 1], [44.4, 0.3], [45.6, 0.3], [46, 0], [50, 0]]
    ]
  }
};

// RM：访客的系统有没有开"减少动态效果"。开了就是 true，下面的自动播放和画线动画都不运行
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// $('选择器')：找页面上第一个符合的元素，第二个参数从限定的元素里面找
const $ = (s, r) => (r || document).querySelector(s);
// $$('选择器')：找所有符合的元素，返回普通数组，后面可以用 forEach 接
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

/* ---- scramble: unrevealed characters show as outlined boxes ---- */
// ----- 数字切换效果（参考视频里字先变成小方框、再一个个显出来）-----
// scramble(元素, 目标文字)：把元素里的字在约 0.2–0.4 秒内换成目标文字。
// 每一步从左往右多露出几个字，还没露出的字画成空心小方框（样式 .blk）。
function scramble(el, to) {
  // 如果这个元素上一次的切换还没播完，先停掉，免得两个动画抢
  clearInterval(el._s);
  // f 是当前第几步；steps 是一共几步：字越多步数越多，但最少 6 步、最多 14 步
  let f = 0; const steps = Math.min(14, Math.max(6, to.length));
  // 每 26 毫秒走一步
  el._s = setInterval(() => {
    f++;
    // 这一步应该露出前 k 个字
    const k = Math.round(to.length * f / steps);
    // 先放已经露出的部分
    el.textContent = to.slice(0, k);
    // 剩下的字一个一个包进 <span>：空格保持空格，其他字加上 blk 样式，显示成空心方框
    for (const ch of to.slice(k)) {
      const s = document.createElement('span');
      if (ch !== ' ') s.className = 'blk';
      s.textContent = ch; el.appendChild(s);
    }
    // 走完最后一步：停止计时，放上完整的目标文字（去掉那些 span）
    if (f >= steps) { clearInterval(el._s); el.textContent = to; }
  }, 26);
}
// The object 一节：带 data-alt 的数值，鼠标移上去换成另一个单位（英寸、磅等），移开换回来
$$('.v[data-alt]').forEach(v => {
  // 记下原来的文字，移开时换回它
  const base = v.textContent;
  v.addEventListener('pointerenter', () => scramble(v, v.dataset.alt));
  v.addEventListener('pointerleave', () => scramble(v, base));
});
// Log 一节：鼠标移到某一行，左边的日期重新"闪"出来一次（文字不变，只播动画）
$$('.log .row').forEach(r => {
  const d = $('.d', r), base = d.textContent;
  r.addEventListener('pointerenter', () => scramble(d, base));
});

/* ---- measuring box ---- */
// ----- 黄色测量框（参考视频里悬停时出现的虚线框、四角小方块和标签）-----
// meas 是框本身，measTag 是框下面的黄色小标签。它们在页面最底部，平时隐藏
const meas = $('#meas'), measTag = $('b', meas);
// 记住现在框住的是哪个元素，避免同一个元素反复重画
let measEl = null;
// mark(元素)：把测量框套到这个元素外面，并写上标签；mark(null) 就是把框收起来
function mark(el) {
  measEl = el;
  if (!el) { meas.style.display = 'none'; return; }
  // r 是元素在屏幕上的位置和大小；p 是框比元素四周多出来的 4 像素
  const r = el.getBoundingClientRect(), p = 4;
  // 看元素在哪种底色的段落里：黑底用黄色框，浅底用黑色框，保证看得清
  const tone = el.closest('[data-tone]');
  meas.style.setProperty('--mc', tone && tone.dataset.tone === 'ink' ? 'var(--amber)' : 'var(--ink)');
  // 框的位置要加上页面已经滚过的距离（scrollX / scrollY），因为框是按整页定位的
  meas.style.left = (r.left + scrollX - p) + 'px';
  meas.style.top = (r.top + scrollY - p) + 'px';
  meas.style.width = (r.width + 2 * p) + 'px';
  meas.style.height = (r.height + 2 * p) + 'px';
  // 标签文字来自元素的 data-m 属性
  let t = el.dataset.m;
  // 封面四行标题带 data-size：标签后面再加上这一行实际的像素宽高
  if (el.hasAttribute('data-size')) t += ' · ' + Math.round(r.width) + ' × ' + Math.round(r.height) + ' px';
  measTag.textContent = t;
  // 表格里右对齐的数值（class="v"）靠着页面右边，标签放下面会挡住下一行，所以改放在框的左边
  meas.classList.toggle('left', el.classList.contains('v'));
  meas.style.display = 'block';
}
// 鼠标移到任何元素上时：往上找最近的带 data-m 的元素；换了元素才重画框
document.addEventListener('pointerover', e => {
  const el = e.target.closest && e.target.closest('[data-m]');
  if (el !== measEl) mark(el);
});
// 用键盘 Tab 选中带 data-m 的元素（例如面板上的孔）时也套框；离开时收起
document.addEventListener('focusin', e => { const el = e.target.closest('[data-m]'); if (el) mark(el); });
document.addEventListener('focusout', () => mark(null));
// 窗口大小一变，元素位置就变了，旧框会错位，所以直接收起
addEventListener('resize', () => mark(null));

/* ---- crosshair and readout ---- */
// ----- 十字光标和顶上的坐标读数 -----
// hx 横线，vx 竖线，ro 读数小条，panel 是面板线图
const hx = $('#hx'), vx = $('#vx'), ro = $('#ro'), panel = $('#panel');
// pad4(数)：取整后补成 4 位，例如 384 → "0384"，像参考视频里的读数
const pad4 = n => String(Math.max(0, Math.round(n))).padStart(4, '0');
// mm(数)：毫米读数，带正负号、1 位小数、补齐位数，例如 −37.5 → "−037.5"
const mm = n => (n < 0 ? '−' : '+') + Math.abs(n).toFixed(1).padStart(5, '0');
// 鼠标每动一下
addEventListener('pointermove', e => {
  // 手指触摸不显示十字线（手机上没有悬停）
  if (e.pointerType === 'touch') return;
  // 给 body 加 live，CSS 才会把十字线和读数显示出来
  document.body.classList.add('live');
  // 横线移到鼠标的高度，竖线移到鼠标的左右位置
  hx.style.transform = 'translateY(' + e.clientY + 'px)';
  vx.style.transform = 'translateX(' + e.clientX + 'px)';
  let t;
  if (panel && panel.contains(e.target)) {
    // 鼠标在面板图上：把屏幕像素换算成面板上的毫米坐标（SVG 自带的换算矩阵）
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(panel.getScreenCTM().inverse());
    // 显示 X、Y（y 取负号，换回往上为正）和离中心的距离 R，单位毫米
    t = 'X ' + mm(p.x) + '  Y ' + mm(-p.y) + '  R ' + Math.hypot(p.x, p.y).toFixed(1).padStart(5, '0') + '  MM';
  } else {
    // 其他地方：显示鼠标在整页上的像素坐标
    t = 'X ' + pad4(e.pageX) + '  Y ' + pad4(e.pageY);
  }
  ro.textContent = t;
  // 读数条跟着竖线走，但到了右边缘就停住，不跑出屏幕
  ro.style.transform = 'translateX(' + Math.min(e.clientX + 1, innerWidth - ro.offsetWidth - 2) + 'px)';
});
// 鼠标离开整个页面：去掉 live，十字线隐藏
document.documentElement.addEventListener('pointerleave', () => document.body.classList.remove('live'));

/* ---- panel: holes and table rows light each other; outline draws once ---- */
// ----- 面板图：孔和表格行互相点亮；轮廓线第一次出现时自己画出来 -----
// link(孔编号, 开或关)：把所有 data-id 等于这个编号的元素（图上的孔、表格里的行）一起加上或去掉 on
const link = (id, on) => {
  $$('[data-id="' + id + '"]').forEach(n => n.classList.toggle('on', on));
};
// 图上的每个孔、表格的每一行：鼠标移入或键盘选中时点亮，移出或离开时熄灭
$$('#panel .hole, tbody tr[data-id]').forEach(n => {
  n.addEventListener('pointerenter', () => link(n.dataset.id, true));
  n.addEventListener('pointerleave', () => link(n.dataset.id, false));
  n.addEventListener('focus', () => link(n.dataset.id, true));
  n.addEventListener('blur', () => link(n.dataset.id, false));
});
// 画线动画：面板图滚进屏幕、露出 35% 时，给它加上 draw，CSS 就开始画轮廓和孔；只画一次。
// 不加 draw 时线是直接显示的，所以就算这段不运行，图也完整
if (!RM && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { panel.classList.add('draw'); io.disconnect(); }
  }), { threshold: .35 });
  io.observe(panel);
}

/* ---- loop: real brightness curves, scrub with the cursor ---- */
// ----- 循环图：按时间线文件里的真实亮度曲线点亮七个窗；鼠标在时间条上可以拖 -----
// L 循环长度 50 秒；bar 时间条；head 黄色竖线；headt 竖线上的时间标签
const L = DATA.loop, bar = $('#bar'), head = $('#head'), headt = $('#headt');
// gain(曲线, 时间t)：算某条亮度曲线在第 t 秒的亮度。
// 曲线是一串 [秒, 亮度] 点，找到 t 落在哪两个点之间，按直线取中间值（和渲染成片的规则一样）
const gain = (kf, t) => {
  for (let i = 1; i < kf.length; i++) if (t <= kf[i][0]) {
    // 前一个点 (a, x)，后一个点 (b, y)
    const [a, x] = kf[i - 1], [b, y] = kf[i];
    // 两点同一时刻就直接取后一个点；否则按比例插值
    return b === a ? y : x + (y - x) * (t - a) / (b - a);
  }
  // t 超过最后一个点：取最后一个点的亮度
  return kf[kf.length - 1][1];
};
// wins 七个白色圆窗；segs 时间条的五段；phases 右边五个阶段的文字块
const wins = $$('#loopfig .w'), segs = $$('#bar > div[data-a]'), phases = $$('#phases .phase');
// show(t)：把整个循环图切到第 t 秒的样子
function show(t) {
  wins.forEach(w => {
    // 这个窗的亮度：它的几条曲线里取最亮的那个（只有 C 窗有两条，交接时取较亮的）
    const g = Math.max(...DATA.gains[w.dataset.g].map(kf => gain(kf, t)));
    // 亮度直接当透明度用：0 全黑，1 全白
    w.style.opacity = g.toFixed(3);
  });
  // 黄色竖线放在 t/50 的位置
  head.style.left = (t / L * 100) + '%';
  // 时间标签，例如 "T 43.5 s"
  headt.textContent = 'T ' + t.toFixed(1).padStart(4, '0') + ' s';
  // 过了 82%（41 秒）标签改到竖线左边，免得伸出时间条右端
  headt.style.left = t > L * .82 ? 'auto' : '-2px';
  headt.style.right = t > L * .82 ? '0' : 'auto';
  // 告诉读屏软件当前时间
  bar.setAttribute('aria-valuenow', t.toFixed(1));
  // on(块)：t 落在这块的起止秒数之间就加上 on（变黑底）；最后一段包含 50 秒本身
  const on = n => { const a = +n.dataset.a, b = +n.dataset.b; n.classList.toggle('on', t >= a && (t < b || b === L)); };
  segs.forEach(on); phases.forEach(on);
}
// 计时起点：让自动播放从 43.5 秒（七窗全亮）开始；held 表示鼠标正按在/停在时间条上；tNow 当前秒数
let t0 = performance.now() - 43500, held = false, tNow = 43.5;
// at(鼠标事件)：鼠标在时间条上的左右位置换算成秒数，限制在 0 到 50 之间
const at = e => { const r = bar.getBoundingClientRect(); return Math.min(L, Math.max(0, (e.clientX - r.left) / r.width * L)); };
// 鼠标在时间条上移动或按下：暂停自动播放，跳到鼠标所在的秒数
bar.addEventListener('pointermove', e => { held = true; tNow = at(e); show(tNow); });
bar.addEventListener('pointerdown', e => { held = true; tNow = at(e); show(tNow); });
// release：松开后从当前秒数继续自动播放，重设计时起点，让时间接上
const release = () => { held = false; t0 = performance.now() - tNow * 1000; };
// 鼠标离开时间条就继续播放
bar.addEventListener('pointerleave', release);
// 手指触摸：手指抬起时继续播放
bar.addEventListener('pointerup', e => { if (e.pointerType === 'touch') release(); });
// 键盘：选中时间条后按左右方向键，每次退后或前进 0.5 秒，到头会绕回
bar.addEventListener('keydown', e => {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
  e.preventDefault(); tNow = (tNow + d * .5 + L) % L; t0 = performance.now() - tNow * 1000; show(tNow);
});
// 页面一打开先显示第 43.5 秒（七窗全亮），这样就算不播放，截图也是完整的
show(43.5);
// 自动播放：每一帧按真实时间算出当前秒数：对 50 取余，循环并重画；鼠标按住时间条时不动。
// 访客要求减少动效时不自动播放，停在 43.5 秒
if (!RM) (function tick(now) {
  if (!held) { tNow = ((now - t0) / 1000) % L; if (tNow < 0) tNow += L; show(tNow); }
  requestAnimationFrame(tick);
})(performance.now());

/* ---- sound: four layers of coprime length under the 50 s picture loop ---- */
// ----- 声音：四层长度互质的循环（31／37／43／71 秒），压在 50 秒的画面循环下面 -----
// 网页不放成片的母带（45 分钟太大），而是照母带的做法现场合成，结果和母带一样：
//   母带(T) ＝ [ 四层各自从片头连续平铺 × 各自的 50 秒音量走势 ] 相加 × 总音量走势      （T 是成片时间，秒）
// 所以只要四个循环文件，加上下面 SOUND 里的几条走势，用浏览器自带的 Web Audio 就能放出来，不用库。
//
// SOUND 数据：照抄 config/timeline.json 的 audio 部分（时间线 ss-timeline-v03-2026-12-08），改声音时这里跟着改。
//   loop    画面循环长度；film 成片长度（54 个循环 ＝ 2700 秒）
//   pad     每个文件首尾各多带的 1 秒：开头接着这一层的最后 1 秒，结尾接着最前 1 秒。
//           压缩编码在文件两端不准，播放时只循环中间那一段（loopStart–loopEnd），接缝就听不出来
//   master  总音量走势：每个循环开头 0.25 秒淡入、最后 1 秒淡出
//   layers  每层：id、文件、长度（秒）、env＝这一层在 50 秒循环里的音量走势 [秒, 音量]，直线过渡（和 DATA.gains 一个写法）
//     A 伽利略（全右）：15 秒 G 窗亮起时进来；冲突段（23–36 秒）跟着 G 窗一明一暗；44–46 秒退出
//     B 沙伊纳（全左）：一开始轻声，8 秒后正常音量；冲突段跟着 S 窗明暗；44.4–48 秒退出
//     C 低音（居中）：一直在，决定段（36–44 秒）加重一倍
//     D 印刷机录音（立体声）：音量不变
const SOUND = {
  loop: 50, film: 2700, pad: 1,
  master: [[0, 0], [0.25, 1], [49, 1], [50, 0]],
  layers: [
    { id: 'A', file: 'audio/layerA_31s.mp4', seconds: 31,
      env: [[0, 0], [15, 0], [15.4, 0.7], [23, 0.7], [23.4, 0.233333], [25, 0.233333], [25.2667, 0.7], [27.1333, 0.7], [27.4, 0.233333], [29, 0.233333], [29.2667, 0.7], [31.1333, 0.7], [31.4, 0.233333], [33, 0.233333], [33.2667, 0.7], [35.1333, 0.7], [35.4, 0.233333], [36, 0.233333], [36.32, 0.7], [44, 0.7], [46, 0], [50, 0]] },
    { id: 'B', file: 'audio/layerB_37s.mp4', seconds: 37,
      env: [[0, 0], [1, 0.35], [8, 0.35], [8.4, 0.7], [25.1333, 0.7], [25.4, 0.233333], [27, 0.233333], [27.2667, 0.7], [29.1333, 0.7], [29.4, 0.233333], [31, 0.233333], [31.2667, 0.7], [33.1333, 0.7], [33.4, 0.233333], [35, 0.233333], [35.2667, 0.7], [44.4, 0.7], [48, 0], [50, 0]] },
    { id: 'C', file: 'audio/layerC_43s.mp4', seconds: 43,
      env: [[0, 0.4], [36, 0.4], [36.4, 0.8], [44, 0.8], [49, 0.4], [50, 0.4]] },
    { id: 'D', file: 'audio/layerD_71s.mp4', seconds: 71,
      env: [[0, 1], [50, 1]] }
  ]
};
// soundGraph(音频环境, 四个解码好的文件, 起点 t0, 循环数, 从第几秒开始)：把整部声音"排"好。
// 每层一条线：循环播放的声源 → env（按 50 秒走势变音量）→ mute（这一层的开关）→ bus（总音量走势）→ 扬声器。
// 音量走势不是每帧去改，而是一开始就把每个折点按时间排进去（linearRampToValueAtTime＝到那个时刻直线变到那个值），
// 由浏览器的音频线程按采样执行，页面卡顿或切到后台也不会走样。t0 是成片时间 0 对应的音频时钟时刻。
function soundGraph(ctx, bufs, t0, loops, T) {
  T = T || 0;                                      // 从成片的第 T 秒开始放（拖时间条时不是从头）
  const k0 = Math.floor(T / SOUND.loop), tl = T - k0 * SOUND.loop, start = t0 + T;
  // 浏览器不接受"过去"的时刻，所以先算出第 T 秒这一刻该是多大音量，从这里设起，只排它之后的折点
  const sched = (param, keys) => {
    param.setValueAtTime(gain(keys, tl), start);
    for (let k = k0; k < loops; k++) keys.forEach(([s, v], i) => {
      const t = t0 + k * SOUND.loop + s;
      if (t <= start) return;
      // 每个循环的第一个点直接设值，后面的点从前一个点直线变过来
      if (i === 0) param.setValueAtTime(v, t); else param.linearRampToValueAtTime(v, t);
    });
  };
  const bus = ctx.createGain(); bus.connect(ctx.destination);
  sched(bus.gain, SOUND.master);
  const mutes = {}, srcs = [];
  SOUND.layers.forEach(L => {
    const src = ctx.createBufferSource(), env = ctx.createGain(), mute = ctx.createGain();
    // 只循环文件中间那一段：从 pad 秒到 pad＋长度 秒。各层长度不同，所以各转各的，不在画面循环的边界重来
    src.buffer = bufs[L.id]; src.loop = true; src.loopStart = SOUND.pad; src.loopEnd = SOUND.pad + L.seconds;
    sched(env.gain, L.env);
    src.connect(env); env.connect(mute); mute.connect(bus);
    // 第 T 秒时这一层转到了自己的第几秒：T 对它的长度取余
    src.start(start, SOUND.pad + T % L.seconds); src.stop(t0 + loops * SOUND.loop);
    mutes[L.id] = mute; srcs.push(src);
  });
  // kill()：整个拆掉（换位置重排之前用）
  const kill = () => { srcs.forEach(x => { try { x.stop(); } catch (err) {} }); bus.disconnect(); };
  return { bus, mutes, kill };
}
// SND：声音的开关和时钟，Sound 一节和 Preview 一节共用（两处的按钮控制的是同一个声音）。
//   state  off 没开过 / loading 正在读文件 / on 在播 / paused 暂停 / error 读不到
//   time() 现在的成片时间（秒）；没在播也没暂停时是 null
const SND = {
  state: 'off', ctx: null, t0: 0, graph: null, bufs: null, muted: {}, seek() {}, pause() {},
  time() { return this.graph ? Math.min(SOUND.film, Math.max(0, this.ctx.currentTime - this.t0)) : null; }
};
(function () {
  const btns = $$('[data-snd]'), sndt = $('#sndt'), rows = $$('#tracks .trk');
  if (!btns.length) return;
  const LABEL = { off: 'Play sound', loading: 'Loading…', on: 'Pause sound', paused: 'Play sound', error: 'Sound unavailable' };
  const paint = () => btns.forEach(b => { b.textContent = LABEL[SND.state]; b.setAttribute('aria-pressed', String(SND.state === 'on')); b.disabled = SND.state === 'loading' || SND.state === 'error'; });
  // startAt(T)：从成片的第 T 秒开始排一遍（T＝0 是从头）。先拆掉旧的；t0 是"成片 0 秒"对应的音频时钟时刻
  const startAt = T => {
    if (SND.graph) SND.graph.kill();
    SND.t0 = SND.ctx.currentTime + 0.06 - T;              // 留 0.06 秒给浏览器准备
    SND.graph = soundGraph(SND.ctx, SND.bufs, SND.t0, SOUND.film / SOUND.loop, T);
    SOUND.layers.forEach(L => { if (SND.muted[L.id]) SND.graph.mutes[L.id].gain.value = 0; });
  };
  const begin = () => { startAt(0); SND.state = 'on'; paint(); };
  // 给 Preview 的时间条用：seek(T) 跳到成片第 T 秒（在播或暂停时才有意义）；pause() 在播就暂停
  SND.seek = T => { if (SND.state === 'on' || SND.state === 'paused') startAt(Math.min(SOUND.film - 0.1, Math.max(0, T))); };
  SND.pause = () => { if (SND.state === 'on') toggle(); };
  // toggle()：按钮按下。浏览器规定声音必须由访客的一次点击开始，所以音频环境在这里才建
  async function toggle() {
    if (SND.state === 'loading' || SND.state === 'error') return;
    if (SND.state === 'on') { SND.state = 'paused'; paint(); SND.ctx.suspend(); return; }       // 暂停：时钟一起停，回来接着播
    if (SND.state === 'paused') { await SND.ctx.resume(); SND.state = 'on'; paint(); return; }
    try {
      if (!SND.ctx) SND.ctx = new (window.AudioContext || window.webkitAudioContext)();
      SND.ctx.resume();
      if (!SND.bufs) {
        SND.state = 'loading'; paint();
        // 四个文件一起读，读完解码成可以直接播放的波形
        const list = await Promise.all(SOUND.layers.map(async L => {
          const ab = await (await fetch(L.file)).arrayBuffer();
          return [L.id, await new Promise((ok, no) => SND.ctx.decodeAudioData(ab, ok, no))];
        }));
        SND.bufs = Object.fromEntries(list);
      }
      begin();
    } catch (err) { SND.state = 'error'; paint(); }
  }
  btns.forEach(b => b.addEventListener('click', toggle));
  // 每一层那一行是个开关：点一下静音这一层，再点恢复（0.03 秒内渐变，免得"啪"一声）
  rows.forEach(r => {
    const id = r.dataset.layer; if (!id) return;
    r.addEventListener('click', () => {
      SND.muted[id] = !SND.muted[id];
      r.setAttribute('aria-pressed', String(!SND.muted[id]));
      if (SND.graph) SND.graph.mutes[id].gain.setTargetAtTime(SND.muted[id] ? 0 : 1, SND.ctx.currentTime, 0.03);
    });
  });
  // 图：五条轨道（画面＋四层）。每条的方框宽度＝它的长度（71 秒占满一行），竖线在方框里从左走到右再回到左；
  // 五条竖线走得一样快、折返的地方不同，所以彼此越错越开——这就是"互质"看得见的样子。
  // 方框的深浅＝这一层此刻的音量（画面那一条不变），冲突段能看到 A、B 一明一暗。
  const LMAX = 71, ENV = Object.fromEntries(SOUND.layers.map(L => [L.id, L.env]));
  const PHN = $$('#phases .phase').map(n => [+n.dataset.a, +n.dataset.b, $('.row span', n).textContent]);
  rows.forEach(r => { r._len = +r.dataset.len; r._tile = $('.tile', r); r._hd = $('.hd', r); r._lv = $('.lv', r); r._tile.style.width = (r._len / LMAX * 100) + '%'; });
  let last = -1;
  (function frame() {
    let T = SND.time();
    if (T !== null && T >= SOUND.film && SND.state === 'on') { SND.graph.kill(); SND.graph = null; SND.state = 'off'; paint(); T = null; }   // 45 分钟播完，回到开头
    const shown = T === null ? 0 : T;
    if (shown !== last) {
      last = shown;
      const tl = shown % SOUND.loop;
      rows.forEach(r => {
        r._hd.style.left = ((shown % r._len) / LMAX * 100) + '%';
        if (r.dataset.layer) {
          const g = gain(ENV[r.dataset.layer], tl) * gain(SOUND.master, tl);
          r._tile.style.setProperty('--lv', g.toFixed(3));
          r._lv.textContent = g.toFixed(2);
        }
      });
      const mm = Math.floor(shown / 60), ss = (shown % 60).toFixed(1).padStart(4, '0');
      const ph = (PHN.find(p => tl >= p[0] && tl < p[1]) || PHN[PHN.length - 1] || [0, 0, ''])[2];
      sndt.textContent = 'T ' + String(mm).padStart(2, '0') + ':' + ss + '  ·  loop ' + String(Math.min(54, Math.floor(shown / SOUND.loop) + 1)).padStart(2, '0') + ' / 54  ·  ' + ph;
    }
    requestAnimationFrame(frame);
  })();
  paint();
})();

/* ---- 3D: one model, used by the assembly and the preview ---- */
// ----- 3D 共用部分：组装和实时预览两节用同一套零件、材质和灯光 -----
// 零件来自 models.js（木框、内支架、面板、屏幕模组）。2026-12-09 起不再画屏幕托架、挡条和两根销。
// makeModel(画布)：在这块画布上建好渲染器、场景、镜头、拖动转模型的控件和全部零件，都放在装好的位置。
// 没有 three.js、模型数据或 WebGL 时返回 null，调用的一方改显示一行说明文字。
function makeModel(canvas) {
  if (!(window.THREE && window.MODELS && THREE.OrbitControls)) return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (err) { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1.6, 20, 12000);
  // 给金属反光用的小摄影棚：灰盒子、顶上一大块白光、两侧灯条（只用来算反射，不显示）
  (function () {
    const env = new THREE.Scene();
    const basic = c => { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); m.color.convertSRGBToLinear(); return m; };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), basic(0x8a908e)));
    const add = (w, h, c, p, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(c)); m.position.set(...p); m.rotation.set(...r); env.add(m); };
    add(30, 30, 0xffffff, [0, 19, 0], [Math.PI / 2, 0, 0]);
    add(10, 26, 0xfff4e6, [-19, 2, 6], [0, Math.PI / 2, 0]);
    add(8, 20, 0xdfe9f2, [19, 0, 8], [0, -Math.PI / 2, 0]);
    add(26, 8, 0xffffff, [0, 6, 19], [0, Math.PI, 0]);
    add(40, 40, 0x2a2c2b, [0, -19.5, 0], [-Math.PI / 2, 0, 0]);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture;
    pm.dispose();
  })();
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.1); keyLight.position.set(-300, 500, 700); scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6); rim.position.set(400, 300, -700); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3f3d, 0.5));

  // bytes(base64)：把 models.js 里的 base64 字符串变回二进制数组
  const bytes = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  // std(参数)：建一个有质感的材质；颜色按 sRGB 写，这里换成线性；polygonOffset 让边线不和面打架
  const std = o => { const m = new THREE.MeshStandardMaterial(Object.assign({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, o)); m.color.convertSRGBToLinear(); return m; };
  const MAT = {
    frame: std({ color: 0x3d281d, roughness: 0.72, envMapIntensity: 0.6 }),                 // 胡桃木
    inner: std({ color: 0x2b2e2f, roughness: 0.8 }),                                        // 尼龙打印件，深灰
    copper: std({ color: 0xe09460, metalness: 1, roughness: 0.3, envMapIntensity: 1.25 }), // 铜板
    module: std({ color: 0x0b0b0c, roughness: 0.28, envMapIntensity: 0.7 })                // 屏幕模组
  };
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x121211, transparent: true, opacity: 0.45 });
  // solid(零件名, 材质)：从 models.js 读出这个零件，做成"面＋边线"的一组
  const solid = (name, mat) => {
    const m = window.MODELS[name], g = new THREE.BufferGeometry(), eg = new THREE.BufferGeometry(), grp = new THREE.Group();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes(m.p)), 3));
    g.setIndex(new THREE.BufferAttribute(m.wide ? new Uint32Array(bytes(m.i)) : new Uint16Array(bytes(m.i)), 1));
    g.computeVertexNormals();
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes(m.e)), 3));
    grp.add(new THREE.Mesh(g, mat)); grp.add(new THREE.LineSegments(eg, edgeMat));
    return grp;
  };
  const PLACE = window.MODELS_PLACE || {}, P = {};
  P.frame = solid('frame', MAT.frame); scene.add(P.frame);
  // 内支架这一组：内支架和面板，组装第 2 步一起放进木框
  const inner = new THREE.Group();
  P.inner = solid('inner', MAT.inner); P.panel = solid('panel', MAT.copper);
  inner.add(P.inner, P.panel); scene.add(inner);
  // 屏幕这一组：屏幕模组和发光的圆（贴在模组正面，从正面只能透过七个孔看到）
  const back = new THREE.Group();
  P.module = solid('module', MAT.module);
  P.module.position.z = -0.12;                         // 模组往后让 0.12 mm，发光圆才在它正面之前
  const litMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0 });
  const lit = new THREE.Mesh(new THREE.CircleGeometry(PLACE.lit_radius || 88.775, 128), litMat);
  lit.position.z = -(PLACE.panel_back || 16.137) - 0.06;
  back.add(P.module, lit); scene.add(back);
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.09; controls.enablePan = false; controls.enableZoom = false;
  // 手机上手指拖动要用来滚动页面，所以触屏不转模型
  if (matchMedia('(pointer:coarse)').matches) { controls.enabled = false; canvas.style.touchAction = 'pan-y'; }
  return { renderer, scene, camera, controls, P, inner, back, litMat };
}
// 3D 两节共用的小函数
// ease：平滑的 0→1（两头慢中间快），超出 0–1 就停在 0 或 1
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, f) => a + (b - a) * f;
// orbit(镜头, 控件, 水平角, 仰角, 距离, 目标点)：把镜头放到目标点周围的这个方位（角度用度）
function orbit(camera, controls, az, el, d, tx, tz) {
  az *= Math.PI / 180; el *= Math.PI / 180;
  controls.target.set(tx, 0, tz);
  camera.position.set(tx + d * Math.cos(el) * Math.sin(az), d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az));
  camera.lookAt(controls.target);
}

/* ---- assembly: the 3D model put together step by step ---- */
// ----- 组装：3D 模型按下单说明里的顺序一步一步装起来 -----
// 时间单位是"步"：0 到 4。第 k 步占 k−1 到 k 这一段；4 是装好、转到正面、屏幕亮。
(function () {
  const stage = $('#stage'), canvas = $('#gl');
  if (!stage) return;
  const abar = $('#abar'), ahead = $('#ahead'), aheadt = $('#aheadt'), stagero = $('#stagero');
  const asegs = $$('#abar > div[data-a]'), asteps = $$('#asteps .st');
  const N = 4, NAMES = ['Panel', 'Into the frame', 'Display', 'Front'];
  // e(k, t)：第 k 步的零件还没装时是 1，装好以后是 0，装的过程中平滑变化
  const e = (k, t) => 1 - ease(t - (k - 1));

  // ---- 3D 场景（没有 three.js、模型数据或 WebGL 时跳过，只留时间条和文字）----
  const M = makeModel(canvas);
  if (!M) { canvas.hidden = true; $('#fallback').hidden = false; }
  let needs = true, autoCam = true, seen = false;
  if (M) {
    // 屏幕画面：循环第 43.5 秒、七个窗全亮的那一帧
    new THREE.TextureLoader().load('assets/screen.jpg', t => {
      t.encoding = THREE.sRGBEncoding; t.anisotropy = M.renderer.capabilities.getMaxAnisotropy();
      M.litMat.map = t; M.litMat.needsUpdate = true; needs = true;
    });
    // 访客自己转过以后，镜头不再自动走；双击画面恢复自动镜头
    M.controls.addEventListener('start', () => { autoCam = false; });
    M.controls.addEventListener('change', () => { needs = true; });
    canvas.addEventListener('dblclick', () => { autoCam = true; pose(tNowA); });
    // 舞台大小变了：重设画布和镜头比例
    new ResizeObserver(() => {
      const w = stage.clientWidth, h = stage.clientHeight;
      M.renderer.setSize(w, h, false); M.camera.aspect = w / h; M.camera.updateProjectionMatrix();
      if (autoCam) camAt(tNowA); needs = true;
    }).observe(stage);
  }

  // camAt(t)：自动镜头。装的时候从右后上方看（零件都从背面进），第 4 步转到右前方看正面
  function camAt(t) {
    const f = ease(t - 3);
    // 窄屏（竖着的画面）退远一点，免得零件跑出画面
    const d = lerp(1750, 860, f) * Math.max(1, 1.5 / M.camera.aspect);
    orbit(M.camera, M.controls, lerp(145, 22, f), lerp(26, 9, f), d, 90 * e(1, t), -20 - 130 * e(2, t) - 130 * e(3, t));
  }
  // pose(t)：把所有零件摆到第 t 步的位置，同时更新时间条和下面四段文字
  let tNowA = N;
  function pose(t) {
    tNowA = t;
    if (M) {
      M.P.panel.position.x = 360 * e(1, t);               // 第 1 步：面板从 +x 的开口推进槽里
      M.inner.position.z = -280 * e(2, t);                // 第 2 步：内支架连面板从背面放进木框
      M.back.position.z = -520 * e(3, t);                 // 第 3 步：屏幕从背面放进去
      M.litMat.opacity = ease(t - 3);                     // 第 4 步：屏幕亮起来
      if (autoCam) camAt(t);
      needs = true;
    }
    // 时间条上的黄线和标签；现在在第几步
    const k = Math.min(N, Math.floor(t) + 1);
    ahead.style.left = (t / N * 100) + '%';
    aheadt.textContent = k + ' / ' + N;
    aheadt.style.left = t > N * .86 ? 'auto' : '-2px';
    aheadt.style.right = t > N * .86 ? '0' : 'auto';
    abar.setAttribute('aria-valuenow', t.toFixed(2));
    const on = n => { const a = +n.dataset.a, b = +n.dataset.b; n.classList.toggle('on', t >= a && (t < b || b === N)); };
    asegs.forEach(on); asteps.forEach(on);
    stagero.textContent = 'Step ' + k + ' / ' + N + ' · ' + NAMES[k - 1];
  }
  // 自动播放：第一次滚到这里时从 0 装到 4，每步 2.2 秒，装好就停；减少动效时直接显示装好的样子
  const STEP_MS = 2200;
  let playing = false, p0 = 0;
  pose(N);
  const play = () => { if (RM) return; playing = true; p0 = performance.now(); };
  // 时间条：鼠标移动或按下就停止自动播放，跳到鼠标所在的位置
  const atA = ev => { const r = abar.getBoundingClientRect(); return Math.min(N, Math.max(0, (ev.clientX - r.left) / r.width * N)); };
  abar.addEventListener('pointermove', ev => { playing = false; pose(atA(ev)); });
  abar.addEventListener('pointerdown', ev => { playing = false; pose(atA(ev)); });
  // 键盘：左右方向键每次退后或前进四分之一步
  abar.addEventListener('keydown', ev => {
    const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    ev.preventDefault(); playing = false; pose(Math.min(N, Math.max(0, tNowA + d * .25)));
  });
  // 舞台露出一半时：第一次就开始播放；不在屏幕上时不画，省电
  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(en => {
      visible = en.isIntersecting;
      if (visible && !seen) { seen = true; play(); }
      if (visible) needs = true;
    }), { threshold: .5 }).observe(stage);
  }
  // 每一帧：播放中就往前走；转动有惯性要继续更新；有变化才重画
  (function frame(now) {
    if (playing) { const t = (now - p0) / STEP_MS; if (t >= N) { playing = false; pose(N); } else pose(t); }
    if (M && M.controls.update()) needs = true;
    if (M && needs && visible) { M.renderer.render(M.scene, M.camera); needs = false; }
    requestAnimationFrame(frame);
  })(performance.now());
})();

/* ---- preview: the finished work, free to turn, its screen playing the loop ---- */
// ----- 实时预览：装好的作品，可以随便转；屏幕上按真实时间播 TD 渲出来的 50 秒循环 -----
// 屏幕视频 assets/screen-loop.mp4：renders/frames_loop 的 1500 帧（30 fps）缩到 720 × 720 编成的 H.264，循环播放。
(function () {
  const stage = $('#pvstage'), canvas = $('#pvgl');
  if (!stage) return;
  const ro = $('#pvro');
  const M = makeModel(canvas);
  if (!M) { canvas.hidden = true; $('#pvfallback').hidden = false; return; }
  M.litMat.opacity = 1;
  // 视频元素不放进页面，只当贴图用；静音、循环、行内播放，浏览器才允许它自己播
  const video = document.createElement('video');
  video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'auto';
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
  // 先把整个视频读进内存，再交给视频元素。这样不管服务器支不支持"从中间开始读"，都能跳到任意一秒
  // （跟声音对时、停在 43.5 秒都要跳）；读不到时退回直接给地址
  const SRC = 'assets/screen-loop.mp4';
  fetch(SRC).then(r => r.blob()).then(b => { video.src = URL.createObjectURL(b); run(); }).catch(() => { video.src = SRC; run(); });
  const tex = new THREE.VideoTexture(video);
  tex.encoding = THREE.sRGBEncoding;
  M.litMat.map = tex; M.litMat.needsUpdate = true;
  // 减少动效：不自动播放，停在第 43.5 秒（七窗全亮），访客按 Play 才动
  if (RM) video.addEventListener('loadedmetadata', () => { video.currentTime = 43.5; }, { once: true });
  // 五个阶段的起止秒数和名字，直接读 Loop 一节的文字块，改那里这里就跟着变
  const PH = $$('#phases .phase').map(n => [+n.dataset.a, +n.dataset.b, $('.row span', n).textContent]);
  const phaseAt = t => (PH.find(p => t >= p[0] && t < p[1]) || PH[PH.length - 1] || [0, 0, ''])[2];
  // home()：默认视角，右前方稍高一点看正面；窄屏退远一点
  const home = () => orbit(M.camera, M.controls, 22, 9, 860 * Math.max(1, 1.5 / M.camera.aspect), 0, -20);
  canvas.addEventListener('dblclick', home);
  new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    M.renderer.setSize(w, h, false); M.camera.aspect = w / h; M.camera.updateProjectionMatrix();
    home();
  }).observe(stage);
  // 只有舞台在屏幕上时才播放、才画；离开就暂停，省电。
  // held＝访客按了暂停（要求减少动效时一开始就是暂停）；drag＝正按着时间条拖，这时画面停在手指所在的秒数
  let visible = false, held = RM, drag = null;
  const pbtn = $('#pvpause');
  const paintBtn = () => { pbtn.textContent = held ? 'Play' : 'Pause'; pbtn.setAttribute('aria-pressed', String(held)); };
  const run = () => { if (visible && !held && drag === null) { const p = video.play(); if (p && p.catch) p.catch(() => {}); } else video.pause(); };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(en => { visible = en.isIntersecting; run(); }), { threshold: .15 }).observe(stage);
  } else { visible = true; run(); }
  // 暂停按钮：画面停住，声音在播的话一起暂停；再按一次画面继续（声音要自己再点 Play sound）
  pbtn.addEventListener('click', () => { held = !held; if (held) SND.pause(); paintBtn(); run(); });
  paintBtn();

  // ---- 时间条：和 Loop 一节的一样是五段，黄线＝画面现在的秒数；按住拖动可以跳到任意一秒 ----
  const pbar = $('#pvbar'), phead = $('#pvhead'), pheadt = $('#pvheadt'), psegs = $$('#pvbar > div[data-a]');
  const atP = ev => { const r = pbar.getBoundingClientRect(); return Math.min(L - 0.04, Math.max(0, (ev.clientX - r.left) / r.width * L)); };
  // jump(t)：跳到循环的第 t 秒。声音开着（或暂停着）时声音一起跳，留在成片当前的那一个循环里
  const jump = t => {
    const T = SND.time();
    if (T !== null) SND.seek(Math.floor(T / L) * L + t);
    if (video.readyState >= 1) video.currentTime = t;
  };
  pbar.addEventListener('pointerdown', ev => { pbar.setPointerCapture(ev.pointerId); drag = atP(ev); run(); });
  pbar.addEventListener('pointermove', ev => { if (drag !== null) drag = atP(ev); });
  const drop = () => { if (drag === null) return; const t = drag; drag = null; jump(t); run(); };
  pbar.addEventListener('pointerup', drop); pbar.addEventListener('pointercancel', drop);
  // 键盘：左右方向键每次 1 秒（到头绕回），空格＝暂停／继续
  pbar.addEventListener('keydown', ev => {
    if (ev.key === ' ') { ev.preventDefault(); pbtn.click(); return; }
    const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    ev.preventDefault(); jump(((video.currentTime || 0) + d + L) % L);
  });

  // 每一帧：在屏幕上就重画（视频每帧都在变），更新时间条和左上角的秒数、阶段
  let last = '';
  (function frame() {
    if (visible) {
      M.controls.update();
      M.renderer.render(M.scene, M.camera);
      const sndOn = SND.state === 'on';
      // 声音开始播了，画面就不能还停着
      if (sndOn && held) { held = false; paintBtn(); run(); }
      const can = t => video.seekable.length && video.seekable.end(video.seekable.length - 1) >= t && !video.seeking;
      if (drag !== null) {
        // 拖动中：画面跟手指（上一次跳转还没完成时先等一等）
        if (video.readyState >= 1 && can(drag) && Math.abs(video.currentTime - drag) > 0.03) video.currentTime = drag;
      } else if (sndOn && video.readyState >= 2) {
        // 声音在播时，画面跟声音的时钟：成片时间对 50 取余就是画面该在的秒数，差了 0.3 秒以上就把视频拨过去
        // （差值按循环算，49.9 和 0.1 只差 0.2 秒；seekable 是浏览器说"跳得过去"的范围，跳不过去的不跳）
        const want = SND.time() % L, d = Math.abs(video.currentTime - want);
        if (can(want) && Math.min(d, L - d) > 0.3) video.currentTime = want;
      }
      const t = drag !== null ? drag : (video.currentTime || 0);
      const s = t.toFixed(1).padStart(4, '0') + (video.readyState < 2 ? 'l' : held ? 'p' : '');
      if (s !== last) {
        last = s;
        const tt = 'T ' + t.toFixed(1).padStart(4, '0') + ' s';
        ro.textContent = tt + ' · ' + phaseAt(t) + (video.readyState < 2 ? ' · loading' : held ? ' · paused' : '');
        phead.style.left = (t / L * 100) + '%';
        pheadt.textContent = tt;
        pheadt.style.left = t > L * .86 ? 'auto' : '-2px';
        pheadt.style.right = t > L * .86 ? '0' : 'auto';
        pbar.setAttribute('aria-valuenow', t.toFixed(1));
        psegs.forEach(n => n.classList.toggle('on', t >= +n.dataset.a && t < +n.dataset.b));
      }
    }
    requestAnimationFrame(frame);
  })();
})();

/* ---- network: the TouchDesigner network, drawn the way its editor draws it ---- */
// ----- 节点网络：照 TouchDesigner 网络编辑器画；可以平移、缩放、拖节点，点节点看参数，双击 TOP 看画面 -----
// 这里不是真的 TouchDesigner，网页也不运行 .tox。所有内容事先由作品文件夹里的 draft_td_network.py 算好：
//   td/network.js      每个节点的名字、类型、位置、大小、输入、参数，以及 TD 自己的配色（window.TD_NET，下面叫 N）
//   td/node/<名字>.png  每个节点画成 TD 里的样子（节点框、旗标、预览、名字条）
//   td/view/<名字>.png  每个 TOP 在循环第 43.5 秒的输出大图
// 这一段只做三件事：把节点图片和连线摆到位置上；处理鼠标、触屏、键盘；显示参数面板和画面窗口。
// 页面结构（index.html）：一张 <svg id="nedsvg">，里面一个 <g id="cam"> 当"镜头"，平移和缩放都只改它的 transform；
// 镜头里从下到上四层：#links 参数引用的虚线 → #wires 连线 → #tiles 节点图片 → #sel 选中的黄框。
// 两套坐标：网络坐标（节点的 X、Y，镜头里面用）和屏幕坐标（鼠标位置）。屏幕 = 网络 × view.k + (view.x, view.y)。
(function () {
  const ned = $('#ned'), N = window.TD_NET;
  if (!ned || !N) return;
  const svg = $('#nedsvg'), cam = $('#cam'), gW = $('#wires'), gT = $('#tiles'), gL = $('#links'), gS = $('#sel');
  const tip = $('#nedtip'), par = $('#par');
  // el(标签, 属性, 父元素)：新建一个 SVG 元素并挂到父元素下。SVG 元素必须用 createElementNS 带上这个命名空间才画得出来
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  ned.style.background = N.bg;
  // 节点表；每个节点记下现在的位置（TD 的 x、y 是左下角，y 向上；SVG 里 y 向下，所以上边 = −(y + h)）
  const byId = {};
  N.nodes.forEach(n => { n.X = n.x; n.Y = -(n.y + n.h); byId[n.id] = n; });
  // 停靠的 DAT：文件里存的是相对宿主的位置，跟着宿主走；默认收起（TD 里也可以隐藏停靠的节点）
  const docked = N.nodes.filter(n => n.dock);
  const place = n => { if (n.dock) { const h = byId[n.dock]; n.X = h.X + n.x; n.Y = h.Y - n.y; } };
  docked.forEach(place);
  let showDock = false, flow = !RM;
  ned.classList.toggle('flowing', flow);
  $('#nflow').setAttribute('aria-pressed', String(flow));
  // fam(节点)：节点的家族。type 写成 "TOP:glsl" 这样，冒号前是家族（TOP 图像、CHOP 通道、DAT 数据、COMP 组件）
  const fam = n => n.type.split(':')[0];
  // 节点图片：PNG 左右各多出 4 个单位（接口伸出去的部分）
  const PAD = 4;
  N.nodes.forEach(n => {
    n.img = el('image', { href: 'td/node/' + n.id + '.png', width: n.w + 2 * PAD, height: n.h, 'data-id': n.id }, gT);
    if (n.dock) n.img.style.display = 'none';
  });
  // 连线：从上游的输出口到下游的输入口，两头水平出线的三次曲线（TD 的 spline 线）
  const wires = [];
  N.nodes.forEach(n => n.ins.forEach(src => {
    if (!byId[src]) return;
    const w = { a: byId[src], b: n };
    w.hit = el('path', { class: 'whit' }, gW);
    w.p = el('path', { class: 'wire', stroke: N.wire[fam(w.a)] }, gW);
    w.f = el('path', { class: 'wire flow' }, gW);
    w.hit.addEventListener('pointerenter', ev => { w.p.classList.add('hot'); showTip(ev, w.a.id + '  →  ' + w.b.id); });
    w.hit.addEventListener('pointermove', ev => showTip(ev, w.a.id + '  →  ' + w.b.id));
    w.hit.addEventListener('pointerleave', () => { w.p.classList.remove('hot'); tip.hidden = true; });
    wires.push(w);
  }));
  // 灰色虚线：参数跟着别的节点走（cal 的圆跟 guide、window 显示 OUT）；停靠线：宿主到停靠的 DAT
  const links = N.links.map(l => ({ a: byId[l.a], b: byId[l.b], p: el('path', { class: 'lnk', stroke: N.linkline }, gL) }));
  const docks = docked.map(d => ({ a: byId[d.dock], b: d, p: el('path', { class: 'dockl', stroke: N.dockline, style: 'display:none' }, gL) }));
  // outP / inP：节点输出口、输入口在网络里的位置（节点左上角 + 接口在节点里的位置）
  // curve(起点, 终点)：三次贝塞尔曲线。两个控制点分别从起点往右、从终点往左水平伸出 k，所以线两头都是水平出入；
  //   k 取水平距离的一半、最少 30，这样节点挨得很近或者线往回绕时也有一个圆滑的弯
  // mid(节点)：节点框的中心（高度减掉 17 是去掉下面的名字条），虚线从中心连到中心
  const outP = n => [n.X + n.pout[0], n.Y + n.pout[1]];
  const inP = n => [n.X + n.pin[0], n.Y + n.pin[1]];
  const curve = (p, q) => { const k = Math.max(30, Math.abs(q[0] - p[0]) * .5); return `M${p[0]},${p[1]} C${p[0] + k},${p[1]} ${q[0] - k},${q[1]} ${q[0]},${q[1]}`; };
  const mid = n => [n.X + n.w / 2, n.Y + (n.h - 17) / 2];
  // draw()：把所有节点、连线放到现在的位置（拖动节点时每一步都调）
  function draw() {
    N.nodes.forEach(n => { n.img.setAttribute('x', n.X - PAD); n.img.setAttribute('y', n.Y); });
    wires.forEach(w => { const d = curve(outP(w.a), inP(w.b)); w.p.setAttribute('d', d); w.f.setAttribute('d', d); w.hit.setAttribute('d', d); });
    links.forEach(l => { const p = mid(l.a), q = mid(l.b); l.p.setAttribute('d', `M${p[0]},${p[1]} L${q[0]},${q[1]}`); });
    docks.forEach(l => { const p = mid(l.a), q = mid(l.b); l.p.setAttribute('d', `M${p[0]},${p[1]} L${q[0]},${q[1]}`); });
    drawSel();
  }
  // 选中的节点：TD 里是黄框（picked）
  let selId = null;
  function drawSel() {
    gS.innerHTML = '';
    if (!selId) return;
    const n = byId[selId];
    el('rect', { x: n.X - 2, y: n.Y - 2, width: n.w + 4, height: n.h - 17 + 4, fill: 'none', stroke: N.picked, 'stroke-width': 2 }, gS);
  }
  // ---- 镜头：view = 平移 (x, y) 和缩放 k ----
  const view = { x: 0, y: 0, k: .3 };
  const apply = () => cam.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`);
  // home()：把现在看得见的节点全部放进画面（TD 里按 H）
  function home() {
    const vis = N.nodes.filter(n => !n.dock || showDock);
    const x0 = Math.min(...vis.map(n => n.X)) - 20, x1 = Math.max(...vis.map(n => n.X + n.w)) + 20;
    const y0 = Math.min(...vis.map(n => n.Y)) - 20, y1 = Math.max(...vis.map(n => n.Y + n.h)) + 20;
    const W = ned.clientWidth, H = ned.clientHeight - 40;
    view.k = Math.min(W / (x1 - x0), H / (y1 - y0));
    view.x = (W - (x1 - x0) * view.k) / 2 - x0 * view.k;
    view.y = 40 + (H - (y1 - y0) * view.k) / 2 - y0 * view.k;
    apply();
  }
  // zoomAt(倍数, 屏幕上的点)：以这个点为中心缩放，缩放范围 0.1–4 倍
  // 道理：鼠标指着的那个网络上的点，缩放前后要落在屏幕同一个位置 (cx, cy)。
  //   缩放前它离镜头原点的屏幕距离是 cx − view.x，缩放后这段距离变成 f 倍，所以新的 view.x = cx − (cx − view.x) × f，y 同理
  function zoomAt(f, cx, cy) {
    const k = Math.min(4, Math.max(.1, view.k * f)); f = k / view.k;
    view.x = cx - (cx - view.x) * f; view.y = cy - (cy - view.y) * f; view.k = k; apply();
  }
  const local = ev => { const r = svg.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  // 滚轮：按住 Ctrl 或 ⌘（触控板捏合也是这样发过来的）才缩放，不然让页面照常滚动
  svg.addEventListener('wheel', ev => {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault(); const [x, y] = local(ev); zoomAt(Math.exp(-ev.deltaY * .01), x, y);
  }, { passive: false });
  // 拖动：按在节点上就拖节点，按在空白处就平移；两根手指就捏合缩放
  // pts：现在按在屏幕上的每根手指（或鼠标）的位置，按 pointerId 记；有两个就是捏合
  // drag：这一次按下的记录——按在哪个节点上（没有就是空白）、按下时的鼠标位置、镜头位置、节点位置、有没有真的拖动过
  // pinch：捏合时记两指上一次的距离，距离变成几倍就缩放几倍
  const pts = new Map();
  let drag = null, pinch = null;
  svg.addEventListener('pointerdown', ev => {
    ev.preventDefault(); ned.focus({ preventScroll: true }); // 不让双击顺带选中旁边的文字；焦点给网络，H / + / − 键才管用
    svg.setPointerCapture(ev.pointerId);
    pts.set(ev.pointerId, local(ev));
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; drag = null; return;
    }
    const id = ev.target.getAttribute && ev.target.getAttribute('data-id');
    drag = { id, sx: ev.clientX, sy: ev.clientY, moved: false, vx: view.x, vy: view.y };
    if (id) { drag.nx = byId[id].X; drag.ny = byId[id].Y; drag.ox = byId[id].x; drag.oy = byId[id].y; }
    else svg.classList.add('panning');
  });
  svg.addEventListener('pointermove', ev => {
    if (!pts.has(ev.pointerId)) return;
    pts.set(ev.pointerId, local(ev));
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt(d / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch.d = d; return;
    }
    if (!drag) return;
    const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    if (!drag.moved) return;
    if (drag.id) {
      // 拖节点：换算成网络单位；停靠的 DAT 跟着宿主一起走
      const n = byId[drag.id];
      if (n.dock) { n.x = drag.ox + dx / view.k; n.y = drag.oy - dy / view.k; place(n); }
      else { n.X = drag.nx + dx / view.k; n.Y = drag.ny + dy / view.k; docked.forEach(place); }
      draw();
    } else { view.x = drag.vx + dx; view.y = drag.vy + dy; apply(); }
  });
  const up = ev => {
    pts.delete(ev.pointerId);
    if (pts.size < 2) pinch = null;
    if (drag && !drag.moved) {                             // 没动就是点了一下
      select(drag.id);
      // 同一个节点 0.35 秒内点两下＝双击：打开它的画面（TD 里是右键 View...）。
      // 不用 dblclick 事件，因为按下时抓了指针，dblclick 会落在整张 svg 上，认不出是哪个节点
      const now = performance.now();
      if (drag.id && lastTap.id === drag.id && now - lastTap.t < 350) { viewer(drag.id); lastTap.id = null; }
      else { lastTap.id = drag.id; lastTap.t = now; }
    }
    drag = null; svg.classList.remove('panning');
  };
  const lastTap = { id: null, t: 0 };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  // 鼠标移到节点上：它的进出连线变黄，旁边写名字和类型
  gT.addEventListener('pointerover', ev => {
    const id = ev.target.getAttribute('data-id'); if (!id || drag) return;
    wires.forEach(w => w.p.classList.toggle('hot', w.a.id === id || w.b.id === id));
    showTip(ev, id + '   ' + byId[id].type.replace(':', ' '));
  });
  gT.addEventListener('pointerout', () => { wires.forEach(w => w.p.classList.remove('hot')); tip.hidden = true; });
  function showTip(ev, text) {
    if (drag && drag.moved) return;
    const [x, y] = local(ev); tip.textContent = text; tip.hidden = false;
    tip.style.left = Math.min(x + 12, ned.clientWidth - tip.offsetWidth - 4) + 'px'; tip.style.top = (y + 14) + 'px';
  }
  // ---- 参数面板 ----
  // select(节点名)：选中一个节点，画黄框，右边面板列出它的参数；select(null) 取消选中、收起面板。
  // 每条参数在 network.js 里是 [显示名, 参数名, 值, 表达式, 是否引擎写的]：
  //   显示名来自 TD 的参数帮助文件（例如 radiusx 显示成 Radius），鼠标停在上面能看到原来的参数名；
  //   有表达式就在值下面用蓝字写出来；引擎（engine 这个 DAT 里的 Python）在 43.5 秒写进去的值，前面标 "engine, 43.5 s"
  const FAMCOL = { TOP: N.wire.TOP, CHOP: N.wire.CHOP, DAT: N.wire.DAT, COMP: N.wire.COMP };
  function select(id) {
    selId = id; drawSel();
    if (!id) { par.hidden = true; return; }
    const n = byId[id], [f, t] = n.type.split(':');
    $('#parfam').textContent = f; $('#parfam').style.background = FAMCOL[f];
    $('#partype').textContent = t;
    $('#parname').textContent = n.id + (n.dock ? '   (docked on ' + n.dock + ')' : '');
    const rows = $('#parrows'); rows.innerHTML = '';
    if (!n.params.length) rows.innerHTML = '<div class="prow"><span class="l"></span><span class="v">all parameters at their defaults</span></div>';
    n.params.forEach(([lab, key, val, ex, eng]) => {
      const r = document.createElement('div'); r.className = 'prow';
      const l = document.createElement('span'); l.className = 'l'; l.textContent = lab; l.title = key;
      const v = document.createElement('span'); v.className = 'v';
      v.textContent = val;
      if (ex) { const i = document.createElement('i'); i.textContent = ex; v.appendChild(i); }
      if (eng) { const e = document.createElement('em'); e.textContent = 'engine, ' + N.t + ' s'; v.prepend(e); }
      r.append(l, v); rows.appendChild(r);
    });
    $('#parview').hidden = !n.view;
    $('#parcard').hidden = !(window.TD_NODES || []).some(c => c.id === id);
    par.hidden = false;
    clearTimeout(revealT); revealT = setTimeout(() => reveal(n), 380);   // 等一等再挪，免得双击的第二下落空
  }
  let revealT = 0;
  // reveal(节点)：参数面板盖住了选中的节点时，把画面往左平移，让节点露在面板左边
  function reveal(n) {
    const free = par.offsetLeft - 16;                       // 面板左边还空着的宽度
    if (free < 120) return;                                 // 窄屏面板几乎占满，就不挪
    const sx0 = view.x + n.X * view.k, sx1 = view.x + (n.X + n.w) * view.k;
    if (sx1 <= free && sx0 >= 0) return;
    view.x += free / 2 - (sx0 + sx1) / 2; apply();
  }
  $('#parx').addEventListener('click', () => select(null));
  $('#parview').addEventListener('click', () => viewer(selId));
  $('#parcard').addEventListener('click', () => { const c = (window.TD_NODES || []).findIndex(c => c.id === selId); if (c >= 0) openCard(c); });
  // ---- 画面窗口：这个 TOP 在 43.5 秒的输出 ----
  function viewer(id) {
    if (!byId[id] || !byId[id].view) return;
    $('#fvname').textContent = id + '   ' + N.t + ' s';
    $('#fvimg').src = 'td/view/' + id + '.png'; $('#fvimg').alt = 'Output of ' + id + ' at ' + N.t + ' s';
    $('#fv').hidden = false;
  }
  $('#fvx').addEventListener('click', () => { $('#fv').hidden = true; });
  // ---- 工具条 ----
  $('#nhome').addEventListener('click', home);
  $('#nin').addEventListener('click', () => zoomAt(1.25, ned.clientWidth / 2, ned.clientHeight / 2));
  $('#nout').addEventListener('click', () => zoomAt(.8, ned.clientWidth / 2, ned.clientHeight / 2));
  const toggle = (btn, on) => { btn.setAttribute('aria-pressed', String(on)); };
  $('#nlinks').addEventListener('click', e => { const on = ned.classList.toggle('nolinks'); toggle(e.currentTarget, !on); });
  $('#nflow').addEventListener('click', e => { flow = !flow; ned.classList.toggle('flowing', flow); toggle(e.currentTarget, flow); });
  $('#ndock').addEventListener('click', e => {
    showDock = !showDock; toggle(e.currentTarget, showDock);
    docked.forEach(n => { n.img.style.display = showDock ? '' : 'none'; });
    docks.forEach(l => { l.p.style.display = showDock ? '' : 'none'; });
    if (!showDock && selId && byId[selId].dock) select(null);
  });
  // 键盘：先点一下编辑器，再按 H 回到全图，+ / − 缩放，Esc 关掉面板
  ned.tabIndex = 0;
  ned.addEventListener('keydown', ev => {
    if (ev.key === 'h' || ev.key === 'H') home();
    else if (ev.key === '+' || ev.key === '=') zoomAt(1.25, ned.clientWidth / 2, ned.clientHeight / 2);
    else if (ev.key === '-') zoomAt(.8, ned.clientWidth / 2, ned.clientHeight / 2);
    else if (ev.key === 'Escape') { select(null); $('#fv').hidden = true; }
    else return;
    ev.preventDefault();
  });
  draw(); home();
  // 编辑器大小变了（窗口缩放）就重新放回全图
  new ResizeObserver(() => home()).observe(ned);

  // ---- 卡片大图：参数面板里的 Card 按钮打开之前画的瑞士风格卡片，左右键翻页 ----
  const lb = $('#lb'), lbimg = $('#lbimg'), lbcap = $('#lbcap'), cards = window.TD_NODES || [];
  let cur = 0;
  function openCard(i) {
    cur = (i + cards.length) % cards.length;
    const c = cards[cur];
    lbimg.src = 'td/' + c.id + '.png'; lbimg.alt = c.id + ': ' + c.role;
    lbcap.textContent = String(c.n).padStart(3, '0') + ' / ' + cards.length + '  ' + c.id;
    if (!lb.open) lb.showModal();
  }
  $('#lbprev').addEventListener('click', () => openCard(cur - 1));
  $('#lbnext').addEventListener('click', () => openCard(cur + 1));
  $('#lbclose').addEventListener('click', () => lb.close());
  lb.addEventListener('click', ev => { if (ev.target === lb) lb.close(); });
  lb.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight') { ev.preventDefault(); openCard(cur + 1); }
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); openCard(cur - 1); }
  });
})();
