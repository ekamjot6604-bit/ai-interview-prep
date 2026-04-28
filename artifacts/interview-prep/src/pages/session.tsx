import { useState, useRef, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetSession,
  useSubmitAnswer,
  useGenerateFollowUp,
  useTranscribeAudio,
  useUpdateSession,
  getGetSessionQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Mic, MicOff, Send, CheckCircle, MessageSquare, SkipForward, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

type RecordingState = "idle" | "recording" | "processing";

export default function Session() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const sessionId = Number(id);
  const qc = useQueryClient();

  const { data: session, isLoading: sessionLoading } = useGetSession(sessionId, {
    query: { queryKey: getGetSessionQueryKey(sessionId) },
  });

  const submitAnswer = useSubmitAnswer();
  const generateFollowUp = useGenerateFollowUp();
  const transcribeAudio = useTranscribeAudio();
  const updateSession = useUpdateSession();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [answeredIds, setAnsweredIds] = useState<Set<number>>(new Set());
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [inputMethod, setInputMethod] = useState<"text" | "voice">("text");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const questions = session?.questions ?? [];
  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const progress = totalQuestions > 0 ? (answeredIds.size / totalQuestions) * 100 : 0;

  useEffect(() => {
    setStartTime(Date.now());
    setAnswerText("");
    setInputMethod("text");
  }, [currentIndex]);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.start(100);
      mediaRecorderRef.current = mr;
      setRecordingState("recording");
      setInputMethod("voice");
    } catch {
      toast.error("Microphone access denied. Please allow microphone access.");
    }
  }

  async function stopRecording() {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    setRecordingState("processing");

    return new Promise<void>((resolve) => {
      mr.onstop = async () => {
        try {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const buffer = await blob.arrayBuffer();
          const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
          const result = await transcribeAudio.mutateAsync({ data: { audio: base64 } });
          setAnswerText(result.text ?? "");
          toast.success("Voice transcribed successfully");
        } catch {
          toast.error("Failed to transcribe audio");
          setInputMethod("text");
        } finally {
          setRecordingState("idle");
          mr.stream.getTracks().forEach((t) => t.stop());
          resolve();
        }
      };
      mr.stop();
    });
  }

  async function handleSubmit() {
    if (!currentQuestion || !answerText.trim()) return;
    setIsSubmitting(true);
    try {
      const timeTaken = Math.floor((Date.now() - startTime) / 1000);
      await submitAnswer.mutateAsync({
        data: {
          questionId: currentQuestion.id,
          sessionId: sessionId,
          text: answerText.trim(),
          inputMethod,
          timeTakenSeconds: timeTaken,
          jobRole: session?.jobRole ?? "",
          questionText: currentQuestion.text,
        },
      });

      setAnsweredIds((prev) => new Set(prev).add(currentQuestion.id));
      await qc.invalidateQueries({ queryKey: getGetSessionQueryKey(sessionId) });
      toast.success("Answer submitted!");

      if (currentIndex < totalQuestions - 1) {
        setCurrentIndex((i) => i + 1);
      } else {
        await handleFinish();
      }
    } catch {
      toast.error("Failed to submit answer");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleFollowUp() {
    if (!currentQuestion) return;
    try {
      await generateFollowUp.mutateAsync({
        id: currentQuestion.id,
        data: {
          sessionId,
          previousAnswer: answerText,
          jobRole: session?.jobRole ?? "",
        },
      });
      await qc.invalidateQueries({ queryKey: getGetSessionQueryKey(sessionId) });
      toast.success("Follow-up question added");
    } catch {
      toast.error("Failed to generate follow-up question");
    }
  }

  async function handleFinish() {
    try {
      const durationSeconds = Math.floor((Date.now() - startTime) / 1000);
      await updateSession.mutateAsync({
        id: sessionId,
        data: { status: "completed", durationSeconds },
      });
      toast.success("Session completed!");
      setLocation(`/session/${id}/report`);
    } catch {
      toast.error("Failed to complete session");
    }
  }

  function handleSkip() {
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      handleFinish();
    }
  }

  if (sessionLoading) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-10 space-y-6" data-testid="session-loading">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-20 text-center" data-testid="session-not-found">
        <p className="text-muted-foreground">Session not found.</p>
        <Button className="mt-4" onClick={() => setLocation("/")}>Go Home</Button>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-20 text-center" data-testid="session-no-questions">
        <p className="text-muted-foreground">No questions were generated for this session.</p>
        <Button className="mt-4" onClick={() => setLocation("/")}>Go Home</Button>
      </div>
    );
  }

  const typeColors: Record<string, string> = {
    behavioral: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    technical: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
    situational: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    competency: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    general: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-10 space-y-6" data-testid="session-page">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              {session.jobRole} · {session.difficulty} · {session.sessionType}
            </p>
            <h1 className="text-xl font-bold">
              Question {currentIndex + 1} of {totalQuestions}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{answeredIds.size} answered</span>
            <Button variant="outline" size="sm" onClick={handleFinish} data-testid="button-finish-early">
              Finish Early
            </Button>
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Question Card */}
      <Card className="border-primary/20" data-testid="question-card">
        <CardHeader className="pb-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <MessageSquare className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeColors[currentQuestion.type] ?? typeColors.general}`}>
                  {currentQuestion.type}
                </span>
                {currentQuestion.isFollowUp && (
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                    Follow-up
                  </span>
                )}
              </div>
              <CardTitle className="text-lg leading-snug">{currentQuestion.text}</CardTitle>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Answer Input */}
      <Card data-testid="answer-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Your Answer</CardTitle>
          <CardDescription>
            Type your answer or record your voice. Take your time to provide a thorough response.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            data-testid="answer-input"
            placeholder="Start typing your answer here..."
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            rows={6}
            className="resize-none"
            disabled={recordingState !== "idle"}
          />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={recordingState === "idle" ? startRecording : stopRecording}
                disabled={recordingState === "processing"}
                data-testid="button-voice"
                className={recordingState === "recording" ? "border-red-500 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20" : ""}
              >
                {recordingState === "recording" ? (
                  <><MicOff className="w-4 h-4 mr-1.5" />Stop</>
                ) : recordingState === "processing" ? (
                  <><Mic className="w-4 h-4 mr-1.5 animate-pulse" />Processing…</>
                ) : (
                  <><Mic className="w-4 h-4 mr-1.5" />Record</>
                )}
              </Button>
              {session.sessionType === "practice" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleFollowUp}
                  disabled={generateFollowUp.isPending || !answerText.trim()}
                  data-testid="button-followup"
                >
                  <MessageSquare className="w-4 h-4 mr-1.5" />
                  {generateFollowUp.isPending ? "Generating…" : "Follow-up"}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSkip}
                disabled={isSubmitting}
                data-testid="button-skip"
              >
                <SkipForward className="w-4 h-4 mr-1.5" />
                Skip
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!answerText.trim() || isSubmitting || recordingState !== "idle"}
                data-testid="button-submit"
              >
                {isSubmitting ? (
                  "Analyzing…"
                ) : currentIndex < totalQuestions - 1 ? (
                  <><Send className="w-4 h-4 mr-1.5" />Submit & Next</>
                ) : (
                  <><CheckCircle className="w-4 h-4 mr-1.5" />Submit & Finish</>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Question navigation dots */}
      {totalQuestions > 1 && (
        <div className="flex items-center justify-center gap-2" data-testid="question-dots">
          {questions.map((q, i) => (
            <button
              key={q.id}
              onClick={() => setCurrentIndex(i)}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                i === currentIndex
                  ? "bg-primary scale-125"
                  : answeredIds.has(q.id)
                  ? "bg-green-500"
                  : "bg-muted-foreground/30"
              }`}
              aria-label={`Go to question ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
