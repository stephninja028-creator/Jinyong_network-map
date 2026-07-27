import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy / Safe Gemini AI initialization
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// ============ API 路由: 千里姻缘一线牵 ============
app.post("/api/match-fate", async (req, res) => {
  try {
    const { char1, char2 } = req.body;

    if (!char1 || !char2) {
      res.status(400).json({ error: "必须提供两位人物信息" });
      return;
    }

    const ai = getGeminiClient();

    if (!ai) {
      // API Key 不存在时的备用本地无厘头生成器
      const fallbackResult = generateFallbackFate(char1, char2);
      res.json(fallbackResult);
      return;
    }

    const prompt = `请作为金庸武侠世界中的“荒诞无厘头月老”，为以下两位金庸武侠人物乱牵红线，脑洞大开地生成一段奇妙、搞怪、反差极强且幽默风趣的【前世今生/荒诞羁绊】！

人物一：${char1.name}（门派/身份：${char1.faction}，出自《${char1.bookName}》，生平：${char1.bio?.slice(0, 100) || "无"}，武功：${char1.skills?.join("、") || "未知"}）
人物二：${char2.name}（门派/身份：${char2.faction}，出自《${char2.bookName}》，生平：${char2.bio?.slice(0, 100) || "无"}，武功：${char2.skills?.join("、") || "未知"}）

请严格按照 JSON 格式输出，不要包含任何 markdown 代码块标记，不要包含其他无关内容：
{
  "title": "幽默搞怪的羁绊称号，例如：葵花降龙 · 绝代无厘头CP / 跨越时空的相声拍档",
  "matchScore": "契合度百分比或荒诞指数，例如：99.9%（天雷勾地火） 或 -250%（水火不相容但强行锁死）",
  "story": "200-300字的幽默故事，讲述他们如何因为误会、穿越、奇葩误会或武功相克而产生爆笑羁绊，语言要充满武侠梗、反差感和欢快气氛。",
  "comboMove": "两人独创的搞笑合体招式名称及简短威力说明，例如：【九阴辟邪葵花掌】先自宫再打降龙十八掌，威力增幅1000%",
  "yuelaoVerdict": "月老的调侃判词或顺口溜，2-4句打油诗，押韵、搞笑、接地气"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "羁绊称号" },
            matchScore: { type: Type.STRING, description: "契合度" },
            story: { type: Type.STRING, description: "搞笑故事" },
            comboMove: { type: Type.STRING, description: "合体招式" },
            yuelaoVerdict: { type: Type.STRING, description: "月老断语打油诗" },
          },
          required: ["title", "matchScore", "story", "comboMove", "yuelaoVerdict"],
        },
      },
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("模型未返回有效内容");
    }

    const data = JSON.parse(resultText);
    res.json(data);
  } catch (error: any) {
    console.error("Match fate API error:", error);
    // 发生错误时使用动态本地降级方案
    const { char1, char2 } = req.body || {};
    const fallbackResult = generateFallbackFate(char1 || { name: "侠客A" }, char2 || { name: "侠客B" });
    res.json(fallbackResult);
  }
});

// 本地降级生成器（当API不可用或报错时保证100%可用且趣味十足）
function generateFallbackFate(char1: any, char2: any) {
  const c1Name = char1.name || "大侠";
  const c2Name = char2.name || "高人";
  const c1Skill = char1.skills?.[0] || "神功";
  const c2Skill = char2.skills?.[0] || "绝学";

  const titles = [
    `${c1Name}与${c2Name} · 天雷勾地火无厘头组合`,
    `${c1Name}＆${c2Name} · 跨越书系的奇妙相声搭档`,
    `${c1Name}与${c2Name} · 武林惊世骇俗反差CP`,
  ];

  const scores = ["99.9%（天雷勾地火）", "1000%（命运强行锁死）", "-250%（相爱相杀极品）", "88.8%（月老喝醉随机牵线）"];

  const stories = [
    `据江湖秘史记载，${c1Name}在华山论剑时误将${c1Skill}招式发错，恰好砸中了正在路边吃烤鸡的${c2Name}。两人不打不不相识，因对江湖小吃的共同热爱而结为知己。${c1Name}甚至私下将${c1Skill}的秘籍裁成小纸条，塞给${c2Name}当包子垫纸。从此武林中流传着“${c1Name}出招，${c2Name}收碗”的荒诞佳话！`,
    `月老某日饮酒过量，将红线乱缠一通，将${c1Name}与${c2Name}强行系在了一起！${c1Name}施展${c1Skill}时，${c2Name}便会不由自主地施展${c2Skill}在旁边伴舞。二人原本毫无交集，却因为这场误会成立了“武林第一街舞团”，名震大江南北！`,
  ];

  const moves = [
    `【${c1Skill.slice(0, 2)}${c2Skill.slice(-2)}神掌】：先用${c1Skill}迷晕对方，再由${c2Name}递上一碗热汤，威力惊人！`,
    `【双侠乱舞·${c1Name.slice(0, 1)}${c2Name.slice(0, 1)}同心】：二人合体施展，能让周围十里方圆的敌人不自觉跟着跳秧歌。`,
  ];

  const verdicts = [
    `红线一牵乱纷飞，${c1Name}${c2Name}俩相随。\n本是江湖路人甲，如今合体演相声！`,
    `千山万水一线牵，${c1Skill}遇到了${c2Skill}。\n月老醉酒乱抓阄，成就武林怪因缘！`,
  ];

  const randIndex = Math.floor(Math.random() * stories.length);

  return {
    title: titles[randIndex % titles.length],
    matchScore: scores[Math.floor(Math.random() * scores.length)],
    story: stories[randIndex],
    comboMove: moves[randIndex % moves.length],
    yuelaoVerdict: verdicts[randIndex % verdicts.length],
  };
}

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
