const LONGEST = 3000; // the smallest print of an ID stays readable, also when it fills only a third of the photo

// A phone's photo has 3 to 12 MB. This makes a JPEG of 0.5 to 1 MB, which is sent in a
// moment and which the printed check-in form can show. What the phone can't read as a picture,
// such as a PDF, is sent as it is.
export async function smaller(file: File): Promise<Blob> {
  const address = URL.createObjectURL(file);
  try {
    const picture = await new Promise<HTMLImageElement>((done, failed) => {
      const image = new Image();
      image.onload = () => done(image);
      image.onerror = failed;
      image.src = address;
    });
    const scale = Math.min(1, LONGEST / Math.max(picture.naturalWidth, picture.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.naturalWidth * scale);
    canvas.height = Math.round(picture.naturalHeight * scale);
    const paper = canvas.getContext("2d")!;
    paper.fillStyle = "white"; // a JPEG has no see-through parts
    paper.fillRect(0, 0, canvas.width, canvas.height);
    paper.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const made = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    return made && made.size < file.size ? made : file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(address);
  }
}
