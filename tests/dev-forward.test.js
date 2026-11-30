/* dev-fwd.html（開発用の転送ページ）の見張り。

   これは何か：
     事務アプリから「文字」で届いた予定表を、道場主が送ったのと同じ LINE カードに
     包み直して転送するための、開発者本人用のページ。ストアには出さない。

   なぜ見張りが要るのか：
     このページは事務アプリ（index.html）と share-liff.html・s.html の「約束ごと」に
     ぶら下がっているだけで、アプリ本体からは一度も呼ばれない。
     つまり本体を直しても、このページが取り残されたことに誰も気づけない。
     気づかないまま使うと、送ったカードが受け取る側で開けない。

   ここで見張る「壊れたら気づけないこと」：

   (1) 飛び先・LIFFのID・暗号の繰り返し回数が、事務アプリと同じであること。
       1つでもずれると、受け取った人は合言葉を知っていても開けない。

   (2) カードに渡す項目（u / t / ym / c / g）が ssSendCard と同じ並びであること。
       share-liff.html はこの名前で読むので、変えると送り主が「道場」になったり
       件数が 0 件になったりする。

   (3) 送り主を、貼られた文字から読んだものにしていること。
       ここを固定値にすると、選手アプリ側の置き換えが
       「同じ送り主 × 同じ月 × 同じ対象」で一致しなくなり、
       あとから事務アプリが修正版を送っても上書きされず、予定が二重になる。

   (4) 貼られた文字を書き換えずに包んでいること。
       各予定に付いている送り元のIDで照合しているので、1文字でも触ると紐付きが切れる。

   (5) 包んだものを s.html が実際に開けること（実際に暗号の往復をさせる）。

   (6) 検索に載せない印が付いていること。
       judo の Pages は公開サイトなので、これが無いと検索結果に出てしまう。

   (7) 製品のアプリから参照されていないこと（＝ストアに出ない）。

   使い方： node tests/dev-forward.test.js
           node tests/dev-forward.test.js --mutate=liffid … LIFFのIDをずらす（失敗するのが正しい）
           node tests/dev-forward.test.js --mutate=iter   … 繰り返し回数をずらす（失敗するのが正しい）
           node tests/dev-forward.test.js --mutate=sender … 送り主を固定値にする（失敗するのが正しい）
           node tests/dev-forward.test.js --mutate=noindex … 検索よけを外す（失敗するのが正しい）
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const SENDER_PARAM = "+ '&t=' + encodeURIComponent(cur.sender)";
const NOINDEX = '<meta name="robots" content="noindex,nofollow">';
/* LINEを開く2つのボタン。どちらが主かは入れ替わることがあるので（2026-11-28 に
   line:// を主にした）、id と class の組み合わせではなく「本物の <a> が2つある」
   ことだけを見る。 */
const ANCHOR_RE = /<a class="btn [a-z ]*off" id="go(?:Liff|Scheme)" role="button">/g;
const ANCHOR_ONE = '<a class="btn go off" id="goScheme" role="button">';
const NOREADY = '  if(!ready) return;';
const PREBUILD = 'timer = setTimeout(build, 250);';
const STASH = ["goScheme.addEventListener('click', stash);",
               "goLiff.addEventListener('click', stash);"];

/* 事務アプリの schedShareText が作るのと同じ形。道場名も合言葉も作り物を使う。 */
const SAMPLE = [
  '【My柔道 予定表】',
  'ひとこと｜年末は29日まで',
  '送り主｜みどり柔道クラブ',
  '月｜2026-12',
  '件数｜3',
  '--- 予定 ---',
  '05｜練習｜｜18:00｜本道場｜｜｜s-aaa111',
  '13｜大会｜県新人戦｜09:00｜県立武道館｜ゼッケン持参｜M｜s-bbb222｜山田太郎・佐藤花子',
  '20｜練習｜｜18:00｜本道場｜｜｜s-ccc333',
].join('\n');
const SAMPLE_PASS = 'testpass1234';

/* ファイルから本物のコードを切り出す。書き写すと、ずれても気づけないため。 */
function carve(src, from, to, label) {
  const i = src.indexOf(from), j = src.indexOf(to);
  if (i < 0 || j < 0 || j <= i) throw new Error('切り出せません: ' + label);
  return src.slice(i, j);
}

async function run(src, opts) {
  opts = opts || {};
  const say = (m) => { if (!opts.quiet) console.log(m); };
  let pass = 0, fail = 0;
  const ok = (cond, label) => {
    if (cond) { pass++; return; }
    fail++;
    if (!opts.silent) console.error('  NG: ' + label);
  };

  const index = src || fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const sPage = fs.readFileSync(path.join(ROOT, 's.html'), 'utf8');
  const liffPage = fs.readFileSync(path.join(ROOT, 'share-liff.html'), 'utf8');
  let dev = fs.readFileSync(path.join(ROOT, 'dev-fwd.html'), 'utf8');

  if (opts.mutate === 'liffid') {
    const m = dev.match(/var LIFF_SHARE_ID = '([^']+)';/);
    if (!m) throw new Error('mutate=liffid の置き換え先が見つかりません');
    dev = dev.replace(m[0], "var LIFF_SHARE_ID = '9999999999-xxxxxxxx';");
  }
  if (opts.mutate === 'iter') {
    if (dev.indexOf('var SHARE_ITER = 200000;') < 0) throw new Error('mutate=iter の置き換え先が見つかりません');
    dev = dev.replace('var SHARE_ITER = 200000;', 'var SHARE_ITER = 1000;');
  }
  if (opts.mutate === 'sender') {
    if (dev.indexOf(SENDER_PARAM) < 0) throw new Error('mutate=sender の置き換え先が見つかりません');
    // 送り主を固定値にする（＝あとから事務アプリが送っても上書きされなくなる）
    dev = dev.replace(SENDER_PARAM, "+ '&t=' + encodeURIComponent('道場')");
  }
  if (opts.mutate === 'noindex') {
    if (dev.indexOf(NOINDEX) < 0) throw new Error('mutate=noindex の置き換え先が見つかりません');
    dev = dev.replace(NOINDEX, '');
  }
  if (opts.mutate === 'anchor') {
    if (dev.indexOf(ANCHOR_ONE) < 0) throw new Error('mutate=anchor の置き換え先が見つかりません');
    // <a href> をやめて <button> に戻す（＝iOS でユニバーサルリンクが効かなくなる）
    dev = dev.replace(ANCHOR_ONE, '<button class="btn go off" id="goScheme">');
  }
  if (opts.mutate === 'stash') {
    if (dev.indexOf(STASH[1]) < 0) throw new Error('mutate=stash の置き換え先が見つかりません');
    // 片方のボタンだけクリップボードに写すのをやめる
    // （2026-11-28 に実機で踏んだ。https 側で開くと「予定が見つかりませんでした」で止まる）
    dev = dev.replace(STASH[1], '');
  }
  if (opts.mutate === 'jsnav') {
    if (dev.split(NOREADY).length !== 2) throw new Error('mutate=jsnav の置き換え先が見つかりません');
    // JS でページを移動させる（＝LINE 公式が「効かない」と言っている書き方）
    dev = dev.replace(NOREADY, NOREADY + '\n  location.href = ready.liff;');
  }
  if (opts.mutate === 'prebuild') {
    if (dev.indexOf(PREBUILD) < 0) throw new Error('mutate=prebuild の置き換え先が見つかりません');
    // 先に作っておくのをやめる（＝押した時点で用意が無く、指の資格も切れる）
    dev = dev.replace(PREBUILD, '');
  }

  /* (1) 事務アプリと同じ設定か ------------------------------------------- */
  const pick = (s, re, label) => {
    const m = s.match(re);
    if (!m) { fail++; if (!opts.silent) console.error('  NG: ' + label + ' が読み取れません'); return null; }
    return m[1];
  };
  const devPage = pick(dev, /var SHARE_PAGE = '([^']+)';/, 'dev-fwd の SHARE_PAGE');
  const idxPage = pick(index, /const SHARE_PAGE='([^']+)';/, '事務アプリの SHARE_PAGE');
  const devLiff = pick(dev, /var LIFF_SHARE_ID = '([^']+)';/, 'dev-fwd の LIFF_SHARE_ID');
  const idxLiff = pick(index, /const LIFF_SHARE_ID='([^']+)';/, '事務アプリの LIFF_SHARE_ID');
  const devIter = pick(dev, /var SHARE_ITER = (\d+);/, 'dev-fwd の SHARE_ITER');
  const idxIter = pick(index, /const SHARE_ITER=(\d+);/, '事務アプリの SHARE_ITER');
  const sIter = pick(sPage, /iterations:\s*(\d+)/, 's.html の繰り返し回数');

  const liffOwn = pick(liffPage, /var LIFF_ID = '([^']+)';/, 'share-liff.html の LIFF_ID');

  ok(devPage && devPage === idxPage, '飛び先（s.html）が事務アプリと同じ');
  ok(devLiff && devLiff === idxLiff, 'LIFF の ID が事務アプリと同じ');
  ok(devIter && devIter === idxIter, '暗号の繰り返し回数が事務アプリと同じ');
  ok(devIter && devIter === sIter, '暗号の繰り返し回数が s.html と同じ');
  /* いちばん効くのはこれ。事務アプリではなく、実際に開く先（LIFFの登録ページ）と
     突き合わせる。事務アプリ側を直し忘れても、ここがずれていれば必ず気づける。 */
  ok(devLiff && devLiff === liffOwn, 'LIFF の ID が share-liff.html（実際の飛び先）と同じ');

  /* (2) カードに渡す項目が ssSendCard と同じか ---------------------------- */
  const params = (s) => {
    const m = s.match(/'u=' *\+[\s\S]{0,400}?;/) || s.match(/'u='\+[\s\S]{0,400}?;/);
    if (!m) return null;
    return (m[0].match(/&(\w+)=/g) || []).map((x) => x.slice(1, -1));
  };
  const devParams = params(dev), idxParams = params(index);
  ok(devParams && idxParams && devParams.join(',') === idxParams.join(','),
     'カードに渡す項目と並びが ssSendCard と同じ（' + (devParams || []).join('/') + '）');
  ok(dev.indexOf("'https://liff.line.me/' + LIFF_SHARE_ID + '#' + q") >= 0,
     '予定の中身は # で渡している（LINE にも GitHub にも暗号文が渡らない）');

  /* (3) 送り主は、貼られた文字から読んだもの ------------------------------ */
  ok(dev.indexOf(SENDER_PARAM) >= 0,
     '送り主は文字から読んだものを渡している（固定値ではない）');
  ok(/sender = line\.slice\(4\)\.trim\(\)/.test(dev),
     '「送り主｜…」の行から送り主を読んでいる');

  /* (4) 貼られた文字は書き換えない ---------------------------------------- */
  ok(dev.indexOf('cur = {text:text,') >= 0,
     '切り出した文字をそのまま持っている');
  ok(/seal\(cur\.text, pass\)/.test(dev) && /encodeURIComponent\(cur\.text\)/.test(dev),
     '包むときも包まないときも、文字をそのまま渡している');
  ok(dev.indexOf('送り主｜') >= 0 && !/L\.push\('送り主｜'/.test(dev),
     '予定表の文字を組み立て直していない（読むだけ）');

  /* (5) 包んだものを s.html が実際に開けるか ------------------------------ */
  const head = 'var window = globalThis; var SHARE_ITER = ' + devIter + ';\n';
  const sealApi = new Function(
    head + carve(dev, 'function cryptoOk()', '/* ---- s.html のURLを組む ----', '包む側')
    + '; return {seal: seal};')();
  const openApi = new Function(
    carve(sPage, 'function b64uToBytes(', '// ---- アプリへ飛ばす', '開く側')
    + '; return {openSealed: openSealed};')();

  let back = null, blob = null;
  try {
    blob = await sealApi.seal(SAMPLE, SAMPLE_PASS);
    back = await openApi.openSealed(blob, SAMPLE_PASS);
  } catch (e) {
    if (!opts.silent) console.error('  （包む／開くで例外: ' + e.message + '）');
  }
  ok(blob !== null && /^[ez]/.test(blob) && blob.split('.').length === 3,
     '包んだものの形が s.html の読める形');
  ok(back === SAMPLE,
     '★ s.html が開いた中身が、貼った文字と1文字も違わない');

  let rejected = false;
  if (blob) { try { await openApi.openSealed(blob, 'chigau-aikotoba'); } catch (e) { rejected = true; } }
  ok(rejected, '違う合言葉では開けない');

  /* 読み取り側（送り主・月・件数）---------------------------------------- */
  const parseApi = new Function(
    carve(dev, 'function cut(raw)', '/* ---- 読み取り結果を出す ----', '読み取り側')
    + '; return {cut: cut, parseText: parseText};')();
  const p = parseApi.parseText(parseApi.cut(SAMPLE));
  ok(p.sender === 'みどり柔道クラブ', '送り主を読めている');
  ok(p.ym === '2026-12', '月を読めている');
  ok(p.count === 3 && p.declared === 3, '件数が、数えた数と申告で一致している');
  ok(p.msg === '年末は29日まで', 'ひとことを読めている');

  // LINE の転送で前後に文字が付いても、本文はそのまま
  const dirty = 'みどり柔道クラブさんがメッセージを送信しました\n\n' + SAMPLE + '\n';
  ok(parseApi.cut(dirty) === SAMPLE, '前に付いた余計な文字だけを落とす');

  // 1日だけ直す形（月｜YYYY-MM-DD）は、カードの表示だけ月に丸める
  const dayPatch = SAMPLE.replace('月｜2026-12', '月｜2026-12-13');
  ok(parseApi.parseText(parseApi.cut(dayPatch)).ym === '2026-12',
     '差分の形でも、カードの表示用は月までに丸める');
  ok(parseApi.cut(dayPatch).indexOf('月｜2026-12-13') >= 0,
     '包む中身のほうは差分の形のまま（受け取る側の差分取り込みを壊さない）');

  /* (8) LINE の開き方 ------------------------------------------------------
     実機でつまずいた（2026-11-28）。<button> + window.open だと、iOS では
     ユニバーサルリンクが効かず LINE が開かない。LINE 公式も
     「JavaScript による自動リダイレクトではなく、ユーザーのタップで開始する」
     と明記している。share-liff.html が同じ理由で同じ形にしてある。
     さらに、包むのに時間がかかるため、押してから作っていると
     「指で押した直後」の資格が切れてページ移動もコピーも拒まれる。 */
  ok((dev.match(ANCHOR_RE) || []).length === 2,
     'LINEを開く2つのボタンが、どちらも本物の <a href>（<button> + JS ではない）');
  /* 2026-11-28 に実機で踏んだ。line:// も https も、LINE へ渡るときに # が残る
     保証が無い。片方だけクリップボードに写していると、そちらで開いたときに
     share-liff.html が「予定が見つかりませんでした」で止まり、相手を選べない。 */
  ok(STASH.every((l) => dev.indexOf(l) >= 0),
     '2つのボタンとも、押した時点で予定をクリップボードへ写す');
  ok(!/window\.open\(/.test(dev),
     'window.open を使っていない（iOS で塞がれる）');
  ok(!/location\.href\s*=/.test(dev),
     'JS でページを移動させていない（ユニバーサルリンクが効かなくなる）');
  ok(dev.indexOf("a.setAttribute('href'") >= 0,
     '用意ができたら href を入れて押せるようにしている');
  ok(dev.indexOf(PREBUILD) >= 0 && dev.indexOf('function build()') >= 0,
     '押す前にリンクを作っておく（押してから包むと資格が切れる）');
  ok(/var CLIP_TAG = '([^']+)';/.test(dev)
     && dev.match(/var CLIP_TAG = '([^']+)';/)[1] === liffPage.match(/var CLIP_TAG = '([^']+)';/)[1],
     '# が落ちたとき用の置き場所の目印が share-liff.html と同じ');
  ok(dev.indexOf("'line://app/' + LIFF_SHARE_ID + '#' + q") >= 0,
     'ユニバーサルリンクが効かない端末向けの逃げ道（line://app/）がある');

  /* (6) 検索に載せない ---------------------------------------------------- */
  ok(dev.indexOf(NOINDEX) >= 0, '検索に載せない印が付いている（公開サイトに置くため）');

  /* (7) 製品のアプリに混ざらない ------------------------------------------ */
  /* 見張りたいのは「アプリがこのページを読み込む／リンクする」こと。
     コメントで名前に触れるのは差し支えないので、文字列リテラルの中だけを見る
     （href= / src= / fetch( などは、どれも引用符の中に入る）。 */
  ok(!/['"][^'"\n]*dev-fwd/.test(index), '事務アプリから参照（読み込み・リンク）されていない');
  const build = fs.readFileSync(path.join(ROOT, 'build.js'), 'utf8');
  ok(build.indexOf('dev-fwd') < 0, 'ビルドの対象に入っていない');
  for (const app of ['office', 'player']) {
    const wwwDir = path.join(ROOT, 'native', app, 'www');
    ok(!fs.existsSync(path.join(wwwDir, 'dev-fwd.html')),
       app + ' のアプリに入っていない');
  }

  say('  dev-forward: ok ' + pass + ' / NG ' + fail);
  return fail === 0;
}

module.exports = { run, mutations: ['liffid', 'iter', 'sender', 'noindex', 'anchor', 'jsnav', 'prebuild', 'stash'] };

if (require.main === module) {
  const m = (process.argv.find((a) => a.startsWith('--mutate=')) || '').split('=')[1];
  run(null, { mutate: m }).then((good) => process.exit(good ? 0 : 1));
}
