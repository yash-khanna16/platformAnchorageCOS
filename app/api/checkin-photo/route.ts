// Saves a photo of a guest's ID. A plain address instead of a server action, because the page
// can stop waiting for it and send the photo again.
import { uploadDocument } from "@/app/actions/uploadDocument";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    return NextResponse.json({ url: await uploadDocument(await req.formData()) });
  } catch (error) {
    console.error("A photo was not saved:", error);
    return NextResponse.json({ message: "Something went wrong, please try again!" }, { status: 502 });
  }
}
