/* ストアの掲載文の見張り（v327・2026-11-28）。

   なぜ要るか：事務アプリには v319 で「予定表を LINE のカードで送る」機能が入り、
   そのときだけ LINE へのログインが起きる。ところが掲載文には
   「アカウントなし、ログインなし」と書いたままだった（文面は 11-21 作成、機能は 11-20 追加）。
   短い説明・詳しい説明は**事実を書く欄**なので、ここが食い違うと申告の誤りになる。

   選手アプリは直さない。予定タブ自体が隠れていて（PERSONAL_HIDDEN に sched）、
   画面から「予定を共有」へ行く道が無い。**選手にはログインが1つも無い。**
   その前提そのものは tests/policy-edition.test.js が見張っている。

   ここで見るのは3つ。
     (1) 事務の掲載文に「ログインなし」系の言い切りが戻っていないか
     (2) 選手の掲載文に、LINE のことわり書きが紛れ込んでいないか（選手にその機能は無い）
     (3) 文字数がストアの上限内か（タイトル30・短い説明80・詳しい説明4000）

   使い方： node tests/store-listing.test.js
           node tests/store-listing.test.js --mutate=login  … 事務に「ログインなし」を戻す（失敗が正しい）
           node tests/store-listing.test.js --mutate=length … 短い説明を上限超えにする（失敗が正しい）
   build.js の最後からも run() が呼ばれる。 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'native', 'store-assets', 'play-store-listing.json');

const LIMITS = { title: 30, shortDescription: 80, fullDescription: 4000 };
// 「ログインは要らない」と言い切っている書き方。事務では事実でない。
const NO_LOGIN = /ログインなし|ログインも|[Nn]o login|[Ss]em login|pas de connexion|ni connexion/;
// 「端末から何も出ていかない」という言い切り。送るかどうかは本人が選ぶので、事務では強すぎる。
const NEVER_LEAVES = /Nothing leaves the device|Nada sai do aparelho|Tout reste sur l’appareil|データは端末の中だけ/;

function run(src, opts) {
  opts = opts || {};
  const say = (m) => { if (!opts.quiet) console.log(m); };
  let pass = 0, fail = 0;
  const ok = (cond, label) => {
    if (cond) { pass++; return; }
    fail++;
    if (!opts.silent) console.error('  NG: ' + label);
  };

  let data;
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) { console.error('  NG: 掲載文の JSON が読めない/壊れている: ' + e.message); return false; }

  // わざと壊す（build.js がこれで「テストが効いているか」を確かめる）
  if (opts.mutate === 'login') {
    data['office|ja-JP'].shortDescription = 'アカウントなし、ログインなし。道場の運営をこれ一つで。';
  }
  if (opts.mutate === 'length') {
    data['office|en-US'].shortDescription = 'x'.repeat(LIMITS.shortDescription + 1);
  }

  const keys = Object.keys(data).sort();
  ok(keys.length === 8, '8件（事務・選手 × 日英仏葡）そろっている: ' + keys.length + '件');

  for (const app of ['office', 'player']) {
    for (const loc of ['ja-JP', 'en-US', 'fr-FR', 'pt-BR']) {
      const k = app + '|' + loc;
      const v = data[k];
      ok(!!v, k + ' がある');
      if (!v) continue;

      // (3) 上限
      for (const f of Object.keys(LIMITS)) {
        ok(typeof v[f] === 'string' && v[f].length > 0, k + ': ' + f + ' が空でない');
        ok((v[f] || '').length <= LIMITS[f],
           k + ': ' + f + ' が上限 ' + LIMITS[f] + ' 以内（いま ' + (v[f] || '').length + '）');
      }

      const text = [v.title, v.shortDescription, v.fullDescription].join('\n');
      if (app === 'office') {
        // (1) 事務：LINE カードのときだけログインが起きるので、言い切ってはいけない
        ok(!NO_LOGIN.test(text),
           k + ': 「ログインなし」と言い切っていない（LINEのカードで送るときはログインが起きる）');
        ok(!NEVER_LEAVES.test(text),
           k + ': 「端末から出ていかない」と言い切っていない（LINEへ送る道がある）');
      } else {
        /* (2) 選手：この機能が無いので、LINE のことわり書きが紛れ込んでいないか見る。
           「ログインなし」を書くかどうかは言い回しの好みなので、ここでは求めない
           （仏語版だけ « Sans compte » だけで通していて、それで正しい）。
           代わりに「アカウントが要らない」という売りが残っているかだけ確かめる。 */
        ok(!/LINE/.test(text),
           k + ': LINE のことわり書きが紛れ込んでいない（選手に送る機能は無い）');
        ok(/アカウント|account|compte|conta/i.test(text),
           k + ': 「アカウントが要らない」という売りが残っている');
      }
    }
  }

  // 事務だけは、どこでログインが要るのかを書いておく（消すと理由が伝わらない）
  for (const loc of ['ja-JP', 'en-US', 'fr-FR', 'pt-BR']) {
    const v = data['office|' + loc];
    ok(!!v && /LINE/.test(v.fullDescription),
       'office|' + loc + ': 詳しい説明に LINE のことわり書きがある');
  }

  say('  store-listing: ok ' + pass + ' / NG ' + fail);
  return fail === 0;
}

module.exports = { run, mutations: ['login', 'length'] };

if (require.main === module) {
  const m = (process.argv.find((a) => a.startsWith('--mutate=')) || '').split('=')[1];
  process.exit(run(null, { mutate: m }) ? 0 : 1);
}
