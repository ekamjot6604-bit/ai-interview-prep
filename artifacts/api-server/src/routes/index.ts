import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionsRouter from "./sessions";
import questionsRouter from "./questions";
import answersRouter from "./answers";
import dashboardRouter from "./dashboard";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sessionsRouter);
router.use(questionsRouter);
router.use(answersRouter);
router.use(dashboardRouter);
router.use(openaiRouter);

export default router;
