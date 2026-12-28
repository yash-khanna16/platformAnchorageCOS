import Feedback from "../components/Feedback";

export const metadata = { title: "Rate your stay" };

function FeedbackPage({ searchParams }: { searchParams: { booking_id?: string } }) {

  return (
    <Feedback searchParams={searchParams} />
  );
}

export default FeedbackPage;
