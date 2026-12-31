// A photo of the ID of somebody who checks in to a room.
import { NextRequest } from "next/server";
import { savePhoto } from "../../savePhoto";

export const dynamic = "force-dynamic";

export const POST = (req: NextRequest) => savePhoto(req, "checkin/photo", { person: req.nextUrl.searchParams.get("person") });
