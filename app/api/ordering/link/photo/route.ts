// A photo of the ID of somebody who checks in on the way to us, behind a personal link.
import { NextRequest } from "next/server";
import { savePhoto } from "../../savePhoto";

export const dynamic = "force-dynamic";

export const POST = (req: NextRequest) =>
  savePhoto(req, "link/photo", { code: req.nextUrl.searchParams.get("code"), person: req.nextUrl.searchParams.get("person") });
