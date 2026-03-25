export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'APIキーがサーバーに設定されていません。' });
  }

  const { step1, step2, profession, step3, hint } = req.body ?? {};

  if (!step1 || !step2 || !step3 || !hint) {
    return res.status(400).json({ error: '入力が不足しています。' });
  }

  const roleText =
    step2 === 'pro'     ? `あなたは${profession}のプロです。` :
    step2 === 'friend'  ? 'あなたは親しい友人です。気軽に話しかけてください。' :
    step2 === 'teacher' ? 'あなたは親切な先生です。わかりやすく教えてください。' :
    '';

  const systemPrompt = `あなたはAIプロンプト作成の専門家です。
ユーザーが入力した情報をもとに、ChatGPTやClaudeで使える効果的な日本語プロンプトを1つ生成してください。

## 生成ルール
- プロンプト本文のみを出力してください（説明文・前置き・タイトル・コードブロックは不要）
- ユーザーが使う言葉でそのまま使えるプロンプトにする
- 自然な日本語で書く
- ロールプレイ指示がある場合は冒頭に入れる
- トーン指示は文体や言い回しに反映する
- ヒントの内容を具体的に活かす`;

  const userMsg = `以下の条件でプロンプトを生成してください。

【やってほしいこと】${step1}
【AIへの役割】${roleText || 'AIとして自由に対応'}
【トーン】${step3}
【ヒント・詳細】
${hint}`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-6',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMsg }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const msg = err?.error?.message || `APIエラー (${response.status})`;
      return res.status(response.status).json({ error: msg });
    }

    const data = await response.json();
    const text = data?.content?.[0]?.text ?? '';
    return res.status(200).json({ result: text.trim() });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
