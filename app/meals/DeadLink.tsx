// Stands in for the page of the staff logins until both are joined.
import { TopBar } from "../(navbar)/parts";

export default function DeadLink() {
  return (
    <div className="min-h-screen font-montserrat text-gray-800">
      <TopBar title="Anchorage" pill={null} />
      <h2 className="px-8 pt-[84px] text-center text-2xl font-bold leading-[30px]">This link doesn&apos;t work any more</h2>
    </div>
  );
}
