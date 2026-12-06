export interface RockSubStyle {
  id: string;
  number: number;
  name: string;
  zhName: string;
  era: string;
  summary: string;
  fullText: string;
  notableKeyboardists: string[];
  recommendedPatternIds: number[];
}

export type RockVoicingMode =
  | 'standard'
  | 'power'
  | 'four-part'
  | 'triad-over-root'
  | 'alternating-triad'
  | 'alt-triad-pop'
  | 'sus-comping'
  | 'mixolydian'
  | 'pentatonic-riff'
  | 'blues-riff';

export interface RockPatternSpec {
  id: number;
  title: string;
  zhTitle: string;
  category: 'foundation' | 'comping' | 'arpeggio' | 'voicing' | 'riff';
  feel: 'straight' | 'swing';
  subdivision: 8 | 16;
  defaultBpm: number;
  defaultPresetId: string;
  defaultChords: string[];
  defaultKey: string;
  voicingMode: RockVoicingMode;
  description: string;
  lhSummary: string;
  rhSummary: string;
  /** Visual 8-step or 16-step guide for Bar 1 (and optional multi-bar variations) */
  rhVisual: string[];
  lhVisual: string[];
  rhVisualBars?: string[][];
  lhVisualBars?: string[][];
}

export const ROCK_INTRO = {
  title: 'What is Rock Music?',
  zhTitle: '什麼是搖滾樂（Rock Music）？',
  paragraphs: [
    'Rock music is a contemporary music style that first emerged in the 1960s, and then went on to become the dominant form of popular music throughout the world. It was originally formed from a combination of 1950s R&B and country music, and then absorbed influences from other styles such as folk and gospel. The basic essential elements of rock music are electric (amplified) guitar and bass, together with drums and vocals. Although piano and keyboards are not essential to creating the rock music sound, they are nonetheless prominently featured in many classic lineups and recordings.',
    'Early forms of rock music were fairly simple and basic, with the American and British bands of the time influencing each other, notably including the British Invasion that hit the U.S. in the mid-1960s. From this time onward, rock music began to split into various sub-styles and genres.',
  ],
  zhHighlight:
    '搖滾樂誕生於 1960 年代，融合了 1950 年代節奏藍調（R&B）、鄉村樂、民謠與福音音樂。雖然電吉他、貝斯與鼓是核心配置，但鋼琴與鍵盤在無數經典搖滾編制中扮演了推動節奏、厚實和聲與招牌 Riff 的關鍵角色。',
};

export const ROCK_SUB_STYLES: RockSubStyle[] = [
  {
    id: 'blues-rock',
    number: 1,
    name: 'Blues Rock',
    zhName: '藍調搖滾',
    era: '1960s–1970s',
    summary:
      '結合芝加哥藍調曲式與搖滾驅動節奏，並延伸出融入鄉村元素的南方搖滾（Southern Rock）。',
    fullText:
      "British bands such as the Rolling Stones and the Yardbirds were influenced by American blues, in particular the Chicago blues sound of Muddy Waters' band. These bands helped create the blues-rock genre by combining blues songs and form with rock rhythms and instrumentation. This was further developed in the U.S. by artists such as Johnny Winter and Jimi Hendrix, and in the U.K. by bands like Cream, Led Zeppelin, and others. Subsequently, American bands such as Lynyrd Skynyrd and the Allman Brothers included country elements in their blues-rock, creating a sub-genre known as Southern Rock.",
    notableKeyboardists: [
      'Chuck Leavell (Allman Brothers, Rolling Stones)',
      'Nicky Hopkins (The Who, Jeff Beck Group)',
      'Ian Stewart (Rolling Stones, Led Zeppelin)',
    ],
    recommendedPatternIds: [3, 5, 16, 21, 22],
  },
  {
    id: 'classic-rock',
    number: 2,
    name: 'Classic Rock',
    zhName: '經典搖滾',
    era: 'Late 1960s–Mid 1980s',
    summary:
      '源於 1970 年代專輯導向搖滾電台格式，涵蓋 Beatles、Led Zeppelin 到當代經典搖滾語彙。',
    fullText:
      "Classic Rock began as a radio format, originating from the album-oriented rock styles that emerged in the 1970s. Today's Classic Rock radio stations generally feature music from the late-1960s to the mid-1980s, with an emphasis on 1970s recordings. Classic Rock is a rather broad category, and material from artists as diverse as the Beatles and Led Zeppelin can be heard on classic rock radio. Most classic rock songs are not hit singles, but have achieved considerable popularity as album tracks, generally with adult audiences. Certain 21st-century artists such as Sheryl Crow and Tom Petty produce what might be considered contemporary classic rock, as their music style fits in with these older songs.",
    notableKeyboardists: [
      'David Paich (Toto, Michael Jackson)',
      'Roy Bittan (Bruce Springsteen, Dire Straits)',
      'Benmont Tench (Tom Petty, U2)',
    ],
    recommendedPatternIds: [2, 4, 6, 7],
  },
  {
    id: 'hard-rock',
    number: 3,
    name: 'Hard Rock',
    zhName: '硬式搖滾',
    era: '1970s–1980s',
    summary:
      '由藍調搖滾演化而來，強調高能量、強力和弦（Power Chords）、重覆 Riff 與失真音色，並催生重金屬。',
    fullText:
      'Hard rock is a derivation of blues-rock that began to emerge in the 1970s, reaching a peak in the late 1970s and early 1980s with bands such as AC/DC, Aerosmith, and Van Halen. This genre is characterized by high volume and intensity, often with repetitive riffs and distorted sounds from the electric guitar. Hard rock is also a fairly broad category, ranging from the classically influenced Deep Purple to the gothic overtones of Black Sabbath. This style in turn spawned a whole series of heavy metal bands from the 1980s onward, including Motorhead, Blue Oyster Cult, and Def Leppard.',
    notableKeyboardists: [
      'Jon Lord (Deep Purple)',
      "Dizzy Reed (Guns N' Roses)",
      'Russ Irwin (Aerosmith)',
    ],
    recommendedPatternIds: [2, 9, 13, 23, 24],
  },
  {
    id: 'alternative-rock',
    number: 4,
    name: 'Alternative Rock',
    zhName: '另類搖滾',
    era: '1980s–Present',
    summary:
      '源自 1970 年代末龐克精神與獨立廠牌，結構精煉直接，從 R.E.M.、Grunge 延續到 Coldplay 與 Train。',
    fullText:
      'Alternative rock was a term first applied to non-mainstream rock music in the 1980s, signifying a rejection of commercialism. Alternative rock became a staple of college radio playlists, and was often recorded for smaller, independent labels ("indies"). Most Alternative Rock bands were influenced by the punk-rock styles of the late 1970s. The style had a basic, stripped-down rock sound, delivered without showmanship or theatrics. Ironically, by the late 1980s Alternative rock bands such as R.E.M. and the Cure were enjoying considerable commercial success, and this style directly led to the hugely successful "grunge" rock bands of the 1990s, such as Nirvana and Pearl Jam. Alternative Rock is still going strong in the 21st century, with top-selling bands such as Train and Coldplay.',
    notableKeyboardists: [
      'Mike Mills (R.E.M.)',
      "Roger O'Donnell (The Cure)",
      'Brandon Bush (Train)',
    ],
    recommendedPatternIds: [10, 11, 13],
  },
  {
    id: 'pop-rock',
    number: 5,
    name: 'Pop/Rock',
    zhName: '流行搖滾',
    era: '1970s–Present',
    summary:
      '結合流行樂朗朗上口的旋律與搖滾推進能量，大量運用分割和弦、搶拍伴奏與精緻鋼琴織體。',
    fullText:
      'Pop/rock was created in the 1970s by combining the commercial melodies and accessible lyrics of pop music with the energy and drive of rock music. Early examples of this genre include Fleetwood Mac, Elton John, and Billy Joel. Pop/Rock reached a peak in the 1980s, with artists such as Phil Collins, Christopher Cross, and Hall & Oates enjoying great commercial success. Pop/rock artists from the 1990s then assimilated punk influences, including Blink-182, Green Day, and the Ben Folds Five. In the 2000s the Pop/Rock genre is continued by bands/artists such as Maroon 5, Kelly Clarkson, and Avril Lavigne. The multifaceted pianist Bruce Hornsby expertly blends pop/rock stylings with country, R&B and jazz influences.',
    notableKeyboardists: [
      'Elton John / Billy Joel / Ben Folds',
      'Daryl Hall (Hall & Oates)',
      'Jeff Jacobs (Foreigner) / Mick MacNeil (Simple Minds)',
      'Bruce Hornsby',
    ],
    recommendedPatternIds: [14, 17, 18, 19, 20],
  },
];

export const ROCK_PATTERNS: RockPatternSpec[] = [
  {
    id: 1,
    title: 'Left Hand Quarter-Note Pattern',
    zhTitle: '01 · 左手四分音符基礎推進',
    category: 'foundation',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 108,
    defaultPresetId: 'rock-mixolydian',
    defaultChords: ['G', 'G', 'C', 'D'],
    defaultKey: 'G',
    voicingMode: 'standard',
    description:
      '搖滾鋼琴最核心的穩定脈動：右手保持全音符和弦（搭配 Voice Leading），左手穩定敲擊每拍根音四分音符。',
    lhSummary: '根音四分音符：1 · 2 · 3 · 4',
    rhSummary: '全音符和弦長音（每小節第 1 拍）',
    rhVisual: ['●', '—', '—', '—', '—', '—', '—', '—'],
    lhVisual: ['R', '·', 'R', '·', 'R', '·', 'R', '·'],
  },
  {
    id: 2,
    title: 'Left-Hand Eighth-Note Pattern',
    zhTitle: '02 · 左手八分音符直線驅動',
    category: 'foundation',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 112,
    defaultPresetId: 'rock-mixolydian',
    defaultChords: ['G', 'F', 'C', 'G'],
    defaultKey: 'G',
    voicingMode: 'standard',
    description:
      '將左手脈動加倍為平直八分音符（Straight 8ths），立刻產生經典搖滾的強勁前進感與推力。',
    lhSummary: '平直八分音符根音：1 & 2 & 3 & 4 &',
    rhSummary: '全音符和弦長音（搭配最小移動轉位）',
    rhVisual: ['●', '—', '—', '—', '—', '—', '—', '—'],
    lhVisual: ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'],
  },
  {
    id: 3,
    title: 'Swing-Eighths (Shuffle) Rhythmic Feel',
    zhTitle: '03 · 搖擺八分音符（Shuffle 律動）',
    category: 'foundation',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 104,
    defaultPresetId: 'rock-mixolydian',
    defaultChords: ['G', 'C', 'D', 'G'],
    defaultKey: 'G',
    voicingMode: 'standard',
    description:
      '將每組兩個八分音符改以三連音 2:1 比例彈奏（長－短 Shuffle），是藍調搖滾與 50s 搖滾的靈魂律動。',
    lhSummary: '搖擺八分音符根音（2:1 三連音律動）',
    rhSummary: '全音符和弦長音',
    rhVisual: ['●', '—', '—', '—', '—', '—', '—', '—'],
    lhVisual: ['R', 'r', 'R', 'r', 'R', 'r', 'R', 'r'],
  },
  {
    id: 4,
    title: 'More Right-Hand Rhythm Patterns (Upbeats)',
    zhTitle: '04 · 右手反拍切分＋左手五度八分驅動',
    category: 'comping',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 114,
    defaultPresetId: 'rock-1451',
    defaultChords: ['C', 'F', 'G', 'C'],
    defaultKey: 'C',
    voicingMode: 'standard',
    description:
      '搖滾鋼琴的能量來自右手的反拍（Upbeats）與左手穩定的 1+5 度八分驅動。兩小節一組：奇數小節打 1 與 3&，偶數小節打 1& 與 3。',
    lhSummary: '1+5 度雙音平直八分連續推進',
    rhSummary: 'Bar A：1（二分）＋ 3& 反拍｜Bar B：1& 反拍 ＋ 3（二分）',
    rhVisual: ['●', '—', '—', '—', '·', '▲', '·', '·'],
    lhVisual: ['5', '5', '5', '5', '5', '5', '5', '5'],
    rhVisualBars: [
      ['●', '—', '—', '—', '·', '▲', '·', '·'],
      ['·', '▲', '·', '·', '●', '—', '—', '—'],
    ],
  },
  {
    id: 5,
    title: 'The Classic Blues/Rock Left-Hand Pattern',
    zhTitle: '05 · 經典藍調搖滾左手（5度↔6度 Shuffle）',
    category: 'comping',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 106,
    defaultPresetId: 'rock-1451',
    defaultChords: ['C', 'F', 'G', 'C'],
    defaultKey: 'C',
    voicingMode: 'standard',
    description:
      '最經典的 Blues/Rock Boogie 左手！在搖擺八分律動下，左手以「根音+5度」與「根音+6度」每拍交替，右手搭配反拍切分。',
    lhSummary: 'Swing 八分：1&(1+5) · 2&(1+6) · 3&(1+5) · 4&(1+6)',
    rhSummary: '兩小節反拍切分和弦（搖擺律動）',
    rhVisual: ['●', '—', '—', '—', '·', '▲', '·', '·'],
    lhVisual: ['5', '5', '6', '6', '5', '5', '6', '6'],
    rhVisualBars: [
      ['●', '—', '—', '—', '·', '▲', '·', '·'],
      ['·', '▲', '·', '·', '●', '—', '—', '—'],
    ],
  },
  {
    id: 6,
    title: 'Anticipation in Piano Rock Styles',
    zhTitle: '06 · 搖滾鋼琴搶拍（4& 提前換和弦）',
    category: 'comping',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 104,
    defaultPresetId: 'rock-anticipation',
    defaultChords: ['C', 'Dm', 'Bb', 'F'],
    defaultKey: 'F',
    voicingMode: 'standard',
    description:
      '「搶拍（Anticipation）」是流行與搖滾最迷人的推力技巧：右手在奇數小節的「4&」提早半拍彈出下一個和弦並延音跨過小節線。',
    lhSummary: '附點四分 (1) ＋ 八分 (2&) ＋ 二分 (3)',
    rhSummary: 'Bar A：1（3拍）· 4 · 4& 搶下個和弦 ⌒ 延音整小節 Bar B',
    rhVisual: ['●', '—', '—', '—', '—', '—', '●', '⚡'],
    lhVisual: ['R', '—', '—', 'R', 'R', '—', '—', '—'],
    rhVisualBars: [
      ['●', '—', '—', '—', '—', '—', '●', '⚡'],
      ['⌒', '—', '—', '—', '—', '—', '—', '—'],
    ],
  },
  {
    id: 7,
    title: 'Octave Backbeat Left-Hand Pattern',
    zhTitle: '07 · 左手高八度反拍重音（Backbeat 2 & 4）',
    category: 'comping',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 108,
    defaultPresetId: 'rock-1341',
    defaultChords: ['G', 'Bm', 'C', 'G'],
    defaultKey: 'G',
    voicingMode: 'standard',
    description:
      '第 6 型的進階變形：左手大拇指在第 2、4 拍（小鼓 Backbeat 位置）跳彈高八度根音，讓伴奏兼具鼓組律動與低音厚度。',
    lhSummary: '1(低) · 2(高8度) · 2&(低) · 3(低) · 4(高8度)',
    rhSummary: '1(附點四分) · 2&⌒3(延音) · 4(Bar A)',
    rhVisual: ['●', '—', '—', '●', '—', '—', '●', '·'],
    lhVisual: ['R', '·', 'R↑', 'R', 'R', '·', 'R↑', '·'],
    rhVisualBars: [
      ['●', '—', '—', '●', '—', '—', '●', '·'],
      ['●', '—', '—', '●', '—', '—', '—', '—'],
    ],
  },
  {
    id: 8,
    title: '50s-Style Rock Shuffle Comping',
    zhTitle: '08 · 50 年代搖滾 Shuffle 伴奏',
    category: 'comping',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 112,
    defaultPresetId: 'pop-1645',
    defaultChords: ['C', 'Am', 'F', 'G'],
    defaultKey: 'C',
    voicingMode: 'standard',
    description:
      '經典 1950s Rock & Roll（I - vi - IV - V）：左手低高八度交替跳動，右手在 Swing 八分下敲擊 1、1&、2&、3&、4& 連續反拍。',
    lhSummary: 'Swing 八分高低八度交替：低-高-低-高-低-高-低-高',
    rhSummary: '短促反拍切分：1 · 1& · (休) · 2& · (休) · 3& · (休) · 4&',
    rhVisual: ['●', '●', '·', '▲', '·', '▲', '·', '▲'],
    lhVisual: ['R', 'R↑', 'R', 'R↑', 'R', 'R↑', 'R', 'R↑'],
  },
  {
    id: 9,
    title: 'Power Chord Voicings and Comping',
    zhTitle: '09 · 強力和弦（Power Chord 1-5-8）與 3+3+2 重音',
    category: 'voicing',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 120,
    defaultPresetId: 'rock-power-1541',
    defaultChords: ['C', 'G', 'F', 'C'],
    defaultKey: 'C',
    voicingMode: 'power',
    description:
      '硬式搖滾招牌！右手省略三度音，只用「根音＋五度＋八度」並透過 Voice Leading 銜接，以連續八分音符搭配 3+3+2 重音（1、2&、4）。',
    lhSummary: '搖滾切分貝斯：1(附點四分) · 2&⌒3 · 4',
    rhSummary: '1-5-8 強力和弦八分連彈，重音落在 1、2&、4（3+3+2）',
    rhVisual: ['>', '●', '●', '>', '●', '●', '>', '●'],
    lhVisual: ['R', '—', '—', 'R', '—', '—', 'R', '·'],
  },
  {
    id: 10,
    title: 'Right-Hand Eighth-Note Arpeggios',
    zhTitle: '10 · 右手八分音符分解琶音（3+3+2 Voice Leading）',
    category: 'arpeggio',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 112,
    defaultPresetId: 'rock-arpeggio-ballad',
    defaultChords: ['F', 'C', 'Gm', 'Dm'],
    defaultKey: 'F',
    voicingMode: 'standard',
    description:
      '將聲部連接後的和弦拆成「高-中-低 · 高-中-低 · 高-中」的 3+3+2 下行八分琶音，極具英倫搖滾與電影感。',
    lhSummary: '同步搖滾低音：1(附點四分) · 2&⌒3 · 4',
    rhSummary: '八分琶音序列：高 → 中 → 低 → 高 → 中 → 低 → 高 → 中',
    rhVisual: ['3', '2', '1', '3', '2', '1', '3', '2'],
    lhVisual: ['R', '—', '—', 'R', '—', '—', 'R', '·'],
  },
  {
    id: 11,
    title: 'Right-Hand 16th-Note Arpeggios & Anticipations',
    zhTitle: '11 · 右手十六分琶音＋切分搶拍',
    category: 'arpeggio',
    feel: 'straight',
    subdivision: 16,
    defaultBpm: 84,
    defaultPresetId: 'rock-arpeggio-ballad',
    defaultChords: ['F', 'C', 'Gm', 'Dm'],
    defaultKey: 'F',
    voicingMode: 'standard',
    description:
      '現代另類／流行搖滾經典抒情織體！右手以十六分琶音流動並在第 2 拍最後一格（2a）與第 3 拍切分延音，左手穩健彈二分音符長音。',
    lhSummary: '二分音符根音長音：1 · 3（搭配延音踏板感）',
    rhSummary: '十六分流動琶音＋ 2a 跨拍延音切分',
    rhVisual: ['3', '2', '1', '2', '3', '2', '1', '3⌒', '—', '—', '2', '1⌒', '—', '—', '—', '—'],
    lhVisual: ['R', '—', '—', '—', '—', '—', '—', '—', 'R', '—', '—', '—', '—', '—', '—', '—'],
  },
  {
    id: 12,
    title: '1960s Motown Style (Swing Eighths)',
    zhTitle: '12 · 1960s Motown 靈魂搖滾（搖擺貝斯線）',
    category: 'comping',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 100,
    defaultPresetId: 'rock-motown-walk',
    defaultChords: ['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'Em7', 'Dm7', 'Cmaj7'],
    defaultKey: 'C',
    voicingMode: 'four-part',
    description:
      '致敬 1960 年代 Motown 經典！右手持續溫暖七和弦，左手在 Swing 八分中彈出「根音 → 五度 → 高八度延音 → 五度 → 根音 → 五度」律動貝斯線。',
    lhSummary: 'Motown 搖擺貝斯：1(根) · 2(5度) · 2&⌒3(高8度) · 3&(5度) · 4(根) · 4&(5度)',
    rhSummary: '四聲部七和弦全音符長音',
    rhVisual: ['●', '—', '—', '—', '—', '—', '—', '—'],
    lhVisual: ['R', '·', '5', 'R↑', '—', '5', 'R', '5'],
  },
  {
    id: 13,
    title: 'Four-Part Chord Inversions & Voice Leading',
    zhTitle: '13 · 四聲部七和弦轉位與 3+3+2 推進',
    category: 'voicing',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 108,
    defaultPresetId: 'rock-four-part',
    defaultChords: ['Cmaj7', 'Fmaj7', 'Dm7', 'Am7'],
    defaultKey: 'C',
    voicingMode: 'four-part',
    description:
      '將 Tymoczko 最小移動的密集四聲部七和弦轉位結合搖滾 3+3+2 八分推力重音（1、2&、4），左手以附點二分＋四分穩住低音。',
    lhSummary: '附點二分 (1–3拍) ＋ 四分 (第 4 拍)',
    rhSummary: '四聲部七和弦連續八分＋ 3+3+2 重音（1、2&、4）',
    rhVisual: ['>', '●', '●', '>', '●', '●', '>', '●'],
    lhVisual: ['R', '—', '—', '—', '—', '—', 'R', '·'],
  },
  {
    id: 14,
    title: 'Triad-Over-Root Voicings (Pop/Rock Split)',
    zhTitle: '14 · 分割三和弦（Triad-Over-Root / Slash 和弦）',
    category: 'voicing',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 100,
    defaultPresetId: 'rock-triad-over-root',
    defaultChords: ['Am7', 'Cmaj7', 'Dm7', 'Fmaj7'],
    defaultKey: 'C',
    voicingMode: 'triad-over-root',
    description:
      '流行搖滾核心手法！把四音七和弦拆開：左手彈根音，右手只彈上方三和弦（如 Am7 = C/A、Cmaj7 = Em/C、Dm7 = F/D、Fmaj7 = Am/F），聽感開闊又好按，並搭配 4& 搶拍。',
    lhSummary: '附點四分 (1) · 八分 (2&) · 二分 (3)',
    rhSummary: '右手上方三和弦（3-5-7）＋ 4& 搶拍跨小節延音',
    rhVisual: ['●', '—', '—', '—', '—', '—', '●', '⚡'],
    lhVisual: ['R', '—', '—', 'R', 'R', '—', '—', '—'],
    rhVisualBars: [
      ['●', '—', '—', '—', '—', '—', '●', '⚡'],
      ['⌒', '—', '—', '—', '·', '▲', '—', '—'],
    ],
  },
  {
    id: 15,
    title: 'Alternating Triad Chord Voicings',
    zhTitle: '15 · 交替三和弦（福音／搖滾 I↔IV 柱式）',
    category: 'voicing',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 104,
    defaultPresetId: 'rock-1451',
    defaultChords: ['C', 'C', 'F', 'G'],
    defaultKey: 'C',
    voicingMode: 'alternating-triad',
    description:
      '在相同低音根音上，右手於四分拍交替兩個上方三和弦（大和弦交替 I ↔ IV，小和弦交替 i ↔ iv），搭配經典 Blues/Rock Swing 八分左手。',
    lhSummary: 'Blues/Rock 5度↔6度 Swing 八分律動',
    rhSummary: '四分音符柱式交替：I (1) → IV (2) → I (3) → IV (4)',
    rhVisual: ['I', '·', 'IV', '·', 'I', '·', 'IV', '·'],
    lhVisual: ['5', '5', '6', '6', '5', '5', '6', '6'],
  },
  {
    id: 16,
    title: 'Alternating Triads — Rocking 8ths RH Variation',
    zhTitle: '16 · 交替三和弦右手搖擺八分變化（Swing）',
    category: 'voicing',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 104,
    defaultPresetId: 'rock-1451',
    defaultChords: ['C', 'C', 'F', 'G'],
    defaultKey: 'C',
    voicingMode: 'alternating-triad',
    description:
      '承接第 15 型：右手將交替三和弦拆成「上方雙音 ↔ 共同音支點」的連續 Swing 八分搖擺織體，兼顧高能量律動與極簡手指移動。',
    lhSummary: 'Blues/Rock 5度↔6度 Swing 八分驅動',
    rhSummary: 'Swing 八分搖擺：[I雙音] → [支點] → [IV雙音] → [支點]',
    rhVisual: ['I₂', '•', 'IV₂', '•', 'I₂', '•', 'IV₂', '•'],
    lhVisual: ['5', '5', '6', '6', '5', '5', '6', '6'],
  },
  {
    id: 17,
    title: 'Modern Pop/Rock Alternating Triads (bVII–bIII & V–I)',
    zhTitle: '17 · 80s 現代流行搖滾交替三和弦（bVII–bIII / V–I）',
    category: 'voicing',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 112,
    defaultPresetId: 'rock-alt-pop',
    defaultChords: ['Dm7', 'F', 'Gm7', 'Dm7'],
    defaultKey: 'F',
    voicingMode: 'alt-triad-pop',
    description:
      '1980 年代經典 Pop/Rock 聲響（Doobie Brothers、Van Halen《Jump》）：小七和弦（Dm7）交替 bIII 與 bVII（F↔C），大和弦（F）交替 I 與 V（F↔C），並於 4& 搶拍預告下個和弦。',
    lhSummary: '高八度反拍重音：1(低) · 2(高8度) · 2&(低) · 3(低) · 4(高8度)',
    rhSummary: '(休) · 1&(A) · 2(B) · 3(A) · 4(B) · 4&(A / 搶下個和弦)',
    rhVisual: ['·', 'A', 'B', '—', 'A', '—', 'B', '⚡'],
    lhVisual: ['R', '·', 'R↑', 'R', 'R', '·', 'R↑', '·'],
  },
  {
    id: 18,
    title: 'Rock Ballad Comping Using 16th Notes (Sustain Pedal)',
    zhTitle: '18 · 搖滾抒情 16 分伴奏（延音踏板＋轉位連接）',
    category: 'arpeggio',
    feel: 'straight',
    subdivision: 16,
    defaultBpm: 72,
    defaultPresetId: 'rock-1451',
    defaultChords: ['C', 'F', 'G', 'C'],
    defaultKey: 'C',
    voicingMode: 'standard',
    description:
      '經典搖滾抒情鋼琴（搭配延音踏板）：第 1 拍彈滿三和弦，第 2 拍後半（2&）拆低音、2a 搶拍高雙音跨第 3 拍，第 4 拍下行分解兩音，左手穩踩四分八度。',
    lhSummary: '四分音符低高八度交替：1(低) · 2(高) · 3(低) · 4(高)',
    rhSummary: '1(滿和弦) · 2&(低音) · 2a(高雙音⌒第3拍) · 4(中音) · 4&(低音)',
    rhVisual: ['●', '—', '—', '—', '—', '—', '1', '23⌒', '—', '—', '—', '—', '2', '—', '1', '—'],
    lhVisual: ['R', '—', '—', '—', 'R↑', '—', '—', '—', 'R', '—', '—', '—', 'R↑', '—', '—', '—'],
  },
  {
    id: 19,
    title: '16th-Note Rock Ballad with Bass Inversions & Pickups',
    zhTitle: '19 · 低音轉位抒情 16 分（F/A · G/B 級進貝斯＋搶拍）',
    category: 'arpeggio',
    feel: 'straight',
    subdivision: 16,
    defaultBpm: 74,
    defaultPresetId: 'rock-ballad-inversions',
    defaultChords: ['C', 'F/A', 'G/B', 'C'],
    defaultKey: 'C',
    voicingMode: 'standard',
    description:
      '將三度音放到左手形成「低音轉位」（F/A、G/B 走出優美的 A→B→C 級進貝斯線），第 2 拍右手更綿密的 16 分分解搶第 3 拍，左手在最後一格 4a 加上 16 分推力 Pickup！',
    lhSummary: '1(低) · 2(高) · 3(低) · 4(高附點八分) · 4a(低音 16 分 Pickup)',
    rhSummary: '1(滿和弦) · 2e(低) · 2&(中) · 2a(滿和弦⌒3) · 4(高雙音) · 4&(低)',
    rhVisual: ['●', '—', '—', '—', '—', '1', '2', '●⌒', '—', '—', '—', '—', '23', '—', '1', '—'],
    lhVisual: ['B', '—', '—', '—', 'B↑', '—', '—', '—', 'B', '—', '—', '—', 'B↑', '—', '—', '⚡'],
  },
  {
    id: 20,
    title: 'Pop/Rock Comping Using Suspended Chords (sus2 / sus4)',
    zhTitle: '20 · 掛留和弦搖滾伴奏（sus2 / sus4 ＋ 3+3+2 重音）',
    category: 'voicing',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 116,
    defaultPresetId: 'rock-power-1541',
    defaultChords: ['C', 'Csus4', 'Gsus4', 'Gsus2'],
    defaultKey: 'C',
    voicingMode: 'sus-comping',
    description:
      '流行與經典搖滾必備色彩！每小節在 2&（3+3+2 第二重音）上切換三和弦與 sus2／sus4（如 C→Csus2、Csus4→C），左手以「低根 → 高八度⌒ → 五度」強化動感。',
    lhSummary: '1(低根附點四分) · 2&⌒3(高八度) · 4(五度音)',
    rhSummary: '八分連彈＋ 3+3+2 重音（1、2&、4），於 2& 切換 sus2/sus4 ↔ 三和弦',
    rhVisual: ['>', '●', '●', 'sus', '●', '●', '>', '●'],
    lhVisual: ['R', '—', '—', 'R↑', '—', '—', '5', '·'],
  },
  {
    id: 21,
    title: 'Mixolydian 3rd Intervals & Grace Notes (Swing)',
    zhTitle: '21 · Mixolydian 三度雙音與藍調裝飾音滑奏（Swing）',
    category: 'voicing',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 102,
    defaultPresetId: 'rock-12bar-dom7',
    defaultChords: ['G7', 'G7', 'G7', 'G7'],
    defaultKey: 'G',
    voicingMode: 'mixolydian',
    description:
      '搖滾鍵盤手的秘密武器 Mixolydian 調式（大調降七音）！右手強拍彈 3+5、5+b7，弱拍用 4+6 經過三度連接，所有反拍大拇指敲根音，偶數小節加入半音藍調滑音裝飾（如 A#→B）。',
    lhSummary: '四分藍調左手：1(R+5) · 2(R+6) · 3(R+b7) · 4(R+6)',
    rhSummary: 'Swing 八分：3+5 → R → 4+6 → R → 5+b7 → R → 4+6 → R（含半音滑音）',
    rhVisual: ['35', 'R', '46', 'R', '57', 'R', '46', 'R'],
    lhVisual: ['5', '·', '6', '·', 'b7', '·', '6', '·'],
    rhVisualBars: [
      ['35', 'R', '46', 'R', '57', 'R', '46', 'R'],
      ['♯35', 'R', '46', 'R', '♯57', 'R', '46', 'R'],
    ],
  },
  {
    id: 22,
    title: '12-Bar Blues Using Mixolydian Modes (Swing 8ths)',
    zhTitle: '22 · 12 小節屬七藍調 Mixolydian 實戰（Swing 八分）',
    category: 'voicing',
    feel: 'swing',
    subdivision: 8,
    defaultBpm: 106,
    defaultPresetId: 'rock-12bar-dom7',
    defaultChords: [
      'C7',
      'F7',
      'C7',
      'C7',
      'F7',
      'F7',
      'C7',
      'C7',
      'G7',
      'F7',
      'C7',
      'G7',
    ],
    defaultKey: 'C',
    voicingMode: 'mixolydian',
    description:
      '在完整 12 小節藍調（I7–IV7–V7）上，隨每個和弦即時切換對應的 Mixolydian 三度雙音（C7→E-G/F-A/G-Bb、F7→A-C/Bb-D/C-Eb、G7→B-D/C-E/D-F），左手升級為密集 Swing 八分 5–6–b7–6 推進！',
    lhSummary: 'Swing 八分 5–6–b7–6 連續驅動（每拍兩下）',
    rhSummary: '依每個屬七和弦即時切換 Mixolydian 3度雙音＋反拍根音',
    rhVisual: ['35', 'R', '46', 'R', '57', 'R', '46', 'R'],
    lhVisual: ['5', '5', '6', '6', 'b7', 'b7', '6', '6'],
  },
  {
    id: 23,
    title: 'Unison Riffs Using the Minor Pentatonic Scale',
    zhTitle: '23 · 小調五聲音階雙手齊奏 Riff（Unison 8th）',
    category: 'riff',
    feel: 'straight',
    subdivision: 8,
    defaultBpm: 118,
    defaultPresetId: 'rock-1451',
    defaultChords: ['Am', 'Am', 'Am', 'Am'],
    defaultKey: 'A',
    voicingMode: 'pentatonic-riff',
    description:
      '經典搖滾齊奏（Unison Riff）：雙手相差一個八度同步彈奏小調五聲音階（1–b3–4–5–b7），4 小節採「前同後異」的經典 2+2 問答樂句結構，支援 12 調一鍵移調。',
    lhSummary: '低八度完全齊奏（與右手同音同步，強化搖滾厚實度）',
    rhSummary: '4 小節小調五聲音階問答樂句（含 4& 跨小節切分）',
    rhVisual: ['1', '—', 'b3', '1', '4', '5', '1', 'b7⌒'],
    lhVisual: ['1', '—', 'b3', '1', '4', '5', '1', 'b7⌒'],
    rhVisualBars: [
      ['1', '—', 'b3', '1', '4', '5', '1', 'b7⌒'],
      ['⌒', '5', '4', '5', '4', 'b3', '1', '—'],
      ['1', '—', 'b3', '1', '4', '5', 'b7↓', '1⌒'],
      ['⌒', '—', '—', 'b3', '1', '1', '1', '—'],
    ],
    lhVisualBars: [
      ['1', '—', 'b3', '1', '4', '5', '1', 'b7⌒'],
      ['⌒', '5', '4', '5', '4', 'b3', '1', '—'],
      ['1', '—', 'b3', '1', '4', '5', 'b7↓', '1⌒'],
      ['⌒', '—', '—', 'b3', '1', '1', '1', '—'],
    ],
  },
  {
    id: 24,
    title: 'Unison Riffs Using the Blues Scale (16th-Note Zeppelin Style)',
    zhTitle: '24 · 藍調音階 16 分雙手齊奏 Riff（Led Zeppelin 風格）',
    category: 'riff',
    feel: 'straight',
    subdivision: 16,
    defaultBpm: 92,
    defaultPresetId: 'rock-1451',
    defaultChords: ['Am', 'Am', 'Am', 'Am'],
    defaultKey: 'A',
    voicingMode: 'blues-riff',
    description:
      '在小調五聲音階加入靈魂「藍調音 b5（如 A Blues 中的 Eb）」，以 Led Zeppelin 風格的 16 分音符雙手八度齊奏，營造極具張力的半音滑行硬搖滾 Riff！',
    lhSummary: '低八度 16 分完全齊奏（高爆發力硬搖滾 Riff）',
    rhSummary: '藍調音階（1–b3–4–b5–5–b7）4 小節 16 分硬搖滾樂句',
    rhVisual: ['b5', '5', 'b5', '4', 'b3', '1', 'b7↓', '1', '·', '1', '—', '1', 'b3', '1', 'b3', '4'],
    lhVisual: ['b5', '5', 'b5', '4', 'b3', '1', 'b7↓', '1', '·', '1', '—', '1', 'b3', '1', 'b3', '4'],
    rhVisualBars: [
      ['b5', '5', 'b5', '4', 'b3', '1', 'b7↓', '1', '·', '1', '—', '1', 'b3', '1', 'b3', '4'],
      ['b5', '5', 'b5', '4', 'b3', '1', 'b3', '4⌒', '—', '—', '·', '·', '·', 'b7', '—', '5'],
      ['b5', '5', 'b5', '4', 'b3', '1', 'b7↓', '1', '·', '1', '—', '1', 'b3', '1', 'b3', '4'],
      ['b5', '5', 'b7', 'b5', '4', 'b3', 'b7↓', '1⌒', '—', '—', '—', '—', '—', '—', '—', '—'],
    ],
    lhVisualBars: [
      ['b5', '5', 'b5', '4', 'b3', '1', 'b7↓', '1', '·', '1', '—', '1', 'b3', '1', 'b3', '4'],
      ['b5', '5', 'b5', '4', 'b3', '1', 'b3', '4⌒', '—', '—', '·', '·', '·', 'b7', '—', '5'],
      ['b5', '5', 'b5', '4', 'b3', '1', 'b7↓', '1', '·', '1', '—', '1', 'b3', '1', 'b3', '4'],
      ['b5', '5', 'b7', 'b5', '4', 'b3', 'b7↓', '1⌒', '—', '—', '—', '—', '—', '—', '—', '—'],
    ],
  },
];
