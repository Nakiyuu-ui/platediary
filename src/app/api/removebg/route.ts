import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const imageFile = form.get("image_file");
    const apiKey = String(form.get("api_key") ?? "").trim();

    if (!apiKey) {
      return NextResponse.json({ error: "Missing remove.bg API key" }, { status: 400 });
    }
    if (!imageFile || !(imageFile instanceof Blob)) {
      return NextResponse.json({ error: "Missing image_file" }, { status: 400 });
    }

    const upstream = new FormData();
    upstream.append("image_file", imageFile, "dish.jpg");
    upstream.append("size", "auto");
    upstream.append("type", "product");
    upstream.append("crop", "true");
    upstream.append("format", "png");

    const res = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
      },
      body: upstream,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "remove.bg request failed");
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
