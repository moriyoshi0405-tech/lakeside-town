# 湖畔の街

ブラウザで遊べる、小さなオープンワールドです。大樹のある街と、そのまわりの谷を歩き回れます。

- 部屋コードを使って、友だちと同じ谷に入れます
- パソコンはキーボードとマウス、スマホは指で操作します

## 使っているもの

- [three.js](https://threejs.org/)（MIT License、`vendor/LICENSE-three.txt`）
- 主人公の体の土台: MakeHuman system assets（CC0）
- 通信: Firebase Realtime Database。`src/net/firebase-config.js` の値はブラウザに配るための公開用の識別子です
