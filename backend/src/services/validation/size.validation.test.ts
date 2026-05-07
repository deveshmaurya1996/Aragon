import assert from "node:assert/strict";
import test from "node:test";

import sharp from "sharp";

process.env.MIN_FILE_BYTES = "1";
const { validateSizeAndResolution } = await import("./size.validation");

test("validateSizeAndResolution accepts sufficiently large images", async () => {
  const buffer = await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 3,
      background: "#ffffff",
    },
  })
    .jpeg()
    .toBuffer();

  const result = await validateSizeAndResolution(buffer);
  assert.equal(result.ok, true);
  assert.equal(result.width, 1024);
  assert.equal(result.height, 1024);
});

test("validateSizeAndResolution rejects small-resolution images", async () => {
  const buffer = await sharp({
    create: {
      width: 200,
      height: 200,
      channels: 3,
      background: "#ffffff",
    },
  })
    .png()
    .toBuffer();

  const result = await validateSizeAndResolution(buffer);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "RESOLUTION_TOO_SMALL");
});
