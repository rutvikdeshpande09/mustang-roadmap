"use client";
import { Printer } from "lucide-react";

export default function PrintButton() {
  return <button className="btn-navy" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button>;
}
