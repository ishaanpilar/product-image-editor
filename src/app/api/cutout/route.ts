import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const PHOTOROOM_ENDPOINT = "https://sdk.photoroom.com/v1/segment";

export async function POST(req: NextRequest) {
  const apiKey = process.env.PHOTOROOM_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "PHOTOROOM_API_KEY is not configured on the server." },
      { status: 500 }
    );
  }

  let incoming: FormData;
  try {
    incoming = await req.formData();
  } catch (e) {
    return NextResponse.json({ error: "Invalid multipart body" }, { status: 400 });
  }

  const file = incoming.get("image_file");
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ error: "Missing image_file" }, { status: 400 });
  }

  const upstreamForm = new FormData();
  upstreamForm.append("image_file", file, "input.png");
  upstreamForm.append("format", "png");

  const upstream = await fetch(PHOTOROOM_ENDPOINT, {
    method: "POST",
    headers: { "x-api-key": apiKey },
    body: upstreamForm,
  });

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    return NextResponse.json(
      { error: `Photoroom error (${upstream.status}): ${text || upstream.statusText}` },
      { status: upstream.status }
    );
  }

  const buf = await upstream.arrayBuffer();
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}
