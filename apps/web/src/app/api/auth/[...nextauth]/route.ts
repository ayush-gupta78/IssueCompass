import { authentication } from "../../../../lib/auth";
const unavailable = () =>
  Response.json(
    { error: "GitHub sign-in is not configured." },
    { status: 503 },
  );
export const GET = authentication?.handlers.GET ?? unavailable;
export const POST = authentication?.handlers.POST ?? unavailable;
