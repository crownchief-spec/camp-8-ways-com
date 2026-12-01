# camp-8-ways.com

靜態網站專案（首頁、房型頁、查詢空房等）。

## 維護時請以此為準

- **樣式**：請只編輯 `assets/css/main.css`。根目錄的 `styles/main.css` 為舊版備份，請勿再當作主要檔案。
- **全站腳本**：請只編輯 `assets/js/main.js`。根目錄的 `scripts/main.js` 為舊版備份。
- **查詢空房價格／連假規則**：原始碼在 `src/**/*.ts`。修改後請在專案根目錄執行 `npm run build`，再將產生的 `assets/js/camp-calendar-pricing.js` 一併部署。

## 森林故事文章系統

- 公開入口：`pages/stories.html`
- 公開文章：`stories/<英文-slug>/index.html`
- 公開索引資料：`assets/data/camp-stories-articles.json`
- 本機文章來源：`/Users/joyforest/Documents/露營區/網站文章/森林故事/`
- 固定分類：`客戶推薦分享`、`森林故事`、`新設施`、`優惠消息`

文章來源與公開網站分開保存；原始 Markdown、尚未授權的照片與草稿不會被部署。新增文章時使用日期開頭的中文資料夾，資料夾內固定放 `article.md`、`photos/` 與 `videos/`。網站網址則使用 SEO 友善的英文 slug。

```bash
npm run build:stories -- --content-dir "/Users/joyforest/Documents/露營區/網站文章/森林故事"
```

只有 `status: published`、`privacy: public` 且欄位驗證通過的文章會輸出至公開網站。

## 本機建置

```bash
npm install
npm run build
```


## Facebook 歷年故事

入口 `/stories/`。建置器 `scripts/build-facebook-stories.mjs` 使用明確選定並授權公開的快取 `assets/data/facebook-stories-compiled.json` 產生靜態 HTML、分頁、索引、sitemap 與文章底部隨機二至三則故事推薦。照片／影片是 `assets/facebook-stories/` 的網站用副本，原始備份及 Markdown 整理來源留在本機網站整合資料夾，不部署。

日期是原 Facebook 發文日，不推定拍攝日期；方案資訊另連到服務介紹與洽詢入口。原文與新增整理文字分開。個人 Facebook 帳號不在這次公開範圍。新增故事須先更新本機逐篇來源，再重建公開快取。執行 `npm run build` 可從乾淨 Git 版本重建已選定的公開故事。

縮圖須經視覺核對並登記於 `assets/data/facebook-story-thumbnail-review.json`；未核定或不適合的小圖不顯示，不以其他故事的照片補位。縮圖完整顯示直橫構圖；原文、照片與影片仍保留在文章中。
