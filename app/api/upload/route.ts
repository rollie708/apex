import { NextResponse } from "next/server";

/**
 * Pins a token's image and metadata JSON to IPFS via Pinata and returns the
 * metadata URI passed to createToken. Needs PINATA_JWT (server-only).
 *
 * Production: put rate limiting in front of this route (for example Vercel
 * Firewall or a middleware keyed by IP), since anyone can call it.
 */
export const runtime = "nodejs";

const PINATA = "https://api.pinata.cloud/pinning";
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

type Body = {
  name?: unknown;
  description?: unknown;
  image?: unknown;
  socials?: { website?: unknown; x?: unknown; telegram?: unknown };
};

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

function link(value: unknown) {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function POST(request: Request) {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) return NextResponse.json({ error: "Uploads aren't configured. Set PINATA_JWT." }, { status: 501 });

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Send JSON." }, { status: 400 });
  }

  const name = text(body.name, 32);
  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });

  let image: string | undefined;
  if (typeof body.image === "string" && body.image) {
    const match = /^data:(image\/(png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(body.image);
    if (!match) return NextResponse.json({ error: "Image must be PNG, JPEG, WebP or GIF." }, { status: 400 });
    const bytes = Buffer.from(match[3], "base64");
    if (bytes.length > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Image is larger than 2 MB." }, { status: 413 });
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: match[1] }), `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.${match[2]}`);
    const res = await fetch(`${PINATA}/pinFileToIPFS`, { method: "POST", headers: { Authorization: `Bearer ${jwt}` }, body: form });
    if (!res.ok) return NextResponse.json({ error: "Image upload failed." }, { status: 502 });
    image = `ipfs://${((await res.json()) as { IpfsHash: string }).IpfsHash}`;
  }

  const metadata = {
    name,
    description: text(body.description, 280),
    image,
    socials: {
      website: link(body.socials?.website),
      x: link(body.socials?.x),
      telegram: link(body.socials?.telegram),
    },
  };

  const res = await fetch(`${PINATA}/pinJSONToIPFS`, {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}`, "content-type": "application/json" },
    body: JSON.stringify({ pinataContent: metadata, pinataMetadata: { name: `${name}.json` } }),
  });
  if (!res.ok) return NextResponse.json({ error: "Metadata upload failed." }, { status: 502 });
  return NextResponse.json({ uri: `ipfs://${((await res.json()) as { IpfsHash: string }).IpfsHash}` });
}
