# DebateVote｜辯論即時投票器

這是一個給課堂辯論使用的即時投票網站。核心教學目標是讓學生區分：

> 我支持哪一方 ≠ 哪一方辯論表現比較好

## 功能

- 學生端：輸入辯論代碼後完成三題投票
- 老師端：即時查看票數、百分比與長條圖
- 管理端：建立辯題、正反方名稱、開放或關閉投票
- 交叉分析：觀察「辯論前立場」與「辯論後表現評價」的關係

## 本機測試

```bash
npm install
npm run dev
```

開啟 Vite 顯示的網址，例如：

```text
http://localhost:5173
```

頁面切換：

- `#student`：學生端
- `#teacher`：老師端
- `#admin`：管理端

## Demo mode

如果尚未填入 Firebase 設定，系統會使用瀏覽器 localStorage。這適合單機測試，但不適合真實課堂多人同時投票。

## Firebase 設定

1. 到 Firebase Console 建立新專案
2. 建立 Firestore Database
3. 新增 Web App
4. 將 `firebaseConfig` 貼到 `src/firebase.js`
5. 執行 `npm run dev` 測試
6. 推到 GitHub，再用 Vercel 部署

## Firestore 建議規則（測試用）

課堂測試初期可以先使用較寬鬆規則，但正式公開前應加上權限控管。

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /debates/{code} {
      allow read, write: if true;
    }
    match /votes/{voteId} {
      allow read, write: if true;
    }
  }
}
```

## 預設代碼

預設辯論代碼是：`2026`
