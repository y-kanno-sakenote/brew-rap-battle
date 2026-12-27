// トップの「MC紹介」と画面の名前に使う chars.js を書き出す
// 使い方: node docs/dump_chars.js   （元は tsukuru.html の FIGHTERS と PERSONA。編集したら再実行）
const fs = require('fs');
const dir = __dirname + '/..';
const html = fs.readFileSync(dir + '/tsukuru.html', 'utf8');
const s = {};
new Function('s', html.slice(html.indexOf('<script>') + 8, html.indexOf('// ---- 選択UI ----')) + '\n;Object.assign(s,{FIGHTERS,PERSONA});')(s);
const o = {};
for (const [k, p] of Object.entries(s.PERSONA)) o[k] = { name: s.FIGHTERS[k].name, desc: s.FIGHTERS[k].desc, pride: p.pride, weak: p.weakness, dis: p.dis, res: p.respect };
// 札に出す文だけ、外の人が読める言い方にする（元の設定は歌詞を書かせる指示にも使うので触らない）。元が変わったら止まる
for (const [c, k, a, b] of [
  ['koji', 'pride', '国菌。デンプンを糖に変える糖化の設計者。麹なくして酒なし＝並行複発酵の起点', 'デンプンを糖に変える。麹なくして酒なし'],
  ['koji', 'weak', '温度湿度', '温度と湿度'],
  ['yeast', 'pride', '主役セレビシエ。カプロン酸エチル＝りんご様、二億の同胞で泡立て発酵', '主役。りんごのような香りを出し、二億の同胞と泡を立てる'],
  ['yeast', 'weak', '高アルコール高酸に弱い、麹の糖に依存', '高いアルコールと酸に弱い、麹の糖が頼り'],
  ['toji', 'pride', '温度日数配合', '温度・日数・配合'],
  ['lactic', 'pride', '乳酸でpHを下げ雑菌', '乳酸で雑菌'],
  ['lactic', 'weak', '、主役ではない', ''],
  ['rice', 'weak', '麹酵母人', '麹・酵母・人'],
]) {
  if (o[c][k].split(a).length !== 2) throw new Error(`言い換えの元が見つからない: ${c}.${k} 「${a}」`);
  o[c][k] = o[c][k].replace(a, () => b);
}
fs.writeFileSync(dir + '/chars.js', '/* node docs/dump_chars.js が書き出す（手で編集しない） */\nconst CHARS=' + JSON.stringify(o) + ';\n');
console.log('書き出し完了: chars.js（', Object.keys(o).length, 'キャラ）');
