// Paste photos (Ctrl/Cmd+V) into a form instead of only picking files.
//
//   const zoneRef = useRef(null);
//   usePasteImages(zoneRef, (files) => addPhotos(files), enabled);
//
// A paste counts for a form when it happens anywhere inside it (e.g. while
// typing in its text box). A paste with nothing focused (e.g. right after
// clicking a blank part of the page) goes to the most recently shown form.
// Pasted text still goes into the text box as usual.
import { useEffect, useRef } from "react";
import { notify } from "./feedback";
import { toBrowserImages } from "./utils/toBrowserImage";

const zones = []; // every mounted paste area, newest last

/** Image files on the clipboard of a paste event (screenshots, "Copy image"). */
export function pastedImageFiles(e) {
  const items = Array.from(e.clipboardData?.items || []);
  const stamp = Date.now();
  return items
    .filter((it) => it.kind === "file" && it.type.startsWith("image/"))
    .map((it, i) => {
      const f = it.getAsFile();
      if (!f) return null;
      // Pasted images are all called "image.png": give each a unique name
      const ext = (f.type.split("/")[1] || "png").replace("jpeg", "jpg");
      return new File([f], `pasted-${stamp}-${i}.${ext}`, { type: f.type, lastModified: stamp });
    })
    .filter(Boolean);
}

function isEditable(el) {
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

function zoneEl(entry) {
  const el = entry.ref.current;
  // The whole form counts, not just the photo tiles
  return el ? el.closest("form") || el : null;
}

/** Which mounted area should take this paste (or null). */
function ownerOf(target) {
  for (let i = zones.length - 1; i >= 0; i--) {
    const el = zoneEl(zones[i]);
    if (el && target instanceof Node && el.contains(target)) return zones[i];
  }
  // Nothing relevant focused: newest area, unless the user is typing elsewhere
  if (isEditable(target)) return null;
  for (let i = zones.length - 1; i >= 0; i--) if (zoneEl(zones[i])) return zones[i];
  return null;
}

export default function usePasteImages(ref, onImages, enabled = true) {
  const cb = useRef(onImages);
  cb.current = onImages;

  useEffect(() => {
    if (!enabled) return;
    const entry = { ref };
    zones.push(entry);

    const onPaste = async (e) => {
      if (ownerOf(e.target) !== entry) return;
      const raw = pastedImageFiles(e);
      if (!raw.length) return;
      // If there's no text alongside the image, stop the browser pasting
      // anything odd (like an image filename) into the text box
      if (!e.clipboardData.types.includes("text/plain")) e.preventDefault();
      const files = await toBrowserImages(raw);
      if (!files.length) return;
      cb.current(files);
      notify(files.length === 1 ? "Photo added." : `${files.length} photos added.`);
    };

    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("paste", onPaste);
      const i = zones.indexOf(entry);
      if (i >= 0) zones.splice(i, 1);
    };
  }, [ref, enabled]);
}
