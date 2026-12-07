import { Link } from "react-router-dom";

import Brand from "../components/Brand.jsx";

export default function Terms() {
  return (
    <div className="wrap" style={{ maxWidth: 680 }}>
      <Brand />
      <h1>Terms and Conditions</h1>
      <p className="muted small">Draft for review. Have a qualified lawyer check this text before you launch.</p>
      <h2>1. What PrintDrop does</h2>
      <p>PrintDrop lets a customer send documents to a print shop by scanning the shop's QR code, without sharing a phone number. The shop opens the files and prints them.</p>
      <h2>2. What we collect</h2>
      <p>Only what the job needs: the files you send, the print options and note you add, and a temporary 8-digit session code. We do not ask for your name, phone number or email as a customer.</p>
      <h2>3. Security</h2>
      <p>Connections use HTTPS. Each file is encrypted with its own key before it is stored, and the file name stays attached only to your session. No system is perfectly secure, so avoid sending documents you cannot afford to lose control of.</p>
      <h2>4. Automatic deletion</h2>
      <p>Files are deleted automatically 24 hours after upload. You can delete a file yourself at any time, and the shop can delete a file once it has printed it.</p>
      <h2>5. Your responsibilities</h2>
      <p>Send only documents you have the right to print. Do not send unlawful, infringing or harmful content. Shops may block a session that breaks these rules.</p>
      <h2>6. The shop's responsibilities</h2>
      <p>The shop must print and handle customer documents only for the requested job, must not copy or share them, and must delete them once the job is done.</p>
      <h2>7. Liability</h2>
      <p>PrintDrop is provided as is. We are not responsible for print quality, pricing between you and the shop, or loss caused by events outside our control, to the extent the law allows.</p>
      <h2>8. Your data rights</h2>
      <p>Under India's Digital Personal Data Protection Act, 2023, you can ask us to access, correct or erase your personal data. Because files are removed within 24 hours, most requests are already met automatically.</p>
      <h2>9. Grievance contact</h2>
      <p>Write to the grievance officer at grievance@printdrop.example. We will reply within the time the law requires.</p>
      <p><Link to={-1}>Go back</Link></p>
    </div>
  );
}
