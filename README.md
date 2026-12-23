# ChordFlow Studio

現代化鋼琴和弦、智能 Voice Leading（Dmitri Tymoczko 幾何最優解）、Rock 風格節奏教室與全功能樂理互動工作室，專為手機、平板、iPad 與電鋼琴（Web MIDI）學習者打造。

---

## 下載與安裝（支援全平台）

### 1. 線上版 & iPhone / iPad / 平板（PWA 一鍵安裝）
直接開啟網址即可開始練習（支援離線使用、無需 App Store）：

👉 **[開啟 ChordFlow Studio 線上版](https://cyruswong400.github.io/chordflow-studio/)**

- **iPhone / iPad（Safari）**：
  1. 用 **Safari** 開啟上方網址。
  2. 點擊工具列的 **分享（↑）** 按鈕。
  3. 選擇 **「加入主畫面（Add to Home Screen）」** → 點右上角 **「新增」**。
  4. 桌面會出現專屬 `ChordFlow` 圖示，開啟即為全螢幕獨立 App。
- **Android 平板 / Chrome**：
  1. 用 **Chrome** 開啟上方網址。
  2. 點右上角選單 `⋮` → **「安裝應用程式」** 或 **「加到主畫面」**。

### 2. Android / Vivo 手機原生安裝檔（APK）
前往 Releases 頁面直接下載最新版 APK：

👉 **[下載最新版 ChordFlow-Studio.apk（GitHub Releases）](https://github.com/cyruswong400/chordflow-studio/releases/latest)**

1. 在 Android / Vivo 手機點擊下載 `.apk` 檔案。
2. 點擊安裝（首次安裝請依系統提示允許「安裝未知應用程式」）。
3. 支援直向與橫向排版、Android 線性馬達觸覺回饋（Haptics）及 OTG USB MIDI 電鋼琴。

---

## 核心功能一覽

- **核心和弦訓練**：和弦與轉位閃卡、智能聲部連接（經典進行 / 同調隨機 / 不限調，支援 Close / Shell 1-3-7 / 3-7 / Rootless / Drop 2 與琴鍵上方 SVG 聲部移動弧線）、限時即興挑戰。
- **風格與幾何教室**：Rock 風格導覽與 24 種雙手節奏示範（2 軌 Mini Piano Roll ＋ 左手貝斯監看）、3D Tymoczko Cube Dance 立體和聲圖譜。
- **樂理查詢手冊**：115 種和弦查詢與 **鋼琴鍵盤＋互動 SVG 大譜表雙向反查**、互動五度圈（大調與自然／和聲／旋律小調公式＋順階三和弦與七和弦表）、全球 100+ 音階圖鑑與琴鍵逆向辨識。
- **隨身樂器與工具**：16 種真實取樣音色虛擬鋼琴（單排 2 八度 / 雙排 4 八度、延音、移調、殘響）、Soundbrenner 風格精準拍子機（旋轉大圓盤 BPM、強弱拍柱、背景運作）。
- **三套護眼主題**：支援 **OLED 極黑**、**莫蘭迪炭灰**、**暖紙象牙白** 一鍵切換。

---

## 本機開發

```bash
npm install
npm run dev
```

建置 Android APK（需 JDK 21 與 Android SDK）：

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
