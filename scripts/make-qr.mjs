// Makes public/app-qr.svg: a QR code that opens the live app's "Get the app" page.
// Run after changing where the app is hosted:  node scripts/make-qr.mjs [url]
import { writeFileSync } from "node:fs";
import QRCode from "qrcode";

const url = process.argv[2] ?? "https://alienheadbill.github.io/blockcardsv2/install/";
const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#1b2a4a", light: "#ffffff" } });
writeFileSync("public/app-qr.svg", svg);
console.log(`public/app-qr.svg → ${url}`);
