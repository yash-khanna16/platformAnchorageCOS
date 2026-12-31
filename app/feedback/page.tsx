import { redirect } from "next/navigation";
import Feedback from "../components/Feedback";

export const metadata = { title: "Rate your stay" };

function FeedbackPage({ searchParams }: { searchParams: { booking_id?: string } }) {
  if (!searchParams.booking_id) redirect("/"); // the link lost its end

  return (
    <Feedback searchParams={searchParams} />
  );
}

export default FeedbackPage;
