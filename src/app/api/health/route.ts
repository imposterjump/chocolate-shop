import { databaseAnswers } from '@/server/queries/health';

export async function GET() {
  const ok = await databaseAnswers();
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}
