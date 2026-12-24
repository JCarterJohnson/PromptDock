import Stripe from "stripe";

const day = 86400000;
const checkout = (env) =>
  new Stripe(env.STRIPE_SECRET_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
  });
export const enabled = (env) =>
  Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
const bad = (message) => new Response(message, { status: 400 });
export async function support(sql, account) {
  const { results } = await sql(
    `SELECT share,max(ends_at) until_time FROM payments WHERE account_id=? AND paid_at IS NOT NULL
    AND (share IS NULL OR ends_at>?) GROUP BY share`,
    account,
    Date.now(),
  ).all();
  const patron = results.some((x) => x.share === null);
  const name =
    patron &&
    (await sql(
      "SELECT name FROM patron_names WHERE account_id=?",
      account,
    ).first());
  return {
    patron,
    name: name?.name || "",
    promotions: Object.fromEntries(
      results.filter((x) => x.share).map((x) => [x.share, x.until_time]),
    ),
  };
}
export async function patronName(sql, account, body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name && (!/^[\p{L}\p{N}_-]{2,24}$/u.test(name) || /^cuebit$/i.test(name)))
    return bad(
      "Use 2–24 letters, numbers, underscores or hyphens. Cuebit is reserved.",
    );
  if (!(await support(sql, account)).patron)
    return bad("A confirmed tip is required.");
  await sql(
    "INSERT INTO patron_names(account_id,name) VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET name=excluded.name",
    account,
    name,
  ).run();
  return Response.json({ name });
}
export async function start(env, sql, account, body) {
  const boost = body.kind === "promotion";
  if (!boost && body.kind !== "tip") return bad("Choose a payment type.");
  const cents = boost ? 500 : body.cents;
  if (!Number.isSafeInteger(cents) || cents < 99 || cents > 99999999)
    return bad("Enter a valid amount of at least $0.99.");
  const share = boost ? body.share : null;
  if (boost) {
    if (
      typeof share !== "string" ||
      !(await sql(
        `SELECT 1 FROM account_prompts WHERE account_id=? AND share=? AND json_extract(data,'$.community') IS NOT NULL AND json_extract(data,'$.listedAt')>0`,
        account,
        share,
      ).first())
    )
      return bad("Choose one of your public Community prompts.");
    if ((await support(sql, account)).promotions[share])
      return bad("This prompt is already promoted.");
  }
  const session = await checkout(env).checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: cents,
          product_data: {
            name: boost
              ? "Cuebit · Sponsored Trending placement"
              : "Cuebit · One-time tip",
            description: boost
              ? "24 hours in the shared sponsored section at the top of Trending. Keep the prompt public for the full period."
              : "Thank you for supporting Cuebit. Includes a cosmetic Patron badge.",
          },
        },
      },
    ],
    success_url: "https://getcuebit.com/library?receipt={CHECKOUT_SESSION_ID}",
    cancel_url: "https://getcuebit.com/library?devices=1",
  });
  await sql(
    "INSERT INTO payments(session_id,account_id,cents,share) VALUES(?,?,?,?)",
    session.id,
    account,
    cents,
    share,
  ).run();
  return Response.json({ url: session.url });
}

export async function webhook(r, env, sql) {
  let event;
  try {
    event = await checkout(env).webhooks.constructEventAsync(
      await r.text(),
      r.headers.get("stripe-signature"),
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return bad("Invalid signature");
  }
  const s = event.data.object;
  if (
    event.type === "checkout.session.completed" &&
    s.payment_status === "paid" &&
    s.currency === "usd" &&
    s.mode === "payment" &&
    event.livemode === env.STRIPE_SECRET_KEY.includes("_live_")
  ) {
    const now = Date.now();
    // A single D1 statement makes repeat notifications harmless and stacks concurrent purchases.
    await sql(
      `UPDATE payments AS p SET paid_at=?,ends_at=CASE WHEN share IS NOT NULL THEN
      max(?,coalesce((SELECT max(x.ends_at) FROM payments x WHERE x.account_id=p.account_id AND x.share=p.share),0))+? END
      WHERE session_id=? AND cents=? AND paid_at IS NULL`,
      now,
      now,
      day,
      s.id,
      s.amount_total,
    ).run();
  }
  if (event.type === "checkout.session.expired")
    await sql(
      "DELETE FROM payments WHERE session_id=? AND paid_at IS NULL",
      s.id,
    ).run();
  return Response.json({ received: true });
}
