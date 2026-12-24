import { prompts } from "../src/catalog.js";
const editorial = JSON.stringify(
  prompts.map((p, i) => ({
    share: p.share,
    title: p.title,
    community: p.category,
    messages: [{ role: "user", content: p.body }],
    listedAt: Date.UTC(2026, 11, 24, 21) - i,
  })),
);
const week = 7 * 86400000;
const rankings = {
  trending: "sponsored DESC, recent DESC, recent_score DESC, listed DESC",
  top: "average DESC, votes DESC, listed DESC",
  newest: "listed DESC",
};
const stats = `count(v.id) votes, avg(case when v.id is not null then r.stars end) average,
  count(case when v.id is not null and r.rated_at>=?1 then 1 end) recent,
  avg(case when v.id is not null and r.rated_at>=?1 then r.stars end) recent_score`;
// Keep member eligibility separate from the built-in collection.
const listed =
  "p.share is not null and json_extract(p.data,'$.community') is not null and json_extract(p.data,'$.listedAt')>0";
const collection = (binding, condition) => `with collection as (
 select p.share,p.data,p.account_id from account_prompts p
 join accounts a on p.account_id=a.id and a.role!='suspended' where ${condition}
 union all select json_extract(value,'$.share'), value, null from json_each(${binding})
)`;
const patron = "(select name from patron_names n where n.account_id=p.account_id) patron";
const tables = `from collection p
 left join community_ratings r on r.share=p.share
 left join accounts v on v.id=r.voter and v.role!='suspended'`;
export async function browse(sql, params) {
  const order =
    rankings[
      Object.hasOwn(rankings, params.get("sort"))
        ? params.get("sort")
        : "trending"
    ];
  const category = params.get("category") || "",
    q = (params.get("q") || "").trim();
  const offset = Math.max(0, parseInt(params.get("offset")) || 0);
  const rows = await sql(
    `${collection("?5", listed)} select p.share, json_extract(p.data,'$.title') title,
  substr(json_extract(p.data,'$.messages[0].content'),1,180) excerpt,
  json_extract(p.data,'$.community') category,json_extract(p.data,'$.listedAt') listed,
  ${patron},${order===rankings.trending ? "exists(select 1 from payments b where b.account_id=p.account_id and b.share=p.share and b.ends_at>?1+604800000)" : "0"} sponsored,
  ${stats} ${tables}
  where (?2='' or json_extract(p.data,'$.community')=?2)
  and instr(lower(json_extract(p.data,'$.title')||' '||json_extract(p.data,'$.messages')),lower(?3))>0
  group by p.share order by ${order},p.share limit 31 offset ?4`,
    Date.now() - week,
    category,
    q,
    offset,
    editorial,
  ).all();
  return { items: rows.results.slice(0, 30), more: rows.results.length > 30 };
}
export async function publicPrompt(sql, id, account) {
  const row = await sql(
    `${collection("?4", "p.share=?3")} select p.data, ${patron}, p.account_id=?2 mine, max(case when r.voter=?2 then r.stars end) rating,${stats}
 ${tables} where p.share=?3 group by p.share`,
    Date.now() - week,
    account || "",
    id,
    editorial,
  ).first();
  if (!row) return null;
  const { title, messages, community, listedAt } = JSON.parse(row.data);
  const result = {
    title,
    messages: messages.map(({ role, content }) => ({ role, content })),
  };
  if (community && listedAt)
    Object.assign(result, {
      category: community,
      patron: row.patron,
      account,
      mine: !!row.mine,
      rating: row.rating,
      votes: row.votes,
      average: row.average,
    });
  return result;
}
export async function rate(sql, id, account, stars) {
  if (
    !Number.isInteger(stars) ||
    stars < 1 ||
    stars > 5 ||
    typeof id !== "string"
  )
    return false;
  if (prompts.some((p) => p.share === id)) {
    await sql(
      "insert into community_ratings(share,voter,stars,rated_at) values(?,?,?,?) on conflict(share,voter) do update set stars=excluded.stars",
      id,
      account,
      stars,
      Date.now(),
    ).run();
    return true;
  }
  const write = await sql(
    `insert into community_ratings(share,voter,stars,rated_at)
 select p.share,?,?,? from account_prompts p join accounts a on p.account_id=a.id
 where ${listed} and p.share=? and p.account_id!=? and a.role!='suspended'
 on conflict(share,voter) do update set stars=excluded.stars`,
    account,
    stars,
    Date.now(),
    id,
    account,
  ).run();
  return !!write.meta.changes;
}
