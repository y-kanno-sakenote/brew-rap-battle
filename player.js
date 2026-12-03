// 歌詞つきの再生部品。前の版からの変更は2点：
//  1) 歌詞は4バースとも最初から全部出す（前回は歌っているバースだけ＝押すまで3/4が読めなかった）
//  2) 歌っている行が画面の外へ出たら、聞いている人がその前の行を見ていた時だけ真ん中へ送る（自分で上下に動かしている時は追わない）
// 歌っている行が明るくなり、韻の語は歌った瞬間に金色になる。行を押すとそこから。音は押すまで読まない（preload="none"）。

const ICON_PLAY = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>';
const fmt = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const REDUCE = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
let NOW_PLAYING = null;  // 同じ画面で2曲が重ならないように

// rhymes.json＋timeline.json → 行ごとの区切り（voice/lyric_page.py と同じ割り振り）
function buildLines(v) {
  const left = v.rhyme.slice();
  return v.text.map((txt, i) => {
    const lt = v.lines[i], n = txt.replace(/[［］]/g, "").length, segs = [];
    let pos = 0, k = 0;
    txt.split(/(［.*?］)/).forEach(part => {
      const m = part.match(/^［(.*)］$/);
      if (!m) { if (part) { segs.push({ t: part }); pos += part.length; } return; }
      const w = v.rk[i][k++];
      const hi = left.findIndex(x => x[2] === w && x[0] >= lt[0] - 0.5 && x[0] <= lt[1] + 0.5);
      let at;
      if (hi >= 0) { at = left[hi][0]; left.splice(hi, 1); } else at = lt[0] + (lt[1] - lt[0]) * pos / n;
      segs.push({ t: m[1], r: 1, at });
      pos += m[1].length;
    });
    return { s: lt[0], e: lt[1], segs };
  });
}

function mountPlayer(host, song, onWho = () => {}) {
  const verses = song.verses.map(v => ({ ...v, built: buildLines(v) }));
  const flat = [];  // 全バースの行を1列に（次の行の頭まで「歌っている」と見なす）
  verses.forEach(v => v.built.forEach((l, li) => flat.push({ s: l.s, next: (v.built[li + 1]?.s ?? l.e + 0.4) - 0.15 })));

  host.innerHTML = `
    <div class="ctrl">
      <button class="play" type="button" aria-label="再生">${ICON_PLAY}</button>
      <input class="seek" type="range" min="0" max="${song.duration}" step="0.1" value="0" aria-label="再生位置">
      <span class="time">0:00 / ${fmt(song.duration)}</span>
    </div>
    <div class="lyr">${verses.map(v => `
      <section class="vs">
        <p class="who"><img class="face" src="img/faces/${v.char}.png" alt="" width="28" height="28">${NAMES[v.char]}</p>
        ${v.built.map(l => `<p class="ln" tabindex="0">${l.segs.map(s => s.r ? `<span class="r" data-at="${s.at}">${s.t}</span>` : s.t).join("")}</p>`).join("")}
      </section>`).join("")}
    </div>
    <audio preload="none" src="${encodeURI(song.audio)}"></audio>`;

  const au = host.querySelector("audio"), btn = host.querySelector(".play"), bar = host.querySelector(".ctrl"),
        seek = host.querySelector(".seek"), time = host.querySelector(".time"),
        lns = [...host.querySelectorAll(".ln")], rs = [...host.querySelectorAll(".r")];
  let last = -1;  // 最後に歌っていた行

  lns.forEach((el, i) => {
    const go = () => { au.currentTime = Math.max(0, flat[i].s - 0.3); play(); };
    el.onclick = go;
    el.onkeydown = e => { if (e.key === "Enter") go(); };
  });

  const inView = el => { const r = el.getBoundingClientRect(); return r.top >= bar.getBoundingClientRect().bottom && r.bottom <= innerHeight; };

  function tick() {
    const t = au.currentTime;
    let idx = -1;
    flat.forEach((l, i) => {
      const on = t >= l.s - 0.15 && t < l.next;
      lns[i].classList.toggle("now", on);
      lns[i].classList.toggle("past", t >= l.next);
      if (on) idx = i;
    });
    rs.forEach(el => el.classList.toggle("hit", t >= +el.dataset.at - 0.05));
    let who = null;
    verses.forEach(v => { if (t >= v.start - 0.4 && t <= v.end + 0.6) who = v.char; });
    onWho(au.paused ? null : who);
    if (idx >= 0 && idx !== last) {
      if (!au.paused && (last < 0 || inView(lns[last])) && !inView(lns[idx]))
        lns[idx].scrollIntoView({ block: "center", behavior: REDUCE ? "auto" : "smooth" });
      last = idx;
    }
    if (document.activeElement !== seek) seek.value = t;
    time.textContent = fmt(t) + " / " + fmt(song.duration);
  }
  function loop() { tick(); if (!au.paused) requestAnimationFrame(loop); }
  function play() {
    if (NOW_PLAYING && NOW_PLAYING !== au) NOW_PLAYING.pause();
    NOW_PLAYING = au;
    const p = au.play();
    if (p && p.catch) p.catch(() => {});
  }
  au.onplay = () => { btn.innerHTML = ICON_PAUSE; btn.setAttribute("aria-label", "一時停止"); loop(); };
  au.onpause = au.onended = () => { btn.innerHTML = ICON_PLAY; btn.setAttribute("aria-label", "再生"); tick(); };
  au.onseeked = tick;
  btn.onclick = () => au.paused ? play() : au.pause();
  seek.oninput = () => { au.currentTime = +seek.value; tick(); };

  return { stop() { au.pause(); onWho(null); } };
}
