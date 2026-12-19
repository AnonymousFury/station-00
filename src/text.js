// 所有劇情文字集中在這裡，之後加英文、日文時從這裡拆語系。

const hh = (h) => String(h).padStart(2, '0');

export const VIEW_NAMES = ['觀測窗', '氣象儀器', '觀測站入口', '雷達系統'];

export const SPEAKER = '中央氣象中心';

export const BROADCAST = {
  hourStart: (h) => `這裡是中央氣象中心，識別碼 CWC-07。現在時間 ${hh(h)}:00。請執行本時段觀測，${hh(h)}:24 起提交回報。`,
  firstHour: '新任觀測員，請先熟悉四個方向的設備。處置程序請參閱手冊。',
  reportOpen: '回報窗口已開啟。',
  warning: '提醒：本時段回報即將截止。',
  ackOk: 'CWC-07 收到。回報與本中心資料一致。',
  ackWrong: 'CWC-07 收到……回報內容與本中心資料不符。',
  ackActions: 'CWC-07 收到。處置程序未完成，異常仍在持續。',
  missed: '本時段未收到回報。重複，本時段未收到回報。',
  lowSignal: '……訊號……不穩定……',
};

export const CAPTIONS = {
  knockBehind: '（身後傳來敲門聲）',
  knock: '（叩、叩、叩）',
};

export const ENDINGS = {
  dawn: {
    name: '平安日出',
    text: '06:00。雨停了。\n東邊的山稜線慢慢亮起來，雷達上只剩下零星的回波。\n\n交班的人還沒到。你翻開紀錄簿，今晚寫下的每一行字都很工整——包括最後一行，你不記得自己寫過的那一行：\n\n「如果雨水開始向上飄，請立即關閉窗簾。」',
  },
  updraft: {
    name: '逆流',
    text: '雨量計的數字不再增加了。\n\n你看向窗外，雨滴懸在半空，一動也不動。\n然後你才發現，往上落的不是雨。\n\n是你。',
  },
  echo: {
    name: '回波',
    text: '回波抵達了雷達中心。\n\n螢幕上，觀測站所在的位置被標記為強降雨區。\n屋頂一點聲音也沒有。\n\n可是你的衣服，正在一點一點地濕透。',
  },
  outside: {
    name: '站外觀測員',
    text: '敲門聲停了。\n門外有人用你的聲音說：「交班時間到了。」\n\n等你回過神，你正站在濃霧裡，看著觀測窗透出的燈光，\n和坐在儀器前的那個人。',
  },
  static: {
    name: '斷訊',
    text: '無線電只剩下雜訊。\n中央氣象中心不再回應你的回報。\n\n你繼續記錄。一個小時，又一個小時。\n窗外的天，始終沒有亮。',
  },
};

export const ENDING_COUNT = 6;

export const LABELS = {
  curtain: (closed) => (closed ? '拉開窗簾' : '拉上窗簾'),
  manual: () => '異常氣象觀測手冊',
  radar: (on) => (on ? '關閉雷達電源' : '開啟雷達電源'),
  vent: (open) => (open ? '關閉通風口' : '開啟通風口'),
  lock: (locked) => (locked ? '解開門鎖' : '鎖上入口'),
  note: () => '前任觀測員的紙條',
};

export const STATUS = (c) =>
  `窗簾 ${c.curtainClosed ? '已拉上' : '開啟'} ／ 雷達 ${c.radarOn ? '運作中' : '關閉'} ／ 通風口 ${c.ventOpen ? '開啟' : '關閉'} ／ 入口 ${c.doorLocked ? '已上鎖' : '未上鎖'}`;
