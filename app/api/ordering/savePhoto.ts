// Saves a photo of a guest's ID. The server names it and writes the name down first, so that the
// photo is deleted after the stay, whatever becomes of the check-in.
import AWS from "aws-sdk";
import { NextRequest, NextResponse } from "next/server";

const LARGEST = 25 * 1024 * 1024;

// `path` is where the server gives the name, and `whose` tells it whose photo it is.
export async function savePhoto(req: NextRequest, path: string, whose: object) {
  const contentType = req.headers.get("content-type") ?? "";
  const type = /^(?:image|application)\/(jpeg|png|webp|heic|heif|pdf)$/.exec(contentType)?.[1].replace("jpeg", "jpg");
  if (!type || Number(req.headers.get("content-length")) > LARGEST) return NextResponse.json({ ok: false, reason: "unusable" });

  try {
    const file = Buffer.from(await req.arrayBuffer());
    if (file.length === 0 || file.length > LARGEST) return NextResponse.json({ ok: false, reason: "unusable" });

    const response = await fetch(`${process.env.BACKEND_URL}/api/ordering/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", room: decodeURIComponent(req.headers.get("room") ?? "") },
      body: JSON.stringify({ ...whose, type }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`the server said ${response.status}`);
    const answer = await response.json();
    if (!answer.ok) return NextResponse.json(answer);

    // Private: staff see it through links that the server signs.
    const storage = new AWS.S3({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION,
    });
    await storage.putObject({ Bucket: process.env.AWS_BUCKET_NAME as string, Key: answer.name, Body: file, ContentType: contentType }).promise();
    return NextResponse.json({ ok: true, photo: answer.name });
  } catch (error) {
    console.error("A photo was not saved:", error);
    return NextResponse.json({ message: "Something went wrong, please try again!" }, { status: 502 });
  }
}
