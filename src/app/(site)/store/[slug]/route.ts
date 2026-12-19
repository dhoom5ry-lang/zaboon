/** الرابط القديم للمتجر. ينقل إلى الرابط القصير مع بقية العنوان */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return new Response(null, { status: 308, headers: { Location: `/${encodeURIComponent(decodeURIComponent((await ctx.params).slug))}${new URL(req.url).search}` } });
}
