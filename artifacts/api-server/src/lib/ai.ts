import { openai } from "@workspace/integrations-openai-ai-server";

export interface GeneratedQuestion {
  text: string;
  type: "behavioral" | "technical" | "situational";
}

export async function generateInterviewQuestions(
  jobRole: string,
  difficulty: string,
  count: number,
  questionTypes?: string[]
): Promise<GeneratedQuestion[]> {
  const types = questionTypes?.join(", ") || "behavioral, technical, situational";
  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 8192,
    messages: [
      {
        role: "system",
        content: `You are an expert interview coach who generates realistic, insightful interview questions. Generate exactly ${count} interview questions for the specified job role and difficulty level. Return ONLY a valid JSON array with no markdown formatting.`,
      },
      {
        role: "user",
        content: `Generate ${count} interview questions for a ${jobRole} position.
Difficulty: ${difficulty}
Question types to include (mix them): ${types}

Return a JSON array of objects with this exact shape:
[{"text": "question text here", "type": "behavioral|technical|situational"}, ...]

Make the questions realistic, specific to the role, and appropriately challenging for ${difficulty} level. Avoid repetitive questions.`,
      },
    ],
  });

  const content = response.choices[0]?.message?.content ?? "[]";
  try {
    const parsed = JSON.parse(content) as GeneratedQuestion[];
    return parsed.slice(0, count);
  } catch {
    return [];
  }
}

export async function generateFollowUpQuestion(
  jobRole: string,
  previousQuestion: string,
  previousAnswer: string
): Promise<GeneratedQuestion> {
  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 1000,
    messages: [
      {
        role: "system",
        content:
          "You are an expert interviewer who asks insightful follow-up questions based on candidate responses.",
      },
      {
        role: "user",
        content: `Job role: ${jobRole}
Previous question: ${previousQuestion}
Candidate answer: ${previousAnswer}

Generate ONE follow-up question to probe deeper into their answer. Return JSON: {"text": "...", "type": "behavioral|technical|situational"}`,
      },
    ],
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(content) as GeneratedQuestion;
  } catch {
    return {
      text: "Can you elaborate on that with a specific example?",
      type: "behavioral",
    };
  }
}

export interface AnswerFeedback {
  score: number;
  grammarScore: number;
  clarityScore: number;
  relevanceScore: number;
  confidenceScore: number;
  grammarFeedback: string;
  clarityFeedback: string;
  keyPointsFeedback: string;
  improvementSuggestions: string;
  betterPhrasingExamples: string;
  strengths: string;
  weaknesses: string;
  idealAnswer: string;
  fillerWords: string[];
}

export async function analyzeAnswer(
  jobRole: string,
  questionText: string,
  answerText: string
): Promise<AnswerFeedback> {
  const fillerWordsList = [
    "um",
    "uh",
    "like",
    "you know",
    "basically",
    "literally",
    "actually",
    "kind of",
    "sort of",
    "i mean",
    "right",
    "so yeah",
    "just",
  ];
  const lowerAnswer = answerText.toLowerCase();
  const foundFillerWords = fillerWordsList.filter((fw) =>
    lowerAnswer.includes(fw)
  );

  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 8192,
    messages: [
      {
        role: "system",
        content: `You are an expert interview coach providing detailed, constructive feedback. Analyze answers thoroughly and provide scores from 0-100. Be specific, actionable, and encouraging. Return ONLY valid JSON.`,
      },
      {
        role: "user",
        content: `Analyze this interview answer for a ${jobRole} position.

Question: ${questionText}
Answer: ${answerText}

Return a JSON object with exactly these fields:
{
  "score": <overall 0-100>,
  "grammarScore": <0-100>,
  "clarityScore": <0-100>,
  "relevanceScore": <0-100>,
  "confidenceScore": <0-100>,
  "grammarFeedback": "<specific grammar/structure observations>",
  "clarityFeedback": "<clarity and communication style observations>",
  "keyPointsFeedback": "<which key points were covered and which were missed>",
  "improvementSuggestions": "<2-3 specific actionable improvements>",
  "betterPhrasingExamples": "<example of how to phrase this better>",
  "strengths": "<what the candidate did well>",
  "weaknesses": "<areas needing improvement>",
  "idealAnswer": "<a model answer for this question>"
}`,
      },
    ],
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  try {
    const parsed = JSON.parse(content) as AnswerFeedback;
    return {
      ...parsed,
      fillerWords: foundFillerWords,
    };
  } catch {
    return {
      score: 50,
      grammarScore: 50,
      clarityScore: 50,
      relevanceScore: 50,
      confidenceScore: 50,
      grammarFeedback: "Analysis unavailable.",
      clarityFeedback: "Analysis unavailable.",
      keyPointsFeedback: "Analysis unavailable.",
      improvementSuggestions: "Practice structuring your answers using the STAR method.",
      betterPhrasingExamples: "Consider starting with a clear situation, then describe the task, action, and result.",
      strengths: "You provided an answer.",
      weaknesses: "More detail would strengthen the response.",
      idealAnswer: "A strong answer would use the STAR method with specific examples.",
      fillerWords: foundFillerWords,
    };
  }
}

export async function transcribeAudio(audioBuffer: Buffer): Promise<string> {
  const { speechToText } = await import(
    "@workspace/integrations-openai-ai-server/audio"
  );
  return speechToText(audioBuffer);
}
