// End-to-end check of the three roles in a demo college, plus a real institution sign-up.
// Run against a dev server: BASE=http://localhost:3000 node e2e/flows.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = process.env.BASE ?? "http://localhost:3000";
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails.push(msg); };

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
page.on("dialog", (d) => d.accept());
const say = async (sel = "p[role=alert], p[role=status]") => (await page.locator(sel).last().textContent({ timeout: 10000 }).catch(() => "")) ?? "";
const as = async (code) => {
  const sel = page.locator('select[aria-label="Persona"]');
  await sel.selectOption(await sel.locator("option", { hasText: code }).getAttribute("value"));
  await page.waitForURL("**/app"); await page.waitForTimeout(1500);
};
const row = (text) => page.locator("li.card", { hasText: text });

// Demo
await page.goto(base);
await page.locator('form[action="/demo"] button').first().click();
await page.waitForURL("**/app", { timeout: 60000 });
check((await page.locator("main").innerText()).includes("Bảng điều khiển"), "demo starts as the admin");

// Student: enroll, clash, full course
await as("S001");
await page.goto(`${base}/app/enroll`);
await row("IT007").getByRole("button").click();
check((await say()).includes("IT007"), "S001 enrolls in IT007");
await page.reload();
await row("IT009").getByRole("button").click();
check((await say("p[role=alert]")).includes("IT007"), "BR-09: IT009 clashes with IT007");
await row("IT011").getByRole("button").click();
check((await say("p[role=alert]")).length > 0, "BR-08: IT011 is full");

// Lecturer: grade IT007 and submit
await as("L003");
await page.goto(`${base}/app/grading`);
await row("IT007").getByRole("link").click();
await page.locator('input[name^="mark:"]').first().waitFor();
for (const input of await page.locator('input[name^="mark:"]').all()) await input.fill("8.5");
await page.getByRole("button", { name: /Nộp điểm|Submit grades/ }).click();
console.log("  ->", await say());
await page.reload();
check(await page.getByText(/Đã nộp|Submitted/).first().isVisible(), "L003 submits IT007");

// Student cannot see it yet
await as("S001");
await page.goto(`${base}/app/results`);
check(!(await page.locator("tr", { hasText: "IT007" }).innerText()).includes("8.50"), "BR-13: unpublished mark hidden");

// Admin publishes
await as("A001");
await page.goto(`${base}/app/courses`);
await page.locator("tr", { hasText: "IT007" }).getByRole("button", { name: /Công bố|Publish/ }).click();
await page.waitForTimeout(1500);
await as("S001");
await page.goto(`${base}/app/results`);
check((await page.locator("tr", { hasText: "IT007" }).innerText()).includes("8.50"), "published mark visible to S001");

// Real institution: sign up, add a login for S001, sign in as S001, change password
await page.goto(base);
await page.locator('form[action="/auth/signout"] button').last().click().catch(() => {});
const slug = `test-${Date.now().toString(36)}`;
await page.goto(`${base}/signup`);
await page.fill("#name", "Trường Thử Nghiệm");
await page.fill("#slug", slug);
await page.fill("#admin_name", "Nguyễn Trần Khang");
await page.fill("#email", `${slug}@example.com`);
await page.fill("#password", "correct-horse-1");
await page.getByRole("button", { name: /Tạo trường|Create institution/ }).click();
await page.waitForURL("**/app", { timeout: 30000 });
check(await page.getByText("Trường Thử Nghiệm").first().isVisible(), "new institution created, admin signed in");
await page.goto(`${base}/app/people`);
await page.locator("td.mono a", { hasText: "S001" }).click();
await page.getByRole("button", { name: /Cấp tài khoản|Create sign-in/ }).click();
const temp = (await page.locator(".mono.select-all").textContent({ timeout: 10000 }))?.trim();
check(!!temp && temp.length === 12, "temporary password issued");
await page.locator('form[action="/auth/signout"] button').last().click();
await page.goto(`${base}/login`);
await page.fill("#school", slug);
await page.fill("#code", "S001");
await page.fill("#password", temp);
await page.getByRole("button", { name: /^Đăng nhập$|^Sign in$/ }).click();
await page.waitForURL("**/account/password", { timeout: 20000 });
await page.fill("#a", "student-pass-9");
await page.fill("#b", "student-pass-9");
await page.getByRole("button", { name: /Lưu mật khẩu|Save password/ }).click();
await page.waitForURL("**/app", { timeout: 20000 });
check((await page.locator("main").innerText()).length > 0 && !page.url().includes("login"), "S001 signs in with institution code and sets a password");

await browser.close();
console.log(fails.length ? `\n${fails.length} failed` : "\nall passed");
process.exit(fails.length ? 1 : 0);
