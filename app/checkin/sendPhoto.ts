import { smaller } from "./smaller";

const SLOWEST = 30; // bytes in a millisecond, 0.24 Mbit/s

async function sendOnce(photo: Blob, fileName: string, name: string): Promise<string> {
  const form = new FormData();
  form.append("file", photo, fileName);
  form.append("name", name);
  // A connection that hangs never says so by itself.
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000 + photo.size / SLOWEST);
  try {
    const response = await fetch("/api/checkin-photo", { method: "POST", body: form, signal: stop.signal });
    if (!response.ok) throw new Error(`Photo not saved: ${response.status}`);
    return (await response.json()).url;
  } finally {
    clearTimeout(timer);
  }
}

// A phone that is locked, or shows another app, cuts the connection. So wait until the page is back.
const pageIsSeen = () =>
  new Promise<void>((done) => {
    if (!document.hidden) return done();
    document.addEventListener("visibilitychange", () => done(), { once: true });
  });

// Makes the photo small, sends it, and once more if that fails. Answers with its address in the storage.
export async function sendPhoto(file: File, name: string, onSecondTry: () => void): Promise<string> {
  const photo = await smaller(file);
  const fileName = photo === file ? file.name : "photo.jpg";
  try {
    return await sendOnce(photo, fileName, name);
  } catch (error) {
    console.log("Sending the photo once more:", error);
    onSecondTry();
    await pageIsSeen();
    await new Promise((done) => setTimeout(done, 1500));
    return sendOnce(photo, fileName, name);
  }
}
