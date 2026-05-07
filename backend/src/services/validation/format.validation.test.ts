import assert from "node:assert/strict";
import test from "node:test";

import sharp from "sharp";

import { validateFormat } from "./format.validation";

test("validateFormat accepts jpeg payload", async () => {
  const jpeg = await sharp({
    create: {
      width: 500,
      height: 500,
      channels: 3,
      background: "#111111",
    },
  })
    .jpeg()
    .toBuffer();

  const result = await validateFormat(jpeg, "image/jpeg");
  assert.equal(result.ok, true);
  assert.equal(result.normalizedMime, "image/jpeg");
});

test("validateFormat rejects unsupported image type", async () => {
  const gifHeader = Buffer.from("474946383961", "hex");
  const result = await validateFormat(gifHeader, "image/gif");
  assert.equal(result.ok, false);
});
