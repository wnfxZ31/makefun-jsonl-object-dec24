// Bytes In, Same Bytes Out: Object Lines Only, Nothing Reformatted
//
// JSON Lines filter that keeps only lines which are a single JSON object
// per RFC 8259, writing each passing line's original bytes unchanged
// plus one LF. The line is never reserialized: key order, duplicate
// keys, escapes, number forms and surrounding spaces/tabs/CR all pass
// through exactly as read, because the answer is assembled from slices
// of the input buffer, not from parsed values.
//
// Lines end at LF and nowhere else, so the input is split on the LF
// byte alone: a CR before it stays part of its line (JSON counts it as
// whitespace, and it is written back), a lone CR never ends a line, and
// a final line without LF is still a line. An empty file has no lines
// and produces an empty answer file, which is always written.
//
// Validation is JSON.parse, whose grammar is exactly RFC 8259's: raw
// control characters in strings, unknown escapes, leading-zero numbers
// and non-JSON whitespace are rejected, while duplicate keys, empty
// keys, __proto__ keys and escaped lone surrogates pass. A cheap
// first-byte check skips the parse for lines that cannot be objects.

const fs = require("node:fs");
const path = require("node:path");

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const name = fs.readdirSync(inputDir)[0];
const data = fs.readFileSync(path.join(inputDir, name));

const LF = 0x0a;
const OPEN_BRACE = 0x7b; // "{" — only byte that can start a JSON object line
const kept = [];
let start = 0;

function consider(end) {
  // Line is data[start..end), LF excluded. Find its first byte that is
  // not JSON whitespace (space, tab, CR); only "{" can begin an object.
  let i = start;
  while (i < end && (data[i] === 0x20 || data[i] === 0x09 || data[i] === 0x0d)) i++;
  if (i >= end || data[i] !== 0x7b) return; // blank, or not an object
  let value;
  try {
    value = JSON.parse(data.toString("utf8", start, end));
  } catch {
    return; // malformed per RFC 8259
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    kept.push(data.subarray(start, end), Buffer.from([LF]));
  }
}

for (let i = 0; i < data.length; i++) {
  if (data[i] === LF) {
    consider(i);
    start = i + 1;
  }
}
if (start < data.length) consider(data.length); // last line, no LF

fs.mkdirSync(outputDir, { recursive: true });
const stem = name.endsWith(".in") ? name.slice(0, -3) : name;
fs.writeFileSync(path.join(outputDir, stem + ".out"), Buffer.concat(kept));
