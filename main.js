// =====================================================================
// main.js: 所有动画合集
// 引用：index.html 中 <script src="main.js">
// ===================================================================
// 无任何外部库
// 工具函数 → 数字切换 → 黄色测量框 → 十字光标 → 面板图 → 循环图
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
