import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import type { IndexHtmlTransformHook } from "vite";
import { bootScript } from "../src/boot.ts";
import { allowScript, workshopKit } from "../src/vite.ts";

const config = { workshop: "vitetest" };

test("allowScript adds a source to script-src, or derives script-src from default-src", () => {
  assert.equal(
    allowScript("default-src 'self'; script-src 'self'", "'sha256-x'"),
    "default-src 'self'; script-src 'self' 'sha256-x'",
  );
  assert.equal(
    allowScript("default-src 'self'; img-src data:", "'sha256-x'"),
    "default-src 'self'; img-src data:; script-src 'self' 'sha256-x'",
  );
  assert.equal(
    allowScript("img-src data:", "'sha256-x'"),
    "img-src data:",
    "a policy that doesn't restrict scripts is left alone",
  );
  assert.equal(allowScript("script-src 'self' 'sha256-x'", "'sha256-x'"), "script-src 'self' 'sha256-x'");
});

function transform(html: string): string {
  const hook = workshopKit(config).transformIndexHtml as { handler: IndexHtmlTransformHook };
  return hook.handler.call({} as never, html, {} as never) as string;
}

test("the plugin puts the boot script right after <meta charset> and allows its exact hash", () => {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'"><title>t</title></head><body></body></html>`;
  const out = transform(html);
  const code = bootScript(config);
  assert.ok(out.includes(`<meta charset="utf-8"><script>${code}</script><meta`));
  const hash = createHash("sha256").update(code).digest("base64");
  assert.ok(out.includes(`script-src 'self' 'sha256-${hash}'`));
});

test("a page without <meta charset> gets the script at the top of <head>", () => {
  const out = transform("<html><head><title>t</title></head></html>");
  assert.ok(out.startsWith("<html><head><script>"));
});
