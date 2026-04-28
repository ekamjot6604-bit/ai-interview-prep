import React, { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateSession, useGenerateQuestions } from "@workspace/api-client-react";
import { Briefcase, Activity, CheckCircle, Target } from "lucide-react";
import { toast } from "sonner";

const sessionSchema = z.object({
  jobRole: z.string().min(2, "Job role is required"),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  sessionType: z.enum(["practice", "mock"]),
  totalQuestions: z.coerce.number().min(3).max(10),
});

type SessionFormValues = z.infer<typeof sessionSchema>;

export default function Home() {
  const [, setLocation] = useLocation();
  const createSession = useCreateSession();
  const generateQuestions = useGenerateQuestions();
  const [isStarting, setIsStarting] = useState(false);

  const form = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      jobRole: "",
      difficulty: "intermediate",
      sessionType: "practice",
      totalQuestions: 5,
    },
  });

  async function onSubmit(data: SessionFormValues) {
    try {
      setIsStarting(true);
      
      // 1. Create Session
      const session = await createSession.mutateAsync({
        data: {
          jobRole: data.jobRole,
          difficulty: data.difficulty,
          sessionType: data.sessionType,
          totalQuestions: data.totalQuestions,
        },
      });

      // 2. Generate Questions
      toast.info("Generating interview questions...");
      await generateQuestions.mutateAsync({
        data: {
          sessionId: session.id,
          jobRole: session.jobRole,
          difficulty: session.difficulty,
          count: session.totalQuestions,
        },
      });

      toast.success("Session ready!");
      setLocation(`/session/${session.id}`);
    } catch (error) {
      toast.error("Failed to start session. Please try again.");
      console.error(error);
      setIsStarting(false);
    }
  }

  return (
    <div className="container max-w-4xl mx-auto py-12 px-4 space-y-12">
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          Master Your Next Interview
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
          AI-powered coaching that simulates real interview scenarios. Practice with precision, receive instant actionable feedback, and walk into your next interview with confidence.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <Card className="border-primary/20 shadow-md">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Target className="text-primary" />
              New Session
            </CardTitle>
            <CardDescription>Configure your practice or mock interview.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="jobRole"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Role</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Software Engineer, Product Manager" {...field} data-testid="input-jobRole" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="difficulty"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Difficulty</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-difficulty">
                              <SelectValue placeholder="Select difficulty" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="beginner">Beginner</SelectItem>
                            <SelectItem value="intermediate">Intermediate</SelectItem>
                            <SelectItem value="advanced">Advanced</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sessionType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Session Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-sessionType">
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="practice">Practice</SelectItem>
                            <SelectItem value="mock">Mock Interview</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="totalQuestions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Number of Questions</FormLabel>
                      <Select onValueChange={(val) => field.onChange(parseInt(val, 10))} defaultValue={field.value.toString()}>
                        <FormControl>
                          <SelectTrigger data-testid="select-totalQuestions">
                            <SelectValue placeholder="Select count" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="3">3 Questions</SelectItem>
                          <SelectItem value="5">5 Questions</SelectItem>
                          <SelectItem value="7">7 Questions</SelectItem>
                          <SelectItem value="10">10 Questions</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={isStarting} data-testid="button-startSession">
                  {isStarting ? "Preparing Session..." : "Start Session"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <div className="bg-secondary/50 rounded-lg p-6 border border-secondary">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-primary" />
              Role-Specific Practice
            </h3>
            <p className="text-sm text-muted-foreground">
              Questions are tailored to your chosen job role and difficulty, ensuring you get highly relevant practice scenarios.
            </p>
          </div>
          
          <div className="bg-secondary/50 rounded-lg p-6 border border-secondary">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              Real-Time Analysis
            </h3>
            <p className="text-sm text-muted-foreground">
              Speak or type your answers and receive immediate feedback on clarity, relevance, grammar, and key talking points.
            </p>
          </div>

          <div className="bg-secondary/50 rounded-lg p-6 border border-secondary">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-primary" />
              Actionable Insights
            </h3>
            <p className="text-sm text-muted-foreground">
              Review your comprehensive performance report to identify weak areas and improve before the real interview.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
