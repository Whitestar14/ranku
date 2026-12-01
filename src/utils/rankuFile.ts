const MAGIC = new Uint8Array([0x52, 0x41, 0x4e, 0x4b, 0x55]); // "RANKU"
const FORMAT_VERSION = 1;
const CODEC_RAW = 0;
const CODEC_GZIP = 1;
const HEADER_SIZE = MAGIC.length + 2;

export const RANKU_MIME = "application/x-ranku";

export const rankuFileName = (date = new Date()) =>
  `ranku-backup-${date.toISOString().slice(0, 10)}.ranku`;

const hasMagic = (bytes: Uint8Array): boolean =>
  bytes.length >= HEADER_SIZE &&
  MAGIC.every((byte, index) => bytes[index] === byte);

export const isRankuFile = (input: ArrayBuffer | Uint8Array): boolean =>
  hasMagic(input instanceof Uint8Array ? input : new Uint8Array(input));

const canCompress = () =>
  typeof CompressionStream !== "undefined" &&
  typeof DecompressionStream !== "undefined";

const gzip = async (bytes: Uint8Array): Promise<Uint8Array | null> => {
  if (!canCompress()) return null;
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

const gunzip = async (bytes: Uint8Array): Promise<Uint8Array> => {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser cannot open a compressed backup.");
  }
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** Packs a workspace snapshot into a `.ranku` file. */
export const encodeRanku = async (data: unknown): Promise<Blob> => {
  const json = new TextEncoder().encode(JSON.stringify(data));
  const compressed = await gzip(json);
  const codec = compressed ? CODEC_GZIP : CODEC_RAW;
  const body = compressed ?? json;
  const header = new Uint8Array(HEADER_SIZE);
  header.set(MAGIC, 0);
  header[MAGIC.length] = FORMAT_VERSION;
  header[MAGIC.length + 1] = codec;
  return new Blob([header as BlobPart, body as BlobPart], {
    type: RANKU_MIME,
  });
};

/** Reads a `.ranku` file, or a plain JSON backup from an older build. */
export const decodeRanku = async (
  input: ArrayBuffer | Uint8Array,
): Promise<unknown> => {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);

  if (!hasMagic(bytes)) {
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  if (bytes[MAGIC.length] > FORMAT_VERSION) {
    throw new Error("This backup was made by a newer version of Ranku.");
  }

  const body = bytes.subarray(HEADER_SIZE);
  const json =
    bytes[MAGIC.length + 1] === CODEC_GZIP ? await gunzip(body) : body;
  return JSON.parse(new TextDecoder().decode(json));
};
