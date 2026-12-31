import { Badge, CheckCircle, ErrorOutline, PhotoCamera } from "@mui/icons-material";
import React, { useEffect, useRef, useState } from "react";

export type Shot = { state: "empty" | "sending" | "failed" | "sent"; again?: boolean; file?: File; picture?: Blob };

const box = "flex h-[132px] w-full flex-col overflow-hidden rounded-2xl";
const middle = `${box} items-center justify-center gap-1 px-2 text-center`;
const Name = ({ children }: { children: React.ReactNode }) => <span className="text-base font-bold leading-[22px]">{children}</span>;

// A sign in place of a file that is not here or that the phone can't show, such as a PDF.
export function Picture({ picture }: { picture?: Blob }) {
  const [address, setAddress] = useState("");
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!picture) return;
    const made = URL.createObjectURL(picture);
    setAddress(made);
    setShown(true);
    return () => URL.revokeObjectURL(made);
  }, [picture]);
  if (!picture || !shown) return <Badge sx={{ fontSize: 40 }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return address ? <img src={address} alt="" onError={() => setShown(false)} className="h-full w-full object-cover" /> : null;
}

type Props = { name: string; shot: Shot; onChoose: (file: File) => void };

// One photo of an ID: to take, on its way, not sent, or there.
export default function PhotoBox({ name, shot, onChoose }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const choose = () => input.current?.click();

  return (
    <div>
      {shot.state === "empty" && (
        <button type="button" onClick={choose} className={`${middle} border-2 border-dashed border-gray-500 bg-white`}>
          <PhotoCamera sx={{ fontSize: 30 }} className="text-red-600" />
          <Name>{name}</Name>
          <span className="text-[13px] leading-[17px] text-gray-600 [text-wrap:balance]">Fill the photo with your ID</span>
        </button>
      )}
      {shot.state === "sending" && (
        <div role="status" className={`${middle} border border-gray-300`}>
          <span aria-hidden="true" className="mb-1 h-[26px] w-[26px] animate-spin rounded-full border-[3px] border-gray-200 border-t-red-600 motion-reduce:animate-none" />
          <Name>{name}</Name>
          <span className="text-[13px] leading-[17px] text-gray-600 [text-wrap:balance]">{shot.again ? "Slow internet, trying again" : "Sending"}</span>
        </div>
      )}
      {shot.state === "failed" && (
        <button type="button" onClick={() => (shot.file ? onChoose(shot.file) : choose())} className={`${middle} border-2 border-red-600 bg-white`}>
          <ErrorOutline sx={{ fontSize: 30 }} className="text-red-600" />
          <Name>{name} not sent</Name>
          <span className="text-sm font-bold leading-[18px] text-red-700">Try again</span>
        </button>
      )}
      {shot.state === "sent" && (
        <div className={`${box} border border-gray-300`}>
          <div className="flex h-[84px] items-center justify-center bg-gray-100 text-gray-600">
            <Picture picture={shot.picture} />
          </div>
          <div className="flex flex-1 items-center gap-[5px] pl-2.5">
            <CheckCircle sx={{ fontSize: 20 }} className="text-green-700" />
            <span className="flex-1 text-[15px] font-bold">{name}</span>
            <button type="button" aria-label={`Change the photo: ${name}`} onClick={choose} className="h-11 px-2.5 text-sm font-bold text-red-700">
              Change
            </button>
          </div>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        aria-label={name}
        tabIndex={-1}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // the same photo can be chosen again
          if (file) onChoose(file);
        }}
      />
    </div>
  );
}
