import { Router, type IRouter, type Request, type Response } from "express";
import {
  GetAnalyticsPreferenceResponse,
  UpdateAnalyticsPreferenceBody,
  UpdateAnalyticsPreferenceResponse,
} from "@workspace/api-zod";

export function createAnalyticsPreferenceRouter(options: {
  resolveUserId: (req: Request, res: Response) => string | null;
  readPreference: (userId: string) => Promise<boolean | null>;
  writePreference: (userId: string, enabled: boolean) => Promise<boolean | null>;
}): IRouter {
  const router: IRouter = Router();

  router.get("/", async (req, res): Promise<void> => {
    const userId = options.resolveUserId(req, res);
    if (!userId) return;
    const enabled = await options.readPreference(userId);
    res.json(GetAnalyticsPreferenceResponse.parse({ enabled }));
  });

  router.put("/", async (req, res): Promise<void> => {
    const userId = options.resolveUserId(req, res);
    if (!userId) return;
    const parsed = UpdateAnalyticsPreferenceBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "The analytics preference is invalid." });
      return;
    }
    const enabled = await options.writePreference(userId, parsed.data.enabled);
    res.json(UpdateAnalyticsPreferenceResponse.parse({ enabled }));
  });

  return router;
}
