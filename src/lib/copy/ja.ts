/**
 * All interface text for Futari (Japanese).
 * Components import from here; never hard-code UI strings.
 * Study content (sentences, words, English meanings) comes from the database, not from this file.
 */
export const ja = {
  connection: {
    failed: "接続できませんでした。もう一度お試しください。",
    retry: "再接続",
  },
  role: { sensei: "先生", seito: "生徒" },

  common: {
    roomSetup: "ルーム準備",
    notConnected: "未接続",
    room: (pin: string) => `ルーム ${pin}`,
    round: (n: number) => `第${n}問`,
    roundAttempt: (n: number, attempt: number) => `第${n}問 · ${attempt}回目`,
    readAloud: "読み上げ",
    submit: "回答する",
    nextRound: "次の問題へ",
    tryAgain: "もう一度",
    correct: "正解",
    notCorrect: "不正解",
    yourAnswer: "あなたの回答",
    correctAnswer: "正解",
    answerLocked: "回答済み · 次の問題は先生が始めます",
    unlocksAfterSubmit: "生徒が回答すると押せます",
    sessionMenu: "セッションメニュー",
  },

  games: {
    1: { name: "聞いて、漢字を選ぶ", description: "あなたが文を読み、生徒が正しい漢字の文を選びます。" },
    2: { name: "文を作る", description: "あなたが文法と単語を選び、生徒が文を話します。" },
    3: { name: "聞いて、全部選ぶ", description: "あなたが問題を読み、生徒が当てはまる答えを全部選びます。" },
  },

  home: {
    tagline: "向かい合って、ふたりでN3。",
    question: "あなたはどちら?",
    senseiDescription: "読み上げて、フィードバックする人",
    seitoDescription: "聞いて、答えて、話す人",
    createRoom: "ルームを作る",
    joinRoom: "ルームに参加",
    canDo: "できること",
    gameSkills: { 1: "漢字", 2: "文法・語彙", 3: "聴解・語彙" },
  },

  room: {
    pinLabel: "ルームPIN",
    tellSeito: "この番号を生徒に伝えてください",
    pinHint: "声に出すか、画面を生徒に見せてください。",
    waitingForSeito: "生徒の参加を待っています…",
    closeRoom: "ルームを閉じる",
    enterPin: "先生のPINを入力してください",
    digitsLeft: (n: number) => `あと${n}桁`,
    deleteDigit: "1桁削除",
    errors: {
      notFound: "このPINのルームは見つかりません。",
      full: "このルームにはすでに生徒がいます。",
      ownRoom: "あなたはこのルームの先生です。",
    },
    seitoJoined: "生徒が参加しました。接続完了です。",
    connectedToSensei: "先生と接続しました。",
    chooseGame: "ゲームを選んでください",
    startGame: "ゲーム開始",
    waiting: "待機中",
    senseiChoosingGame: "先生がゲームを選んでいます",
    senseiChoosingGameHint: "始まるとここに表示されます。今は待つだけで大丈夫です。",
  },

  g1: {
    senseiInstruction: "この文を自然に読み上げてください。生徒に頼まれたら、もう一度読んでください。",
    seitoChoosing: "生徒が選んでいます…",
    seitoInstruction: "先生の声を聞いて、聞こえた文を選んでください。",
    changeUntilSubmit: "回答するまでは選び直せます。",
    seitoChose: (option: number, correct: boolean) =>
      `生徒の回答:${option}番 · ${correct ? "正解" : "不正解"}`,
    seitosAnswer: "生徒の回答",
    otherOptions: "ほかの選択肢",
    yourAnswerCorrect: "あなたの回答 · 正解",
  },

  g2: {
    senseiInstruction: "文法と単語を1つずつ選んで、生徒に送ってください。",
    grammar: "文法",
    vocabulary: "単語",
    word: "単語",
    pickOne: "1つ選んでください",
    pickWordToContinue: "単語を選ぶと送れます",
    pickGrammarToContinue: "文法を選ぶと送れます",
    bothSelected: "文法1つ · 単語1つを選択済み",
    sendToSeito: "生徒に送る",
    senseiChoosingPrompt: "先生がお題を選んでいます",
    senseiChoosingPromptHint: "文で使う文法と単語が1つずつ届きます。",
    sent: "送信しました。生徒が文を考えています。",
    tryingAgain: "生徒が同じ組み合わせでもう一度挑戦しています。",
    seitosPrompt: "生徒へのお題",
    listenAndFeedback: "生徒の文を聞いて、口頭でフィードバックしてください。",
    listenAgainAndFeedback: "生徒の新しい文を聞いて、口頭でフィードバックしてください。",
    exampleOnlyForYou: "あなたの画面だけに表示 · 例文",
    seitoInstruction: "両方を使って文を言ってください。",
    seitoHint: "先生に向かって話してください。先生がフィードバックをして、次の問題を始めます。",
    retryTitle: "もう一度",
    retryBody: "先生のフィードバックを生かしてください。項目は同じです。",
  },

  g3: {
    senseiInstruction: "この問題を読み上げてください。生徒に頼まれたら、もう一度読んでください。",
    answerKey: "生徒の選択肢 · 解答",
    seitoSelecting: "生徒が選んでいます…",
    seitoInstruction: "聞いて、当てはまるものを全部選んでください。",
    askToRepeat: "聞き取れなかったら、先生にもう一度読んでもらいましょう。",
    selectedCount: (n: number) => `${n}つ選択中`,
    youRead: "あなたが読んだ問題",
    senseiSaid: "先生が読んだ問題",
    allCorrect: "全問正解",
    summaryAllCorrect: (total: number) => `全問正解 · ${total}つ中${total}つ、余分な選択なし`,
    summaryNotQuite: (found: number, total: number, extra: number) =>
      `不正解 · ${total}つ中${found}つ正解${extra > 0 ? `、余分${extra}つ` : ""}`,
    outcome: {
      correct: "正解",
      missed: "選び漏れ",
      mistake: "誤って選択",
      left_out: "選ばなくて正解",
    },
    youDidNotSelect: "あなたはこれを選びませんでした",
  },

  session: {
    title: "セッション",
    connectedSummary: (pin: string) => `ルーム ${pin} · 生徒と接続中`,
    changeGame: "ゲームを変える",
    changeGameDescription: "この問題を終えて、ゲーム選択に戻ります。",
    endSession: "セッションを終了",
    endSessionDescription: "両方の画面でルームを閉じます。",
    backToRound: "問題に戻る",
    noMoreRounds: "このゲームの問題はすべて終わりました",
    seitoDisconnected: "生徒の接続が切れました。再接続を待っています…",
    senseiDisconnected: "先生との接続が切れました。再接続しています…",
  },

  ended: {
    title: "セッション終了",
    closedBySensei: "先生がルームを閉じました。",
    closedForBoth: "両方の画面でルームが閉じられました。",
    closed: "終了済み",
    practiced: "練習したゲーム",
    rounds: (n: number) => `${n}問`,
    toReview: "復習する項目",
    noteChose: (word: string, isSeito: boolean) =>
      isSeito ? `あなたの回答:${word}` : `生徒の回答:${word}`,
    noteMissed: "「聞いて、全部選ぶ」で選び漏れ",
    noteMistake: "「聞いて、全部選ぶ」で誤って選択",
    createNewRoom: "新しいルームを作る",
    backToHome: "ホームに戻る",
  },
} as const;
