/* 初回の言語選択（v327）。

   なぜ要るか：海外は Android が多数派（仏 64%・葡 75〜79%）で、今回 Play に出したので
   日本語以外の人が増える。端末の言語は deviceLang() で当てているが、推定が外れた人の
   逃げ道が無かった。言語切替は設定の奥にあり、事務アプリは購読ゲートが先に開くので、
   読めない画面で購入の判断を迫る形になっていた。

   ここで見張るのは4つ。どれも「書いてあるのに効かない」で静かに壊れるところ。
     (1) 画面があり、各ボタンがその言語自身の表記になっている（読めない言語で選べない事故を防ぐ）
     (2) initUI から実際に呼ばれている ← v315 と同じ死にコード事故を繰り返さない
     (3) 外側タップで閉じない（選ばずに抜けると、読めない言語のまま進んでしまう）
     (4) 事務の購読ゲートより前面に出る（これが逆だと、作った意味が無くなる）
   あわせて、既存の利用者に更新で急に出さないことも見る。

   使い方： node tests/lang-ask.test.js
           node tests/lang-ask.test.js --mutate=boot … initUI からの呼び出しを外す（失敗が正しい）
           node tests/lang-ask.test.js --mutate=overlay … 外側タップで閉じる土台に載せ替える（失敗が正しい）
   build.js の最後からも run() が呼ばれる。 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const BOOT = '  maybeAskLang();';
const SHELL = '<div class="ob-overlay" id="langAskModal">';

// 「function 名前(」から対応する } までを取り出す（中括弧の数だけを数える）
function extractFn(src, name) {
  const head = '\nfunction ' + name + '(';
  const i = src.indexOf(head);
  if (i < 0) return '';
  const open = src.indexOf('{', i);
  let depth = 0;
  for (let j = open; j < src.length; j++) {
    const c = src[j];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return src.slice(i + 1, j + 1); }
  }
  return '';
}

function run(src, opts) {
  opts = opts || {};
  const say = opts.silent ? () => {} : (m) => console.log(m);
  let pass = 0, fail = 0;
  const ok = (c, m) => { if (c) { pass++; if (!opts.quiet) say('  ok   ' + m); } else { fail++; say('  FAIL ' + m); } };

  let index = src || fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // わざと壊す（build.js がこれで「テストが効いているか」を確かめる）
  if (opts.mutate === 'boot') {
    if (index.indexOf(BOOT) < 0) throw new Error('mutate=boot の置き換え先が見つかりません');
    // 置き換え文に関数名を書くと、探している文字列が残ってしまい壊したことにならない
    index = index.replace(BOOT, '  /* 起動時の呼び出しを外した */');
  }
  if (opts.mutate === 'overlay') {
    if (index.indexOf(SHELL) < 0) throw new Error('mutate=overlay の置き換え先が見つかりません');
    index = index.replace(SHELL, '<div class="modal-bg" id="langAskModal">');
  }

  // ───── (1) 画面があり、どの言語の人でも自分の行が読める ─────
  ok(index.indexOf(SHELL) >= 0, '言語選択の画面がある');
  const LABELS = { ja: '日本語', en: 'English', fr: 'Français', pt: 'Português' };
  Object.keys(LABELS).forEach((L) => {
    ok(index.indexOf("onclick=\"chooseLang('" + L + "')\">" + LABELS[L] + '</button>') >= 0,
       L + ': ボタンがその言語自身の表記（' + LABELS[L] + '）で、押すと確定する');
  });

  // 説明文を置かない。まだ言語が決まっていないので、どの言語で書いても読めない人が出る。
  // 見出しの「言語」とボタンの「日本語」以外に、日本語の字が無いことを見る。
  const mi = index.indexOf(SHELL);
  const body = mi < 0 ? '' : index.slice(mi, index.indexOf('</div>\n\n', mi))
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('言語').join('')
    .split('日本語').join('');
  ok(mi >= 0 && !/[぀-ヿ一-鿿]/.test(body),
     '画面に日本語の説明文が無い（読めない人が取り残されない）');

  // ───── (2) 起動時に実際に呼ばれているか（v315 と同じ死にコード事故を防ぐ）─────
  ok(index.indexOf('function maybeAskLang()') >= 0, '判定の関数がある');
  ok(index.indexOf('function chooseLang(') >= 0, '確定の関数がある');
  const initUI = extractFn(index, 'initUI');
  ok(initUI.indexOf('maybeAskLang()') >= 0, 'initUI から maybeAskLang() を呼ぶ（関数があるだけでは動かない）');
  // ナビより先に出す。順が逆だと、読めない言語のチュートリアルが前に出てしまう。
  const iAsk = initUI.indexOf('maybeAskLang()');
  const iOb = initUI.indexOf('maybeStartOnboarding()');
  ok(iAsk >= 0 && iOb >= 0 && iAsk < iOb, '言語選択はチュートリアルより先に呼ぶ');
  ok(extractFn(index, 'maybeStartOnboarding').indexOf('langAskOpen()') >= 0,
     '言語を選ぶまでチュートリアルは待つ');
  ok(extractFn(index, 'chooseLang').indexOf('maybeStartOnboarding()') >= 0,
     '言語を選んだらチュートリアルを呼び直す（待たせたままにしない）');

  // ───── (3) 選ぶ以外の出口を作らない ─────
  // .modal-bg には「外側タップで閉じる」ハンドラが付いている。言語選択をそれに乗せると、
  // 選ばずに抜けられてしまい、読めない言語のまま先へ進める。オンボーディングと同じ
  // .ob-overlay はハンドラの対象外なので、仕組みとして閉じられない。
  ok(index.indexOf('class="modal-bg" id="langAskModal"') < 0,
     '外側タップで閉じる .modal-bg には乗せていない');
  ok(/bg\.addEventListener\('click'/.test(index), '外側タップのハンドラは .modal-bg 側にある（前提の確認）');
  ok(!/ob-overlay[^\n]*addEventListener/.test(index), '.ob-overlay に閉じるハンドラは付いていない');

  // ───── (4) 事務の購読ゲートより前面 ─────
  // これが逆だと、読めない言語の購入画面が前に出て、作った意味が無くなる。
  const zOf = (re) => { const m = index.match(re); return m ? Number(m[1]) : NaN; };
  const zOverlay = zOf(/\.ob-overlay\{[^}]*z-index:(\d+)/);
  const zModal = zOf(/\.modal-bg\{[^}]*z-index:(\d+)/);
  ok(!isNaN(zOverlay) && !isNaN(zModal), '重なり順の指定が両方ある（ob-overlay / modal-bg）');
  ok(zOverlay > zModal,
     '言語選択（' + zOverlay + '）が事務の購読ゲート（' + zModal + '）より前面');

  // ───── (5) 既存の利用者には、更新で急に出さない ─────
  const ask = extractFn(index, 'maybeAskLang');
  [['DB.langChosen', 'すでに自分で選んだ人'],
   ['DB.onboarded', 'チュートリアル済みの人'],
   ['DB.students', '既存データがある人'],
   ["APP_EDITION==='suite'", 'Web版（スイート）']].forEach(([k, who]) => {
    ok(ask.indexOf(k) >= 0, who + 'には出さない（' + k + ' を見ている）');
  });
  // DB.team は「空なら新規」の印にならない。初期値が '柔道チーム' なので、新規でも真になり、
  // 画面が誰にも出なくなる（v327 で実際に踏んだ）。同じ間違いを繰り返さないよう見張る。
  ok(index.indexOf("team:'柔道チーム'") >= 0, 'DB.team の初期値は空ではない（前提の確認）');
  const askCode = ask.replace(/\/\/[^\n]*/g, '');   // 注意書きの中の DB.team を拾わない
  ok(askCode.indexOf('DB.team') < 0, 'DB.team を新規判定に使っていない（初期値が空でないため）');

  // ───── (6) 選んだ言語は端末の言語より優先される ─────
  // setLang が langChosen を立てるので、次回からは推定で上書きされない。
  ok(extractFn(index, 'chooseLang').indexOf('setLang(') >= 0, '確定は setLang を通す（langChosen が立つ）');
  ok(extractFn(index, 'setLang').indexOf('DB.langChosen=true') >= 0, 'setLang が langChosen を立てる');
  // 初回は「変更しました」と言わない（まだ変更ではない）
  ok(/if\(!quiet&&typeof toast==='function'\)/.test(index), '初回の選択ではトーストを出さない');
  ok(extractFn(index, 'chooseLang').indexOf('setLang(L,true)') >= 0, '確定は quiet で呼ぶ');

  say('  lang-ask: ok ' + pass + ' / NG ' + fail);
  return fail === 0;
}

module.exports = { run, mutations: ['boot', 'overlay'] };

if (require.main === module) {
  const m = (process.argv.find((a) => a.startsWith('--mutate=')) || '').split('=')[1];
  process.exit(run(null, { mutate: m }) ? 0 : 1);
}
