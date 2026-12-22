import { NextRequest, NextResponse } from "next/server";

function getServerPoofKey(): string {
  return (process.env.POOF_API_KEY ?? "").trim();
}

export async function GET() {
  return NextResponse.json(
    { configured: Boolean(getServerPoofKey()), provider: "poof" },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const imageFile = form.get("image_file");
    const userApiKey = String(form.get("api_key") ?? "").trim();
    const apiKey = userApiKey || getServerPoofKey();

    if (!apiKey) {
      return NextResponse.json(
        { error: "POOF_KEY_MISSING" },
        { status: 503 }
      );
    }
    if (!imageFile || !(imageFile instanceof Blob)) {
      return NextResponse.json(
        { error: "Missing image_file" },
        { status: 400 }
      );
    }

    const upstream = new FormData();
    upstream.append("image_file", imageFile, "dish.jpg");
    upstream.append("size", "full");
    upstream.append("crop", "true");
    upstream.append("format", "png");

    const res = await fetch("https://api.poof.bg/v1/remove", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
      },
      body: upstream,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "Poof API request failed");
      return NextResponse.json(
        { error: errText.slice(0, 240) },
        { status: res.status }
      );
    }

    const pngBuffer = await res.arrayBuffer();
    return new NextResponse(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Proxy error" },
      { status: 500 }
    );
  }
}
