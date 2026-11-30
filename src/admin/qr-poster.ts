// QR poster for the anonymous feedback page, drawn on a canvas (A4, 150 dpi).
import QRCode from "qrcode";
import logoUrl from "@/assets/lk-logo.webp";


function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

// Poster in the style the client asked for (their reference): plain white,
// the person's or place's name big on top, the link under it, and one large
// QR with the LK logo in its centre.
export async function drawPoster(url: string, place: string): Promise<HTMLCanvasElement> {
  const W = 1240;
  const H = 1754; // A4 at 150 dpi
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const navy = "#0b2a5b";
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  g.textAlign = "center";

  const logo = await loadImg(logoUrl).catch(() => null);
  if (logo) {
    const lh = 130;
    const lw = (logo.width / logo.height) * lh;
    g.drawImage(logo, (W - lw) / 2, 70, lw, lh);
  }

  g.fillStyle = navy;
  g.font = "700 76px 'Space Grotesk', system-ui, sans-serif";
  g.fillText(place || "LK Chemicals", W / 2, 300, W - 120);
  g.fillStyle = "#1f5fd1";
  g.font = "600 36px Inter, system-ui, sans-serif";
  g.fillText(
    place ? "LK Chemicals Pvt. Ltd. · Anonymous Feedback" : "Anonymous Feedback",
    W / 2,
    362,
    W - 120,
  );
  g.fillStyle = "#64748b";
  g.font = "400 28px Inter, system-ui, sans-serif";
  g.fillText(url.replace(/^https?:\/\//, "").replace(/\?.*$/, ""), W / 2, 412, W - 120);

  // QR with the logo in the centre (error correction H tolerates the cover).
  const size = 860;
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: navy, light: "#ffffff" },
  });
  const qx = (W - size) / 2;
  const qy = 460;
  g.drawImage(qr, qx, qy);
  if (logo) {
    const box = 200;
    const bx = (W - box) / 2;
    const by = qy + (size - box) / 2;
    g.fillStyle = "#ffffff";
    roundRect(g, bx, by, box, box, 36);
    g.fill();
    const lh = 150;
    const lw = Math.min(170, (logo.width / logo.height) * lh);
    g.drawImage(logo, (W - lw) / 2, by + (box - lh) / 2, lw, lh);
  }

  g.fillStyle = navy;
  g.font = "700 56px 'Space Grotesk', system-ui, sans-serif";
  g.fillText("Scan to share your feedback", W / 2, 1440);
  g.fillStyle = "#334155";
  g.font = "400 32px Inter, system-ui, sans-serif";
  g.fillText("No name · No phone number · No login", W / 2, 1510);
  g.fillText("మీ పేరు అవసరం లేదు · ధైర్యంగా చెప్పండి", W / 2, 1566);
  g.fillStyle = "#94a3b8";
  g.font = "400 24px Inter, system-ui, sans-serif";
  g.fillText("Only the LK Chemicals management team reads it", W / 2, 1680);
  return c;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

