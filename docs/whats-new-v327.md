# What's New の下書き（v327・最初の言語選択／日・英・仏・葡）

作成日 2026-11-25。**下書きです。** ストアへの入力・提出はまだしていません。

## この版で入れたもの

**アプリを初めて開いたときに、言語を選ぶ画面を出すようにした。** それだけの版です。

### なぜ入れたか

- 海外は Android が多数派です（StatCounter 2026年：**フランス 64%・ポルトガル 62〜67%・ブラジル 75〜79%**）。
  柔道が盛んな国（フランスは登録人口が日本より多い。ブラジルも強豪国）がちょうど Android 側に寄っていて、
  今回 Google Play に出したので、日本語以外の利用者が増えます。
- 端末の言語で始まる仕組みは v255 で入れてあり（`deviceLang()`）、推定はほぼ当たります。
  ただし**外れた人に逃げ道がありませんでした。**言語切替は「設定 › 言語」の奥にあり、
  **事務アプリは購読ゲート（ペイウォール）が先に開く**ので、読めない画面で購入の判断を迫る形になっていました。
- 最初に1回タップしてもらう形にすれば、これが根本から消えます。
  あわせて、Français / Português が最初に並ぶこと自体が「自分向けにも作られている」という合図になります。

### 見た目・挙動

- オンボーディングと同じカード（`.ob-overlay` / `.ob-card`）。ボタンは縦に4つ。
- **説明文は置いていません。**まだ言語が決まっていないので、どの言語で書いても読めない人が出るためです。
  各ボタンはその言語自身の表記（日本語 / English / Français / Português）。
- 端末から推定した言語が、あらかじめ濃い色で示されます。押せばそのまま確定します。
- 外側タップでは閉じません（`.ob-overlay` には閉じるハンドラが無い）。選ぶ以外の出口を作っていません。
- 選んだあとにチュートリアルが始まります。**既存の利用者には出ません**
  （`DB.langChosen` / `DB.onboarded` / `DB.students` のいずれかがあれば出さない）。
- Web 版（`index.html` の suite）は従来どおりで、この画面は出ません。

---

## リリースノート

> **文字数の上限が、ストアによって大きく違います。**
> **Google Play：各言語 500 文字。** App Store：4000 文字。
> 下の文面は Play の 500 文字に収まる長さで書いてあります（いちばん長い英語で約 310 文字）。
> App Store にもそのまま使えます。

書き方は `docs/whats-new-v324.md` と同じ決まりに従っています。
画面名はアプリ内の辞書に合わせました（`設定` → Settings / Réglages / Ajustes、`言語` → Language / Langue / Idioma）。

### ja（日本語）

```
■ 最初に言語を選べるようになりました
・アプリを初めて開いたときに、日本語・English・Français・Português から選べます。
・これまでは端末の言語で自動的に決まり、合わないときは設定の奥まで行かないと直せませんでした。
・すでにお使いの方の画面は変わりません。言語はこれまでどおり「設定 › 言語」でいつでも変えられます。
```

### en-US

```
Choose your language when you first open the app
- The first time you open the app, pick Japanese, English, French or Portuguese.
- Until now the language was taken from your device, and changing it meant going deep into Settings.
- Nothing changes if you are already using the app. You can still switch any time under Settings › Language.
```

### fr-FR

```
Choisissez votre langue au premier lancement
- À la première ouverture, choisissez entre le japonais, l'anglais, le français et le portugais.
- Jusqu'ici, la langue venait de l'appareil, et en changer demandait d'aller au fond des réglages.
- Rien ne change si vous utilisez déjà l'app. Vous pouvez toujours en changer dans Réglages › Langue.
```

### pt-BR

```
Escolha o idioma ao abrir o app pela primeira vez
- Na primeira abertura, escolha entre japonês, inglês, francês e português.
- Até agora o idioma vinha do aparelho, e mudá-lo exigia ir ao fundo dos ajustes.
- Nada muda se você já usa o app. Você pode trocar quando quiser em Ajustes › Idioma.
```

---

## 出すときの手順

### 1. 版番号を上げる

- `native/office/android/app/build.gradle` の `versionName "1.3"` → **"1.4"**
- `native/player/android/app/build.gradle` の `versionName "1.4"` → **"1.5"**
- `versionCode` は触らない。**CI が GitHub Actions の実行番号で上書きする**
  （`.github/workflows/android-*.yml` の `sed -i "s/versionCode [0-9]*/versionCode ${{ github.run_number }}/"`）。
  いま Play にあるのが 30 なので、次は 31 以降になる。
- iOS 側も同じ版名に揃える。

### 2. いまの審査が終わってから出す

**2026-11-25 時点で、Play も App Store も 1.3 / 1.4 が審査中です。**
審査中に新しいビルドを上げると、どちらが見られているのか分かりにくくなります。
**結果が出てから**この版を出すこと。

### 3. ストア掲載情報（英仏葡）を、同じときに入れる

Play の掲載情報は、いま**日本語だけ**を入れた状態です。英仏葡の文面は
`native/store-assets/play-store-listing.json` に**すでに用意してあります**（タイトル・短い説明・詳しい説明）。
文字数は4言語とも上限内、Apple 用語の残りも無いことを 2026-11-25 に確認ずみ。

| | タイトル(30) | 短い説明(80) | 詳しい説明(4000) |
|---|---|---|---|
| 事務 en-US | 21 | 74 | 2738 |
| 事務 fr-FR | 22 | 77 | 3036 |
| 事務 pt-BR | 23 | 76 | 2847 |
| 選手 en-US | 15 | 78 | 2453 |
| 選手 fr-FR | 15 | 74 | 2847 |
| 選手 pt-BR | 15 | 77 | 2685 |

入れ方：Play Console › 対象のアプリ › 「ストアの掲載情報」› 右上の言語の追加から en-US / fr-FR / pt-BR を足し、
それぞれに上の JSON の中身を貼る。**スクリーンショットは日本語のものが流用されます。**
差し替えるかどうかは、別途決めること（ストア素材は大きな改定のときにまとめて、という方針）。

### 4. 残っている相談事

- **短い説明文「アカウントなし、ログインなし。」の言い換え**（相談ずみ・返事待ち）。
  掲載情報を入れるときに一緒に決めると二度手間になりません。
- 英仏葡のスクリーンショットを撮り直すか。いまは日本語の画面のままになります。
